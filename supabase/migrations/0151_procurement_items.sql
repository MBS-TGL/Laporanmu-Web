-- ============================================================
-- 0151: pengadaan multi-item
--
--   procurement_items   daftar barang dalam satu usulan
--   procurement_receive sekarang membuat satu barang inventaris per
--   baris (masing-masing dengan mutasi masuk) dan menjumlahkan total
--   untuk realisasi RKAS.
--
-- Baris lama di-backfill dari kolom induk supaya usulan yang sudah ada
-- tetap bisa diterima.
-- ============================================================

begin;

create table if not exists public.procurement_items (
  id          uuid primary key default gen_random_uuid(),
  entity_id   uuid references public.entities (id) on delete cascade,
  request_id  uuid not null references public.procurement_requests (id) on delete cascade,
  item_name   text not null,
  category    text,
  quantity    integer not null default 1 check (quantity > 0),
  unit_price  numeric(14, 2) not null default 0,
  total       numeric(14, 2) not null default 0,
  created_at  timestamptz not null default now()
);

create index if not exists procurement_items_request_idx
  on public.procurement_items (request_id);

drop trigger if exists trg_procurement_items_entity on public.procurement_items;
create trigger trg_procurement_items_entity
  before insert on public.procurement_items
  for each row execute function public.set_entity_default();

alter table public.procurement_items enable row level security;

drop policy if exists procurement_items_select on public.procurement_items;
drop policy if exists procurement_items_insert on public.procurement_items;
drop policy if exists procurement_items_update on public.procurement_items;
drop policy if exists procurement_items_delete on public.procurement_items;
drop policy if exists entity_scope on public.procurement_items;
drop policy if exists rbac_insert_procurement_items on public.procurement_items;
drop policy if exists rbac_update_procurement_items on public.procurement_items;
drop policy if exists rbac_delete_procurement_items on public.procurement_items;

create policy procurement_items_select on public.procurement_items
  for select to authenticated
  using (public.is_staff() and (entity_id is null or entity_id = public.current_entity_id()));
create policy procurement_items_insert on public.procurement_items
  for insert to authenticated with check (public.is_staff_writer());
create policy procurement_items_update on public.procurement_items
  for update to authenticated
  using (public.is_staff_writer()) with check (public.is_staff_writer());
create policy procurement_items_delete on public.procurement_items
  for delete to authenticated using (public.is_staff_writer());

create policy entity_scope on public.procurement_items as restrictive for all to authenticated
  using (entity_id = public.current_entity_id())
  with check (entity_id = public.current_entity_id());

create policy rbac_insert_procurement_items on public.procurement_items as restrictive
  for insert to authenticated with check (public.has_permission('inventory:create'));
create policy rbac_update_procurement_items on public.procurement_items as restrictive
  for update to authenticated
  using (public.has_permission('inventory:update'))
  with check (public.has_permission('inventory:update'));
create policy rbac_delete_procurement_items on public.procurement_items as restrictive
  for delete to authenticated using (public.has_permission('inventory:delete'));

-- Backfill usulan lama menjadi satu baris anak.
insert into public.procurement_items (entity_id, request_id, item_name, category, quantity, unit_price, total)
select r.entity_id, r.id, r.item_name, r.category, r.quantity, r.unit_price, r.total
  from public.procurement_requests r
 where r.deleted_at is null
   and not exists (
     select 1 from public.procurement_items i where i.request_id = r.id
   );

-- ------------------------------------------------------------
-- Terima pengadaan: satu barang inventaris per baris
-- ------------------------------------------------------------
create or replace function public.procurement_receive(p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_req record;
  v_item record;
  v_item_id uuid;
  v_total numeric(14, 2) := 0;
  v_count integer := 0;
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

  for v_item in
    select * from public.procurement_items where request_id = p_id order by created_at
  loop
    insert into public.inventory_items (
      name, category, quantity, unit, price, acquired_at, source, notes
    ) values (
      v_item.item_name,
      v_item.category,
      0,
      'unit',
      v_item.unit_price,
      current_date,
      'Pengadaan',
      'Dari pengadaan: ' || v_req.title
    )
    returning id into v_item_id;

    insert into public.inventory_movements (item_id, kind, quantity, note, actor_id)
    values (v_item_id, 'in', v_item.quantity, 'Pengadaan: ' || v_req.title, auth.uid());

    v_total := v_total + v_item.total;
    v_count := v_count + 1;
  end loop;

  if v_count = 0 then
    raise exception 'Pengadaan tidak punya barang untuk diterima';
  end if;

  if v_req.rkas_item_id is not null then
    update public.rkas_items
       set realized_amount = realized_amount + v_total
     where id = v_req.rkas_item_id;
  end if;

  update public.procurement_requests
     set status = 'purchased',
         purchased_at = now(),
         total = v_total
   where id = p_id;

  return jsonb_build_object(
    'request_id', p_id,
    'item_count', v_count,
    'total', v_total
  );
end;
$$;

revoke execute on function public.procurement_receive(uuid) from public, anon;
grant execute on function public.procurement_receive(uuid) to authenticated;

notify pgrst, 'reload schema';

commit;
