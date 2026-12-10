-- 0129_insights_overview.sql
--
-- `fetchSnapshot` (insights/api.ts:31-187) menarik SELURUH santri aktif,
-- seluruh rekening tabungan, seluruh peminjaman buku, ditambah laporan 14 hari,
-- lalu mengagregasi delapan hal di browser. Untuk sekolah besar itu puluhan
-- ribu baris. Fungsi ini menggantinya dengan SATU baris JSON.
--
-- ATURAN YANG HARUS SAMA DENGAN KLIEN (jangan diubah sepihak):
--   * Ambang risiko Insights = -25 (bukan -30 seperti chip halaman Santri).
--   * Santri = aktif + belum dihapus.
--   * "kosong" untuk nisn/phone = NULL atau string kosong/whitespace
--     (klien memakai truthiness JS).
--   * `classSizes` memuat SEMUA kelas, termasuk yang belum punya santri.
--   * `dormNegative` hanya asrama dengan minimal satu santri poin negatif,
--     urut dari poin negatif terbesar (paling negatif lebih dulu).
--   * `dormOccupancy` memuat SEMUA asrama.
--   * `savingsBalance`/`savingsAccounts` hanya rekening berstatus 'active'.
--   * `booksOverdue` = belum kembali DAN due_date < hari ini.
--   * `reports7d`/`reportsDaily` memakai `reported_at`.
--
-- Perbedaan zona waktu: klien membentuk bucket tanggal dengan `Date` lokal,
-- SQL memakai `current_date` server. Bila server dan pengguna beda zona,
-- bucket harian bisa bergeser satu hari. Itu sudah menjadi sifat versi klien
-- (yang juga bergantung zona peramban); tidak diperbaiki di sini.

