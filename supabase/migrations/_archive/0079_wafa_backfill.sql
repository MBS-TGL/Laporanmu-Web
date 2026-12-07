-- ------------------------------------------------------------
-- 0079: Backfill riwayat ujian Wafa dari `students.wafa_level`
--
-- Tingkat Wafa yang diisi lewat form santri tersimpan di kolom
-- `students.wafa_level`, tetapi tidak membuat baris di `wafa_progress`.
-- Akibatnya tab Wafa di DetailDrawer dan daftar kandidat Munaqosyah
-- di Halaqah tampak kosong walaupun badge tingkat sudah terisi.
--
-- Skrip ini aman dijalankan ulang: hanya santri yang belum punya baris
-- riwayat aktif yang disalin. Satu santri mendapat satu baris.
-- ------------------------------------------------------------

-- Pratinjau (opsional): lihat siapa yang akan disalin sebelum insert.
select s.name,
       s.registration_code,
       s.wafa_level,
       coalesce(s.wafa_level_updated_at, s.created_at, now())::date as exam_date
from public.students s
where s.wafa_level is not null
  and s.deleted_at is null
  and not exists (
    select 1
    from public.wafa_progress w
    where w.student_id = s.id
      and w.deleted_at is null
  )
order by s.name;

-- Jalankan ini untuk menyalin.
insert into public.wafa_progress (student_id, level, exam_date, notes)
select s.id,
       s.wafa_level,
       coalesce(s.wafa_level_updated_at, s.created_at, now())::date,
       'Dipindahkan dari tingkat Wafa yang tersimpan di profil santri.'
from public.students s
where s.wafa_level is not null
  and s.deleted_at is null
  and not exists (
    select 1
    from public.wafa_progress w
    where w.student_id = s.id
      and w.deleted_at is null
  );

-- Cek hasil: jumlah baris per tingkat.
select level, count(*) as jumlah
from public.wafa_progress
where deleted_at is null
group by level
order by level;
