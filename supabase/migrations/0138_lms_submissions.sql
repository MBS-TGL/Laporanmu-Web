-- ============================================================
-- 0138: pengumpulan tugas LMS tanpa akun
--
-- Santri mengumpulkan lewat halaman publik dengan kode registrasi + PIN,
-- jalur yang sama dengan portal wali (`check_student` + rate limit
-- `guardian_login_attempts`). Tidak ada akun santri yang dibuat.
--
--   lms_materials.due_at      tenggat (opsional)
--   lms_submissions           satu baris per (tugas, santri); kirim ulang
--                             menimpa tautan sebelumnya
--   lms_public_assignments()  daftar tugas untuk halaman publik
--   lms_submit_assignment()   validasi PIN + simpan pengumpulan
-- ============================================================

begin;

alter table public.lms_materials
  add column if not exists due_at date;

create table if not exists public.lms_submissions (
  id               uuid primary key default gen_random_uuid(),
  entity_id        uuid references public.entities (id) on delete cascade,
  academic_year_id uuid references public.academic_years (id) on delete set null,
  material_id      uuid not null references public.lms_materials (id) on delete cascade,
  student_id       uuid not null references public.students (id) on delete cascade,
  file_url         text not null,
  note             text,
  status           text not null default 'submitted' check (status in ('submitted', 'graded')),
  score            smallint check (score is null or (score >= 0 and score <= 100)),
  graded_at        timestamptz,
  graded_by        uuid references public.profiles (id) on delete set null,
  submitted_at     date not null default current_date,
  deleted_at       timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  unique (material_id, student_id)
);

create index if not exists lms_submissions_material_idx
  on public.lms_submissions (material_id) where deleted_at is null;
create index if not exists lms_submissions_student_idx
  on public.lms_submissions (student_id) where deleted_at is null;

drop trigger if exists trg_lms_submissions_updated_at on public.lms_submissions;
create trigger trg_lms_submissions_updated_at
  before update on public.lms_submissions
  for each row execute function public.set_updated_at();

drop trigger if exists trg_lms_submissions_year on public.lms_submissions;
create trigger trg_lms_submissions_year
  before insert or update or delete on public.lms_submissions
  for each row execute function public.guard_year('submitted_at');

drop trigger if exists trg_lms_submissions_entity on public.lms_submissions;
create trigger trg_lms_submissions_entity
  before insert on public.lms_submissions
  for each row execute function public.set_entity_default();

alter table public.lms_submissions enable row level security;

drop policy if exists lms_submissions_select on public.lms_submissions;
drop policy if exists lms_submissions_insert on public.lms_submissions;
drop policy if exists lms_submissions_update on public.lms_submissions;
drop policy if exists lms_submissions_delete on public.lms_submissions;
drop policy if exists entity_scope on public.lms_submissions;
drop policy if exists rbac_insert_lms_submissions on public.lms_submissions;
drop policy if exists rbac_update_lms_submissions on public.lms_submissions;
drop policy if exists rbac_delete_lms_submissions on public.lms_submissions;

create policy lms_submissions_select on public.lms_submissions
  for select to authenticated
  using (public.is_staff() and (entity_id is null or entity_id = public.current_entity_id()));

create policy lms_submissions_insert on public.lms_submissions
  for insert to authenticated with check (public.is_staff_writer());

create policy lms_submissions_update on public.lms_submissions
  for update to authenticated
  using (public.is_staff_writer()) with check (public.is_staff_writer());

create policy lms_submissions_delete on public.lms_submissions
  for delete to authenticated using (public.is_staff_writer());

create policy entity_scope on public.lms_submissions as restrictive for all to authenticated
  using (entity_id = public.current_entity_id())
  with check (entity_id = public.current_entity_id());

create policy rbac_insert_lms_submissions on public.lms_submissions as restrictive
  for insert to authenticated with check (public.has_permission('curriculum:create'));
create policy rbac_update_lms_submissions on public.lms_submissions as restrictive
  for update to authenticated
  using (public.has_permission('curriculum:update'))
  with check (public.has_permission('curriculum:update'));
create policy rbac_delete_lms_submissions on public.lms_submissions as restrictive
  for delete to authenticated using (public.has_permission('curriculum:delete'));

-- ------------------------------------------------------------
-- Daftar tugas untuk halaman publik
-- ------------------------------------------------------------
create or replace function public.lms_public_assignments()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', m.id,
    'title', m.title,
    'description', m.description,
    'published_at', m.published_at,
    'due_at', m.due_at
  ) order by m.published_at desc), '[]'::jsonb)
  from public.lms_materials m
  where m.kind = 'tugas'
    and m.deleted_at is null;
$$;

-- ------------------------------------------------------------
-- Kumpulkan tugas: kode registrasi + PIN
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

  select id, kind, entity_id, academic_year_id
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

  select id, name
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

revoke execute on function public.lms_public_assignments() from public, anon, authenticated;
grant execute on function public.lms_public_assignments() to anon, authenticated;

revoke execute on function public.lms_submit_assignment(text, text, uuid, text, text)
  from public, anon, authenticated;
grant execute on function public.lms_submit_assignment(text, text, uuid, text, text)
  to anon, authenticated;

notify pgrst, 'reload schema';

commit;
