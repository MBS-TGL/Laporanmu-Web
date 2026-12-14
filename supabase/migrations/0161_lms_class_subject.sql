-- ============================================================
-- 0161: LMS → class_subject
--
--   lms_materials.class_subject_id diisi otomatis dari pasangan
--   kelas + mapel (tahun ajaran aktif) saat materi disimpan.
-- ============================================================

begin;

alter table public.lms_materials
  add column if not exists class_subject_id uuid
    references public.class_subjects (id) on delete set null;

create index if not exists lms_materials_class_subject_idx
  on public.lms_materials (class_subject_id) where deleted_at is null;

create or replace function public.set_lms_class_subject()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_year uuid;
begin
  if new.class_id is null or new.subject_id is null then
    return new;
  end if;

  v_year := new.academic_year_id;
  if v_year is null then
    select id into v_year
      from public.academic_years
     where is_active and deleted_at is null
     limit 1;
  end if;

  select id into new.class_subject_id
    from public.class_subjects
   where class_id = new.class_id
     and subject_id = new.subject_id
     and deleted_at is null
     and (v_year is null or academic_year_id = v_year)
   limit 1;

  return new;
end;
$$;

drop trigger if exists trg_lms_materials_class_subject on public.lms_materials;
create trigger trg_lms_materials_class_subject
  before insert or update of class_id, subject_id, academic_year_id on public.lms_materials
  for each row execute function public.set_lms_class_subject();

-- Backfill materi lama yang sudah punya kelas + mapel.
update public.lms_materials m
   set class_subject_id = cs.id
  from public.class_subjects cs
 where m.class_subject_id is null
   and m.class_id = cs.class_id
   and m.subject_id = cs.subject_id
   and cs.deleted_at is null
   and m.deleted_at is null;

notify pgrst, 'reload schema';

commit;
