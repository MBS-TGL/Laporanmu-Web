-- ============================================================
-- 0151: Jurnal Kegiatan Kokurikuler
--
-- Satu kegiatan punya banyak sub kelas (junction) dan banyak sub
-- dimensi penilaian (junction). Kegiatan bersifat per semester dan
-- tahun ajaran, tanpa menyentuh tabel nilai yang sudah ada.
--
-- Idempoten: create table if not exists, index if not exists,
-- policy drop+create.
-- ============================================================

begin;

create table if not exists public.cocurricular_activities (
  id               uuid primary key default gen_random_uuid(),
  entity_id        uuid references public.entities (id) on delete cascade,
  academic_year_id uuid not null references public.academic_years (id) on delete cascade,
  semester         public.semester_type not null,
  title            text not null,
  description      text not null default '',
  activity_date    date not null default current_date,
  supervisor_id    uuid references public.employees (id) on delete set null,
  is_active        boolean not null default true,
  deleted_at       timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create index if not exists cocurricular_activities_year_idx
  on public.cocurricular_activities (academic_year_id, activity_date)
  where deleted_at is null;
create index if not exists cocurricular_activities_entity_idx
  on public.cocurricular_activities (entity_id)
  where deleted_at is null;

drop trigger if exists trg_cocurricular_activities_updated_at on public.cocurricular_activities;
create trigger trg_cocurricular_activities_updated_at
  before update on public.cocurricular_activities
  for each row execute function public.set_updated_at();

drop trigger if exists trg_cocurricular_activities_year on public.cocurricular_activities;
create trigger trg_cocurricular_activities_year
  before insert or update or delete on public.cocurricular_activities
  for each row execute function public.guard_year('activity_date');

drop trigger if exists trg_cocurricular_activities_entity on public.cocurricular_activities;
create trigger trg_cocurricular_activities_entity
  before insert on public.cocurricular_activities
  for each row execute function public.set_entity_default();

create table if not exists public.cocurricular_activity_classes (
  activity_id uuid not null references public.cocurricular_activities (id) on delete cascade,
  class_id    uuid not null references public.classes (id) on delete cascade,
  primary key (activity_id, class_id)
);

create index if not exists cocurricular_activity_classes_class_idx
  on public.cocurricular_activity_classes (class_id);

create table if not exists public.cocurricular_activity_sub_dims (
  activity_id uuid not null references public.cocurricular_activities (id) on delete cascade,
  sub_dim_id  uuid not null references public.cocurricular_sub_dims (id) on delete cascade,
  primary key (activity_id, sub_dim_id)
);

create index if not exists cocurricular_activity_sub_dims_sub_idx
  on public.cocurricular_activity_sub_dims (sub_dim_id);

-- ------------------------------------------------------------
-- RLS
-- ------------------------------------------------------------
alter table public.cocurricular_activities enable row level security;
alter table public.cocurricular_activity_classes enable row level security;
alter table public.cocurricular_activity_sub_dims enable row level security;

drop policy if exists cocurricular_activities_select on public.cocurricular_activities;
create policy cocurricular_activities_select on public.cocurricular_activities
  for select to authenticated
  using (public.is_staff() and (entity_id is null or entity_id = public.current_entity_id()));

drop policy if exists cocurricular_activities_insert on public.cocurricular_activities;
create policy cocurricular_activities_insert on public.cocurricular_activities
  for insert to authenticated with check (public.is_staff_writer());

drop policy if exists cocurricular_activities_update on public.cocurricular_activities;
create policy cocurricular_activities_update on public.cocurricular_activities
  for update to authenticated
  using (public.is_staff_writer()) with check (public.is_staff_writer());

drop policy if exists cocurricular_activities_delete on public.cocurricular_activities;
create policy cocurricular_activities_delete on public.cocurricular_activities
  for delete to authenticated using (public.is_staff_deleter());

drop policy if exists entity_scope on public.cocurricular_activities;
create policy entity_scope on public.cocurricular_activities
  as restrictive for all to authenticated
  using (entity_id = public.current_entity_id())
  with check (entity_id = public.current_entity_id());

drop policy if exists rbac_insert_cocurricular_activities on public.cocurricular_activities;
create policy rbac_insert_cocurricular_activities on public.cocurricular_activities
  as restrictive for insert to authenticated
  with check (public.has_permission('documents:create'));

drop policy if exists rbac_update_cocurricular_activities on public.cocurricular_activities;
create policy rbac_update_cocurricular_activities on public.cocurricular_activities
  as restrictive for update to authenticated
  using (public.has_permission('documents:update'))
  with check (public.has_permission('documents:update'));

drop policy if exists rbac_delete_cocurricular_activities on public.cocurricular_activities;
create policy rbac_delete_cocurricular_activities on public.cocurricular_activities
  as restrictive for delete to authenticated
  using (public.has_permission('documents:delete'));

-- Junction: izin mengikuti tabel induk, termasuk entity scope.
do $$
declare
  v_table text;
begin
  foreach v_table in array array['cocurricular_activity_classes', 'cocurricular_activity_sub_dims']
  loop
    execute format('drop policy if exists %I on public.%I', v_table || '_select', v_table);
    execute format('drop policy if exists %I on public.%I', v_table || '_insert', v_table);
    execute format('drop policy if exists %I on public.%I', v_table || '_delete', v_table);
    execute format('drop policy if exists entity_scope on public.%I', v_table);
    execute format('drop policy if exists %I on public.%I', 'rbac_insert_' || v_table, v_table);
    execute format('drop policy if exists %I on public.%I', 'rbac_delete_' || v_table, v_table);

    execute format(
      'create policy %I on public.%I for select to authenticated using (public.is_staff())',
      v_table || '_select', v_table
    );
    execute format(
      'create policy %I on public.%I for insert to authenticated with check (public.is_staff_writer())',
      v_table || '_insert', v_table
    );
    execute format(
      'create policy %I on public.%I for delete to authenticated using (public.is_staff_deleter())',
      v_table || '_delete', v_table
    );
    execute format(
      'create policy entity_scope on public.%I as restrictive for all to authenticated using (exists (select 1 from public.cocurricular_activities a where a.id = activity_id and a.entity_id = public.current_entity_id())) with check (exists (select 1 from public.cocurricular_activities a where a.id = activity_id and a.entity_id = public.current_entity_id()))',
      v_table
    );
    execute format(
      'create policy %I on public.%I as restrictive for insert to authenticated with check (public.has_permission(%L))',
      'rbac_insert_' || v_table, v_table, 'documents:create'
    );
    execute format(
      'create policy %I on public.%I as restrictive for delete to authenticated using (public.has_permission(%L))',
      'rbac_delete_' || v_table, v_table, 'documents:delete'
    );
  end loop;
end $$;

commit;
