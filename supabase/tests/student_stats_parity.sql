-- 0126 parity check — jalankan di SQL Editor SETELAH 0124-0126 diterapkan.
--
-- Tujuan: membuktikan bahwa `student_stats()` mengembalikan angka yang SAMA
-- dengan implementasi lama `fetchStudentStats` (students/api.ts:523-652).
-- Tanpa ini, chip statistik halaman Santri bisa berubah diam-diam.
--
-- Cara pakai: jalankan seluruh isi file. Semua baris output harus
-- `status = 'SAMA'`. Baris `BEDA` berarti ada aturan yang menyimpang.
--
-- Catatan RLS: SQL Editor memakai service role, jadi hitungan di sini adalah
-- SELURUH data. Bila memakai banyak entity, bandingkan juga hasilnya saat
-- login sebagai staf entity tertentu (RPC memakai security invoker, jadi
-- hasilnya mengikuti izin pemanggil).

with klien as (
  -- Tiruan persis logika JS untuk santri aktif.
  select
    s.id,
    s.gender,
    -- WAJIB ada: dipakai agregasi per kelas di bagian bawah. Versi pertama
    -- file ini lupa memilihnya dan gagal `column "class_id" does not exist`.
    s.class_id,
    coalesce(s.total_points, 0) as poin,
    -- robustness: JS memakai `!!nilai`, jadi '' dan '   ' dihitung kosong
    (
      nullif(btrim(s.nisn), '') is not null
      and nullif(btrim(s.nik), '') is not null
      and nullif(btrim(s.phone), '') is not null
      and nullif(btrim(s.address), '') is not null
      and nullif(btrim(s.guardian_name), '') is not null
    ) as lengkap
  from public.students s
  where s.deleted_at is null
    and s.status = 'active'
),
klien_agregat as (
  select
    count(*)::int as total,
    count(*) filter (where gender = 'L')::int as male,
    count(*) filter (where gender = 'P')::int as female,
    count(*) filter (where gender is null)::int as unknown_gender,
    coalesce(round(avg(poin)), 0)::int as avg_points,
    count(*) filter (where poin <= -30)::int as risk_count,
    count(*) filter (where not lengkap)::int as incomplete_count
  from klien
),
rpc as (
  select public.student_stats() as j
),
-- Bandingkan satu per satu agar pesan gagal menunjuk metrik yang salah.
hasil as (
  select 'total'             as metrik, k.total             as klien, (r.j ->> 'total')::int             as rpc from klien_agregat k, rpc r
  union all select 'male',            k.male,              (r.j ->> 'male')::int              from klien_agregat k, rpc r
  union all select 'female',          k.female,            (r.j ->> 'female')::int            from klien_agregat k, rpc r
  union all select 'unknownGender',   k.unknown_gender,    (r.j ->> 'unknownGender')::int     from klien_agregat k, rpc r
  union all select 'avgPoints',       k.avg_points,        (r.j ->> 'avgPoints')::int         from klien_agregat k, rpc r
  union all select 'riskCount',       k.risk_count,        (r.j ->> 'riskCount')::int         from klien_agregat k, rpc r
  union all select 'incompleteCount', k.incomplete_count,  (r.j ->> 'incompleteCount')::int   from klien_agregat k, rpc r
)
select
  metrik,
  klien,
  rpc,
  case when klien is not distinct from rpc then 'SAMA' else 'BEDA' end as status
from hasil
union all
-- trend7d: klien menghitung sum(points) / total dari reports 7 hari terakhir.
-- RPC melakukan hal sama; NULL hanya bila total = 0.
select
  'trend7d',
  case
    when (select total from klien_agregat) = 0 then null
    else (
      select round(sum(coalesce(points, 0))::numeric / (select total from klien_agregat))::int
      from public.reports
      where reported_at >= now() - interval '7 days'
    )
  end,
  (select j ->> 'trend7d' from rpc)::int,
  case
    when (
      case
        when (select total from klien_agregat) = 0 then null
        else (
          select round(sum(coalesce(points, 0))::numeric / (select total from klien_agregat))::int
          from public.reports
          where reported_at >= now() - interval '7 days'
        )
      end
    ) is not distinct from (select (j ->> 'trend7d')::int from rpc) then 'SAMA'
    else 'BEDA'
  end
union all
-- topPerformer: klien mengisi hanya bila ada poin > 0.
-- Kolom klien/rpc di bawah adalah 0/1 (ada/tidak), BUKAN jumlah santri —
-- jumlah santri berpoin bukan yang dibandingkan.
select
  'topPerformer: ada?',
  case when (select count(*) from klien where poin > 0) > 0 then 1 else 0 end,
  case when (select j ->> 'topPerformer' from rpc) is null then 0 else 1 end,
  case
    when ((select count(*) from klien where poin > 0) > 0)
         = (select (j ->> 'topPerformer') is not null from rpc) then 'SAMA'
    else 'BEDA'
  end
union all
-- worstClass: hanya diisi bila ada kelas dengan rata-rata negatif.
select
  'worstClass: ada?',
  case when (select count(*) from (
     select class_id from klien where class_id is not null group by class_id
     having sum(poin)::numeric / count(*) < 0
   ) t) > 0 then 1 else 0 end,
  case when (select j ->> 'worstClass' from rpc) is null then 0 else 1 end,
  case
    when (
      (select count(*) from (
         select class_id from klien where class_id is not null group by class_id
         having sum(poin)::numeric / count(*) < 0
       ) t) > 0
    ) = (select (j ->> 'worstClass') is not null from rpc) then 'SAMA'
    else 'BEDA'
  end
union all
-- worstCompleteness: hanya diisi bila ada kelas dengan field inti kosong.
-- Versi pertama file ini menampilkan JUMLAH kelas (mis. 11) di kolom klien
-- padahal status membandingkan boolean, sehingga muncul "11 vs 1 = SAMA" yang
-- terlihat seperti bug. Sekarang keduanya 0/1, angka sebenarnya dipisah.
select
  'worstCompleteness: ada?',
  case when (select count(*) from (
     select class_id from klien where class_id is not null group by class_id
     having count(*) filter (where not lengkap) > 0
   ) t) > 0 then 1 else 0 end,
  case when (select j ->> 'worstCompleteness' from rpc) is null then 0 else 1 end,
  case
    when (
      (select count(*) from (
         select class_id from klien where class_id is not null group by class_id
         having count(*) filter (where not lengkap) > 0
       ) t) > 0
    ) = (select (j ->> 'worstCompleteness') is not null from rpc) then 'SAMA'
    else 'BEDA'
  end
union all
-- Informasi tambahan, BUKAN perbandingan: berapa kelas yang punya field inti
-- kosong. Berguna untuk memastikan worstCompleteness memang representatif.
select
  'kelas tak lengkap (info)',
  (select count(*)::int from (
     select class_id from klien where class_id is not null group by class_id
     having count(*) filter (where not lengkap) > 0
   ) t),
  null,
  'INFO'
order by metrik;
