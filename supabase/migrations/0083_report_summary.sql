-- 0083: Rekap periodik per kelas untuk halaman Laporan
-- Satu RPC agregat agar klien tidak menarik ribuan baris absensi/nilai.
-- Penerapan: Supabase SQL Editor (jangan `supabase db push`).
--
-- Versi 3 (2026-12-01): perbaikan tanggal absensi. Versi pertama bisa gagal
-- "date out of range" karena make_date(year, month, 31) pada bulan 30 hari;
-- versi 2 masih bisa gagal "invalid input syntax for type integer" karena cast
-- di dalam subquery LATERAL tidak dijamin dievaluasi setelah filter regex.
-- Fungsi ini `create or replace`, jadi jalankan ulang seluruh file untuk upgrade.
--
-- Aturan kelas pada rekap (disengaja, jangan "diperbaiki" tanpa migrasi data):
--   * Absensi  -> student_attendance.class_id (kelas saat absensi dicatat)
--   * Modul lain (poin, SPP, tahfidz, rapor) -> students.class_id saat ini,
--     karena tidak ada kolom kelas historis di tabelnya. Setelah kenaikan kelas,
--     angka periode lama ikut pindah kelas. Bila perlu historis, tambah kolom
--     class_id pada tiap tabel lalu ubah CTE terkait.

create or replace function public.class_report_summary(
  p_from date,
  p_to date,
  p_class_ids uuid[] default null
)
returns table (
  class_id uuid,
  class_name text,
  student_count integer,
  hadir integer,
  sakit integer,
  izin integer,
  alpa integer,
  pulang integer,
  points_net integer,
  spp_billed numeric,
  spp_paid numeric,
  spp_outstanding numeric,
  tahfidz_entries integer,
  reports_done integer,
  reports_expected integer
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_months integer;
begin
  if not public.has_any_role(array['developer', 'admin', 'manager']::public.app_role[]) then
    raise exception 'Hanya developer, admin, atau manager yang dapat melihat laporan';
  end if;

  if p_from is null or p_to is null or p_to < p_from then
    raise exception 'Rentang tanggal tidak valid';
  end if;

  if p_to - p_from > 366 then
    raise exception 'Rentang laporan maksimal satu tahun';
  end if;

  v_months := (extract(year from p_to)::int - extract(year from p_from)::int) * 12
            + (extract(month from p_to)::int - extract(month from p_from)::int)
            + 1;

  return query
  with base as (
    select c.id, c.name, count(s.id)::int as student_count
    from public.classes c
    join public.students s
      on s.class_id = c.id
     and s.status = 'active'
     and s.deleted_at is null
    where c.deleted_at is null
      and (p_class_ids is null or c.id = any(p_class_ids))
    group by c.id, c.name
  ),
  -- Tanggal dihitung dari awal bulan + (hari - 1), bukan make_date(year, month, day):
  -- make_date melempar "date out of range" untuk kunci seperti 31 di bulan 30 hari.
  -- Cast ke int WAJIB lewat CASE: planner tidak menjamin WHERE subquery dievaluasi
  -- sebelum SELECT list, sehingga kunci non-angka bisa sampai ke cast dan gagal
  -- "invalid input syntax for type integer". CASE dijamin short-circuit.
  -- Filter extract(day) = safe_day membuang hari yang meluber ke bulan berikutnya.
  -- Absensi memakai a.class_id (kelas saat dicatat) agar rekap lama tetap benar.
  att as (
    select a.class_id,
           count(*) filter (where e.status = 'H')::int as hadir,
           count(*) filter (where e.status = 'S')::int as sakit,
           count(*) filter (where e.status = 'I')::int as izin,
           count(*) filter (where e.status = 'A')::int as alpa,
           count(*) filter (where e.status = 'P')::int as pulang
    from public.student_attendance a
    cross join lateral jsonb_each_text(a.days) as e(day_key, status)
    cross join lateral (
      select
        safe_day,
        (date_trunc('month', make_date(a.year::int, a.month::int, 1))
          + (safe_day - 1) * interval '1 day')::date as day_date
      from (
        select case
                 when e.day_key ~ '^[0-9]{1,2}$' then (e.day_key)::int
               end as safe_day
      ) c
      where safe_day is not null
    ) d
    where d.day_date between p_from and p_to
      and extract(day from d.day_date)::int = d.safe_day
      and a.class_id is not null
    group by a.class_id
  ),
  pts as (
    select s.class_id, coalesce(sum(r.points), 0)::int as points_net
    from public.reports r
    join public.students s
      on s.id = r.student_id
     and s.deleted_at is null
    where r.reported_at::date between p_from and p_to
    group by s.class_id
  ),
  spp as (
    select s.class_id,
           coalesce(sum(o.amount), 0) as billed,
           coalesce(sum(pay.total), 0) as paid
    from public.spp_obligations o
    join public.students s
      on s.id = o.student_id
     and s.deleted_at is null
    left join (
      select obligation_id, sum(amount) as total
      from public.spp_payments
      group by obligation_id
    ) pay on pay.obligation_id = o.id
    where o.deleted_at is null
      and coalesce(o.due_date, o.created_at::date) between p_from and p_to
    group by s.class_id
  ),
  tah as (
    select s.class_id, count(*)::int as cnt
    from public.tahfidz_records t
    join public.students s
      on s.id = t.student_id
     and s.deleted_at is null
    where t.deleted_at is null
      and t.recorded_at between p_from and p_to
    group by s.class_id
  ),
  rep as (
    select s.class_id, count(*)::int as done
    from public.student_monthly_reports m
    join public.students s
      on s.id = m.student_id
     and s.deleted_at is null
    where make_date(m.year::int, m.month::int, 1)
          between date_trunc('month', p_from)::date and date_trunc('month', p_to)::date
    group by s.class_id
  )
  select b.id,
         b.name,
         b.student_count,
         coalesce(att.hadir, 0),
         coalesce(att.sakit, 0),
         coalesce(att.izin, 0),
         coalesce(att.alpa, 0),
         coalesce(att.pulang, 0),
         coalesce(pts.points_net, 0),
         coalesce(spp.billed, 0),
         coalesce(spp.paid, 0),
         greatest(coalesce(spp.billed, 0) - coalesce(spp.paid, 0), 0),
         coalesce(tah.cnt, 0),
         coalesce(rep.done, 0),
         (b.student_count * v_months)::int
  from base b
  left join att on att.class_id = b.id
  left join pts on pts.class_id = b.id
  left join spp on spp.class_id = b.id
  left join tah on tah.class_id = b.id
  left join rep on rep.class_id = b.id
  order by b.name;
end;
$$;

revoke execute on function public.class_report_summary(date, date, uuid[]) from public, anon;
grant execute on function public.class_report_summary(date, date, uuid[]) to authenticated;
