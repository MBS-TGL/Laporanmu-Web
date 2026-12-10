-- ============================================================
-- 0145: pengadaan barang & perawatan aset
--
--   procurement_requests  usulan belanja; setelah disetujui dan diterima,
--                         otomatis membuat barang inventaris (stok awal 0
--                         lalu mutasi masuk) dan menambah realisasi RKAS.
--   asset_maintenance     jadwal servis preventif per barang.
--
-- Modul izin: `inventory` (sarpras sudah memegangnya).
-- ============================================================

begin;

-- ------------------------------------------------------------
-- 1. Pengadaan
-- ------------------------------------------------------------
create table if not exists public.procurement_requests (
  id                 uuid primary key default gen_random_uuid(),
  entity_id          uuid references public.entities (id) on delete cascade,
  academic_year_id   uuid references public.academic_years (id) on delete set null,
  title              text not null,
  description        text,
  item_name          text not null,
  category           text,
  quantity           integer not null default 1 check (quantity > 0),
  unit_price         numeric(14, 2) not null default 0,
  total              numeric(14, 2) not null default 0,
  rkas_item_id       uuid references public.rkas_items (id) on delete set null,
  status             text not null default 'draft'
                     check (status in ('draft', 'submitted', 'approved', 'rejected', 'purchased')),
  requested_by       uuid references public.profiles (id) on delete set null,
  approved_by        uuid references public.profiles (id) on delete set null,
  approved_at        timestamptz,
  purchased_at       timestamptz,
  inventory_item_id  uuid references public.inventory_items (id) on delete set null,
  requested_at       date not null default current_date,
  note               text,
  deleted_at         timestamptz,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);

create index if not exists procurement_requests_status_idx
  on public.procurement_requests (status) where deleted_at is null;
create index if not exists procurement_requests_year_idx
  on public.procurement_requests (academic_year_id) where deleted_at is null;

drop trigger if exists trg_procurement_requests_updated_at on public.procurement_requests;
create trigger trg_procurement_requests_updated_at
  before update on public.procurement_requests
  for each row execute function public.set_updated_at();

drop trigger if exists trg_procurement_requests_year on public.procurement_requests;
create trigger trg_procurement_requests_year
  before insert or update or delete on public.procurement_requests
  for each row execute function public.guard_year('requested_at');

drop trigger if exists trg_procurement_requests_entity on public.procurement_requests;
create trigger trg_procurement_requests_entity
  before insert on public.procurement_requests
  for each row execute function public.set_entity_default();

