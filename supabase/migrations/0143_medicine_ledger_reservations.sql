-- ============================================================
-- 0143: ledger stok obat + reservasi buku
--
--   health_medicine_movements  setiap masuk/keluar/penyesuaian stok obat
--                              dicatat; trigger menyinkronkan stok.
--   book_reservations          antrean peminjaman buku per santri.
-- ============================================================

begin;

-- ------------------------------------------------------------
-- 1. Ledger stok obat
-- ------------------------------------------------------------
create table if not exists public.health_medicine_movements (
  id          uuid primary key default gen_random_uuid(),
  entity_id   uuid references public.entities (id) on delete cascade,
  medicine_id uuid not null references public.health_medicines (id) on delete cascade,
  kind        text not null check (kind in ('in', 'out', 'adjustment')),
  quantity    integer not null check (quantity > 0),
  note        text,
  actor_id    uuid references public.profiles (id) on delete set null,
  created_at  timestamptz not null default now()
);

create index if not exists health_medicine_movements_medicine_idx
  on public.health_medicine_movements (medicine_id, created_at desc);

drop trigger if exists trg_health_medicine_movements_entity on public.health_medicine_movements;
create trigger trg_health_medicine_movements_entity
  before insert on public.health_medicine_movements
  for each row execute function public.set_entity_default();

create or replace function public.apply_medicine_movement()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.kind = 'in' then
    update public.health_medicines
       set stock = stock + new.quantity
     where id = new.medicine_id;
  elsif new.kind = 'out' then
    update public.health_medicines
       set stock = greatest(0, stock - new.quantity)
     where id = new.medicine_id;
  else
    update public.health_medicines
       set stock = new.quantity
     where id = new.medicine_id;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_apply_medicine_movement on public.health_medicine_movements;
create trigger trg_apply_medicine_movement
  after insert on public.health_medicine_movements
  for each row execute function public.apply_medicine_movement();

alter table public.health_medicine_movements enable row level security;

drop policy if exists health_medicine_movements_select on public.health_medicine_movements;
drop policy if exists health_medicine_movements_insert on public.health_medicine_movements;
drop policy if exists entity_scope on public.health_medicine_movements;
drop policy if exists rbac_insert_health_medicine_movements on public.health_medicine_movements;

create policy health_medicine_movements_select on public.health_medicine_movements
  for select to authenticated
  using (public.is_staff() and (entity_id is null or entity_id = public.current_entity_id()));

create policy health_medicine_movements_insert on public.health_medicine_movements
  for insert to authenticated with check (public.is_staff_writer());

create policy entity_scope on public.health_medicine_movements as restrictive for all to authenticated
  using (entity_id = public.current_entity_id())
  with check (entity_id = public.current_entity_id());

create policy rbac_insert_health_medicine_movements on public.health_medicine_movements as restrictive
  for insert to authenticated with check (public.has_permission('health:create'));

-- ------------------------------------------------------------
-- 2. Reservasi buku
-- ------------------------------------------------------------
create table if not exists public.book_reservations (
  id               uuid primary key default gen_random_uuid(),
  entity_id        uuid references public.entities (id) on delete cascade,
  academic_year_id uuid references public.academic_years (id) on delete set null,
  book_id          uuid not null references public.books (id) on delete cascade,
  student_id       uuid not null references public.students (id) on delete cascade,
  reserved_at      date not null default current_date,
  expires_at       date,
  status           text not null default 'waiting'
                   check (status in ('waiting', 'ready', 'fulfilled', 'cancelled')),
  note             text,
  deleted_at       timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create index if not exists book_reservations_status_idx
  on public.book_reservations (status) where deleted_at is null;
create index if not exists book_reservations_book_idx
  on public.book_reservations (book_id) where deleted_at is null;
create index if not exists book_reservations_year_idx
  on public.book_reservations (academic_year_id) where deleted_at is null;

drop trigger if exists trg_book_reservations_updated_at on public.book_reservations;
create trigger trg_book_reservations_updated_at
  before update on public.book_reservations
  for each row execute function public.set_updated_at();

drop trigger if exists trg_book_reservations_year on public.book_reservations;
create trigger trg_book_reservations_year
  before insert or update or delete on public.book_reservations
  for each row execute function public.guard_year('reserved_at');

drop trigger if exists trg_book_reservations_entity on public.book_reservations;
create trigger trg_book_reservations_entity
  before insert on public.book_reservations
  for each row execute function public.set_entity_default();

alter table public.book_reservations enable row level security;

drop policy if exists book_reservations_select on public.book_reservations;
drop policy if exists book_reservations_insert on public.book_reservations;
drop policy if exists book_reservations_update on public.book_reservations;
drop policy if exists book_reservations_delete on public.book_reservations;
drop policy if exists entity_scope on public.book_reservations;
drop policy if exists rbac_insert_book_reservations on public.book_reservations;
drop policy if exists rbac_update_book_reservations on public.book_reservations;
drop policy if exists rbac_delete_book_reservations on public.book_reservations;

create policy book_reservations_select on public.book_reservations
  for select to authenticated
  using (public.is_staff() and (entity_id is null or entity_id = public.current_entity_id()));

create policy book_reservations_insert on public.book_reservations
  for insert to authenticated with check (public.is_staff_writer());

create policy book_reservations_update on public.book_reservations
  for update to authenticated
  using (public.is_staff_writer()) with check (public.is_staff_writer());

create policy book_reservations_delete on public.book_reservations
  for delete to authenticated using (public.is_staff_writer());

create policy entity_scope on public.book_reservations as restrictive for all to authenticated
  using (entity_id = public.current_entity_id())
  with check (entity_id = public.current_entity_id());

create policy rbac_insert_book_reservations on public.book_reservations as restrictive
  for insert to authenticated with check (public.has_permission('library:create'));
create policy rbac_update_book_reservations on public.book_reservations as restrictive
  for update to authenticated
  using (public.has_permission('library:update'))
  with check (public.has_permission('library:update'));
create policy rbac_delete_book_reservations on public.book_reservations as restrictive
  for delete to authenticated using (public.has_permission('library:delete'));

notify pgrst, 'reload schema';

commit;
