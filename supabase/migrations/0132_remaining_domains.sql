-- ============================================================
-- 0132: sisa domain — Beasiswa, Koperasi, ZIS, RKAS, Helpdesk, Payroll, LMS
-- ============================================================
-- Tabel:
--   scholarships     — beasiswa per santri
--   coop_products    — katalog barang koperasi
--   coop_sales       — penjualan koperasi
--   zis_donations    — penerimaan ZIS
--   rkas_items       — rencana & realisasi anggaran
--   helpdesk_tickets — tiket bantuan staf
--   payroll_items    — komponen gaji pegawai per periode
--   lms_materials    — materi/tugas per kelas-mapel
--
-- Semua memakai pola yang sama dengan 0130/0131: entity_id,
-- set_entity_default, guard_year('kolom_tanggal'), set_updated_at,
-- RLS dasar + entity_scope restrictive + RBAC restrictive.
--
-- Modul RBAC:
--   scholarships → students
--   coop_*, zis_*, rkas_* → finance
--   helpdesk_* → helpdesk (modul baru)
--   payroll_* → employees
--   lms_* → curriculum
--
-- Izin modul `helpdesk` ditambahkan di akhir untuk role yang sudah
-- "dikonfigurasi" (0120 sudah dijalankan, jadi seed di file itu tidak berlaku).
-- ============================================================

begin;

