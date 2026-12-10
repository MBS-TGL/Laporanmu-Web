-- 0126_student_stats_rpc.sql
--
-- Menggantikan fetchStudentStats (students/api.ts:523-652) yang menarik SELURUH
-- baris `students` aktif (19 kolom + embed classes) dan SELURUH `reports` tujuh
-- hari terakhir, lalu mengagregasinya di browser. Untuk sekolah 500+ santri itu
-- ratusan kilobyte per kunjungan halaman Santri.
--
-- RPC ini mengembalikan satu baris JSON dengan semua angka yang dipakai chip
-- statistik. `security invoker` (default) membuat RLS SELECT milik pemanggil
-- tetap berlaku, jadi isolasi entity tidak berubah: banyak dikembalikan
-- hanyalah baris yang memang boleh dia baca.
--
-- Definisi "belum lengkap" HARUS sama dengan completeness.ts (CRITICAL_CHECKS):
-- NISN, NIK, Telepon, Alamat, Nama wali. Kalau daftar itu berubah di klien,
-- ubah juga di sini, jika tidak angka chip dan filter akan berbeda.

create or replace function public.student_stats()
returns json
language sql
stable
security invoker
set search_path = public
as $$
with aktif as (
  select
    s.id,
    s.name,
    s.gender,
    s.total_points,
    s.class_id,
    c.name as class_name,
    -- kelengkapan inti (5 field) — cocokkan dengan CRITICAL_CHECKS di klien.
    -- Klien memakai truthiness JS (`!!s.nisn`), jadi string kosong atau
    -- whitespace dihitung BELUM lengkap. `nullif(btrim(...), '') is not null`
    -- meniru aturan itu; `is not null` saja akan salah untuk baris hasil impor
    -- yang lolos tanpa normalisasi.
    (
      nullif(btrim(s.nisn), '') is not null
      and nullif(btrim(s.nik), '') is not null
      and nullif(btrim(s.phone), '') is not null
      and nullif(btrim(s.address), '') is not null
      and nullif(btrim(s.guardian_name), '') is not null
    ) as lengkap
  from public.students s
  left join public.classes c on c.id = s.class_id
  where s.deleted_at is null
    and s.status = 'active'
),
ringkas as (
  select
    count(*)::int as total,
    count(*) filter (where gender = 'L')::int as male,
    count(*) filter (where gender = 'P')::int as female,
    count(*) filter (where gender is null or gender not in ('L', 'P'))::int as unknown_gender,
    coalesce(round(avg(total_points)), 0)::int as avg_points,
    -- -30 harus sama dengan RISK_THRESHOLD di students/api.ts:62
    count(*) filter (where coalesce(total_points, 0) <= -30)::int as risk_count,
    count(*) filter (where not lengkap)::int as incomplete_count,
    -- Klien mengisi topPerformer hanya bila ada poin di atas 0
    -- (students/api.ts:602-606: `> (topPerformer?.points ?? 0)`). 0 berarti
    -- data baru / tidak ada poin positif; kondisi ini setara.
    count(*) filter (where total_points > 0)::int as positive_points_count
  from aktif
),
per_kelas as (
  select
    class_id,
    coalesce(max(class_name), 'Tanpa nama') as name,
    sum(coalesce(total_points, 0)) as point_sum,
    count(*)::int as student_count,
    count(*) filter (where not lengkap)::int as incomplete
  from aktif
  where class_id is not null
  group by class_id
),
kelengkapan as (
  select coalesce(
    json_agg(
      json_build_object(
        'id', class_id,
        'name', name,
        'total', student_count,
        'incomplete', incomplete,
        'percent', round(((student_count - incomplete)::numeric / student_count) * 100)
      )
      order by round(((student_count - incomplete)::numeric / student_count) * 100) asc,
               incomplete desc
    ),
    '[]'::json
  ) as items
  from per_kelas
),
kelengkapan_terburuk as (
  -- kelas dengan kelengkapan terendah yang masih punya field kosong
  -- (students/api.ts:626-627: `classCompleteness.find(c => c.incomplete > 0)`)
  select json_build_object(
    'id', class_id,
    'name', name,
    'total', student_count,
    'incomplete', incomplete,
    'percent', round(((student_count - incomplete)::numeric / student_count) * 100)
  ) as item
  from per_kelas
  where incomplete > 0
  order by round(((student_count - incomplete)::numeric / student_count) * 100) asc,
           incomplete desc
  limit 1
),
terburuk_kelas as (
  select json_build_object(
    'id', class_id,
    'name', name,
    'avg', round(point_sum / student_count),
    'count', student_count
  ) as item
  from per_kelas
  where point_sum / student_count < 0
  order by point_sum / student_count asc
  limit 1
),
terbaik as (
  select json_build_object('name', name, 'points', total_points) as item
  from aktif
  -- klien hanya mengisi topPerformer bila ada poin di atas 0
  -- (students/api.ts:602-606: `> (topPerformer?.points ?? 0)`)
  where total_points > 0
  order by total_points desc, name asc
  limit 1
),
tren as (
  select
    case
      when (select count(*) from aktif) = 0 then null
      else (
        -- Kolom waktunya `reported_at` (0004_behavior.sql), bukan created_at.
        -- Klien memakai `created_at` di students/api.ts:542; keduanya terisi
        -- bersamaan untuk baris baru, tetapi `reported_at` yang dipakai index
        -- reports_reported_at_idx dan itu yang benar secara semantik.
        select round(sum(coalesce(r.points, 0))::numeric / (select count(*) from aktif))::int
        from public.reports r
        where r.reported_at >= now() - interval '7 days'
      )
    end as value
)
select json_build_object(
  'total', ringkas.total,
  'male', ringkas.male,
  'female', ringkas.female,
  'unknownGender', ringkas.unknown_gender,
  'avgPoints', ringkas.avg_points,
  'riskCount', ringkas.risk_count,
  'incompleteCount', ringkas.incomplete_count,
  'classCompleteness', kelengkapan.items,
  'worstCompleteness', (select item from kelengkapan_terburuk),
  'trend7d', (select value from tren),
  -- topPerformer hanya bila ada minimal satu santri berpoin positif; kalau
  -- tidak, klien lama juga mengembalikan null.
  'topPerformer', case when ringkas.positive_points_count > 0
                       then (select item from terbaik) else null end,
  'worstClass', (select item from terburuk_kelas)
)
from ringkas, kelengkapan;
$$;

comment on function public.student_stats() is
  'Perf 0126: agregat chip statistik halaman Santri. security invoker, RLS tetap berlaku.';

grant execute on function public.student_stats() to authenticated;

-- ---------------------------------------------------------------
-- Verifikasi (staging):
--   select public.student_stats();
--   -- bandingkan nilainya dengan respons fetchStudentStats lama sebelum
--   -- migrasi ini dipakai klien. total/male/female/incompleteCount harus sama.
-- ---------------------------------------------------------------
