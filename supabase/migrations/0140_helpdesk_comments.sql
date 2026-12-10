-- ============================================================
-- 0140: komentar helpdesk
--
-- Tiket sekarang punya utas balasan. Penugasan memakai kolom
-- `helpdesk_tickets.assigned_to` yang sudah ada (tanpa perubahan skema).
-- ============================================================

begin;

create table if not exists public.helpdesk_comments (
  id         uuid primary key default gen_random_uuid(),
  entity_id  uuid references public.entities (id) on delete cascade,
  ticket_id  uuid not null references public.helpdesk_tickets (id) on delete cascade,
  author_id  uuid references public.profiles (id) on delete set null,
  body       text not null,
  deleted_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists helpdesk_comments_ticket_idx
  on public.helpdesk_comments (ticket_id, created_at);

drop trigger if exists trg_helpdesk_comments_entity on public.helpdesk_comments;
create trigger trg_helpdesk_comments_entity
  before insert on public.helpdesk_comments
  for each row execute function public.set_entity_default();

alter table public.helpdesk_comments enable row level security;

drop policy if exists helpdesk_comments_select on public.helpdesk_comments;
drop policy if exists helpdesk_comments_insert on public.helpdesk_comments;
drop policy if exists helpdesk_comments_update on public.helpdesk_comments;
drop policy if exists entity_scope on public.helpdesk_comments;
drop policy if exists rbac_insert_helpdesk_comments on public.helpdesk_comments;
drop policy if exists rbac_update_helpdesk_comments on public.helpdesk_comments;

create policy helpdesk_comments_select on public.helpdesk_comments
  for select to authenticated
  using (public.is_staff() and (entity_id is null or entity_id = public.current_entity_id()));

create policy helpdesk_comments_insert on public.helpdesk_comments
  for insert to authenticated with check (public.is_staff_writer());

create policy helpdesk_comments_update on public.helpdesk_comments
  for update to authenticated
  using (public.is_staff_writer()) with check (public.is_staff_writer());

create policy entity_scope on public.helpdesk_comments as restrictive for all to authenticated
  using (entity_id = public.current_entity_id())
  with check (entity_id = public.current_entity_id());

create policy rbac_insert_helpdesk_comments on public.helpdesk_comments as restrictive
  for insert to authenticated with check (public.has_permission('helpdesk:create'));
create policy rbac_update_helpdesk_comments on public.helpdesk_comments as restrictive
  for update to authenticated
  using (public.has_permission('helpdesk:update'))
  with check (public.has_permission('helpdesk:update'));

-- Guru boleh membuat tiket dan ikut membalas. Policy lama memakai
-- `is_staff_writer()` yang tidak memuat guru, jadi insert diganti ke izin
-- modul (restrictive `rbac_*` tetap menjadi pagar kedua).
drop policy if exists helpdesk_tickets_insert on public.helpdesk_tickets;
create policy helpdesk_tickets_insert on public.helpdesk_tickets
  for insert to authenticated
  with check (public.is_staff() and public.has_permission('helpdesk:create'));

drop policy if exists helpdesk_comments_insert on public.helpdesk_comments;
create policy helpdesk_comments_insert on public.helpdesk_comments
  for insert to authenticated
  with check (public.is_staff() and public.has_permission('helpdesk:create'));

-- Guru boleh membuat tiket dan ikut membalas.
insert into public.role_permissions (role_key, permission)
values ('teacher', 'helpdesk:create')
on conflict (role_key, permission) do nothing;

notify pgrst, 'reload schema';

commit;
