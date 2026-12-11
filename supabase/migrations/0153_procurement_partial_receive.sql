-- ============================================================
-- 0153: pengadaan lanjutan
--
--   procurement_items.received_at   penanda barang sudah diterima
--   procurement_receive(p_id, p_item_ids)
--     - tanpa p_item_ids: terima semua barang yang belum diterima
--     - dengan p_item_ids: terima barang terpilih saja
--     - realisasi RKAS bertambah sesuai nilai barang yang diterima
--     - status menjadi 'purchased' hanya bila semua barang sudah diterima
-- ============================================================

begin;

alter table public.procurement_items
  add column if not exists received_at timestamptz;

-- Signature lama (satu argumen) harus dibuang agar panggilan tanpa item_ids
-- tidak jatuh ke versi "terima semua" yang lama.
drop function if exists public.procurement_receive(uuid);

create or replace function public.procurement_receive(
  p_id uuid,
  p_item_ids uuid[] default null
)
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
  v_received integer := 0;
  v_remaining integer := 0;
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
    select * from public.procurement_items
     where request_id = p_id
       and received_at is null
       and (p_item_ids is null or id = any (p_item_ids))
     order by created_at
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

    update public.procurement_items
       set received_at = now()
     where id = v_item.id;

    v_total := v_total + v_item.total;
    v_received := v_received + 1;
  end loop;

  if v_received = 0 then
    raise exception 'Tidak ada barang yang bisa diterima';
  end if;

  if v_req.rkas_item_id is not null then
    update public.rkas_items
       set realized_amount = realized_amount + v_total
     where id = v_req.rkas_item_id;
  end if;

  select count(*) into v_remaining
    from public.procurement_items
   where request_id = p_id and received_at is null;

  update public.procurement_requests
     set status = case when v_remaining = 0 then 'purchased' else 'approved' end,
         purchased_at = case when v_remaining = 0 then now() else purchased_at end,
         total = (select coalesce(sum(total), 0) from public.procurement_items where request_id = p_id)
   where id = p_id;

  return jsonb_build_object(
    'request_id', p_id,
    'received_count', v_received,
    'remaining_count', v_remaining,
    'total', v_total
  );
end;
$$;

revoke execute on function public.procurement_receive(uuid, uuid[]) from public, anon;
grant execute on function public.procurement_receive(uuid, uuid[]) to authenticated;

notify pgrst, 'reload schema';

commit;
