-- ============================================================
-- 0103: Lima fitur tab (tanpa menu baru, sesuai AGENTS.md #2)
--
--   1) mutabaah_logs        -> tab Ibadah      (ibadah harian santri)
--   2) tahfidz_targets      -> tab Halaqah     (target juz + progres)
--   3) student_achievements -> tab Santri      (prestasi & penghargaan)
--   4) mass_returns         -> tab Izin Keluar (kepulangan/libur massal)
--   5) care_journals        -> tab Asrama      (jurnal pengasuhan musyrif)
--
-- Semua tab terikat waktu kecuali `tahfidz_targets` dan `student_achievements`
-- yang berupa catatan capaian (bukan operasional harian).
-- Aturan arsip (AGENTS.md #12): tabel operasional wajib `entity_id` +
-- policy `entity_scope`; tabel periode wajib `academic_year_id` + guard_year.
--
-- Penomoran 0103: 0095-0102 sudah dipakai. Idempoten.
-- Penerapan: Supabase SQL Editor (jangan `supabase db push`).
-- ============================================================

-- ------------------------------------------------------------
-- 1) Mutabaah yaumiyah — ibadah harian (shalat, dzikir, tilawah)
-- ------------------------------------------------------------
create table if not exists public.mutabaah_logs (
  id uuid primary key default gen_random_uuid(),
  entity_id uuid references public.entities (id) on delete cascade,
  student_id uuid not null references public.students (id) on delete cascade,
  log_date date not null default current_date,
  /** Key aktivitas dari app_settings['mutabaah.items']; nilai 0..3 (tidak/belum/ya/penuh). */
  items jsonb not null default '{}'::jsonb,
  score smallint,
  note text,
  recorded_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (student_id, log_date)
);

create index if not exists mutabaah_student_date_idx
  on public.mutabaah_logs (student_id, log_date desc);
create index if not exists mutabaah_entity_date_idx
  on public.mutabaah_logs (entity_id, log_date desc);

drop trigger if exists trg_mutabaah_updated_at on public.mutabaah_logs;
create trigger trg_mutabaah_updated_at
  before update on public.mutabaah_logs
  for each row execute function public.set_updated_at();

alter table public.mutabaah_logs enable row level security;

drop policy if exists mutabaah_select on public.mutabaah_logs;
create policy mutabaah_select on public.mutabaah_logs for select
  to authenticated using (public.is_staff());

drop policy if exists mutabaah_write on public.mutabaah_logs;
create policy mutabaah_write on public.mutabaah_logs for all
  to authenticated using (public.is_staff()) with check (public.is_staff());

-- ------------------------------------------------------------
-- 2) Target tahfidz — capaian juz (dipakai tab Halaqah)
-- ------------------------------------------------------------
create table if not exists public.tahfidz_targets (
  id uuid primary key default gen_random_uuid(),
  entity_id uuid references public.entities (id) on delete cascade,
  academic_year_id uuid not null references public.academic_years (id) on delete cascade,
  /** Salah satu wajib terisi: target per santri ATAU per kelas. */
  student_id uuid references public.students (id) on delete cascade,
  class_id uuid references public.classes (id) on delete cascade,
  target_juz smallint not null check (target_juz between 1 and 30),
  /** Juz yang sudah tuntas (1..30), boleh kosong. */
  completed_juz smallint[] not null default '{}',
  note text,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint tahfidz_target_scope_check check (
    (student_id is not null and class_id is null)
    or (student_id is null and class_id is not null)
  )
);

create unique index if not exists tahfidz_target_student_year_idx
  on public.tahfidz_targets (student_id, academic_year_id)
  where student_id is not null and deleted_at is null;
create unique index if not exists tahfidz_target_class_year_idx
  on public.tahfidz_targets (class_id, academic_year_id)
  where class_id is not null and deleted_at is null;

drop trigger if exists trg_tahfidz_targets_updated_at on public.tahfidz_targets;
create trigger trg_tahfidz_targets_updated_at
  before update on public.tahfidz_targets
  for each row execute function public.set_updated_at();

alter table public.tahfidz_targets enable row level security;

drop policy if exists tahfidz_targets_read on public.tahfidz_targets;
create policy tahfidz_targets_read on public.tahfidz_targets for select
  to authenticated using (public.is_staff());

drop policy if exists tahfidz_targets_write on public.tahfidz_targets;
create policy tahfidz_targets_write on public.tahfidz_targets for all
  to authenticated using (public.is_staff()) with check (public.is_staff());

