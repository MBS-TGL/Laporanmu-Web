-- ============================================================
-- 0127 ROLLBACK: employees -> teachers
-- ============================================================
-- Urutan kebalikan dari 0127_rename_teachers_to_employees.sql.
-- Dipakai hanya bila rename menyebabkan masalah di dev.
-- ============================================================

begin;

-- 1. Izin kembali ke teachers:*
update public.role_permissions
   set permission = replace(permission, 'employees:', 'teachers:')
 where permission like 'employees:%';

do $$
begin
  if exists (
    select 1 from information_schema.columns
     where table_schema = 'public'
       and table_name = 'role_overrides'
       and column_name = 'permissions'
  ) then
    update public.role_overrides
       set permissions = (
         select coalesce(array_agg(replace(p, 'employees:', 'teachers:')), '{}')
           from unnest(permissions) p
       )
     where exists (select 1 from unnest(permissions) p where p like 'employees:%');
  end if;
end $$;

-- 2. Policy baru dilepas (nama lama dibuat ulang di langkah 8)
drop policy if exists "employees_select" on public.employees;
drop policy if exists "employees_insert" on public.employees;
drop policy if exists "employees_update" on public.employees;
drop policy if exists "employees_delete" on public.employees;
drop policy if exists "rbac_insert_employees" on public.employees;
drop policy if exists "rbac_update_employees" on public.employees;
drop policy if exists "rbac_delete_employees" on public.employees;
drop policy if exists "rbac_insert_employee_attendance" on public.employee_attendance;
drop policy if exists "rbac_update_employee_attendance" on public.employee_attendance;
drop policy if exists "rbac_delete_employee_attendance" on public.employee_attendance;

-- 3. Kolom balik
alter table public.classes            rename column homeroom_employee_id to homeroom_teacher_id;
alter table public.class_subjects     rename column employee_id to teacher_id;
alter table public.schedules          rename column employee_id to teacher_id;
alter table public.substitution_logs  rename column original_employee_id to original_teacher_id;
alter table public.substitution_logs  rename column substitute_employee_id to substitute_teacher_id;
alter table public.tahfidz_records    rename column employee_id to teacher_id;
alter table public.tahfidz_records    rename column verified_by_employee to verified_by;
alter table public.position_assignments rename column employee_id to teacher_id;
alter table public.halaqah_assessments rename column employee_id to teacher_id;
alter table public.attendance_events  rename column employee_id to teacher_id;
alter table public.extracurriculars   rename column coach_employee_id to coach_id;
alter table public.employee_attendance rename column employee_id to teacher_id;

-- 4. Tabel & enum
alter table public.employee_attendance rename to teacher_attendance;
alter table public.employees rename to teachers;
alter type public.employee_status rename to teacher_status;

-- 5. Index
alter index public.employees_nbm_active_unique rename to teachers_nbm_active_unique;
alter index public.employees_name_active_idx    rename to teachers_name_active_idx;
alter index public.employees_status_active_idx  rename to teachers_status_active_idx;

do $$ begin
  if exists (select 1 from pg_class where relname = 'employees_type_idx') then
    alter index public.employees_type_idx rename to teachers_type_idx;
  end if;
  if exists (select 1 from pg_class where relname = 'employees_pinned_idx') then
    alter index public.employees_pinned_idx rename to teachers_pinned_idx;
  end if;
  if exists (select 1 from pg_class where relname = 'employees_entity_idx') then
    alter index public.employees_entity_idx rename to teachers_entity_idx;
  end if;
  if exists (select 1 from pg_class where relname = 'employees_category_idx') then
    alter index public.employees_category_idx rename to teachers_category_idx;
  end if;
  if exists (select 1 from pg_class where relname = 'employees_rfid_idx') then
    alter index public.employees_rfid_idx rename to teachers_rfid_idx;
  end if;
  if exists (select 1 from pg_class where relname = 'employees_rfid_entity_unique') then
    alter index public.employees_rfid_entity_unique rename to teachers_rfid_entity_unique;
  end if;
  if exists (select 1 from pg_class where relname = 'employees_name_trgm_idx') then
    alter index public.employees_name_trgm_idx rename to teachers_name_trgm_idx;
  end if;
  if exists (select 1 from pg_class where relname = 'employees_nbm_trgm_idx') then
    alter index public.employees_nbm_trgm_idx rename to teachers_nbm_trgm_idx;
  end if;
  if exists (select 1 from pg_class where relname = 'employees_subject_trgm_idx') then
    alter index public.employees_subject_trgm_idx rename to teachers_subject_trgm_idx;
  end if;
  if exists (select 1 from pg_class where relname = 'schedules_employee_active_idx') then
    alter index public.schedules_employee_active_idx rename to schedules_teacher_active_idx;
  end if;
  if exists (select 1 from pg_class where relname = 'class_subjects_employee_idx') then
    alter index public.class_subjects_employee_idx rename to class_subjects_teacher_idx;
  end if;
  if exists (select 1 from pg_class where relname = 'position_assignments_employee_idx') then
    alter index public.position_assignments_employee_idx rename to position_assignments_teacher_idx;
  end if;
