-- 0171_perf_dashboard_trend.sql
-- Satu RPC untuk tren poin 30 hari alih-alih menarik hingga 2.000 baris
-- `reports` lalu mengagregasi di browser (berat di perangkat kelas bawah).
--
-- Keamanan: `security invoker` → RLS SELECT `reports` tetap berlaku.
-- Zona waktu diterima sebagai parameter agar batas hari sama dengan tampilan
-- klien (Asia/Jakarta; Indonesia tanpa DST).
--
-- Fallback: klien tetap memakai query lama bila fungsi ini belum ada.

create or replace function public.dashboard_trend(
  p_days integer default 30,
  p_tz text default 'Asia/Jakarta'
)
returns table (
  day date,
  violations integer,
  achievements integer
)
language sql
security invoker
stable
set search_path = public
as $$
  with params as (
    select
      least(greatest(coalesce(p_days, 30), 1), 365) as days,
      coalesce(nullif(btrim(p_tz), ''), 'Asia/Jakarta') as tz
  ),
  span as (
    select
      ((now() at time zone p.tz)::date - (p.days - 1)) as start_day,
      (now() at time zone p.tz)::date as end_day,
      p.tz
    from params p
  ),
  days as (
    select generate_series(s.start_day, s.end_day, interval '1 day')::date as day
    from span s
  ),
  agg as (
    select
      (r.reported_at at time zone s.tz)::date as day,
      count(*) filter (where r.points < 0)::int as violations,
      count(*) filter (where r.points >= 0)::int as achievements
    from public.reports r
    cross join span s
    -- Batas memakai timestamp mentah agar index `reports(reported_at)` terpakai.
    where r.reported_at >= (s.start_day::timestamp at time zone s.tz)
      and r.reported_at < ((s.end_day + 1)::timestamp at time zone s.tz)
    group by 1
  )
  select
    d.day,
    coalesce(a.violations, 0)::int as violations,
    coalesce(a.achievements, 0)::int as achievements
  from days d
  left join agg a on a.day = d.day
  order by d.day;
$$;

grant execute on function public.dashboard_trend(integer, text) to authenticated;
