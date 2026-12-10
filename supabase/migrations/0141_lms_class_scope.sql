-- ============================================================
-- 0141: tugas LMS per kelas
--
--   lms_materials.class_id   null = untuk semua kelas
--   lms_student_assignments  ganti daftar publik: validasi kode + PIN,
--                            lalu hanya mengembalikan tugas kelas santri
--   lms_submit_assignment    menolak tugas milik kelas lain
-- ============================================================

begin;

alter table public.lms_materials
  add column if not exists class_id uuid references public.classes (id) on delete set null;

create index if not exists lms_materials_class_idx
  on public.lms_materials (class_id) where deleted_at is null;

-- ------------------------------------------------------------
-- Daftar tugas untuk satu santri (setelah kode + PIN benar)
-- ------------------------------------------------------------
create or replace function public.lms_student_assignments(p_code text, p_pin text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_student record;
  v_prefix text;
  v_failures integer;
  v_class_name text;
begin
  if coalesce(trim(p_code), '') = '' or coalesce(trim(p_pin), '') = '' then
    return jsonb_build_object('error', 'Kode registrasi dan PIN wajib diisi');
  end if;

  v_prefix := upper(trim(p_code));

  select count(*) into v_failures
    from public.guardian_login_attempts
   where code_prefix = v_prefix
     and attempted_at > now() - interval '10 minutes';

  if v_failures >= 10 then
    return jsonb_build_object('error', 'Terlalu banyak percobaan. Coba lagi dalam 10 menit.');
  end if;

  select s.id, s.name, s.class_id
    into v_student
    from public.students s
   where upper(trim(s.registration_code)) = v_prefix
     and s.pin = trim(p_pin)
     and s.deleted_at is null
   limit 1;

  if not found then
    perform public._guardian_log_failure(p_code);
    return jsonb_build_object('error', 'Kode registrasi atau PIN salah');
  end if;

  delete from public.guardian_login_attempts where code_prefix = v_prefix;

  select name into v_class_name from public.classes where id = v_student.class_id;

  return jsonb_build_object(
    'student', jsonb_build_object(
      'id', v_student.id,
      'name', v_student.name,
      'class_name', v_class_name
    ),
    'assignments', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', m.id,
        'title', m.title,
        'description', m.description,
        'published_at', m.published_at,
        'due_at', m.due_at
      ) order by m.published_at desc), '[]'::jsonb)
      from public.lms_materials m
      where m.kind = 'tugas'
        and m.deleted_at is null
        and (m.class_id is null or m.class_id = v_student.class_id)
    )
  );
end;
$$;

revoke execute on function public.lms_student_assignments(text, text)
  from public, anon, authenticated;
grant execute on function public.lms_student_assignments(text, text)
  to anon, authenticated;

-- ------------------------------------------------------------
-- Kumpulkan tugas — dengan validasi kelas
-- ------------------------------------------------------------
create or replace function public.lms_submit_assignment(
  p_code text,
  p_pin text,
  p_material_id uuid,
  p_file_url text,
  p_note text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_student record;
  v_material record;
  v_prefix text;
  v_failures integer;
  v_id uuid;
begin
  if p_material_id is null then
    return jsonb_build_object('error', 'Pilih tugas yang dikumpulkan');
  end if;

  if coalesce(trim(p_code), '') = '' or coalesce(trim(p_pin), '') = '' then
    return jsonb_build_object('error', 'Kode registrasi dan PIN wajib diisi');
  end if;

  if coalesce(trim(p_file_url), '') = '' then
    return jsonb_build_object('error', 'Tautan tugas wajib diisi');
  end if;

  select id, kind, entity_id, academic_year_id, class_id
    into v_material
    from public.lms_materials
   where id = p_material_id
     and deleted_at is null;

  if not found or v_material.kind <> 'tugas' then
    return jsonb_build_object('error', 'Tugas tidak ditemukan');
  end if;

  v_prefix := upper(trim(p_code));

  select count(*) into v_failures
    from public.guardian_login_attempts
   where code_prefix = v_prefix
     and attempted_at > now() - interval '10 minutes';

  if v_failures >= 10 then
    return jsonb_build_object('error', 'Terlalu banyak percobaan. Coba lagi dalam 10 menit.');
  end if;

  select id, name, class_id
    into v_student
    from public.students
   where upper(trim(registration_code)) = v_prefix
     and pin = trim(p_pin)
     and deleted_at is null
   limit 1;

  if not found then
    perform public._guardian_log_failure(p_code);
    return jsonb_build_object('error', 'Kode registrasi atau PIN salah');
  end if;

  if v_material.class_id is not null
     and v_material.class_id is distinct from v_student.class_id then
    return jsonb_build_object('error', 'Tugas ini bukan untuk kelasmu');
  end if;

  delete from public.guardian_login_attempts where code_prefix = v_prefix;

  insert into public.lms_submissions (
    entity_id, academic_year_id, material_id, student_id, file_url, note
  ) values (
    v_material.entity_id, v_material.academic_year_id, p_material_id, v_student.id,
    trim(p_file_url), nullif(trim(p_note), '')
  )
  on conflict (material_id, student_id) do update
    set file_url = excluded.file_url,
        note = excluded.note,
        status = 'submitted',
        score = null,
        graded_at = null,
        graded_by = null,
        submitted_at = current_date,
        deleted_at = null,
        updated_at = now()
  returning id into v_id;

  return jsonb_build_object(
    'ok', true,
    'submission_id', v_id,
    'student_name', v_student.name
  );
end;
$$;

-- Daftar global tanpa identitas tidak dipakai lagi.
drop function if exists public.lms_public_assignments();

notify pgrst, 'reload schema';

commit;
