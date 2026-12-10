-- ============================================================
-- 0136: selaraskan body fungsi lama dengan nama baru (employees)
-- ============================================================
-- Catatan penomoran: file ini sebelumnya bernama 0128_..., dan nomor 0128
-- sudah dipakai `0128_dashboard_stats.sql`. Dua sesi menulis migrasi secara
-- bersamaan sehingga nomornya bertabrakan; berkas ini dipindah ke ujung depan
-- (0128 -> 0136) agar unik. Isi SQL tidak berubah. Urutan relatif terhadap
-- 0127 tetap benar, dan skripnya idempoten sehingga aman dijalankan ulang
-- maupun sesudah migrasi lain.
-- 0127 me-rename tabel & kolom. Fungsi yang body-nya masih menyebut nama
-- lama TIDAK ikut berubah (PostgreSQL tidak me-rename identifier di teks
-- body), sehingga panggilan berikutnya gagal saat runtime:
--
--   portal_data()                 -> left join public.teachers, sch.teacher_id
--   task_center()                 -> classes.homeroom_teacher_id
--   admin_integrity_checks()      -> public.teachers, homeroom_teacher_id
--   is_halaqah_musyrif()          -> public.teachers, g.musyrif_id
--   is_halaqah_musyrif_of_student() -> public.teachers
--   is_class_subject_owner()      -> public.teachers, cs.teacher_id
--   (dan fungsi lain yang mungkin belum terdaftar)
--
-- Daripada menyalin ulang body dari migrasi lama (rawan drift, karena bisa
-- saja sudah didefinisikan ulang), migrasi ini mengambil DEFINISI AKTUAL dari
-- katalog (`pg_get_functiondef`), mengganti identifier, lalu membuat ulang.
-- Dengan begitu yang berubah hanya nama objek; perilaku tetap versi terakhir.
--
-- Yang sengaja TIDAK diganti: parameter bernama `p_teacher_id`. Penggantian
-- hanya menyasar identifier berkualifikasi (`.teacher_id`, `public.teachers`,
-- dst), jadi nama parameter RPC tetap sama dan pemanggil tidak perlu berubah.
-- ============================================================

begin;

-- ------------------------------------------------------------
-- 0. Guard: 0127 harus sudah dijalankan.
-- ------------------------------------------------------------
do $$
begin
  if to_regclass('public.employees') is null then
    raise exception 'Tabel public.employees belum ada. Jalankan 0127 terlebih dahulu.';
  end if;
end $$;

-- ------------------------------------------------------------
-- 1. Tulis ulang body fungsi yang masih menyebut nama lama.
-- ------------------------------------------------------------
do $$
declare
  v_rec   record;
  v_def   text;
  v_fixed int := 0;
begin
  for v_rec in
    select p.oid
      from pg_proc p
      join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public'
       and p.prokind = 'f'
       and p.prosrc ~ '(public\.teachers\b|homeroom_teacher_id|\.teacher_id\b|original_teacher_id|substitute_teacher_id|\.verified_by\b|\.coach_id\b)'
  loop
    v_def := pg_get_functiondef(v_rec.oid);

    -- Tabel
    v_def := replace(v_def, 'public.teachers', 'public.employees');

    -- Kolom berkualifikasi (aman: tidak menyentuh parameter `p_teacher_id`)
    v_def := replace(v_def, '.homeroom_teacher_id', '.homeroom_employee_id');
    v_def := replace(v_def, 'homeroom_teacher_id', 'homeroom_employee_id');
    v_def := replace(v_def, 'original_teacher_id', 'original_employee_id');
    v_def := replace(v_def, 'substitute_teacher_id', 'substitute_employee_id');
    v_def := replace(v_def, '.teacher_id', '.employee_id');
    v_def := replace(v_def, '.verified_by', '.verified_by_employee');
    v_def := replace(v_def, '.coach_id', '.coach_employee_id');
    v_def := replace(v_def, 'teacher_attendance', 'employee_attendance');

    execute v_def;
    v_fixed := v_fixed + 1;
  end loop;

  raise notice '0128: % fungsi dibuat ulang dengan nama baru.', v_fixed;
end $$;

-- ------------------------------------------------------------
-- 2. Verifikasi: tidak boleh ada fungsi tersisa yang menyebut nama lama.
--    Bila ada, transaksi digagalkan agar tidak diam-diam rusak.
-- ------------------------------------------------------------
do $$
declare
  v_left text;
begin
  select string_agg(p.oid::regprocedure::text, ', ')
    into v_left
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public'
     and p.prokind = 'f'
     and p.prosrc ~ '(public\.teachers\b|homeroom_teacher_id|\.teacher_id\b|original_teacher_id|substitute_teacher_id)';

  if v_left is not null then
    raise exception 'Masih ada fungsi yang menyebut nama lama: %', v_left;
  end if;
end $$;

-- ------------------------------------------------------------
-- 3. View: beri peringatan bila ada yang masih menunjuk tabel lama.
--    View tidak dibuat ulang otomatis karena bergantung pada kolom; bila
--    ada, perbaiki manual dengan bentuk aslinya.
-- ------------------------------------------------------------
do $$
declare
  v_views text;
begin
  select string_agg(c.relname, ', ')
    into v_views
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public'
     and c.relkind = 'v'
     and pg_get_viewdef(c.oid) ~ 'teachers\b';

  if v_views is not null then
    raise warning 'View masih menyebut nama lama dan perlu diperbaiki manual: %', v_views;
  end if;
end $$;

-- ------------------------------------------------------------
-- 4. Muat ulang cache skema PostgREST.
-- ------------------------------------------------------------
notify pgrst, 'reload schema';

commit;