-- ------------------------------------------------------------
-- 3) Prestasi & penghargaan santri (bukan prestasi tahfizh)
-- ------------------------------------------------------------
create table if not exists public.student_achievements (
  id uuid primary key default gen_random_uuid(),
  entity_id uuid references public.entities (id) on delete cascade,
  student_id uuid not null references public.students (id) on delete cascade,
  academic_year_id uuid references public.academic_years (id) on delete set null,
  title text not null,
  /** lomba | beasiswa | organik | lainnya */
  category text not null default 'lainnya',
  /** sekolah | kabupaten | provinsi | nasional | internasional */
  level text,
  rank text,
  achieved_at date not null default current_date,
  organizer text,
  note text,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists achievements_student_idx
  on public.student_achievements (student_id, achieved_at desc)
  where deleted_at is null;

drop trigger if exists trg_achievements_updated_at on public.student_achievements;
create trigger trg_achievements_updated_at
  before update on public.student_achievements
  for each row execute function public.set_updated_at();

alter table public.student_achievements enable row level security;

drop policy if exists achievements_read on public.student_achievements;
create policy achievements_read on public.student_achievements for select
  to authenticated using (public.is_staff());

drop policy if exists achievements_write on public.student_achievements;
create policy achievements_write on public.student_achievements for all
  to authenticated using (public.is_staff()) with check (public.is_staff());

-- ------------------------------------------------------------
-- 4) Kepulangan massal (libur Ramadan/Idul Fitri, dsb.)
-- ------------------------------------------------------------
create table if not exists public.mass_returns (
  id uuid primary key default gen_random_uuid(),
  entity_id uuid references public.entities (id) on delete cascade,
  academic_year_id uuid references public.academic_years (id) on delete set null,
  title text not null,
  departure_at timestamptz not null,
  return_deadline timestamptz not null,
  /** Kelas yang ikut pulang; kosong = semua santri aktif. */
  class_ids uuid[] not null default '{}',
  note text,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint mass_return_window_check check (return_deadline > departure_at)
);

create index if not exists mass_returns_departure_idx
  on public.mass_returns (departure_at desc);

drop trigger if exists trg_mass_returns_updated_at on public.mass_returns;
create trigger trg_mass_returns_updated_at
  before update on public.mass_returns
  for each row execute function public.set_updated_at();

alter table public.mass_returns enable row level security;

drop policy if exists mass_returns_read on public.mass_returns;
create policy mass_returns_read on public.mass_returns for select
  to authenticated using (public.is_staff());

drop policy if exists mass_returns_write on public.mass_returns;
create policy mass_returns_write on public.mass_returns for all
  to authenticated using (public.is_staff()) with check (public.is_staff());

-- Santri yang belum kembali setelah tenggat. Dipakai badge & tab.
create or replace function public.mass_return_overdue_count()
returns integer
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_out integer := 0;
begin
  -- security definer wajib berguard: tanpa ini angka lintas entity/peran bocor.
  if not public.is_staff() then
    return 0;
  end if;

  select count(*) into v_out
  from public.mass_returns m
  where m.return_deadline < now()
    and m.entity_id = public.current_entity_id()
    and exists (
      select 1
      from public.students s
      where s.status = 'active'
        and s.deleted_at is null
        and (cardinality(m.class_ids) = 0 or s.class_id = any (m.class_ids))
    );

  return v_out;
end;
$$;

revoke execute on function public.mass_return_overdue_count() from public, anon;
grant execute on function public.mass_return_overdue_count() to authenticated;

-- ------------------------------------------------------------
-- 5) Jurnal pengasuhan musyrif (harian, per santri)
-- ------------------------------------------------------------
create table if not exists public.care_journals (
  id uuid primary key default gen_random_uuid(),
  entity_id uuid references public.entities (id) on delete cascade,
  student_id uuid not null references public.students (id) on delete cascade,
  dorm_id uuid references public.dorms (id) on delete set null,
  journal_date date not null default current_date,
  /** positif | perhatian | insiden */
  tone text not null default 'positif',
  summary text not null,
  follow_up text,
  author_id uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists care_journals_student_idx
  on public.care_journals (student_id, journal_date desc);
create index if not exists care_journals_date_idx
  on public.care_journals (journal_date desc);

drop trigger if exists trg_care_journals_updated_at on public.care_journals;
create trigger trg_care_journals_updated_at
  before update on public.care_journals
  for each row execute function public.set_updated_at();

alter table public.care_journals enable row level security;

drop policy if exists care_journals_read on public.care_journals;
create policy care_journals_read on public.care_journals for select
  to authenticated using (public.is_staff());

drop policy if exists care_journals_write on public.care_journals;
create policy care_journals_write on public.care_journals for all
  to authenticated using (public.is_staff()) with check (public.is_staff());

-- ------------------------------------------------------------
-- 6. entity default + RLS restrictive entity_scope (pola 0092 §5)
--
-- Tanpa ini, baris baru masuk dengan entity_id NULL dan tidak terlihat oleh
-- `current_entity_id()`. Policy `entity_scope` WAJIB restrictive: ia harus
-- MEMPERSEMPIT policy is_staff() di atas, bukan menambah izin.
-- ------------------------------------------------------------
do $$
declare
  t text;
  tables text[] := array[
    'mutabaah_logs', 'tahfidz_targets', 'student_achievements',
    'mass_returns', 'care_journals'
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