-- ------------------------------------------------------------
-- 2. Perawatan preventif
-- ------------------------------------------------------------
create table if not exists public.asset_maintenance (
  id               uuid primary key default gen_random_uuid(),
  entity_id        uuid references public.entities (id) on delete cascade,
  academic_year_id uuid references public.academic_years (id) on delete set null,
  item_id          uuid not null references public.inventory_items (id) on delete cascade,
  title            text not null,
  scheduled_at     date not null default current_date,
  completed_at     timestamptz,
  status           text not null default 'scheduled'
                   check (status in ('scheduled', 'done', 'skipped')),
  assignee_id      uuid references public.employees (id) on delete set null,
  cost             numeric(14, 2) not null default 0,
  note             text,
  deleted_at       timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create index if not exists asset_maintenance_schedule_idx
  on public.asset_maintenance (scheduled_at) where deleted_at is null;
create index if not exists asset_maintenance_item_idx
  on public.asset_maintenance (item_id) where deleted_at is null;
-- Kontrak arsip (docs/ARCHIVE.md): tabel ber-`academic_year_id` wajib punya
-- index tahun. Tanpa ini, filter tahun pada daftar servis memindai seluruh tabel.
create index if not exists asset_maintenance_year_idx
  on public.asset_maintenance (academic_year_id) where deleted_at is null;

drop trigger if exists trg_asset_maintenance_updated_at on public.asset_maintenance;
create trigger trg_asset_maintenance_updated_at
  before update on public.asset_maintenance
  for each row execute function public.set_updated_at();

drop trigger if exists trg_asset_maintenance_year on public.asset_maintenance;
create trigger trg_asset_maintenance_year
  before insert or update or delete on public.asset_maintenance
  for each row execute function public.guard_year('scheduled_at');

drop trigger if exists trg_asset_maintenance_entity on public.asset_maintenance;
create trigger trg_asset_maintenance_entity
  before insert on public.asset_maintenance
  for each row execute function public.set_entity_default();

-- ------------------------------------------------------------
-- 3. RLS + izin modul inventory
-- ------------------------------------------------------------
do $$
declare
  v_table text;
begin
  foreach v_table in array array['procurement_requests', 'asset_maintenance']
  loop
    execute format('alter table public.%I enable row level security', v_table);

    execute format('drop policy if exists %I on public.%I', v_table || '_select', v_table);
    execute format('drop policy if exists %I on public.%I', v_table || '_insert', v_table);
    execute format('drop policy if exists %I on public.%I', v_table || '_update', v_table);
    execute format('drop policy if exists %I on public.%I', v_table || '_delete', v_table);
    execute format('drop policy if exists entity_scope on public.%I', v_table);
    execute format('drop policy if exists %I on public.%I', 'rbac_insert_' || v_table, v_table);
    execute format('drop policy if exists %I on public.%I', 'rbac_update_' || v_table, v_table);
    execute format('drop policy if exists %I on public.%I', 'rbac_delete_' || v_table, v_table);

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

    execute format(
      'create policy entity_scope on public.%I as restrictive for all to authenticated using (entity_id = public.current_entity_id()) with check (entity_id = public.current_entity_id())',
      v_table
    );

    execute format(
      'create policy %I on public.%I as restrictive for insert to authenticated with check (public.has_permission(%L))',
      'rbac_insert_' || v_table, v_table, 'inventory:create'
    );
    execute format(
      'create policy %I on public.%I as restrictive for update to authenticated using (public.has_permission(%L)) with check (public.has_permission(%L))',
      'rbac_update_' || v_table, v_table, 'inventory:update', 'inventory:update'
    );
    execute format(
      'create policy %I on public.%I as restrictive for delete to authenticated using (public.has_permission(%L))',
      'rbac_delete_' || v_table, v_table, 'inventory:delete'
    );
  end loop;
end $$;

-- ------------------------------------------------------------
-- 4. Terima pengadaan → barang inventaris + realisasi RKAS
-- ------------------------------------------------------------
create or replace function public.procurement_receive(p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_req record;
  v_item_id uuid;
begin
  if not public.has_permission('inventory:create') then
    raise exception 'Tidak berwenang menerima pengadaan';
  end if;

  select * into v_req
    from public.procurement_requests
   where id = p_id and deleted_at is null
   for update;

  if v_req.id is null then
    raise exception 'Pengadaan tidak ditemukan';
  end if;

  if v_req.status <> 'approved' then
    raise exception 'Pengadaan harus disetujui dulu sebelum diterima';
  end if;

  -- Stok awal 0; mutasi masuk di bawah yang menambah quantity.
  insert into public.inventory_items (
    name, category, quantity, unit, price, acquired_at, source, notes
  ) values (
    v_req.item_name,
    v_req.category,
    0,
    'unit',
    v_req.unit_price,
    current_date,
    'Pengadaan',
    'Dari pengadaan: ' || v_req.title
  )
  returning id into v_item_id;

  insert into public.inventory_movements (item_id, kind, quantity, note, actor_id)
  values (v_item_id, 'in', v_req.quantity, 'Pengadaan: ' || v_req.title, auth.uid());

  if v_req.rkas_item_id is not null then
    update public.rkas_items
       set realized_amount = realized_amount + v_req.total
     where id = v_req.rkas_item_id;
  end if;

  update public.procurement_requests
     set status = 'purchased',
         purchased_at = now(),
         inventory_item_id = v_item_id
   where id = p_id;

  return jsonb_build_object(
    'request_id', p_id,
    'inventory_item_id', v_item_id,
    'quantity', v_req.quantity
  );
end;
$$;

revoke execute on function public.procurement_receive(uuid) from public, anon;
grant execute on function public.procurement_receive(uuid) to authenticated;

notify pgrst, 'reload schema';

commit;