-- ------------------------------------------------------------
-- 1. Beasiswa
-- ------------------------------------------------------------
create table if not exists public.scholarships (
  id               uuid primary key default gen_random_uuid(),
  entity_id        uuid references public.entities (id) on delete cascade,
  academic_year_id uuid references public.academic_years (id) on delete set null,
  student_id       uuid not null references public.students (id) on delete cascade,
  name             text not null,
  type             text not null default 'internal' check (type in ('internal', 'eksternal')),
  amount           numeric(12, 2) not null default 0,
  period_start     date not null default current_date,
  period_end       date,
  status           text not null default 'active' check (status in ('active', 'ended')),
  note             text,
  deleted_at       timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index if not exists scholarships_student_idx on public.scholarships (student_id) where deleted_at is null;
create index if not exists scholarships_year_idx on public.scholarships (academic_year_id) where deleted_at is null;

-- ------------------------------------------------------------
-- 2. Koperasi
-- ------------------------------------------------------------
create table if not exists public.coop_products (
  id          uuid primary key default gen_random_uuid(),
  entity_id   uuid references public.entities (id) on delete cascade,
  name        text not null,
  sku         text,
  price       numeric(12, 2) not null default 0,
  stock       integer not null default 0 check (stock >= 0),
  is_active   boolean not null default true,
  deleted_at  timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists coop_products_active_idx on public.coop_products (is_active) where deleted_at is null;

create table if not exists public.coop_sales (
  id               uuid primary key default gen_random_uuid(),
  entity_id        uuid references public.entities (id) on delete cascade,
  academic_year_id uuid references public.academic_years (id) on delete set null,
  product_id       uuid not null references public.coop_products (id) on delete cascade,
  student_id       uuid references public.students (id) on delete set null,
  quantity         integer not null default 1 check (quantity > 0),
  unit_price       numeric(12, 2) not null default 0,
  total            numeric(12, 2) not null default 0,
  sold_at          date not null default current_date,
  note             text,
  deleted_at       timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index if not exists coop_sales_year_idx on public.coop_sales (academic_year_id) where deleted_at is null;

-- ------------------------------------------------------------
-- 3. ZIS
-- ------------------------------------------------------------
create table if not exists public.zis_donations (
  id               uuid primary key default gen_random_uuid(),
  entity_id        uuid references public.entities (id) on delete cascade,
  academic_year_id uuid references public.academic_years (id) on delete set null,
  donor_name       text not null,
  donor_type       text not null default 'umum' check (donor_type in ('wali', 'santri', 'umum')),
  amount           numeric(12, 2) not null default 0,
  method           text not null default 'cash' check (method in ('cash', 'transfer')),
  received_at      date not null default current_date,
  note             text,
  deleted_at       timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index if not exists zis_donations_year_idx on public.zis_donations (academic_year_id) where deleted_at is null;

-- ------------------------------------------------------------
-- 4. RKAS
-- ------------------------------------------------------------
create table if not exists public.rkas_items (
  id               uuid primary key default gen_random_uuid(),
  entity_id        uuid references public.entities (id) on delete cascade,
  academic_year_id uuid references public.academic_years (id) on delete set null,
  category         text not null default 'operasional',
  label            text not null,
  planned_amount   numeric(14, 2) not null default 0,
  realized_amount  numeric(14, 2) not null default 0,
  started_at       date not null default current_date,
  note             text,
  deleted_at       timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index if not exists rkas_items_year_idx on public.rkas_items (academic_year_id) where deleted_at is null;

-- ------------------------------------------------------------
-- 5. Helpdesk
-- ------------------------------------------------------------
create table if not exists public.helpdesk_tickets (
  id               uuid primary key default gen_random_uuid(),
  entity_id        uuid references public.entities (id) on delete cascade,
  academic_year_id uuid references public.academic_years (id) on delete set null,
  requester_id     uuid references public.profiles (id) on delete set null,
  assigned_to      uuid references public.profiles (id) on delete set null,
  title            text not null,
  description      text,
  category         text not null default 'lainnya' check (category in ('bug', 'permintaan', 'lainnya')),
  priority         text not null default 'normal' check (priority in ('low', 'normal', 'high', 'urgent')),
  status           text not null default 'open' check (status in ('open', 'in_progress', 'resolved', 'closed')),
  reported_at      date not null default current_date,
  resolved_at      timestamptz,
  resolution_note  text,
  deleted_at       timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index if not exists helpdesk_tickets_status_idx on public.helpdesk_tickets (status) where deleted_at is null;

-- ------------------------------------------------------------
-- 6. Payroll (komponen gaji per periode)
-- ------------------------------------------------------------
create table if not exists public.payroll_items (
  id               uuid primary key default gen_random_uuid(),
  entity_id        uuid references public.entities (id) on delete cascade,
  academic_year_id uuid references public.academic_years (id) on delete set null,
  employee_id      uuid not null references public.employees (id) on delete cascade,
  period_start     date not null default current_date,
  base_amount      numeric(12, 2) not null default 0,
  allowances       numeric(12, 2) not null default 0,
  deductions       numeric(12, 2) not null default 0,
  note             text,
  deleted_at       timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index if not exists payroll_items_employee_idx on public.payroll_items (employee_id) where deleted_at is null;
create index if not exists payroll_items_year_idx on public.payroll_items (academic_year_id) where deleted_at is null;

-- ------------------------------------------------------------
-- 7. LMS (materi ajar)
-- ------------------------------------------------------------
create table if not exists public.lms_materials (
  id               uuid primary key default gen_random_uuid(),
  entity_id        uuid references public.entities (id) on delete cascade,
  academic_year_id uuid references public.academic_years (id) on delete set null,
  class_subject_id uuid references public.class_subjects (id) on delete set null,
  title            text not null,
  description      text,
  file_url         text,
  kind             text not null default 'materi' check (kind in ('materi', 'tugas', 'referensi')),
  published_at     date not null default current_date,
  deleted_at       timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index if not exists lms_materials_year_idx on public.lms_materials (academic_year_id) where deleted_at is null;

-- ------------------------------------------------------------
-- 8. Trigger: updated_at, tahun ajaran, entity
--    Daftar pasangan (tabel, kolom tanggal). Tabel tanpa kolom tanggal
--    (coop_products) hanya mendapat updated_at + entity.
-- ------------------------------------------------------------
do $$
declare
  v_pairs text[][] := array[
    ['scholarships', 'period_start'],
    ['coop_sales', 'sold_at'],
    ['zis_donations', 'received_at'],
    ['rkas_items', 'started_at'],
    ['helpdesk_tickets', 'reported_at'],
    ['payroll_items', 'period_start'],
    ['lms_materials', 'published_at']
  ];
  i int;
begin
  for i in 1 .. array_length(v_pairs, 1) loop
    execute format('drop trigger if exists %I on public.%I', 'trg_' || v_pairs[i][1] || '_updated_at', v_pairs[i][1]);
    execute format(
      'create trigger %I before update on public.%I for each row execute function public.set_updated_at()',
      'trg_' || v_pairs[i][1] || '_updated_at', v_pairs[i][1]
    );

    execute format('drop trigger if exists %I on public.%I', 'trg_' || v_pairs[i][1] || '_year', v_pairs[i][1]);
    execute format(
      'create trigger %I before insert or update or delete on public.%I for each row execute function public.guard_year(%L)',
      'trg_' || v_pairs[i][1] || '_year', v_pairs[i][1], v_pairs[i][2]
    );

    execute format('drop trigger if exists %I on public.%I', 'trg_' || v_pairs[i][1] || '_entity', v_pairs[i][1]);
    execute format(
      'create trigger %I before insert on public.%I for each row execute function public.set_entity_default()',
      'trg_' || v_pairs[i][1] || '_entity', v_pairs[i][1]
    );
  end loop;
end $$;

-- coop_products: katalog tanpa tahun ajaran
drop trigger if exists trg_coop_products_updated_at on public.coop_products;
create trigger trg_coop_products_updated_at
  before update on public.coop_products
  for each row execute function public.set_updated_at();

drop trigger if exists trg_coop_products_entity on public.coop_products;
create trigger trg_coop_products_entity
  before insert on public.coop_products
  for each row execute function public.set_entity_default();

-- ------------------------------------------------------------
-- 9. RLS dasar + entity_scope
-- ------------------------------------------------------------
do $$
declare
  v_table text;
begin
  foreach v_table in array array[
    'scholarships', 'coop_products', 'coop_sales', 'zis_donations',
    'rkas_items', 'helpdesk_tickets', 'payroll_items', 'lms_materials'
  ]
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
-- 10. RBAC restrictive per modul
-- ------------------------------------------------------------
do $$
declare
  v_table text;
  v_module text;
begin
  for v_table, v_module in
    select t.tbl, t.module from (values
      ('scholarships', 'students'),
      ('coop_products', 'finance'),
      ('coop_sales', 'finance'),
      ('zis_donations', 'finance'),
      ('rkas_items', 'finance'),
      ('helpdesk_tickets', 'helpdesk'),
      ('payroll_items', 'employees'),
      ('lms_materials', 'curriculum')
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

-- ------------------------------------------------------------
-- 11. Izin modul `helpdesk` untuk role yang sudah dikonfigurasi
-- ------------------------------------------------------------
insert into public.role_permissions (role_key, permission)
select 'manager', p from unnest(array[
  'helpdesk:read', 'helpdesk:create', 'helpdesk:update', 'helpdesk:delete'
]) p
on conflict (role_key, permission) do nothing;

insert into public.role_permissions (role_key, permission)
select 'teacher', 'helpdesk:read'
on conflict (role_key, permission) do nothing;

notify pgrst, 'reload schema';

commit;
