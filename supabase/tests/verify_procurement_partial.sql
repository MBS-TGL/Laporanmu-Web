-- ============================================================
-- Verifikasi 0153 — terima pengadaan sebagian. Read-only.
-- ============================================================

-- 1. Kolom penanda terima dan signature RPC baru.
select column_name, data_type
  from information_schema.columns
 where table_schema = 'public'
   and table_name = 'procurement_items'
   and column_name = 'received_at';

select p.proname, pg_get_function_identity_arguments(p.oid) as args
  from pg_proc p
 where p.pronamespace = 'public'::regnamespace
   and p.proname = 'procurement_receive';

-- 2. Tidak ada signature lama (uuid) yang tersisa.
select count(*) as signature_lama
  from pg_proc p
 where p.pronamespace = 'public'::regnamespace
   and p.proname = 'procurement_receive'
   and pg_get_function_identity_arguments(p.oid) = 'p_id uuid';

-- 3. Status barang per usulan.
select r.title,
       count(i.id) as total_barang,
       count(i.received_at) as sudah_diterima,
       r.status
  from public.procurement_requests r
  left join public.procurement_items i on i.request_id = r.id
 where r.deleted_at is null
 group by r.id, r.title, r.status
 order by r.requested_at desc
 limit 20;
