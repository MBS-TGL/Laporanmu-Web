-- ============================================================
-- Verifikasi 0154 (denda) + 0155 (keterkaitan akademik). Read-only.
-- ============================================================

-- 1. Kolom pembayaran denda dan RPC-nya.
select column_name
  from information_schema.columns
 where table_schema = 'public'
   and table_name = 'book_loans'
   and column_name in ('fine_paid_at', 'fine_method')
 order by column_name;

select proname, pg_get_function_identity_arguments(oid) as args
  from pg_proc
 where pronamespace = 'public'::regnamespace and proname = 'pay_library_fine';

-- 2. Kolom keterkaitan akademik.
select table_name, column_name
  from information_schema.columns
 where table_schema = 'public'
   and (
     (table_name = 'lms_materials' and column_name = 'subject_id')
     or (table_name = 'exam_schedules' and column_name = 'exam_id')
   )
 order by table_name;

-- 3. Distribusi data yang sudah terhubung.
select
  (select count(*) from public.lms_materials where deleted_at is null and subject_id is not null) as materi_bermapel,
  (select count(*) from public.exam_schedules where deleted_at is null and exam_id is not null) as jadwal_terhubung_cbt,
  (select count(*) from public.book_loans where fine_paid and fine_method is not null) as denda_bermetode;
