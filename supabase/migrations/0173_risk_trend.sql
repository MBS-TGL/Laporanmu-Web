-- ============================================================
-- 0173: Tren sinyal risiko harian untuk tab Analitik Risiko
-- ============================================================
-- Aditif: hanya membuat fungsi. Tidak mengubah tabel mana pun.
-- Sumber sinyal sama dengan student_warnings (0084): poin pelanggaran,
-- alpa pada absensi harian, dan kunjungan kesehatan. Ambang keputusan
-- tetap milik student_warnings; fungsi ini hanya menghitung kejadian
-- per hari untuk grafik tren.
--
-- Penerapan: Supabase SQL Editor. Idempoten (create or replace).
-- ============================================================

begin;

create or replace function public.risk_trend(
  p_days integer default 30,
  p_class_ids uuid[] default null
)
returns table (
  day date,
  violations integer,
  absences integer,
  health_visits integer,
  total integer
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_days integer := greatest(least(coalesce(p_days, 30), 90), 7);
  v_from date := current_date - (v_days - 1);
begin
  if not public.is_staff() then
    raise exception 'Hanya staf yang dapat membaca analitik risiko';
  end if;

  return query
  with dates as (
    select generate_series(v_from, current_date, interval '1 day')::date as day
  ),
  base as (
    select s.id
    from public.students s
    where s.status = 'active'
      and s.deleted_at is null
      and (s.entity_id is null or s.entity_id = public.current_entity_id())
      and (p_class_ids is null or s.class_id = any(p_class_ids))
  ),
  viol as (
    select r.reported_at::date as day, count(*)::int as c
    from public.reports r
    join base b on b.id = r.student_id
    where r.points < 0
      and r.reported_at::date between v_from and current_date
    group by 1
  ),
  -- Tanggal dihitung dari awal bulan + (hari-1) lewat CASE (safe cast),
  -- lalu dicek agar hari 31 pada bulan 30 hari tidak bergeser ke bulan depan.
  abs as (
    select d.day_date as day, count(*)::int as c
    from public.student_attendance a
    join base b on b.id = a.student_id
    cross join lateral jsonb_each_text(a.days) as e(day_key, status)
    cross join lateral (
      select
        safe_day,
        (date_trunc('month', make_date(a.year::int, a.month::int, 1))
          + (safe_day - 1) * interval '1 day')::date as day_date
      from (
        select case when e.day_key ~ '^[0-9]{1,2}$' then (e.day_key)::int end as safe_day
      ) c
      where safe_day is not null
    ) d
    where e.status = 'A'
      and d.day_date between v_from and current_date
      and extract(day from d.day_date)::int = d.safe_day
    group by 1
  ),
  hlt as (
    select h.date as day, count(*)::int as c
    from public.health_logs h
    join base b on b.id = h.student_id
    where h.date between v_from and current_date
    group by 1
  )
  select
    dt.day,
    coalesce(v.c, 0)::int as violations,
    coalesce(a.c, 0)::int as absences,
    coalesce(h.c, 0)::int as health_visits,
    (coalesce(v.c, 0) + coalesce(a.c, 0) + coalesce(h.c, 0))::int as total
  from dates dt
  left join viol v on v.day = dt.day
  left join abs a on a.day = dt.day
  left join hlt h on h.day = dt.day
  order by dt.day;
end;
$$;

revoke execute on function public.risk_trend(int, uuid[]) from public, anon;
grant execute on function public.risk_trend(int, uuid[]) to authenticated;

notify pgrst, 'reload schema';

commit;
