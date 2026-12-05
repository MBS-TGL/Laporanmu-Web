-- ============================================================
-- 0098: Lapisan analitik (read model)
--
-- Skema analytics tidak diekspos PostgREST. Klien hanya memanggil
-- RPC public.analytics_overview / public.refresh_analytics yang
-- menegakkan is_staff() dan current_entity_id().
--
-- Matview di-refresh oleh analytics.refresh_all(). Jadwal pg_cron
-- dipasang bila extension tersedia; refresh manual selalu bisa.
-- ============================================================

create schema if not exists analytics;

-- ------------------------------------------------------------
-- 1. Matview
-- ------------------------------------------------------------
drop materialized view if exists analytics.mv_enrollment;
create materialized view analytics.mv_enrollment as
select
  e.entity_id,
  e.academic_year_id,
  coalesce(e.class_id, '00000000-0000-0000-0000-000000000000'::uuid) as class_key,
  coalesce(s.gender::text, '') as gender_key,
  e.status,
  count(*)::bigint as students
from public.student_enrollments e
join public.students s on s.id = e.student_id
where e.deleted_at is null
group by 1, 2, 3, 4, 5;

create unique index if not exists mv_enrollment_uidx
  on analytics.mv_enrollment (entity_id, academic_year_id, class_key, gender_key, status);

drop materialized view if exists analytics.mv_attendance_month;
create materialized view analytics.mv_attendance_month as
select
  a.entity_id,
  a.academic_year_id,
  a.year,
  a.month,
  coalesce(a.class_id, '00000000-0000-0000-0000-000000000000'::uuid) as class_key,
  count(*) filter (where d.value = 'H')::bigint as hadir,
  count(*) filter (where d.value = 'S')::bigint as sakit,
  count(*) filter (where d.value = 'I')::bigint as izin,
  count(*) filter (where d.value = 'A')::bigint as alpa,
  count(*) filter (where d.value = 'P')::bigint as pulang
from public.student_attendance a
left join lateral jsonb_each_text(a.days) d on true
group by 1, 2, 3, 4, 5;

create unique index if not exists mv_attendance_month_uidx
  on analytics.mv_attendance_month (entity_id, academic_year_id, year, month, class_key);

drop materialized view if exists analytics.mv_points_month;
create materialized view analytics.mv_points_month as
select
  r.entity_id,
  r.academic_year_id,
  extract(year from r.reported_at)::int as year,
  extract(month from r.reported_at)::int as month,
  coalesce(sum(r.points) filter (where r.points > 0), 0)::bigint as positive,
  coalesce(abs(sum(r.points) filter (where r.points < 0)), 0)::bigint as negative,
  count(*)::bigint as records
from public.reports r
where r.academic_year_id is not null
group by 1, 2, 3, 4;

create unique index if not exists mv_points_month_uidx
  on analytics.mv_points_month (entity_id, academic_year_id, year, month);

drop materialized view if exists analytics.mv_finance_month;
create materialized view analytics.mv_finance_month as
with billed as (
  select o.entity_id, o.academic_year_id, o.period, sum(o.amount) as amount
    from public.spp_obligations o
   where o.deleted_at is null
   group by 1, 2, 3
), paid as (
  select o.entity_id, o.academic_year_id, o.period, sum(p.amount) as amount
    from public.spp_payments p
    join public.spp_obligations o on o.id = p.obligation_id
   group by 1, 2, 3
)
select
  coalesce(b.entity_id, p.entity_id) as entity_id,
  coalesce(b.academic_year_id, p.academic_year_id) as academic_year_id,
  coalesce(b.period, p.period, '') as period,
  coalesce(b.amount, 0)::numeric as billed,
  coalesce(p.amount, 0)::numeric as paid,
  (coalesce(b.amount, 0) - coalesce(p.amount, 0))::numeric as outstanding
from billed b
full join paid p
  on p.entity_id = b.entity_id
 and p.academic_year_id = b.academic_year_id
 and p.period = b.period;

create unique index if not exists mv_finance_month_uidx
  on analytics.mv_finance_month (entity_id, academic_year_id, period);

drop materialized view if exists analytics.mv_monthly_completion;
create materialized view analytics.mv_monthly_completion as
select
  r.entity_id,
  r.academic_year_id,
  r.year,
  r.month,
  coalesce(r.class_id, '00000000-0000-0000-0000-000000000000'::uuid) as class_key,
  count(*)::bigint as filled,
  count(*) filter (
    where r.character_score is not null
      and r.worship_score is not null
      and r.cleanliness_score is not null
      and r.quran_score is not null
      and r.language_score is not null
  )::bigint as complete
from public.student_monthly_reports r
where r.academic_year_id is not null
group by 1, 2, 3, 4, 5;

create unique index if not exists mv_monthly_completion_uidx
  on analytics.mv_monthly_completion (entity_id, academic_year_id, year, month, class_key);

drop materialized view if exists analytics.mv_semester_completion;
create materialized view analytics.mv_semester_completion as
select
  r.entity_id,
  r.academic_year_id,
  r.report_type,
  r.semester,
  coalesce(r.class_id, '00000000-0000-0000-0000-000000000000'::uuid) as class_key,
  count(*)::bigint as filled,
  count(*) filter (where r.scores <> '{}'::jsonb)::bigint as scored
from public.student_semester_reports r
where r.academic_year_id is not null
group by 1, 2, 3, 4, 5;

create unique index if not exists mv_semester_completion_uidx
  on analytics.mv_semester_completion (entity_id, academic_year_id, report_type, semester, class_key);