end $$;

do $$ begin
  if exists (select 1 from pg_constraint where conname = 'employee_attendance_unique') then
    alter table public.teacher_attendance
      rename constraint employee_attendance_unique to teacher_attendance_unique;
  end if;
  if exists (select 1 from pg_constraint where conname = 'attendance_event_subject_check') then
    alter table public.attendance_events drop constraint attendance_event_subject_check;
    alter table public.attendance_events
      add constraint attendance_event_subject_check
      check (student_id is not null or teacher_id is not null);
  end if;
end $$;

-- 6. Trigger
do $$ begin
  if exists (select 1 from pg_trigger where tgname = 'trg_employees_updated_at') then
    alter trigger trg_employees_updated_at on public.teachers rename to trg_teachers_updated_at;
  end if;
  if exists (select 1 from pg_trigger where tgname = 'trg_employees_entity') then
    alter trigger trg_employees_entity on public.teachers rename to trg_teachers_entity;
  end if;
  if exists (select 1 from pg_trigger where tgname = 'trg_employee_attendance_updated_at') then
    alter trigger trg_employee_attendance_updated_at on public.teacher_attendance
      rename to trg_teacher_attendance_updated_at;
  end if;
  if exists (select 1 from pg_trigger where tgname = 'trg_employee_attendance_year') then
    alter trigger trg_employee_attendance_year on public.teacher_attendance
      rename to trg_teacher_attendance_year;
  end if;
end $$;

-- 7. Fungsi kembali menyebut tabel/kolom lama
create or replace function public.resolve_signer(p_position_key text, p_entity_id uuid default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_year uuid;
  v_row record;
begin
  select id into v_year from public.academic_years
   where is_active and deleted_at is null order by created_at desc limit 1;
  if v_year is null then
    return jsonb_build_object('found', false, 'reason', 'Tahun ajaran belum ditetapkan');
  end if;

  select sp.key, sp.label, sp.label_ar,
         t.id as teacher_id, t.name as teacher_name, t.nbm as teacher_nbm,
         pa.decree_no, pa.started_at
    into v_row
    from public.position_assignments pa
    join public.staff_positions sp on sp.id = pa.position_id
    join public.teachers t on t.id = pa.teacher_id
   where sp.key = p_position_key
     and pa.academic_year_id = v_year
     and pa.is_primary
     and pa.deleted_at is null
     and sp.deleted_at is null
     and t.deleted_at is null
     and (pa.entity_id is null or pa.entity_id = public.current_entity_id())
   order by (pa.entity_id is not null) desc, pa.created_at
   limit 1;

  if not found then
    return jsonb_build_object('found', false,
      'reason', format('Jabatan %s belum ditetapkan untuk tahun ajaran ini', p_position_key));
  end if;

  return jsonb_build_object(
    'found', true, 'teacher_id', v_row.teacher_id, 'name', v_row.teacher_name,
    'nbm', v_row.teacher_nbm, 'title_id', v_row.label, 'title_ar', v_row.label_ar,
    'decree_no', v_row.decree_no, 'started_at', v_row.started_at,
    'academic_year_id', v_year
  );
end;
$$;

create or replace function public.is_homeroom_teacher(p_class_id uuid)
returns boolean language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.classes c
      join public.teachers t on t.id = c.homeroom_teacher_id
     where c.id = p_class_id and t.profile_id = auth.uid() and c.deleted_at is null
  );
$$;

create or replace function public.is_class_subject_teacher(p_class_id uuid, p_subject_id uuid)
returns boolean language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.class_subjects cs
      join public.teachers t on t.id = cs.teacher_id
     where cs.class_id = p_class_id and cs.subject_id = p_subject_id
       and t.profile_id = auth.uid() and cs.deleted_at is null
  );
$$;

-- 8. Policy lama
create policy "teachers_select" on public.teachers for select using (public.is_staff());
create policy "teachers_insert" on public.teachers for insert with check (public.is_staff());
create policy "teachers_update" on public.teachers for update using (public.is_staff());
create policy "teachers_delete" on public.teachers for delete using (public.is_staff());

notify pgrst, 'reload schema';

commit;
