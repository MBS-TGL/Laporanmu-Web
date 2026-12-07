-- ============================================================
-- 0113: Program Kelas Khusus / ICP (opsional)
--
-- Modul mati default (`module.icp` = false). Sekolah yang membutuhkan
-- program khusus (ICP, kelas bilingual, dan sejenisnya) menyalakannya.
--
--   * programs            : master program per entity
--   * classes.program_id  : program yang dipasang ke kelas
--
-- RLS entity_scope. Idempoten. Penomoran 0113.
-- ============================================================

create table if not exists public.programs (
  id          uuid primary key default gen_random_uuid(),
  entity_id   uuid references public.entities (id) on delete cascade,
  name        text not null,
  code        text,
  level       text,
  description text,
  is_active   boolean not null default true,
  deleted_at  timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create unique index if not exists programs_active_unique
  on public.programs (entity_id, lower(name))
  where deleted_at is null;

drop trigger if exists trg_programs_updated_at on public.programs;
create trigger trg_programs_updated_at
  before update on public.programs
  for each row execute function public.set_updated_at();

drop trigger if exists trg_programs_entity on public.programs;
create trigger trg_programs_entity
  before insert on public.programs
  for each row execute function public.set_entity_default();

alter table public.programs enable row level security;

drop policy if exists programs_select on public.programs;
create policy programs_select on public.programs
  for select to authenticated using (public.is_staff());

drop policy if exists programs_write on public.programs;
create policy programs_write on public.programs
  for all to authenticated
  using (public.is_staff_writer()) with check (public.is_staff_writer());

drop policy if exists entity_scope on public.programs;
create policy entity_scope on public.programs
  as restrictive for all to authenticated
  using (entity_id = public.current_entity_id())
  with check (entity_id = public.current_entity_id());

alter table public.classes
  add column if not exists program_id uuid references public.programs (id) on delete set null;

create index if not exists classes_program_idx
  on public.classes (program_id)
  where deleted_at is null;

insert into public.feature_flags (key, label, category, description, enabled, sort_order) values
  ('module.icp', 'Program Kelas Khusus (ICP)', 'module',
   'Program kelas khusus opsional: master program dan pemetaan ke kelas', false, 60)
on conflict (key) do nothing;
