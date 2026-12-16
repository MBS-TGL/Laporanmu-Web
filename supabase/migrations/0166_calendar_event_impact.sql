-- ============================================================
-- 0165: Dampak agenda kalender ke absensi & KBM
--
-- academic_calendar_events.impact menyimpan dampak agenda terhadap
-- operasional harian:
--   normal        : KBM berjalan normal
--   non_regular   : KBM non-reguler
--   holiday       : Absensi KBM diliburkan
--   exam_mode     : Mode jadwal ujian
--   grade_deadline: Batas akhir input nilai
--
-- Baris lama diisi dari kategori agar tampilan langsung terisi.
-- ============================================================

alter table public.academic_calendar_events
  add column if not exists impact text;

update public.academic_calendar_events
   set impact = case category
     when 'libur' then 'holiday'
     when 'ujian' then 'exam_mode'
     else 'non_regular'
   end
 where impact is null;

alter table public.academic_calendar_events
  alter column impact set default 'non_regular';
