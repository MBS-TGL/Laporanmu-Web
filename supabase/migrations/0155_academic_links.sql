-- ============================================================
-- 0155: keterkaitan akademik
--
--   lms_materials.subject_id   materi/tugas terikat ke mata pelajaran
--   exam_schedules.exam_id     jadwal ujian menunjuk sesi cbt_exams
--
-- Keduanya opsional (on delete set null) agar data lama tetap valid.
-- ============================================================

begin;

alter table public.lms_materials
  add column if not exists subject_id uuid
    references public.subjects (id) on delete set null;

create index if not exists lms_materials_subject_idx
  on public.lms_materials (subject_id) where deleted_at is null;

alter table public.exam_schedules
  add column if not exists exam_id uuid
    references public.cbt_exams (id) on delete set null;

create index if not exists exam_schedules_exam_idx
  on public.exam_schedules (exam_id) where deleted_at is null;

notify pgrst, 'reload schema';

commit;
