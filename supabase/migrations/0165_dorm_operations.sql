-- ============================================================
-- 0165: Operasional asrama — gedung/lantai, riwayat penempatan,
--        inspeksi kamar, dan piket mingguan.
-- ============================================================

begin;

-- 1. Gedung & lantai kamar
alter table public.dorms add column if not exists building text;
alter table public.dorms add column if not exists floor text;

-- 2. Riwayat penempatan santri
create table if not exists public.dorm_placement_history (
  id            uuid primary key default gen_random_uuid(),
  student_id    uuid not null references public.students (id) on delete cascade,
  from_dorm_id  uuid references public.dorms (id) on delete set null,
  to_dorm_id    uuid references public.dorms (id) on delete set null,
  actor_name    text,
  created_at    timestamptz not null default now()
);

create index if not exists dorm_placement_history_created_idx
  on public.dorm_placement_history (created_at desc);
create index if not exists dorm_placement_history_student_idx
  on public.dorm_placement_history (student_id);
create index if not exists dorm_placement_history_dorm_idx
  on public.dorm_placement_history (from_dorm_id, to_dorm_id);

alter table public.dorm_placement_history enable row level security;

drop policy if exists dorm_placement_history_select on public.dorm_placement_history;
create policy dorm_placement_history_select on public.dorm_placement_history
  for select to authenticated using (public.is_staff());

create or replace function public.log_dorm_placement_history()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor text;
begin
  select p.name into v_actor from public.profiles p where p.id = auth.uid();

  if tg_op = 'INSERT' then
    if new.dorm_id is not null then
      insert into public.dorm_placement_history (student_id, from_dorm_id, to_dorm_id, actor_name)
      values (new.id, null, new.dorm_id, v_actor);
    end if;
    return new;
  end if;

  if new.dorm_id is distinct from old.dorm_id then
    insert into public.dorm_placement_history (student_id, from_dorm_id, to_dorm_id, actor_name)
    values (new.id, old.dorm_id, new.dorm_id, v_actor);
  end if;
  return new;
end;
$$;

drop trigger if exists trg_students_dorm_history on public.students;
create trigger trg_students_dorm_history
  after insert or update of dorm_id on public.students
  for each row execute function public.log_dorm_placement_history();

-- 3. Inspeksi kamar (kebersihan, kerapian, kedisiplinan skala 1-5)
create table if not exists public.dorm_inspections (
  id             uuid primary key default gen_random_uuid(),
  dorm_id        uuid not null references public.dorms (id) on delete cascade,
  inspected_at   date not null default current_date,
  cleanliness    smallint not null check (cleanliness between 1 and 5),
  tidiness       smallint not null check (tidiness between 1 and 5),
  discipline     smallint not null check (discipline between 1 and 5),
  note           text not null default '',
  inspector_id   uuid,
  inspector_name text,
  created_at     timestamptz not null default now()
);

create index if not exists dorm_inspections_dorm_idx
  on public.dorm_inspections (dorm_id, inspected_at desc);
create index if not exists dorm_inspections_date_idx
  on public.dorm_inspections (inspected_at desc);

alter table public.dorm_inspections enable row level security;

drop policy if exists dorm_inspections_select on public.dorm_inspections;
create policy dorm_inspections_select on public.dorm_inspections
  for select to authenticated using (public.is_staff());

drop policy if exists dorm_inspections_insert on public.dorm_inspections;
create policy dorm_inspections_insert on public.dorm_inspections
  for insert to authenticated with check (public.is_staff_writer());

drop policy if exists dorm_inspections_update on public.dorm_inspections;
create policy dorm_inspections_update on public.dorm_inspections
  for update to authenticated
  using (public.is_staff_writer()) with check (public.is_staff_writer());

drop policy if exists dorm_inspections_delete on public.dorm_inspections;
create policy dorm_inspections_delete on public.dorm_inspections
  for delete to authenticated using (public.is_staff_deleter());

-- 4. Piket mingguan kamar (0 = Minggu ... 6 = Sabtu, mengikuti Date#getDay)
create table if not exists public.dorm_piket (
  id         uuid primary key default gen_random_uuid(),
  dorm_id    uuid not null references public.dorms (id) on delete cascade,
  weekday    smallint not null check (weekday between 0 and 6),
  student_id uuid not null references public.students (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (dorm_id, weekday, student_id)
);

create index if not exists dorm_piket_dorm_idx
  on public.dorm_piket (dorm_id, weekday);

alter table public.dorm_piket enable row level security;

drop policy if exists dorm_piket_select on public.dorm_piket;
create policy dorm_piket_select on public.dorm_piket
  for select to authenticated using (public.is_staff());

drop policy if exists dorm_piket_insert on public.dorm_piket;
create policy dorm_piket_insert on public.dorm_piket
  for insert to authenticated with check (public.is_staff_writer());

drop policy if exists dorm_piket_delete on public.dorm_piket;
create policy dorm_piket_delete on public.dorm_piket
  for delete to authenticated using (public.is_staff_deleter());

commit;
