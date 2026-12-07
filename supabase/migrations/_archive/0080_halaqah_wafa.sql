-- ------------------------------------------------------------
-- 0080: Tetapkan tingkat Wafa per kelompok halaqah (sekaligus riwayatnya)
--
-- `students.wafa_level` tersimpan per SANTRI, bukan di `halaqah_groups`.
-- Script ini mengisi tingkat semua anggota aktif sebuah kelompok dalam
-- satu jalan, lalu membuat satu baris `wafa_progress` agar tab Wafa di
-- DetailDrawer dan daftar kandidat Munaqosyah tidak kosong.
--
-- Cara pakai:
--   1. Jalankan query (1) untuk melihat nama kelompok & jumlah anggotanya.
--   2. Isi pasangan (nama kelompok, tingkat) di query (2).
--   3. Jalankan query (2). Aman diulang: santri yang sudah di tingkat itu
--      atau lebih tinggi dilewati, dan tidak ada baris riwayat dobel.
--
-- Nilai tingkat yang sah: wafa_1, wafa_2, wafa_3, wafa_4, wafa_5,
-- tajwid, gharib.
--
-- RLS sudah diaktifkan migrasi 0077. Baris di bawah sengaja diulang agar
-- eksplisit dan idempoten; JANGAN pakai FORCE ROW LEVEL SECURITY karena
-- backfill di SQL editor berjalan sebagai owner tabel.
alter table public.wafa_progress enable row level security;

-- Cek cepat: hasil harus true.
select relrowsecurity
from pg_class
where oid = 'public.wafa_progress'::regclass;
-- ------------------------------------------------------------

-- (1) Daftar kelompok aktif dan jumlah anggota
select g.name,
       count(m.id) as anggota
from public.halaqah_groups g
left join public.halaqah_members m
  on m.group_id = g.id and m.deleted_at is null
where g.deleted_at is null
group by g.id, g.name
order by g.name;

-- (2) Pasangan nama kelompok dan tingkat sudah diisi dari hasil query (1).
--     Tetap bisa disesuaikan bila ada kelompok baru atau nama berubah.
with target(group_name, level) as (
  values
    ('Kelompok Wafa 1 - Rudi', 'wafa_1'::public.wafa_level),
    ('Kelompok Wafa 2 - Asri', 'wafa_2'::public.wafa_level),
    ('Kelompok Wafa 3 - Mas''ad', 'wafa_3'::public.wafa_level),
    ('Kelompok Wafa 4 - Abdi', 'wafa_4'::public.wafa_level),
    ('Kelompok Wafa 4 - Rizal', 'wafa_4'::public.wafa_level),
    ('Kelompok Wafa 5 - Farhan', 'wafa_5'::public.wafa_level),
    ('Kelompok Wafa 5 - Huda', 'wafa_5'::public.wafa_level),
    ('Kelompok Wafa 5 - Jimi', 'wafa_5'::public.wafa_level),
    ('Kelompok Wafa Gharib - Pram', 'gharib'::public.wafa_level),
    ('Kelompok Wafa Tajwid - Arif', 'tajwid'::public.wafa_level),
    ('Kelompok Wafa Tajwid - Jaelani', 'tajwid'::public.wafa_level),
    ('Kelompok Wafa Tajwid - Nasihin', 'tajwid'::public.wafa_level),
    ('Kelompok Wafa Tajwid - Riffandi', 'tajwid'::public.wafa_level),
    ('Kelompok Wafa Tajwid - Wafiq', 'tajwid'::public.wafa_level)
),
urutan(level, posisi) as (
  values
    ('wafa_1'::public.wafa_level, 1),
    ('wafa_2'::public.wafa_level, 2),
    ('wafa_3'::public.wafa_level, 3),
    ('wafa_4'::public.wafa_level, 4),
    ('wafa_5'::public.wafa_level, 5),
    ('tajwid'::public.wafa_level, 6),
    ('gharib'::public.wafa_level, 7)
),
candidate as (
  select distinct on (s.id) s.id as student_id, t.level
  from target t
  join public.halaqah_groups g
    on g.name = t.group_name and g.deleted_at is null
  join public.halaqah_members m
    on m.group_id = g.id and m.deleted_at is null
  join public.students s
    on s.id = m.student_id and s.deleted_at is null
  left join urutan cur on cur.level = s.wafa_level
  left join urutan tgt on tgt.level = t.level
  where s.wafa_level is null or cur.posisi < tgt.posisi
  order by s.id, tgt.posisi desc
),
updated as (
  update public.students s
  set wafa_level = c.level,
      wafa_level_updated_at = now()
  from candidate c
  where s.id = c.student_id
    and s.wafa_level is distinct from c.level
  returning s.id, c.level
)
insert into public.wafa_progress (student_id, level, exam_date, notes)
select u.id, u.level, current_date, 'Ditetapkan dari tingkat kelompok halaqah.'
from updated u
where not exists (
  select 1
  from public.wafa_progress w
  where w.student_id = u.id and w.deleted_at is null
);

-- (3) Cek hasil
select level, count(*) as jumlah
from public.wafa_progress
where deleted_at is null
group by level
order by level;
