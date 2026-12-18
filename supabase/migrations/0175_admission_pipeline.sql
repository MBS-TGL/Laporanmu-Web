-- ============================================================
-- 0175: Pipeline PPDB lanjutan — tes seleksi, daftar ulang,
--       gelombang, dan guard konversi ganda.
-- ============================================================
-- Aditif:
--   1. Kolom pendukung di `admissions` (gelombang, checklist daftar ulang,
--      penanda santri hasil konversi).
--   2. Tabel `admission_tests` (jadwal, kehadiran, skor tes/wawancara) —
--      ber-academic_year_id, entity_id, RLS + entity_scope + guard_year.
--   3. Ganti `convert_admission_to_student` agar menolak konversi kedua.
--
-- Penerapan: Supabase SQL Editor. Idempoten.
-- ============================================================

begin;

-- ------------------------------------------------------------
-- 1. Kolom pendukung di admissions
-- ------------------------------------------------------------
alter table public.admissions add column if not exists batch text;
alter table public.admissions
  add column if not exists recheck_docs jsonb not null default '{}'::jsonb;
alter table public.admissions
  add column if not exists recheck_fee_paid boolean not null default false;
alter table public.admissions
  add column if not exists recheck_completed_at timestamptz;
alter table public.admissions
  add column if not exists converted_student_id uuid
  references public.students (id) on delete set null;

create index if not exists admissions_batch_idx
  on public.admissions (batch) where deleted_at is null;

