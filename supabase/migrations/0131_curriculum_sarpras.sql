-- ============================================================
-- 0131: Kurikulum + Sarpras
-- ============================================================
-- Empat tabel baru:
--   curriculum_docs  — silabus / ATP / modul ajar (per mapel & tingkat)
--   supervisions     — supervisi pembelajaran (pengawas -> pegawai dinilai)
--   asset_tickets    — tiket kerusakan aset inventaris
--   asset_loans      — peminjaman aset inventaris
--
-- Semua terikat tahun ajaran, punya entity_id, dan memakai pola RLS yang sama
-- dengan 0130: baca is_staff + entity, tulis is_staff_writer, entity_scope
-- restrictive, RBAC restrictive per modul.
--
-- Modul RBAC:
--   curriculum_docs, supervisions → `curriculum`
--   asset_tickets, asset_loans    → `inventory`
--
-- Idempoten: `create table if not exists`, drop policy/trigger sebelum create.
-- ============================================================

begin;

-- ------------------------------------------------------------
-- 1. Dokumen kurikulum
-- ------------------------------------------------------------
create table if not exists public.curriculum_docs (
  id               uuid primary key default gen_random_uuid(),
  entity_id        uuid references public.entities (id) on delete cascade,
  academic_year_id uuid references public.academic_years (id) on delete set null,
  subject_id       uuid references public.subjects (id) on delete set null,
  kind             text not null default 'silabus'
                   check (kind in ('silabus', 'atp', 'modul_ajar', 'lainnya')),
  grade            text,
  title            text not null,
  description      text,
  file_url         text,
  issued_at        date default current_date,
  deleted_at       timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create index if not exists curriculum_docs_year_idx
  on public.curriculum_docs (academic_year_id) where deleted_at is null;
create index if not exists curriculum_docs_subject_idx
  on public.curriculum_docs (subject_id) where deleted_at is null;

drop trigger if exists trg_curriculum_docs_updated_at on public.curriculum_docs;
create trigger trg_curriculum_docs_updated_at
  before update on public.curriculum_docs
  for each row execute function public.set_updated_at();

drop trigger if exists trg_curriculum_docs_year on public.curriculum_docs;
create trigger trg_curriculum_docs_year
  before insert or update or delete on public.curriculum_docs
  for each row execute function public.guard_year('issued_at');

drop trigger if exists trg_curriculum_docs_entity on public.curriculum_docs;
create trigger trg_curriculum_docs_entity
  before insert on public.curriculum_docs
  for each row execute function public.set_entity_default();

-- ------------------------------------------------------------
-- 2. Supervisi pembelajaran
-- ------------------------------------------------------------
create table if not exists public.supervisions (
  id               uuid primary key default gen_random_uuid(),
  entity_id        uuid references public.entities (id) on delete cascade,
  academic_year_id uuid references public.academic_years (id) on delete set null,
  supervisor_id    uuid references public.employees (id) on delete set null,
  employee_id      uuid not null references public.employees (id) on delete cascade,
  scheduled_at     date not null default current_date,
  score            smallint check (score is null or (score >= 0 and score <= 100)),
  findings         text,
  follow_up        text,
  status           text not null default 'planned'
                   check (status in ('planned', 'done', 'follow_up')),
  deleted_at       timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create index if not exists supervisions_employee_idx
  on public.supervisions (employee_id) where deleted_at is null;
create index if not exists supervisions_year_idx
  on public.supervisions (academic_year_id) where deleted_at is null;

drop trigger if exists trg_supervisions_updated_at on public.supervisions;
create trigger trg_supervisions_updated_at
  before update on public.supervisions
  for each row execute function public.set_updated_at();

drop trigger if exists trg_supervisions_year on public.supervisions;
create trigger trg_supervisions_year
  before insert or update or delete on public.supervisions
  for each row execute function public.guard_year('scheduled_at');

drop trigger if exists trg_supervisions_entity on public.supervisions;
create trigger trg_supervisions_entity
  before insert on public.supervisions
  for each row execute function public.set_entity_default();

-- ------------------------------------------------------------
-- 3. Tiket kerusakan aset
-- ------------------------------------------------------------
create table if not exists public.asset_tickets (
  id               uuid primary key default gen_random_uuid(),
  entity_id        uuid references public.entities (id) on delete cascade,
  academic_year_id uuid references public.academic_years (id) on delete set null,
  item_id          uuid references public.inventory_items (id) on delete cascade,
  reported_by      uuid references public.profiles (id) on delete set null,
  title            text not null,
  description      text,
  priority         text not null default 'normal'
                   check (priority in ('low', 'normal', 'high', 'urgent')),
  status           text not null default 'open'
                   check (status in ('open', 'in_progress', 'resolved', 'rejected')),
  reported_at      date not null default current_date,
  resolved_at      timestamptz,
  resolution_note  text,
  deleted_at       timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create index if not exists asset_tickets_status_idx
  on public.asset_tickets (status) where deleted_at is null;
create index if not exists asset_tickets_item_idx
  on public.asset_tickets (item_id) where deleted_at is null;

drop trigger if exists trg_asset_tickets_updated_at on public.asset_tickets;
create trigger trg_asset_tickets_updated_at
  before update on public.asset_tickets
  for each row execute function public.set_updated_at();

drop trigger if exists trg_asset_tickets_year on public.asset_tickets;
create trigger trg_asset_tickets_year
  before insert or update or delete on public.asset_tickets
  for each row execute function public.guard_year('reported_at');

drop trigger if exists trg_asset_tickets_entity on public.asset_tickets;
create trigger trg_asset_tickets_entity
  before insert on public.asset_tickets
  for each row execute function public.set_entity_default();

-- ------------------------------------------------------------
-- 4. Peminjaman aset
-- ------------------------------------------------------------
create table if not exists public.asset_loans (
  id               uuid primary key default gen_random_uuid(),
  entity_id        uuid references public.entities (id) on delete cascade,
  academic_year_id uuid references public.academic_years (id) on delete set null,
  item_id          uuid not null references public.inventory_items (id) on delete cascade,
  borrower_id      uuid references public.employees (id) on delete set null,
  quantity         integer not null default 1 check (quantity > 0),
  borrowed_at      date not null default current_date,
  due_date         date,
  returned_at      date,
  note             text,
  status           text not null default 'borrowed'
                   check (status in ('borrowed', 'returned')),
  deleted_at       timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint asset_loans_due_check check (due_date is null or due_date >= borrowed_at)
);

create index if not exists asset_loans_open_idx
  on public.asset_loans (status) where deleted_at is null;
create index if not exists asset_loans_item_idx
  on public.asset_loans (item_id) where deleted_at is null;

drop trigger if exists trg_asset_loans_updated_at on public.asset_loans;
create trigger trg_asset_loans_updated_at
  before update on public.asset_loans
  for each row execute function public.set_updated_at();

drop trigger if exists trg_asset_loans_year on public.asset_loans;
create trigger trg_asset_loans_year
  before insert or update or delete on public.asset_loans
  for each row execute function public.guard_year('borrowed_at');

drop trigger if exists trg_asset_loans_entity on public.asset_loans;
create trigger trg_asset_loans_entity
  before insert on public.asset_loans
  for each row execute function public.set_entity_default();

-- ------------------------------------------------------------
-- 5. RLS dasar
-- ------------------------------------------------------------
do $$
declare
  v_table text;
begin
  foreach v_table in array array['curriculum_docs', 'supervisions', 'asset_tickets', 'asset_loans']
  loop
    execute format('alter table public.%I enable row level security', v_table);

    execute format('drop policy if exists %I on public.%I', v_table || '_select', v_table);
    execute format('drop policy if exists %I on public.%I', v_table || '_insert', v_table);
    execute format('drop policy if exists %I on public.%I', v_table || '_update', v_table);
    execute format('drop policy if exists %I on public.%I', v_table || '_delete', v_table);

    execute format(
      'create policy %I on public.%I for select to authenticated using (public.is_staff() and (entity_id is null or entity_id = public.current_entity_id()))',
      v_table || '_select', v_table
    );
    execute format(
      'create policy %I on public.%I for insert to authenticated with check (public.is_staff_writer())',
      v_table || '_insert', v_table
    );
    execute format(
      'create policy %I on public.%I for update to authenticated using (public.is_staff_writer()) with check (public.is_staff_writer())',
      v_table || '_update', v_table
    );
    execute format(
      'create policy %I on public.%I for delete to authenticated using (public.is_staff_writer())',
      v_table || '_delete', v_table
    );

    execute format('drop policy if exists entity_scope on public.%I', v_table);
    execute format(
      'create policy entity_scope on public.%I as restrictive for all to authenticated using (entity_id = public.current_entity_id()) with check (entity_id = public.current_entity_id())',
      v_table
    );
  end loop;
end $$;

-- ------------------------------------------------------------
-- 6. RBAC restrictive per modul
-- ------------------------------------------------------------
do $$
declare
  v_table text;
  v_module text;
begin
  for v_table, v_module in
    select t.tbl, t.module from (values
      ('curriculum_docs', 'curriculum'),
      ('supervisions', 'curriculum'),
      ('asset_tickets', 'inventory'),
      ('asset_loans', 'inventory')
    ) as t(tbl, module)
  loop
    execute format('drop policy if exists %I on public.%I', 'rbac_insert_' || v_table, v_table);
    execute format('drop policy if exists %I on public.%I', 'rbac_update_' || v_table, v_table);
    execute format('drop policy if exists %I on public.%I', 'rbac_delete_' || v_table, v_table);

    execute format(
      'create policy %I on public.%I as restrictive for insert to authenticated with check (public.has_permission(%L))',
      'rbac_insert_' || v_table, v_table, v_module || ':create'
    );
    execute format(
      'create policy %I on public.%I as restrictive for update to authenticated using (public.has_permission(%L)) with check (public.has_permission(%L))',
      'rbac_update_' || v_table, v_table, v_module || ':update', v_module || ':update'
    );
    execute format(
      'create policy %I on public.%I as restrictive for delete to authenticated using (public.has_permission(%L))',
      'rbac_delete_' || v_table, v_table, v_module || ':delete'
    );
  end loop;
end $$;

notify pgrst, 'reload schema';

-- ------------------------------------------------------------
-- 7. Izin modul `curriculum` untuk role yang sudah "dikonfigurasi".
--    0120 sudah dijalankan sebelumnya, jadi menambah entri di file itu TIDAK
--    mengubah database. Manager ditandai configured oleh 0120, sehingga izin
--    efektifnya dibaca dari role_permissions; tanpa baris di bawah, menu
--    Kurikulum tidak muncul untuk manager.
-- ------------------------------------------------------------
insert into public.role_permissions (role_key, permission)
select 'manager', p from unnest(array[
  'curriculum:read', 'curriculum:create', 'curriculum:update', 'curriculum:delete'
]) p
on conflict (role_key, permission) do nothing;

insert into public.role_permissions (role_key, permission)
select 'teacher', 'curriculum:read'
on conflict (role_key, permission) do nothing;

commit;
