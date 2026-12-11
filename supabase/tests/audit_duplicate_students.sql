-- ============================================================
-- Audit data santri dobel — READ ONLY.
--
-- Jalankan di SQL Editor dan tinjau hasilnya. Skrip ini tidak
-- mengubah data. Kandidat duplikat = nama sama + kode registrasi
-- sama (kode registrasi tidak boleh dipakai dua santri aktif).
--
-- Setelah daftar disetujui pemilik data, baru gunakan template
-- soft delete di bagian bawah (dikomentari) untuk MENYEMBUNYIKAN
-- baris duplikat, bukan menghapus permanen.
-- ============================================================

select
  s.name,
  s.registration_code,
  count(*) as jumlah,
  array_agg(s.id order by s.created_at) as ids,
  array_agg(s.created_at order by s.created_at) as dibuat
from public.students s
where s.deleted_at is null
  and s.registration_code is not null
  and btrim(s.registration_code) <> ''
group by s.name, s.registration_code
having count(*) > 1
order by jumlah desc, s.name;

-- Cek juga nama sama tanpa kode registrasi (mungkin saudara kembar,
-- jangan otomatis dianggap duplikat).
select
  s.name,
  count(*) as jumlah,
  array_agg(s.id order by s.created_at) as ids
from public.students s
where s.deleted_at is null
  and (s.registration_code is null or btrim(s.registration_code) = '')
group by s.name
having count(*) > 1
order by jumlah desc, s.name;

-- ------------------------------------------------------------
-- Template pembersihan (JANGAN dijalankan tanpa tinjauan).
--
-- Menyimpan satu baris tertua per (nama, kode registrasi) dan
-- menandai sisanya deleted_at. Ganti `where` bila hanya sebagian
-- pasangan yang ingin dibersihkan.
--
-- with ranked as (
--   select id,
--          row_number() over (
--            partition by name, registration_code
--            order by created_at, id
--          ) as rn
--     from public.students
--    where deleted_at is null
--      and registration_code is not null
--      and btrim(registration_code) <> ''
-- )
-- update public.students s
--    set deleted_at = now()
--   from ranked r
--  where s.id = r.id
--    and r.rn > 1;
-- ------------------------------------------------------------