-- ------------------------------------------------------------
-- 2. Tabel tes seleksi (satu baris per pendaftar + jenis tes)
-- ------------------------------------------------------------
create table if not exists public.admission_tests (
  id               uuid primary key default gen_random_uuid(),
  entity_id        uuid references public.entities (id) on delete cascade,
  academic_year_id uuid references public.academic_years (id) on delete set null,
  admission_id     uuid not null references public.admissions (id) on delete cascade,
  test_type        text not null default 'tes'
                   check (test_type in ('tes', 'wawancara')),
  scheduled_date   date not null default current_date,
  status           text not null default 'pending'
                   check (status in ('pending', 'present', 'absent', 'rescheduled')),
  score            numeric(5, 2) check (score is null or (score >= 0 and score <= 100)),
  note             text,
  deleted_at       timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create unique index if not exists admission_tests_admission_type_idx
  on public.admission_tests (admission_id, test_type)
  where deleted_at is null;
create index if not exists admission_tests_year_idx
  on public.admission_tests (academic_year_id) where deleted_at is null;
create index if not exists admission_tests_schedule_idx
  on public.admission_tests (scheduled_date) where deleted_at is null;

drop trigger if exists trg_admission_tests_updated_at on public.admission_tests;
create trigger trg_admission_tests_updated_at
  before update on public.admission_tests
  for each row execute function public.set_updated_at();

drop trigger if exists trg_admission_tests_year on public.admission_tests;
create trigger trg_admission_tests_year
  before insert or update or delete on public.admission_tests
  for each row execute function public.guard_year('scheduled_date');

drop trigger if exists trg_admission_tests_entity on public.admission_tests;
create trigger trg_admission_tests_entity
  before insert on public.admission_tests
  for each row execute function public.set_entity_default();

alter table public.admission_tests enable row level security;

drop policy if exists admission_tests_select on public.admission_tests;
drop policy if exists admission_tests_insert on public.admission_tests;
drop policy if exists admission_tests_update on public.admission_tests;
drop policy if exists admission_tests_delete on public.admission_tests;

create policy admission_tests_select on public.admission_tests
  for select to authenticated
  using (public.is_staff() and (entity_id is null or entity_id = public.current_entity_id()));
create policy admission_tests_insert on public.admission_tests
  for insert to authenticated with check (public.is_staff_writer());
create policy admission_tests_update on public.admission_tests
  for update to authenticated
  using (public.is_staff_writer()) with check (public.is_staff_writer());
create policy admission_tests_delete on public.admission_tests
  for delete to authenticated using (public.is_staff_deleter());

drop policy if exists entity_scope on public.admission_tests;
create policy entity_scope on public.admission_tests
  as restrictive for all to authenticated
  using (entity_id = public.current_entity_id())
  with check (entity_id = public.current_entity_id());

do $$
declare
  v_table text := 'admission_tests';
begin
  execute format('drop policy if exists %I on public.%I', 'rbac_insert_' || v_table, v_table);
  execute format('drop policy if exists %I on public.%I', 'rbac_update_' || v_table, v_table);
  execute format('drop policy if exists %I on public.%I', 'rbac_delete_' || v_table, v_table);

  execute format(
    'create policy %I on public.%I as restrictive for insert to authenticated with check (public.has_permission(%L))',
    'rbac_insert_' || v_table, v_table, 'admissions:create'
  );
  execute format(
    'create policy %I on public.%I as restrictive for update to authenticated using (public.has_permission(%L)) with check (public.has_permission(%L))',
    'rbac_update_' || v_table, v_table, 'admissions:update', 'admissions:update'
  );
  execute format(
    'create policy %I on public.%I as restrictive for delete to authenticated using (public.has_permission(%L))',
    'rbac_delete_' || v_table, v_table, 'admissions:delete'
  );
end $$;

-- ------------------------------------------------------------
-- 3. Konversi aman: satu pendaftar hanya boleh dikonversi sekali
-- ------------------------------------------------------------
create or replace function public.convert_admission_to_student(
  p_admission_id uuid,
  p_class_id uuid,
  p_registration_code text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_adm record;
  v_code text;
  v_student_id uuid;
  v_try integer := 0;
begin
  if not public.has_any_role(array['developer', 'admin', 'manager']::public.app_role[]) then
    raise exception 'Hanya developer, admin, atau manager yang dapat mengonversi pendaftar';
  end if;

  select * into v_adm
  from public.admissions
  where id = p_admission_id and deleted_at is null
  for update;

  if not found then
    raise exception 'Pendaftar tidak ditemukan';
  end if;

  if v_adm.converted_student_id is not null then
    raise exception 'Pendaftar sudah dikonversi menjadi santri';
  end if;

  if p_class_id is null or not exists (
    select 1 from public.classes where id = p_class_id and deleted_at is null
  ) then
    raise exception 'Kelas tujuan wajib dipilih';
  end if;

  v_code := nullif(btrim(coalesce(p_registration_code, '')), '');
  if v_code is null then
    loop
      v_try := v_try + 1;
      v_code := 'REG-'
        || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 4))
        || '-'
        || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 4));
      exit when not exists (
        select 1 from public.students
        where registration_code = v_code and deleted_at is null
      );
      if v_try > 20 then
        raise exception 'Gagal membuat kode registrasi unik';
      end if;
    end loop;
  end if;

  insert into public.students (
    registration_code, name, gender, status, class_id,
    birth_place, birth_date, origin_school, address,
    guardian_name, guardian_relation, phone
  )
  values (
    v_code, v_adm.full_name, v_adm.gender, 'active', p_class_id,
    v_adm.birth_place, v_adm.birth_date, v_adm.origin_school, v_adm.address,
    v_adm.parent_name, 'guardian', v_adm.parent_phone
  )
  returning id into v_student_id;

  if v_adm.parent_name is not null and btrim(v_adm.parent_name) <> '' then
    insert into public.student_guardians (student_id, relation, name, phone)
    values (v_student_id, 'guardian', v_adm.parent_name, v_adm.parent_phone);
  end if;

  update public.admissions
  set stage = 'accepted',
      converted_student_id = v_student_id,
      notes = btrim(concat_ws(E'\n', notes, 'Dikonversi menjadi santri: ' || v_code)),
      updated_at = now()
  where id = p_admission_id;

  return v_student_id;
end;
$$;

revoke execute on function public.convert_admission_to_student(uuid, uuid, text) from public, anon;
grant execute on function public.convert_admission_to_student(uuid, uuid, text) to authenticated;

notify pgrst, 'reload schema';

commit;
