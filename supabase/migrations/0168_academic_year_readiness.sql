-- ============================================================
-- 0168: Kesiapan kunci tahun ajaran + guard server lock_academic_year
--
-- academic_year_readiness(p_year_id) -> jsonb ringkas untuk checklist
-- Transisi & Tutup Semester. security invoker agar RLS berlaku.
-- lock_academic_year menolak bila butir kesiapan belum lengkap.
-- ============================================================

create or replace function public.academic_year_readiness(p_year_id uuid)
returns jsonb
language sql
stable
security invoker
set search_path = public
as $$
  with
  cls as (
    select c.id
      from public.classes c
     where c.academic_year_id = p_year_id
       and c.deleted_at is null
  ),
  cs as (
    select cs.id, cs.class_id
      from public.class_subjects cs
      join cls on cls.id = cs.class_id
     where cs.academic_year_id = p_year_id
       and cs.deleted_at is null
  ),
  scored_cs as (
    select distinct cs.id
      from cs
      join public.assessments a
        on a.class_subject_id = cs.id
       and a.deleted_at is null
      join public.assessment_scores sc
        on sc.assessment_id = a.id
  ),
  cs_count as (
    select cs.class_id,
           count(*)::int as total,
           count(scored_cs.id)::int as scored
      from cs
      left join scored_cs on scored_cs.id = cs.id
     group by cs.class_id
  )
  select jsonb_build_object(
    'classesCount', (select count(*) from cls),
    'classSubjectsCount', (select count(*) from cs),
    'classesWithoutSubjects', (
      select count(*)
        from cls
       where not exists (select 1 from cs where cs.class_id = cls.id)
    ),
    'classesWithoutGrades', (
      select count(*) from cs_count where cs_count.scored < cs_count.total
    ),
    'finalReportClasses', (
      select count(distinct r.class_id)
        from public.student_semester_reports r
       where r.academic_year_id = p_year_id
         and r.report_type = 'general'
         and r.finalized_at is not null
         and r.class_id is not null
    ),
    'assignmentsCount', (
      select count(*)
        from public.position_assignments pa
       where pa.academic_year_id = p_year_id
         and pa.deleted_at is null
    ),
    'slotsCount', (
      select count(*)
        from public.time_slots ts
       where ts.academic_year_id = p_year_id
         and ts.deleted_at is null
    ),
    'hasGradeConfig', exists (
      select 1
        from public.grade_configs gc
       where gc.academic_year_id = p_year_id
         and gc.deleted_at is null
    )
  );
$$;

revoke execute on function public.academic_year_readiness(uuid) from public, anon;
grant execute on function public.academic_year_readiness(uuid) to authenticated;

create or replace function public.lock_academic_year(p_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_readiness jsonb;
  v_blockers text[] := array[]::text[];
  v_classes integer;
  v_subjects_missing integer;
  v_grades_missing integer;
  v_reports integer;
  v_assignments integer;
begin
  if not public.has_any_role(array['developer', 'admin']::public.app_role[]) then
    raise exception 'Hanya developer atau admin yang dapat mengunci tahun ajaran';
  end if;

  if not exists (
    select 1 from public.academic_years
     where id = p_id and deleted_at is null
  ) then
    raise exception 'Tahun ajaran tidak ditemukan';
  end if;

  v_readiness := public.academic_year_readiness(p_id);
  v_classes := coalesce((v_readiness ->> 'classesCount')::integer, 0);
  v_subjects_missing := coalesce((v_readiness ->> 'classesWithoutSubjects')::integer, 0);
  v_grades_missing := coalesce((v_readiness ->> 'classesWithoutGrades')::integer, 0);
  v_reports := coalesce((v_readiness ->> 'finalReportClasses')::integer, 0);
  v_assignments := coalesce((v_readiness ->> 'assignmentsCount')::integer, 0);

  if v_classes = 0 then
    v_blockers := array_append(v_blockers, 'belum ada rombel');
  else
    if v_subjects_missing > 0 then
      v_blockers := array_append(v_blockers, format('%s kelas belum punya mapel', v_subjects_missing));
    end if;
    if v_grades_missing > 0 then
      v_blockers := array_append(v_blockers, format('%s kelas belum lengkap penilaian', v_grades_missing));
    end if;
    if v_reports < v_classes then
      v_blockers := array_append(
        v_blockers,
        format('%s kelas belum menerbitkan rapor semester', v_classes - v_reports)
      );
    end if;
  end if;
  if v_assignments = 0 then
    v_blockers := array_append(v_blockers, 'belum ada penugasan jabatan');
  end if;

  if coalesce(array_length(v_blockers, 1), 0) > 0 then
    raise exception 'Tahun ajaran belum siap dikunci: %', array_to_string(v_blockers, '; ')
      using errcode = 'P0001';
  end if;

  update public.academic_years
     set is_locked = true,
         locked_at = now(),
         locked_by = auth.uid()
   where id = p_id;
end;
$$;

revoke execute on function public.lock_academic_year(uuid) from public, anon;
grant execute on function public.lock_academic_year(uuid) to authenticated;
