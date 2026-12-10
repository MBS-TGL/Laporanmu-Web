-- ============================================================
-- Verifikasi 0142 (pengadaan & perawatan) + 0143 (ledger obat,
-- reservasi buku). Read-only.
-- ============================================================

-- 1. Tabel baru ada.
select table_name
  from information_schema.tables
 where table_schema = 'public'
   and table_name in ('procurement_requests', 'asset_maintenance',
                      'health_medicine_movements', 'book_reservations')
 order by table_name;

-- 2. Trigger inti.
select c.relname as tabel, t.tgname as trigger
  from pg_trigger t
  join pg_class c on c.oid = t.tgrelid
 where not t.tgisinternal
   and c.relname in ('procurement_requests', 'asset_maintenance',
                     'health_medicine_movements', 'book_reservations')
 order by c.relname, t.tgname;

-- 3. RPC penerimaan dan sinkronisasi stok obat.
select proname,
       position('realized_amount = realized_amount + v_req.total' in prosrc) > 0 as tulis_rkas,
       position('stock = stock + new.quantity' in prosrc) > 0 as tambah_stok
  from pg_proc
 where pronamespace = 'public'::regnamespace
   and proname in ('procurement_receive', 'apply_medicine_movement')
 order by proname;

-- 4. Policy tulis memakai modul yang benar.
select tablename, policyname, qual, with_check
  from pg_policies
 where schemaname = 'public'
   and tablename in ('procurement_requests', 'asset_maintenance',
                     'health_medicine_movements', 'book_reservations')
   and policyname like 'rbac_%'
 order by tablename, policyname;

-- 5. Jumlah data (kosong itu wajar pada instalasi baru).
select
  (select count(*) from public.procurement_requests where deleted_at is null) as pengadaan,
  (select count(*) from public.asset_maintenance where deleted_at is null) as perawatan,
  (select count(*) from public.health_medicine_movements) as mutasi_obat,
  (select count(*) from public.book_reservations where deleted_at is null) as reservasi;
