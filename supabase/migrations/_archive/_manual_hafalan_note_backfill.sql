-- ============================================================
-- 01xx (jalankan manual): migrasi teks lama "hafalan di luar Juz 30-26"
-- ke capaian juz per santri (`extras.oral_juz`).
--
-- LATAR
-- Sebelum ada pemilih capaian juz, guru menulis rentang hafalan sebagai teks
-- bebas di `student_semester_reports.extras.hafalan_note` (mis. "Juz 30–25, 1–5").
-- Kolom input itu sudah dihapus dari layar, tetapi teks yang sudah tersimpan
-- tetap dicetak (kompatibilitas arsip). Migrasi ini menyalinnya ke `oral_juz`
-- agar baris juz di rapor lisan benar-benar muncul dan bisa dinilai.
--
-- PENTING: jalankan TAHAP 1 dulu dan periksa hasilnya. Jangan langsung TAHAP 2.
-- Parser SQL di bawah sengaja konservatif (sama aturannya dengan
-- `parseOralJuzText` di klien): wajib ada kata "juz", hanya angka 1..30, dan
-- rentang hampir penuh (>= 30 juz) hanya diambil titik awalnya.
--
-- Tidak ada migrasi otomatis pada file bernomor: file ini TIDAK dijalankan
-- otomatis oleh alat migrasi. Simpan sebagai 0113_hafalan_backfill.sql bila
-- ingin dijalankan seperti migrasi lain.
-- ============================================================

-- ------------------------------------------------------------
-- TAHAP 1 — PRATINJAU. Tidak mengubah apa pun.
-- Periksa kolom `usul` sebelum lanjut. Baris dengan usul NULL tidak akan
-- diubah (teks tidak mengandung pola juz yang aman).
-- ------------------------------------------------------------
create or replace function pg_temp.juz_dari_teks(teks text)
returns int[]
language plpgsql
immutable
as $$
declare
  hasil int[] := '{}';
  r record;
  i int;
  step int;
begin
  if teks is null or teks !~* 'juz' then
    return null;
  end if;

  -- Rentang: "30-25", "30–25", "1 .. 5". Rentang hampir penuh dianggap salah tulis.
  for r in
    select (m[1])::int as a, (m[2])::int as b
      from regexp_matches(teks, '([0-9]{1,2})\s*(?:-|–|—|\.\.)\s*([0-9]{1,2})', 'g') as m
  loop
    if r.a between 1 and 30 and r.b between 1 and 30 then
      if abs(r.b - r.a) + 1 >= 30 then
        hasil := hasil || r.a;
      else
        step := case when r.b >= r.a then 1 else -1 end;
        for i in 0..abs(r.b - r.a) loop
          hasil := hasil || (r.a + i * step);
        end loop;
      end if;
    end if;
  end loop;

  -- Angka tunggal di luar rentang.
  for r in
    select (m[1])::int as a
      from regexp_matches(teks, '([0-9]{1,2})', 'g') as m
  loop
    if r.a between 1 and 30 then
      hasil := hasil || r.a;
    end if;
  end loop;

  -- Unik, urut menurun seperti kebiasaan guru (Juz 30 dulu).
  select array_agg(distinct x order by x desc) into hasil from unnest(hasil) as x;
  return case when coalesce(array_length(hasil, 1), 0) = 0 then null else hasil end;
end;
$$;

with calon as (
  select
    r.id,
    s.name as siswa,
    r.semester,
    r.extras ->> 'hafalan_note' as teks_lama,
    pg_temp.juz_dari_teks(r.extras ->> 'hafalan_note') as usul
  from public.student_semester_reports r
  join public.students s on s.id = r.student_id
  where r.report_type = 'pondok_oral'
    and coalesce(r.extras ->> 'hafalan_note', '') <> ''
    and not (r.extras ? 'oral_juz')
)
select
  siswa,
  semester,
  teks_lama,
  usul,
  case when usul is null then 'TIDAK DIISI' else 'akan diisi' end as tindakan
from calon
order by siswa;

-- ------------------------------------------------------------
-- TAHAP 2 — ISI. Hanya baris yang belum punya oral_juz dan punya pola juz.
-- Idempoten: menjalankan ulang tidak menimpa oral_juz yang sudah ada.
-- ------------------------------------------------------------
-- update public.student_semester_reports r
--    set extras = jsonb_set(r.extras, '{oral_juz}', to_jsonb(pg_temp.juz_dari_teks(r.extras ->> 'hafalan_note')), true)
--  where r.report_type = 'pondok_oral'
--    and pg_temp.juz_dari_teks(r.extras ->> 'hafalan_note') is not null
--    and not (r.extras ? 'oral_juz')
--    and r.finalized_at is null;   -- rapor final tidak diubah otomatis

-- ------------------------------------------------------------
-- TAHAP 3 — VERIFIKASI.
-- ------------------------------------------------------------
-- select count(*) filter (where not (extras ? 'oral_juz')) as belum_migrasi,
--        count(*) filter (where extras ? 'oral_juz')     as sudah_migrasi,
--        count(*)                                        as total_lisan
--   from public.student_semester_reports
--  where report_type = 'pondok_oral';

-- Rapor final sengaja dilewati (snapshot tidak boleh berubah). Daftar yang
-- perlu dicek manual:
-- select s.name, r.semester, r.academic_year_id, r.extras ->> 'hafalan_note'
--   from public.student_semester_reports r
--   join public.students s on s.id = r.student_id
--  where r.report_type = 'pondok_oral'
--    and r.finalized_at is not null
--    and coalesce(r.extras ->> 'hafalan_note', '') <> ''
--    and not (r.extras ? 'oral_juz')
--  order by s.name;