create or replace function public.insights_overview()
returns json
language sql
stable
security invoker
set search_path = public
as $$
with
konstanta as (
  select
    -25::numeric as risk_threshold,
    (current_date - 13) as hari_awal,   -- 14 hari termasuk hari ini
    (current_date - 6) as minggu_awal   -- 7 hari termasuk hari ini
),
siswa as (
  select
    st.id,
    st.class_id,
    st.dorm_id,
    coalesce(st.total_points, 0) as poin,
    nullif(btrim(st.nisn), '') is null as tanpa_nisn,
    nullif(btrim(st.phone), '') is null as tanpa_phone
  from public.students st
  where st.deleted_at is null
    and st.status = 'active'
),
ringkas_siswa as (
  select
    count(*)::int as total,
    count(*) filter (where class_id is null)::int as tanpa_kelas,
    count(*) filter (where poin <= (select risk_threshold from konstanta))::int as berisiko,
    count(*) filter (where tanpa_nisn)::int as tanpa_nisn,
    count(*) filter (where tanpa_phone)::int as tanpa_phone
  from siswa
),
kelas as (
  select c.id, c.name
  from public.classes c
  where c.deleted_at is null
),
poin_kelas as (
  select
    sw.class_id,
    count(*)::int as jumlah,
    sum(sw.poin) as total_poin,
    count(*) filter (where sw.poin <= (select risk_threshold from konstanta))::int as risiko
  from siswa sw
  where sw.class_id is not null
  group by sw.class_id
),
ukuran_kelas as (
  select coalesce(
    json_agg(
      json_build_object(
        'name', k.name,
        'count', coalesce(p.jumlah, 0),
        -- klien: Math.round((sum/count) * 10) / 10
        'avgPoints', case when coalesce(p.jumlah, 0) > 0
                          then round((p.total_poin / p.jumlah) * 10) / 10
                          else 0 end,
        'riskCount', coalesce(p.risiko, 0)
      )
      order by k.name
    ),
    '[]'::json
  ) as items
  from kelas k
  left join poin_kelas p on p.class_id = k.id
),
asrama as (
  select d.id, d.name, coalesce(d.capacity, 0)::int as kapasitas
  from public.dorms d
  where d.deleted_at is null
),
hunian_asrama as (
  select coalesce(
    json_agg(
      json_build_object(
        'name', a.name,
        'occupied', coalesce(h.jumlah, 0),
        'capacity', a.kapasitas
      )
      order by a.name
    ),
    '[]'::json
  ) as items
  from asrama a
  left join (
    select dorm_id, count(*)::int as jumlah
    from siswa
    where dorm_id is not null
    group by dorm_id
  ) h on h.dorm_id = a.id
),
negatif_asrama as (
  select coalesce(
    json_agg(
      json_build_object(
        'name', a.name,
        'negativeStudents', n.jumlah,
        'negativePoints', n.total
      )
      order by n.total asc
    ),
    '[]'::json
  ) as items
  from (
    select sn.dorm_id, count(*)::int as jumlah, sum(sn.poin) as total
    from siswa sn
    where sn.dorm_id is not null
      and sn.poin < 0
    group by sn.dorm_id
  ) n
  join asrama a on a.id = n.dorm_id
),
sebaran_risiko as (
  select json_build_array(
    json_build_object('label', 'Berisiko (≤ -25)', 'value',
      count(*) filter (where poin <= (select risk_threshold from konstanta)), 'color', '#ef4444'),
    json_build_object('label', 'Perlu perhatian', 'value',
      count(*) filter (where poin > (select risk_threshold from konstanta) and poin < 0), 'color', '#f59e0b'),
    json_build_object('label', 'Sehat (≥ 0)', 'value',
      count(*) filter (where poin >= 0), 'color', '#22c55e')
  ) as items
  from siswa
),
hari as (
  select generate_series(
    (select hari_awal from konstanta),
    current_date,
    interval '1 day'
  )::date as tanggal
),
laporan_harian as (
  select coalesce(
    json_agg(
      json_build_object(
        'date', to_char(h.tanggal, 'YYYY-MM-DD'),
        'pelanggaran', coalesce(r.pelanggaran, 0),
        'prestasi', coalesce(r.prestasi, 0)
      )
      order by h.tanggal
    ),
    '[]'::json
  ) as items
  from hari h
  left join (
    select
      reported_at::date as tanggal,
      count(*) filter (where points < 0)::int as pelanggaran,
      count(*) filter (where points >= 0)::int as prestasi
    from public.reports
    where reported_at >= (select hari_awal from konstanta)
    group by reported_at::date
  ) r on r.tanggal = h.tanggal
),
laporan_7h as (
  select count(*)::int as jumlah
  from public.reports
  where reported_at >= (select minggu_awal from konstanta)
),
tahfidz_7h as (
  select count(*)::int as jumlah
  from public.tahfidz_records
  where recorded_at >= (select minggu_awal from konstanta)
),
tabungan as (
  select
    coalesce(sum(coalesce(balance, 0)), 0) as saldo,
    count(*)::int as jumlah
  from public.savings_accounts
  where deleted_at is null
    and status = 'active'
),
buku_terlambat as (
  select count(*)::int as jumlah
  from public.book_loans
  where returned_at is null
    and due_date is not null
    and due_date < current_date
),
suspensi_aktif as (
  select count(*)::int as jumlah
  from public.suspensions
  where status = 'active'
)
select json_build_object(
  'studentTotal', (select total from ringkas_siswa),
  'studentNoClass', (select tanpa_kelas from ringkas_siswa),
  'studentRisk', (select berisiko from ringkas_siswa),
  'studentNoNisn', (select tanpa_nisn from ringkas_siswa),
  'studentNoPhone', (select tanpa_phone from ringkas_siswa),
  'classCount', (select count(*)::int from kelas),
  'classSizes', (select items from ukuran_kelas),
  'dormOccupancy', (select items from hunian_asrama),
  'dormNegative', (select items from negatif_asrama),
  'riskBreakdown', (select items from sebaran_risiko),
  'reportsDaily', (select items from laporan_harian),
  'reports7d', (select jumlah from laporan_7h),
  'tahfidz7d', (select jumlah from tahfidz_7h),
  'savingsBalance', (select saldo from tabungan),
  'savingsAccounts', (select jumlah from tabungan),
  'booksOverdue', (select jumlah from buku_terlambat),
  'suspensionsActive', (select jumlah from suspensi_aktif)
);
$$;

comment on function public.insights_overview() is
  'Perf 0129: snapshot Insights dalam satu baris JSON. security invoker.';

grant execute on function public.insights_overview() to authenticated;

-- ---------------------------------------------------------------
-- Verifikasi (staging):
--   select public.insights_overview();
--
--   -- pembanding:
--   select count(*) from public.students where deleted_at is null and status='active';
--   select count(*) from public.classes where deleted_at is null;
--   select count(*) from public.students
--     where deleted_at is null and status='active' and coalesce(total_points,0) <= -25;
--   select sum(balance) from public.savings_accounts where deleted_at is null and status='active';
-- ---------------------------------------------------------------
