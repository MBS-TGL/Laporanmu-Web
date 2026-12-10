-- ============================================================
-- Verifikasi migrasi 0130, 0131, 0132
-- Read-only. Jalankan di Supabase SQL Editor.
-- ============================================================

-- 1. Semua tabel baru ada. Harus 12 baris.
select table_name
  from information_schema.tables
 where table_schema = 'public'
   and table_name in (
     'staff_leaves', 'staff_documents',
     'curriculum_docs', 'supervisions', 'asset_tickets', 'asset_loans',
     'scholarships', 'coop_products', 'coop_sales', 'zis_donations',
     'rkas_items', 'helpdesk_tickets', 'payroll_items', 'lms_materials'
   )
 order by table_name;

-- 2. Trigger wajib per tabel: updated_at, entity default, dan (bila ada
--    kolom tanggal) guard_year. Hasil harus memuat ketiganya untuk tabel
--    yang punya tanggal.
select c.relname as tabel, t.tgname as trigger
  from pg_trigger t
  join pg_class c on c.oid = t.tgrelid
  join pg_namespace n on n.oid = c.relnamespace
 where n.nspname = 'public'
   and not t.tgisinternal
   and c.relname in (
     'staff_leaves', 'staff_documents', 'curriculum_docs', 'supervisions',
     'asset_tickets', 'asset_loans', 'scholarships', 'coop_products',
     'coop_sales', 'zis_donations', 'rkas_items', 'helpdesk_tickets',
     'payroll_items', 'lms_materials'
   )
 order by c.relname, t.tgname;

-- 3. RLS aktif di semua tabel baru. Harus 14 baris dengan rls = true.
select c.relname as tabel, c.relrowsecurity as rls
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
 where n.nspname = 'public'
   and c.relname in (
     'staff_leaves', 'staff_documents', 'curriculum_docs', 'supervisions',
     'asset_tickets', 'asset_loans', 'scholarships', 'coop_products',
     'coop_sales', 'zis_donations', 'rkas_items', 'helpdesk_tickets',
     'payroll_items', 'lms_materials'
   )
 order by c.relname;

-- 4. Setiap tabel punya entity_scope (restrictive) + policy CRUD.
select tablename, policyname, permissive, cmd
  from pg_policies
 where schemaname = 'public'
   and tablename in (
     'staff_leaves', 'staff_documents', 'curriculum_docs', 'supervisions',
     'asset_tickets', 'asset_loans', 'scholarships', 'coop_products',
     'coop_sales', 'zis_donations', 'rkas_items', 'helpdesk_tickets',
     'payroll_items', 'lms_materials'
   )
 order by tablename, policyname;

-- 5. Izin modul baru untuk role yang dikonfigurasi.
--    Harus ada curriculum:* dan helpdesk:* untuk manager.
select role_key, permission
  from public.role_permissions
 where permission like 'curriculum:%' or permission like 'helpdesk:%'
 order by role_key, permission;

-- 6. Tidak ada constraint bernama lama yang tersisa.
select conname
  from pg_constraint
 where connamespace = 'public'::regnamespace
   and conname like '%teacher%';
