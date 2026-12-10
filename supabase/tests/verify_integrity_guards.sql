-- ============================================================
-- Verifikasi 0145 — guard stok obat & bentrok jadwal ujian.
-- Read-only.
-- ============================================================

-- 1. Trigger guard terpasang.
select c.relname as tabel, t.tgname as trigger
  from pg_trigger t
  join pg_class c on c.oid = t.tgrelid
 where not t.tgisinternal
   and t.tgname in ('trg_guard_medicine_stock', 'trg_guard_exam_schedule_conflict')
 order by c.relname;

-- 2. Fungsi guard memuat pesan yang diharapkan.
select proname,
       position('Stok obat hanya boleh diubah lewat mutasi stok' in prosrc) > 0 as guard_stok,
       position('Bentrok dengan' in prosrc) > 0 as guard_bentrok
  from pg_proc
 where pronamespace = 'public'::regnamespace
   and proname in ('guard_medicine_stock', 'guard_exam_schedule_conflict')
 order by proname;

-- 3. Uji cepat: perubahan stok langsung harus GAGAL.
--    Jalankan manual di SQL editor (dalam transaksi agar bisa rollback):
--
--    begin;
--    update public.health_medicines set stock = stock + 1
--     where id = (select id from public.health_medicines limit 1);
--    rollback;
--
--    Harapan: ERROR "Stok obat hanya boleh diubah lewat mutasi stok".

-- 4. Uji bentrok: dua jadwal ruang sama pada jam beririsan harus GAGAL.
--    begin;
--    insert into public.exam_schedules (title, exam_date, start_time, end_time, room)
--    values ('Uji A', current_date, '08:00', '09:00', 'R1'),
--           ('Uji B', current_date, '08:30', '09:30', 'R1');
--    rollback;
--
--    Harapan: ERROR "Bentrok dengan ...".
