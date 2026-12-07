-- 0082: Pusat Tugas
-- Snapshot tindakan harian dari data nyata + penanda "sembunyikan hari ini".
-- Penerapan: Supabase SQL Editor (jangan `supabase db push`).

create table if not exists public.task_dismissals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  task_key text not null,
  task_date date not null default current_date,
  created_at timestamptz not null default now(),
  unique (user_id, task_key, task_date)
);

create index if not exists task_dismissals_user_date_idx
  on public.task_dismissals (user_id, task_date);

alter table public.task_dismissals enable row level security;

drop policy if exists task_dismissals_select on public.task_dismissals;
create policy task_dismissals_select
  on public.task_dismissals for select
  to authenticated
  using (user_id = auth.uid());

drop policy if exists task_dismissals_insert on public.task_dismissals;
create policy task_dismissals_insert
  on public.task_dismissals for insert
  to authenticated
  with check (user_id = auth.uid());

drop policy if exists task_dismissals_delete on public.task_dismissals;
create policy task_dismissals_delete
  on public.task_dismissals for delete
  to authenticated
  using (user_id = auth.uid());

create or replace function public.task_center()
returns jsonb
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  v_finance boolean := public.has_any_role(array['developer', 'admin', 'manager']::public.app_role[]);
  v_ay uuid;
  v_spp_outstanding numeric := 0;
  v_spp_arrears integer := 0;
  v_ppdb jsonb := '{}'::jsonb;
  v_prev date := (date_trunc('month', current_date) - interval '1 month')::date;
  v_reports_missing integer := 0;
  v_reports_partial integer := 0;
  v_att_missing integer := 0;
  v_absent integer := 0;
  v_library_overdue integer := 0;
  v_library_active integer := 0;
  v_counseling integer := 0;
  v_no_class integer := 0;
  v_no_phone integer := 0;
  v_no_homeroom integer := 0;
  v_active_years integer := 0;
  v_day text := (extract(day from current_date))::int::text;
begin
  if not public.is_staff() then
    raise exception 'Hanya staf yang dapat membaca pusat tugas';
  end if;

  delete from public.task_dismissals where task_date < current_date - 30;

  select id into v_ay
  from public.academic_years
  where is_active and deleted_at is null
  order by start_date desc nulls last
  limit 1;

  select count(*) into v_active_years
  from public.academic_years
  where is_active and deleted_at is null;

  if v_finance then
    select coalesce(sum(o.amount - coalesce(pay.total, 0)), 0),
           count(distinct o.student_id)
      into v_spp_outstanding, v_spp_arrears
      from public.spp_obligations o
      left join (
        select obligation_id, sum(amount) as total
        from public.spp_payments
        group by obligation_id
      ) pay on pay.obligation_id = o.id
     where o.deleted_at is null
       and (v_ay is null or o.academic_year_id = v_ay)
       and o.amount > coalesce(pay.total, 0);

    select coalesce(jsonb_object_agg(stage, cnt), '{}'::jsonb)
      into v_ppdb
      from (
        select stage::text as stage, count(*) as cnt
        from public.admissions
        where deleted_at is null
        group by stage
      ) x;
  end if;

  select count(*) filter (where x.total > 0 and x.done = 0),
         count(*) filter (where x.done > 0 and x.done < x.total)
    into v_reports_missing, v_reports_partial
    from (
      select c.id,
             count(s.id) as total,
             count(m.student_id) as done
        from public.classes c
        join public.students s
          on s.class_id = c.id
         and s.status = 'active'
         and s.deleted_at is null
        left join public.student_monthly_reports m
          on m.student_id = s.id
         and m.month = extract(month from v_prev)
         and m.year = extract(year from v_prev)
       where c.deleted_at is null
       group by c.id
    ) x;

  select count(*) into v_att_missing
  from public.classes c
  where c.deleted_at is null
    and exists (
      select 1 from public.students s
      where s.class_id = c.id and s.status = 'active' and s.deleted_at is null
    )
    and not exists (
      select 1
      from public.student_attendance a
      join public.students s on s.id = a.student_id
      where s.class_id = c.id
        and a.year = extract(year from current_date)
        and a.month = extract(month from current_date)
        and a.days ? v_day
    );

  select count(*) into v_absent
  from public.student_attendance a
  where a.year = extract(year from current_date)
    and a.month = extract(month from current_date)
    and a.days ->> v_day = 'A';

  select count(*) filter (where returned_at is null and due_date is not null and due_date < current_date),
         count(*) filter (where returned_at is null)
    into v_library_overdue, v_library_active
  from public.book_loans;

  select count(*) into v_counseling
  from public.counseling_logs
  where urgency = 'high' and status = 'in_progress';

  select count(*) into v_no_class
  from public.students
  where status = 'active' and deleted_at is null and class_id is null;

  select count(*) into v_no_phone
  from public.students
  where status = 'active' and deleted_at is null and phone is null;

  select count(*) into v_no_homeroom
  from public.classes
  where deleted_at is null and homeroom_teacher_id is null;

  return jsonb_build_object(
    'spp', jsonb_build_object(
      'outstanding', v_spp_outstanding,
      'arrears_count', v_spp_arrears
    ),
    'ppdb', v_ppdb,
    'reports', jsonb_build_object(
      'classes_missing', v_reports_missing,
      'classes_partial', v_reports_partial,
      'month', extract(month from v_prev),
      'year', extract(year from v_prev)
    ),
    'attendance', jsonb_build_object(
      'classes_missing_today', v_att_missing,
      'students_absent_today', v_absent
    ),
    'library', jsonb_build_object(
      'overdue', v_library_overdue,
      'active', v_library_active
    ),
    'counseling', jsonb_build_object('urgent', v_counseling),
    'students', jsonb_build_object(
      'no_class', v_no_class,
      'no_phone', v_no_phone
    ),
    'classes', jsonb_build_object('no_homeroom', v_no_homeroom),
    'academic_years', jsonb_build_object('active_count', v_active_years)
  );
end;
$$;

revoke execute on function public.task_center() from public, anon;
grant execute on function public.task_center() to authenticated;
