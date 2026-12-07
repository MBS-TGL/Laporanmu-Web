-- ============================================================
-- 0109: Rekap Prestasi — perluasan student_achievements
--
-- Menambah kolom yang dibutuhkan rekap lintas santri/kelas/tahun:
--   * semester         : Odd / Even, diturunkan dari tahun ajaran
--   * achievement_type : akademik / non_akademik (opsional)
--   * attachment_url   : lampiran (sertifikat/foto), opsional
--
-- Backfill tahun ajaran dari achieved_at bila kosong; semester dari
-- academic_years. RLS lama (achievements_read/achievements_write) dipakai ulang.
-- Idempoten. Penomoran 0109 (0108 terakhir).
-- ============================================================

alter table public.student_achievements
  add column if not exists semester text,
  add column if not exists achievement_type text,
  add column if not exists attachment_url text;

-- Batasi nilai hanya bila kolom belum punya constraint (idempoten).
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.student_achievements'::regclass
      and conname = 'student_achievements_semester_check'
  ) then
    alter table public.student_achievements
      add constraint student_achievements_semester_check
      check (semester is null or semester in ('Odd', 'Even'));
  end if;
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.student_achievements'::regclass
      and conname = 'student_achievements_type_check'
  ) then
    alter table public.student_achievements
      add constraint student_achievements_type_check
      check (achievement_type is null or achievement_type in ('akademik', 'non_akademik'));
  end if;
end $$;

-- Backfill tahun ajaran dari tanggal prestasi.
update public.student_achievements sa
set academic_year_id = public.resolve_academic_year(sa.achieved_at)
where sa.academic_year_id is null;

-- Backfill semester dari tahun ajaran.
update public.student_achievements sa
set semester = ay.semester
from public.academic_years ay
where sa.semester is null
  and sa.academic_year_id = ay.id;

create index if not exists achievements_recap_idx
  on public.student_achievements (entity_id, academic_year_id, achieved_at desc)
  where deleted_at is null;

create index if not exists achievements_student_idx
  on public.student_achievements (student_id, achieved_at desc)
  where deleted_at is null;
