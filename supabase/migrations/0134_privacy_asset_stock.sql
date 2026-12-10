-- ============================================================
-- 0134: pengetatan SELECT BK/UKS + stok peminjaman aset
--
-- 1. SELECT catatan BK dan rekam medis dibatasi ke izin modulnya.
--    Sebelumnya `is_staff()` saja: semua staf bisa membaca lewat API
--    meski menunya sudah disembunyikan dari guru.
--    Stok obat ikut modul health (bukan data pasien, tapi satu pintu).
--
-- 2. Peminjaman aset kini mengurangi stok lewat ledger
--    `inventory_movements`, bukan angka yang tidak tersentuh:
--      pinjam  → mutasi 'out'
--      kembali → mutasi 'in'
--      ubah jumlah → selisihnya
--      soft delete pinjaman aktif → mutasi 'in'
--    Validasi stok menolak pinjaman melebihi stok tersedia.
--
--    Peminjaman yang masih terbuka saat migrasi di-backfill sekali,
--    supaya stok tidak inflasi ketika barang dikembalikan.
-- ============================================================

begin;

-- ------------------------------------------------------------
-- 1. SELECT hanya untuk pemegang izin modul
-- ------------------------------------------------------------
drop policy if exists counseling_select on public.counseling_logs;
create policy counseling_select on public.counseling_logs
  for select to authenticated
  using (public.is_staff() and public.has_permission('counseling:read'));

drop policy if exists counseling_participants_select on public.counseling_participants;
create policy counseling_participants_select on public.counseling_participants
  for select to authenticated
  using (public.is_staff() and public.has_permission('counseling:read'));

drop policy if exists health_logs_select on public.health_logs;
create policy health_logs_select on public.health_logs
  for select to authenticated
  using (public.is_staff() and public.has_permission('health:read'));

drop policy if exists health_medicines_select on public.health_medicines;
create policy health_medicines_select on public.health_medicines
  for select to authenticated
  using (public.is_staff() and public.has_permission('health:read'));

-- ------------------------------------------------------------
-- 2. Hubungkan mutasi ke pinjaman aset
-- ------------------------------------------------------------
alter table public.inventory_movements
  add column if not exists asset_loan_id uuid
    references public.asset_loans (id) on delete set null;

create index if not exists inventory_movements_loan_idx
  on public.inventory_movements (asset_loan_id)
  where asset_loan_id is not null;

-- ------------------------------------------------------------
-- 3. Validasi stok sebelum pinjaman disimpan
-- ------------------------------------------------------------
create or replace function public.validate_asset_loan_stock()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_delta integer;
  v_available integer;
  v_name text;
begin
  if new.deleted_at is not null or new.status <> 'borrowed' then
    return new;
  end if;

  if tg_op = 'INSERT' then
    v_delta := new.quantity;
  elsif old.deleted_at is null and old.status = 'borrowed' then
    v_delta := new.quantity - old.quantity;
  else
    -- pinjaman yang dibuka kembali (returned → borrowed)
    v_delta := new.quantity;
  end if;

  if v_delta <= 0 then
    return new;
  end if;

  select quantity, name into v_available, v_name
    from public.inventory_items
   where id = new.item_id;

  if v_available is null then
    raise exception 'Barang inventaris tidak ditemukan';
  end if;

  if v_available < v_delta then
    raise exception 'Stok % tidak cukup: tersedia %, diminta %', v_name, v_available, v_delta;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_validate_asset_loan_stock on public.asset_loans;
create trigger trg_validate_asset_loan_stock
  before insert or update of quantity, status, deleted_at on public.asset_loans
  for each row execute function public.validate_asset_loan_stock();

-- ------------------------------------------------------------
-- 4. Sinkronkan stok lewat ledger mutasi
-- ------------------------------------------------------------
create or replace function public.sync_asset_loan_stock()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_kind text;
  v_qty integer;
  v_was boolean;
  v_is boolean;
begin
  if tg_op = 'INSERT' then
    if new.status = 'borrowed' and new.deleted_at is null then
      v_kind := 'out';
      v_qty := new.quantity;
    end if;
  else
    v_was := old.status = 'borrowed' and old.deleted_at is null;
    v_is := new.status = 'borrowed' and new.deleted_at is null;

    if v_was and not v_is then
      v_kind := 'in';
      v_qty := old.quantity;
    elsif not v_was and v_is then
      v_kind := 'out';
      v_qty := new.quantity;
    elsif v_was and v_is then
      if new.quantity > old.quantity then
        v_kind := 'out';
        v_qty := new.quantity - old.quantity;
      elsif new.quantity < old.quantity then
        v_kind := 'in';
        v_qty := old.quantity - new.quantity;
      end if;
    end if;
  end if;

  if v_kind is null then
    return null;
  end if;

  insert into public.inventory_movements (item_id, kind, quantity, note, actor_id, asset_loan_id)
  values (new.item_id, v_kind, v_qty, 'Peminjaman aset', auth.uid(), new.id);

  return null;
end;
$$;

drop trigger if exists trg_sync_asset_loan_stock on public.asset_loans;
create trigger trg_sync_asset_loan_stock
  after insert or update of quantity, status, deleted_at on public.asset_loans
  for each row execute function public.sync_asset_loan_stock();

-- ------------------------------------------------------------
-- 5. Backfill pinjaman yang masih terbuka
--    Tanpa ini, pengembalian barang lama akan menambah stok yang
--    tidak pernah dikurangi. Hanya dijalankan sekali: mutasi dengan
--    asset_loan_id yang sama tidak dibuat ulang.
-- ------------------------------------------------------------
insert into public.inventory_movements (item_id, kind, quantity, note, actor_id, asset_loan_id)
select l.item_id, 'out', l.quantity, 'Pinjaman aset (backfill 0134)', null, l.id
  from public.asset_loans l
 where l.deleted_at is null
   and l.status = 'borrowed'
   and not exists (
     select 1 from public.inventory_movements m where m.asset_loan_id = l.id
   );

notify pgrst, 'reload schema';

commit;
