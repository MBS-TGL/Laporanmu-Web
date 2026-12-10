-- ============================================================
-- Verifikasi 0151 (pengadaan multi-item) + 0152 (badge perawatan).
-- Read-only.
-- ============================================================

-- 1. Tabel anak ada dan semua usulan punya barang.
select
  (select count(*) from public.procurement_items) as baris_barang,
  (select count(*) from public.procurement_requests r
    where r.deleted_at is null
      and not exists (select 1 from public.procurement_items i where i.request_id = r.id)) as usulan_tanpa_barang;

-- 2. RPC penerimaan menyebut loop barang dan total anak.
select proname,
       position('for v_item in' in prosrc) > 0 as loop_barang,
       position('v_total := v_total + v_item.total' in prosrc) > 0 as total_barang
  from pg_proc
 where pronamespace = 'public'::regnamespace and proname = 'procurement_receive';

-- 3. Badge perawatan ada di nav_badges().
select proname,
       position('maintenance_due' in prosrc) > 0 as badge_perawatan,
       position('asset_maintenance' in prosrc) > 0 as baca_jadwal
  from pg_proc
 where pronamespace = 'public'::regnamespace and proname = 'nav_badges';

-- 4. Jumlah jadwal yang memicu badge (<= hari ini + 7).
select count(*) as perawatan_jatuh_tempo
  from public.asset_maintenance
 where deleted_at is null
   and status = 'scheduled'
   and scheduled_at <= current_date + 7;
