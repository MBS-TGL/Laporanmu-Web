-- ============================================================
-- Verifikasi 0144 — jadwal ujian. Read-only.
-- ============================================================

-- 1. Tabel & kolom kunci.
select column_name, data_type
  from information_schema.columns
 where table_schema = 'public'
   and table_name = 'exam_schedules'
   and column_name in ('exam_date', 'start_time', 'end_time', 'room', 'supervisor_id')
 order by column_name;

-- 2. Trigger arsip + entity.
select c.relname as tabel, t.tgname as trigger
  from pg_trigger t
  join pg_class c on c.oid = t.tgrelid
 where not t.tgisinternal and c.relname = 'exam_schedules'
 order by t.tgname;

-- 3. Policy tulis memakai modul schedules.
select policyname, qual, with_check
  from pg_policies
 where schemaname = 'public' and tablename = 'exam_schedules' and policyname like 'rbac_%'
 order by policyname;

-- 4. Isi jadwal (kosong itu wajar).
select exam_date, start_time, end_time, title, room,
       (select name from public.classes c where c.id = e.class_id) as kelas,
       (select name from public.employees m where m.id = e.supervisor_id) as pengawas
  from public.exam_schedules e
 where deleted_at is null
 order by exam_date, start_time
 limit 20;
