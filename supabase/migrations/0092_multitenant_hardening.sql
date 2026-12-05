-- ============================================================
-- 0092: Multi-tenant hardening + tutup bypass finalisasi
--
-- Latar (audit ARCH-001):
--   H1/H2: entity hanya ada di 8 tabel, dan header entity dari klien
--          dipercaya begitu saja (bisa dipalsukan).
--   H3: finalisasi rapor bisa dibuka lewat set_config oleh role
--       authenticated.
--
-- Isi migrasi:
--   1. entity_members: keanggotaan staf per entity.
--   2. current_entity_id(): header hanya diterima bila user anggota
--      (developer/admin boleh semua). Fallback ke entity default user.
--   3. entities_select dipersempit ke entity yang boleh dilihat user.
--   4. entity_id + backfill + trigger default di tabel operasional.
--   5. RLS restrictive entity_scope di tabel yang punya entity_id.
--   6. block_finalized_report memakai current_user, bukan GUC.
--   7. archive_integrity() untuk memantau tahun kosong.
--
-- Idempoten: add column if not exists, drop policy/trigger if exists,
-- create or replace function.
-- ============================================================

-- ------------------------------------------------------------
-- 1. Keanggotaan staf per entity
-- ------------------------------------------------------------
create table if not exists public.entity_members (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  entity_id uuid not null references public.entities (id) on delete cascade,
  is_default boolean not null default false,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists entity_members_unique
  on public.entity_members (profile_id, entity_id)
  where deleted_at is null;
create index if not exists entity_members_profile_idx
  on public.entity_members (profile_id) where deleted_at is null;
create index if not exists entity_members_entity_idx
  on public.entity_members (entity_id) where deleted_at is null;

drop trigger if exists trg_entity_members_updated_at on public.entity_members;
create trigger trg_entity_members_updated_at
  before update on public.entity_members
  for each row execute function public.set_updated_at();

-- Backfill: semua staf lama jadi anggota entity default.
insert into public.entity_members (profile_id, entity_id, is_default)
select p.id, e.id, true
from public.profiles p
cross join lateral (
  select id from public.entities
   where deleted_at is null and is_active
   order by sort_order, created_at
   limit 1
) e
where p.role <> 'pending'
on conflict (profile_id, entity_id) where deleted_at is null do nothing;

alter table public.entity_members enable row level security;

drop policy if exists "entity_members_select" on public.entity_members;
drop policy if exists "entity_members_insert" on public.entity_members;
drop policy if exists "entity_members_update" on public.entity_members;
drop policy if exists "entity_members_delete" on public.entity_members;

create policy "entity_members_select" on public.entity_members
  for select to authenticated
  using (profile_id = auth.uid()
    or public.has_any_role(array['developer', 'admin']::public.app_role[]));
create policy "entity_members_insert" on public.entity_members
  for insert to authenticated
  with check (public.has_any_role(array['developer', 'admin']::public.app_role[]));
create policy "entity_members_update" on public.entity_members
  for update to authenticated
  using (public.has_any_role(array['developer', 'admin']::public.app_role[]))
  with check (public.has_any_role(array['developer', 'admin']::public.app_role[]));
create policy "entity_members_delete" on public.entity_members
  for delete to authenticated
  using (public.has_any_role(array['developer', 'admin']::public.app_role[]));

-- Staf baru otomatis jadi anggota entity default saat role diaktifkan.
-- Tanpa ini, user baru akan melihat data kosong sampai admin menambahkannya.
create or replace function public.ensure_entity_membership()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.role = 'pending' then
    return new;
  end if;

  if tg_op = 'INSERT' or old.role = 'pending' then
    insert into public.entity_members (profile_id, entity_id, is_default)
    select new.id, e.id, true
      from public.entities e
     where e.deleted_at is null and e.is_active
     order by e.sort_order, e.created_at
     limit 1
    on conflict (profile_id, entity_id) where deleted_at is null do nothing;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_profiles_entity_membership on public.profiles;
create trigger trg_profiles_entity_membership
  after insert or update of role on public.profiles
  for each row execute function public.ensure_entity_membership();

-- ------------------------------------------------------------
-- 2. current_entity_id(): validasi keanggotaan
-- ------------------------------------------------------------
create or replace function public.current_entity_id()
returns uuid
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_raw text;
  v_header uuid;
  v_uid uuid := auth.uid();
begin
  begin
    v_raw := coalesce(current_setting('request.headers', true)::jsonb ->> 'app.current_entity', '');
  exception when others then
    v_raw := null;
  end;

  if v_raw ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    v_header := v_raw::uuid;
  end if;

  -- Developer/admin boleh memilih entity mana pun.
  if v_header is not null
     and public.has_any_role(array['developer', 'admin']::public.app_role[]) then
    return v_header;
  end if;

  -- Staf biasa: header hanya berlaku bila ia anggota entity tsb.
  if v_header is not null and v_uid is not null
     and exists (
       select 1 from public.entity_members m
        where m.profile_id = v_uid
          and m.entity_id = v_header
          and m.deleted_at is null
     ) then
    return v_header;
  end if;

  -- Fallback: entity default milik user.
  if v_uid is not null then
    return (
      select m.entity_id from public.entity_members m
       where m.profile_id = v_uid and m.deleted_at is null
       order by m.is_default desc, m.created_at
       limit 1
    );
  end if;

  -- Anon/publik: entity pertama yang aktif.
  return (
    select id from public.entities
     where deleted_at is null and is_active
     order by sort_order, created_at
     limit 1
  );
end;
$$;

-- ------------------------------------------------------------
-- 3. entities_select dipersempit ke entity yang boleh dilihat
-- ------------------------------------------------------------
drop policy if exists "entities_select" on public.entities;
create policy "entities_select" on public.entities
  for select to authenticated
  using (
    public.is_staff()
    and (
      public.has_any_role(array['developer', 'admin']::public.app_role[])
      or exists (
        select 1 from public.entity_members m
         where m.profile_id = auth.uid()
           and m.entity_id = entities.id
           and m.deleted_at is null
      )
    )
  );

-- ------------------------------------------------------------
-- 4. entity_id + backfill tabel operasional
-- ------------------------------------------------------------
alter table public.student_attendance add column if not exists entity_id uuid references public.entities (id);
alter table public.student_monthly_reports add column if not exists entity_id uuid references public.entities (id);
alter table public.student_semester_reports add column if not exists entity_id uuid references public.entities (id);
alter table public.reports add column if not exists entity_id uuid references public.entities (id);
alter table public.spp_obligations add column if not exists entity_id uuid references public.entities (id);
alter table public.spp_payments add column if not exists entity_id uuid references public.entities (id);
alter table public.book_loans add column if not exists entity_id uuid references public.entities (id);
alter table public.tahfidz_records add column if not exists entity_id uuid references public.entities (id);
alter table public.wafa_progress add column if not exists entity_id uuid references public.entities (id);
alter table public.halaqah_attendance add column if not exists entity_id uuid references public.entities (id);
alter table public.ekskul_attendance add column if not exists entity_id uuid references public.entities (id);
alter table public.subject_attendance add column if not exists entity_id uuid references public.entities (id);
alter table public.health_logs add column if not exists entity_id uuid references public.entities (id);
alter table public.counseling_logs add column if not exists entity_id uuid references public.entities (id);
alter table public.leave_permits add column if not exists entity_id uuid references public.entities (id);
alter table public.gate_logs add column if not exists entity_id uuid references public.entities (id);
alter table public.cocurricular_scores add column if not exists entity_id uuid references public.entities (id);
alter table public.graduation_checks add column if not exists entity_id uuid references public.entities (id);
alter table public.student_guardians add column if not exists entity_id uuid references public.entities (id);
alter table public.savings_accounts add column if not exists entity_id uuid references public.entities (id);
alter table public.savings_transactions add column if not exists entity_id uuid references public.entities (id);
alter table public.inventory_movements add column if not exists entity_id uuid references public.entities (id);
alter table public.class_subjects add column if not exists entity_id uuid references public.entities (id);
alter table public.grade_configs add column if not exists entity_id uuid references public.entities (id);
alter table public.assessments add column if not exists entity_id uuid references public.entities (id);
alter table public.assessment_scores add column if not exists entity_id uuid references public.entities (id);
alter table public.schedules add column if not exists entity_id uuid references public.entities (id);
alter table public.time_slots add column if not exists entity_id uuid references public.entities (id);
alter table public.halaqah_groups add column if not exists entity_id uuid references public.entities (id);
alter table public.halaqah_members add column if not exists entity_id uuid references public.entities (id);
alter table public.extracurriculars add column if not exists entity_id uuid references public.entities (id);
alter table public.extracurricular_members add column if not exists entity_id uuid references public.entities (id);

-- Backfill berjalan di atas data arsip yang mungkin sudah final atau tahunnya
-- terkunci. Matikan user trigger selama backfill agar guard_year dan
-- block_finalized_report tidak menolak UPDATE entity_id. SQL Editor menjalankan
-- satu file sebagai satu transaksi, jadi bila backfill gagal, DISABLE ini ikut
-- di-rollback dan trigger tetap aktif.
do $$
declare
  t text;
  tables text[] := array[
    'student_attendance', 'student_monthly_reports', 'student_semester_reports',
    'reports', 'spp_obligations', 'spp_payments', 'book_loans',
    'tahfidz_records', 'wafa_progress', 'halaqah_attendance',
    'ekskul_attendance', 'subject_attendance', 'health_logs',
    'counseling_logs', 'leave_permits', 'gate_logs',
    'cocurricular_scores', 'graduation_checks', 'student_guardians',
    'savings_accounts', 'savings_transactions', 'inventory_movements',
    'class_subjects', 'grade_configs', 'assessments', 'assessment_scores',
    'schedules', 'time_slots', 'halaqah_groups', 'halaqah_members',
    'extracurriculars', 'extracurricular_members'
  ];
begin
  foreach t in array tables loop
    execute format('alter table public.%I disable trigger user', t);
  end loop;
end $$;

do $$
declare
  v_default uuid;
begin
  select id into v_default
    from public.entities
   where deleted_at is null and is_active
   order by sort_order, created_at
   limit 1;

  -- Dari santri
  update public.student_attendance t set entity_id = s.entity_id
    from public.students s where t.student_id = s.id and t.entity_id is null;
  update public.student_monthly_reports t set entity_id = s.entity_id
    from public.students s where t.student_id = s.id and t.entity_id is null;
  update public.student_semester_reports t set entity_id = s.entity_id
    from public.students s where t.student_id = s.id and t.entity_id is null;
  update public.reports t set entity_id = s.entity_id
    from public.students s where t.student_id = s.id and t.entity_id is null;
  update public.spp_obligations t set entity_id = s.entity_id
    from public.students s where t.student_id = s.id and t.entity_id is null;
  update public.book_loans t set entity_id = s.entity_id
    from public.students s where t.student_id = s.id and t.entity_id is null;
  update public.tahfidz_records t set entity_id = s.entity_id
    from public.students s where t.student_id = s.id and t.entity_id is null;
  update public.wafa_progress t set entity_id = s.entity_id
    from public.students s where t.student_id = s.id and t.entity_id is null;
  update public.halaqah_attendance t set entity_id = s.entity_id
    from public.students s where t.student_id = s.id and t.entity_id is null;
  update public.ekskul_attendance t set entity_id = s.entity_id
    from public.students s where t.student_id = s.id and t.entity_id is null;
  update public.subject_attendance t set entity_id = s.entity_id
    from public.students s where t.student_id = s.id and t.entity_id is null;
  update public.health_logs t set entity_id = s.entity_id
    from public.students s where t.student_id = s.id and t.entity_id is null;
  update public.counseling_logs t set entity_id = s.entity_id
    from public.students s where t.student_id = s.id and t.entity_id is null;
  update public.leave_permits t set entity_id = s.entity_id
    from public.students s where t.student_id = s.id and t.entity_id is null;
  update public.gate_logs t set entity_id = s.entity_id
    from public.students s where t.student_id = s.id and t.entity_id is null;
  update public.cocurricular_scores t set entity_id = s.entity_id
    from public.students s where t.student_id = s.id and t.entity_id is null;
  update public.graduation_checks t set entity_id = s.entity_id
    from public.students s where t.student_id = s.id and t.entity_id is null;
  update public.student_guardians t set entity_id = s.entity_id
    from public.students s where t.student_id = s.id and t.entity_id is null;
  update public.savings_accounts t set entity_id = s.entity_id
    from public.students s where t.student_id = s.id and t.entity_id is null;

  -- Parent turunan (harus setelah parent di atas terisi)
  update public.savings_transactions t set entity_id = a.entity_id
    from public.savings_accounts a where t.account_id = a.id and t.entity_id is null;
  update public.spp_payments t set entity_id = o.entity_id
    from public.spp_obligations o where t.obligation_id = o.id and t.entity_id is null;
  update public.inventory_movements t set entity_id = i.entity_id
    from public.inventory_items i where t.item_id = i.id and t.entity_id is null;

  -- Dari tahun ajaran
  update public.class_subjects t set entity_id = y.entity_id
    from public.academic_years y where t.academic_year_id = y.id and t.entity_id is null;
  update public.grade_configs t set entity_id = y.entity_id
    from public.academic_years y where t.academic_year_id = y.id and t.entity_id is null;
  update public.time_slots t set entity_id = y.entity_id
    from public.academic_years y where t.academic_year_id = y.id and t.entity_id is null;

  -- Dari kelas/guru
  update public.schedules t set entity_id = c.entity_id
    from public.classes c where t.class_id = c.id and t.entity_id is null;
  update public.halaqah_groups t set entity_id = th.entity_id
    from public.teachers th where t.musyrif_id = th.id and t.entity_id is null;
  update public.extracurriculars t set entity_id = th.entity_id
    from public.teachers th where t.coach_id = th.id and t.entity_id is null;

  -- Turunan lanjutan
  update public.assessments t set entity_id = cs.entity_id
    from public.class_subjects cs where t.class_subject_id = cs.id and t.entity_id is null;
  update public.assessment_scores t set entity_id = a.entity_id
    from public.assessments a where t.assessment_id = a.id and t.entity_id is null;
  update public.halaqah_members t set entity_id = g.entity_id
    from public.halaqah_groups g where t.group_id = g.id and t.entity_id is null;
  update public.extracurricular_members t set entity_id = s.entity_id
    from public.students s where t.student_id = s.id and t.entity_id is null;

  -- Fallback: baris tanpa parent tetap masuk entity default agar tidak hilang.
  update public.student_attendance set entity_id = v_default where entity_id is null;
  update public.student_monthly_reports set entity_id = v_default where entity_id is null;
  update public.student_semester_reports set entity_id = v_default where entity_id is null;
  update public.reports set entity_id = v_default where entity_id is null;
  update public.spp_obligations set entity_id = v_default where entity_id is null;
  update public.spp_payments set entity_id = v_default where entity_id is null;
  update public.book_loans set entity_id = v_default where entity_id is null;
  update public.tahfidz_records set entity_id = v_default where entity_id is null;
  update public.wafa_progress set entity_id = v_default where entity_id is null;
  update public.halaqah_attendance set entity_id = v_default where entity_id is null;
  update public.ekskul_attendance set entity_id = v_default where entity_id is null;
  update public.subject_attendance set entity_id = v_default where entity_id is null;
  update public.health_logs set entity_id = v_default where entity_id is null;
  update public.counseling_logs set entity_id = v_default where entity_id is null;
  update public.leave_permits set entity_id = v_default where entity_id is null;
  update public.gate_logs set entity_id = v_default where entity_id is null;
  update public.cocurricular_scores set entity_id = v_default where entity_id is null;
  update public.graduation_checks set entity_id = v_default where entity_id is null;
  update public.student_guardians set entity_id = v_default where entity_id is null;
  update public.savings_accounts set entity_id = v_default where entity_id is null;
  update public.savings_transactions set entity_id = v_default where entity_id is null;
  update public.inventory_movements set entity_id = v_default where entity_id is null;
  update public.class_subjects set entity_id = v_default where entity_id is null;
  update public.grade_configs set entity_id = v_default where entity_id is null;
  update public.assessments set entity_id = v_default where entity_id is null;
  update public.assessment_scores set entity_id = v_default where entity_id is null;
  update public.schedules set entity_id = v_default where entity_id is null;
  update public.time_slots set entity_id = v_default where entity_id is null;
  update public.halaqah_groups set entity_id = v_default where entity_id is null;
  update public.halaqah_members set entity_id = v_default where entity_id is null;
  update public.extracurriculars set entity_id = v_default where entity_id is null;
  update public.extracurricular_members set entity_id = v_default where entity_id is null;

  -- Tabel inti yang sudah punya entity sejak 0052 juga dibersihkan, supaya
  -- baris lama tanpa entity tidak hilang saat policy restrictive aktif.
  update public.students set entity_id = v_default where entity_id is null;
  update public.teachers set entity_id = v_default where entity_id is null;
  update public.classes set entity_id = v_default where entity_id is null;
  update public.academic_years set entity_id = v_default where entity_id is null;
  update public.inventory_items set entity_id = v_default where entity_id is null;
  update public.spp_components set entity_id = v_default where entity_id is null;
  update public.student_enrollments set entity_id = v_default where entity_id is null;
end $$;

-- Aktifkan kembali semua trigger setelah backfill selesai.
do $$
declare
  t text;
  tables text[] := array[
    'student_attendance', 'student_monthly_reports', 'student_semester_reports',
    'reports', 'spp_obligations', 'spp_payments', 'book_loans',
    'tahfidz_records', 'wafa_progress', 'halaqah_attendance',
    'ekskul_attendance', 'subject_attendance', 'health_logs',
    'counseling_logs', 'leave_permits', 'gate_logs',
    'cocurricular_scores', 'graduation_checks', 'student_guardians',
    'savings_accounts', 'savings_transactions', 'inventory_movements',
    'class_subjects', 'grade_configs', 'assessments', 'assessment_scores',
    'schedules', 'time_slots', 'halaqah_groups', 'halaqah_members',
    'extracurriculars', 'extracurricular_members'
  ];
begin
  foreach t in array tables loop
    execute format('alter table public.%I enable trigger user', t);
  end loop;
end $$;

-- ------------------------------------------------------------
-- 5. Trigger default entity + RLS restrictive entity_scope
-- ------------------------------------------------------------
do $$
declare
  t text;
  tables text[] := array[
    'students', 'teachers', 'classes', 'academic_years',
    'inventory_items', 'spp_components', 'student_enrollments',
    'student_attendance', 'student_monthly_reports', 'student_semester_reports',
    'reports', 'spp_obligations', 'spp_payments', 'book_loans',
    'tahfidz_records', 'wafa_progress', 'halaqah_attendance',
    'ekskul_attendance', 'subject_attendance', 'health_logs',
    'counseling_logs', 'leave_permits', 'gate_logs',
    'cocurricular_scores', 'graduation_checks', 'student_guardians',
    'savings_accounts', 'savings_transactions', 'inventory_movements',
    'class_subjects', 'grade_configs', 'assessments', 'assessment_scores',
    'schedules', 'time_slots', 'halaqah_groups', 'halaqah_members',
    'extracurriculars', 'extracurricular_members'
  ];
begin
  foreach t in array tables loop
    execute format(
      'create index if not exists %I on public.%I (entity_id)',
      t || '_entity_idx', t
    );
    execute format(
      'drop trigger if exists trg_entity_default on public.%I', t
    );
    execute format(
      'create trigger trg_entity_default before insert on public.%I for each row execute function public.set_entity_default()',
      t
    );
    execute format(
      'drop policy if exists entity_scope on public.%I', t
    );
    execute format(
      'create policy entity_scope on public.%I as restrictive for all to authenticated using (entity_id = public.current_entity_id()) with check (entity_id = public.current_entity_id())',
      t
    );
  end loop;
end $$;

-- ------------------------------------------------------------
-- 6. Tutup bypass finalisasi (H3)
--    Langsung dari klien berjalan sebagai authenticated, jadi ditolak.
--    RPC security definer berjalan sebagai postgres, jadi boleh membuka.
-- ------------------------------------------------------------
create or replace function public.block_finalized_report()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if old.finalized_at is not null
     and current_user not in ('postgres', 'supabase_admin', 'service_role') then
    raise exception 'Rapor periode ini sudah difinalkan, buka finalisasi untuk mengubahnya'
      using errcode = 'P0001';
  end if;
  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

-- Finalisasi hanya menyentuh baris yang belum final, agar snapshot tidak
-- bisa ditimpa lewat pemanggilan finalize berulang.
create or replace function public.finalize_report_cards(
  p_kind text,
  p_student_ids uuid[],
  p_snapshot jsonb default null,
  p_month integer default null,
  p_year integer default null,
  p_semester integer default null,
  p_academic_year_id uuid default null,
  p_report_type text default null
)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer;
begin
  if not public.is_staff_writer() then
    raise exception 'Tidak berwenang memfinalkan rapor';
  end if;
  if p_student_ids is null or array_length(p_student_ids, 1) is null then
    raise exception 'Tidak ada santri yang dipilih';
  end if;

  if p_kind = 'monthly' then
    update public.student_monthly_reports
       set finalized_at = now(),
           finalized_by = auth.uid(),
           snapshot = coalesce(p_snapshot, snapshot)
     where student_id = any(p_student_ids)
       and month = p_month
       and year = p_year
       and finalized_at is null;
  elsif p_kind = 'semester' then
    update public.student_semester_reports
       set finalized_at = now(),
           finalized_by = auth.uid(),
           snapshot = coalesce(p_snapshot, snapshot)
     where student_id = any(p_student_ids)
       and report_type = p_report_type
       and semester = p_semester
       and academic_year_id = p_academic_year_id
       and finalized_at is null;
  else
    raise exception 'Jenis rapor tidak dikenal: %', p_kind;
  end if;

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

create or replace function public.unfinalize_report_cards(
  p_kind text,
  p_student_ids uuid[],
  p_month integer default null,
  p_year integer default null,
  p_semester integer default null,
  p_academic_year_id uuid default null,
  p_report_type text default null
)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer;
begin
  if not public.is_staff_deleter() then
    raise exception 'Hanya developer atau admin yang dapat membuka finalisasi rapor';
  end if;

  if p_kind = 'monthly' then
    update public.student_monthly_reports
       set finalized_at = null,
           finalized_by = null,
           snapshot = null
     where student_id = any(p_student_ids)
       and month = p_month
       and year = p_year;
  elsif p_kind = 'semester' then
    update public.student_semester_reports
       set finalized_at = null,
           finalized_by = null,
           snapshot = null
     where student_id = any(p_student_ids)
       and report_type = p_report_type
       and semester = p_semester
       and academic_year_id = p_academic_year_id;
  else
    raise exception 'Jenis rapor tidak dikenal: %', p_kind;
  end if;

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- ------------------------------------------------------------
-- 7. Pemantauan integritas tahun ajaran (H4)
-- ------------------------------------------------------------
create or replace function public.archive_integrity()
returns table (tabel text, tahun_kosong bigint)
language sql
security definer
set search_path = public
as $$
  select 'student_monthly_reports', count(*) filter (where academic_year_id is null) from public.student_monthly_reports
  union all
  select 'student_semester_reports', count(*) filter (where academic_year_id is null) from public.student_semester_reports
  union all
  select 'student_attendance', count(*) filter (where academic_year_id is null) from public.student_attendance
  union all
  select 'reports', count(*) filter (where academic_year_id is null) from public.reports
  union all
  select 'tahfidz_records', count(*) filter (where academic_year_id is null) from public.tahfidz_records
  union all
  select 'wafa_progress', count(*) filter (where academic_year_id is null) from public.wafa_progress
  union all
  select 'savings_transactions', count(*) filter (where academic_year_id is null) from public.savings_transactions
  union all
  select 'book_loans', count(*) filter (where academic_year_id is null) from public.book_loans
  union all
  select 'spp_payments', count(*) filter (where academic_year_id is null) from public.spp_payments
  union all
  select 'gate_logs', count(*) filter (where academic_year_id is null) from public.gate_logs;
$$;