-- ------------------------------------------------------------
-- 2. State refresh + fungsi refresh
-- ------------------------------------------------------------
create table if not exists analytics.refresh_state (
  id boolean primary key default true check (id),
  refreshed_at timestamptz not null default now()
);
insert into analytics.refresh_state (id) values (true) on conflict (id) do nothing;

create or replace function analytics.refresh_all()
returns void
language plpgsql
security definer
set search_path = public, analytics
as $$
begin
  refresh materialized view analytics.mv_enrollment;
  refresh materialized view analytics.mv_attendance_month;
  refresh materialized view analytics.mv_points_month;
  refresh materialized view analytics.mv_finance_month;
  refresh materialized view analytics.mv_monthly_completion;
  refresh materialized view analytics.mv_semester_completion;
  update analytics.refresh_state set refreshed_at = now() where id;
end;
$$;

create or replace function public.refresh_analytics()
returns timestamptz
language plpgsql
security definer
set search_path = public, analytics
as $$
declare
  v_at timestamptz;
begin
  if not public.has_any_role(array['developer', 'admin']::public.app_role[]) then
    raise exception 'Hanya developer atau admin yang dapat menyegarkan analitik';
  end if;
  perform analytics.refresh_all();
  select refreshed_at into v_at from analytics.refresh_state where id;
  return v_at;
end;
$$;

-- ------------------------------------------------------------
-- 3. RPC overview
-- ------------------------------------------------------------
create or replace function public.analytics_overview(p_academic_year_id uuid default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, analytics
as $$
declare
  v_entity uuid;
  v_year uuid;
  v_refreshed timestamptz;
begin
  if not public.is_staff() then
    raise exception 'Tidak berwenang membaca analitik';
  end if;

  v_entity := public.current_entity_id();
  v_year := coalesce(
    p_academic_year_id,
    (
      select id from public.academic_years
       where deleted_at is null and is_active and entity_id = v_entity
       order by start_date desc nulls last
       limit 1
    )
  );

  select refreshed_at into v_refreshed from analytics.refresh_state where id;

  if v_year is null then
    return jsonb_build_object(
      'entity_id', v_entity,
      'academic_year_id', null,
      'refreshed_at', v_refreshed
    );
  end if;

  return jsonb_build_object(
    'entity_id', v_entity,
    'academic_year_id', v_year,
    'refreshed_at', v_refreshed,
    'enrollment', jsonb_build_object(
      'total', coalesce((
        select sum(students) from analytics.mv_enrollment
         where entity_id = v_entity and academic_year_id = v_year
      ), 0),
      'by_status', coalesce((
        select jsonb_object_agg(status, total)
        from (
          select status, sum(students) as total
            from analytics.mv_enrollment
           where entity_id = v_entity and academic_year_id = v_year
           group by status
        ) s
      ), '{}'::jsonb)
    ),
    'attendance', coalesce((
      select jsonb_agg(to_jsonb(t) order by t.year, t.month)
      from (
        select year, month,
               sum(hadir)::bigint as hadir,
               sum(sakit)::bigint as sakit,
               sum(izin)::bigint as izin,
               sum(alpa)::bigint as alpa,
               sum(pulang)::bigint as pulang
          from analytics.mv_attendance_month
         where entity_id = v_entity and academic_year_id = v_year
         group by year, month
      ) t
    ), '[]'::jsonb),
    'points', coalesce((
      select jsonb_agg(to_jsonb(t) order by t.year, t.month)
      from (
        select year, month,
               sum(positive)::bigint as positive,
               sum(negative)::bigint as negative
          from analytics.mv_points_month
         where entity_id = v_entity and academic_year_id = v_year
         group by year, month
      ) t
    ), '[]'::jsonb),
    'finance', jsonb_build_object(
      'billed', coalesce((
        select sum(billed) from analytics.mv_finance_month
         where entity_id = v_entity and academic_year_id = v_year
      ), 0),
      'paid', coalesce((
        select sum(paid) from analytics.mv_finance_month
         where entity_id = v_entity and academic_year_id = v_year
      ), 0),
      'outstanding', coalesce((
        select sum(outstanding) from analytics.mv_finance_month
         where entity_id = v_entity and academic_year_id = v_year
      ), 0)
    ),
    'reports', coalesce((
      select jsonb_agg(to_jsonb(t) order by t.class_name)
      from (
        select c.id as class_id, c.name as class_name,
               sum(mc.filled)::bigint as filled,
               sum(mc.complete)::bigint as complete
          from analytics.mv_monthly_completion mc
          join public.classes c on c.id = mc.class_key and c.deleted_at is null
         where mc.entity_id = v_entity and mc.academic_year_id = v_year
         group by c.id, c.name
      ) t
    ), '[]'::jsonb)
  );
end;
$$;

revoke execute on function public.analytics_overview(uuid) from public, anon, authenticated;
grant execute on function public.analytics_overview(uuid) to authenticated;
revoke execute on function public.refresh_analytics() from public, anon, authenticated;
grant execute on function public.refresh_analytics() to authenticated;

-- ------------------------------------------------------------
-- 4. Isi awal + jadwal bila pg_cron tersedia
-- ------------------------------------------------------------
select analytics.refresh_all();

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    begin
      execute 'select cron.unschedule(''refresh-analytics'')';
    exception when others then
      null;
    end;
    execute 'select cron.schedule(''refresh-analytics'', ''0 18 * * *'', ''select analytics.refresh_all()'')';
  end if;
end $$;
