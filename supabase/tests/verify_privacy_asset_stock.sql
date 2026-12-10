-- ============================================================
-- Verifikasi 0134 — privasi BK/UKS + stok peminjaman aset
-- Read-only.
-- ============================================================

-- 1. Policy SELECT harus memuat has_permission, bukan is_staff() polos.
select tablename, policyname, qual
  from pg_policies
 where schemaname = 'public'
   and tablename in ('counseling_logs', 'counseling_participants', 'health_logs', 'health_medicines')
   and cmd = 'SELECT'
 order by tablename;

-- 2. Trigger stok terpasang.
select c.relname as tabel, t.tgname as trigger
  from pg_trigger t
  join pg_class c on c.oid = t.tgrelid
 where t.tgrelid = 'public.asset_loans'::regclass
   and not t.tgisinternal
 order by t.tgname;

-- 3. Kolom penghubung ada.
select column_name, data_type
  from information_schema.columns
 where table_schema = 'public'
   and table_name = 'inventory_movements'
   and column_name = 'asset_loan_id';

-- 4. Pinjaman terbuka vs mutasi. Angka harus sama.
select
  (select count(*) from public.asset_loans
    where deleted_at is null and status = 'borrowed') as pinjaman_terbuka,
  (select count(distinct asset_loan_id) from public.inventory_movements
    where asset_loan_id is not null) as pinjaman_termutasi;

-- 5. Pinjaman terbuka yang mutasi terakhirnya bukan 'out'.
--    Harus 0 baris. Kalau ada, stok tidak mencerminkan pinjaman tersebut.
select l.id, i.name as barang, l.quantity,
       (select m.kind
          from public.inventory_movements m
         where m.asset_loan_id = l.id
         order by m.created_at desc
         limit 1) as mutasi_terakhir
  from public.asset_loans l
  join public.inventory_items i on i.id = l.item_id
 where l.deleted_at is null
   and l.status = 'borrowed'
   and coalesce((
     select m.kind
       from public.inventory_movements m
      where m.asset_loan_id = l.id
      order by m.created_at desc
      limit 1
   ), '') <> 'out'
 order by i.name;
