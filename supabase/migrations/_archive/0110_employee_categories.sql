-- ============================================================
-- 0110: Kategori Pegawai — satu tabel `teachers`, bukan dua
--
-- Keputusan: `teachers` adalah foreign key `schedules`, `classes.homeroom_teacher_id`,
-- dan `extracurriculars.coach_id`, jadi memecah tabel akan merusak jadwal, wali
-- kelas, dan pembina ekskul. Yang ditambah: kategorisasi + kelengkapan data.
--
--   * employee_categories : master global jenis pegawai
--   * teachers.employee_category : kategori (FK)
--   * religion, marital_status, ktp_address, rfid_no : kelengkapan data
--
-- Sengaja TIDAK menambah password (akun lewat profiles + /admin?tab=users) dan
-- TIDAK menduplikasi jabatan struktural (pakai `position_assignments`, 0093).
-- Idempoten. Penomoran 0110.
-- ============================================================

create table if not exists public.employee_categories (
  key        text primary key check (key ~ '^[a-z][a-z0-9_]*$'),
  label      text not null,
  sort_order smallint not null default 0,
  is_active  boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_employee_categories_updated_at on public.employee_categories;
create trigger trg_employee_categories_updated_at
  before update on public.employee_categories
  for each row execute function public.set_updated_at();

insert into public.employee_categories (key, label, sort_order) values
  ('guru_tetap',        'Guru Tetap',           1),
  ('guru_tidak_tetap',  'Guru Tidak Tetap',     2),
  ('guru_ekskul',       'Guru Ekstrakurikuler', 3),
  ('administrasi',      'Administrasi',         4),
  ('pustakawan',        'Pustakawan',           5),
  ('keamanan',          'Keamanan',             6),
  ('kebersihan',        'Kebersihan',           7),
  ('lainnya',           'Lainnya',              8)
on conflict (key) do nothing;

alter table public.employee_categories enable row level security;

drop policy if exists employee_categories_select on public.employee_categories;
create policy employee_categories_select on public.employee_categories
  for select to authenticated using (public.is_staff());

drop policy if exists employee_categories_admin on public.employee_categories;
create policy employee_categories_admin on public.employee_categories
  for all to authenticated
  using (public.has_any_role(array['developer', 'admin']::public.app_role[]))
  with check (public.has_any_role(array['developer', 'admin']::public.app_role[]));

-- ------------------------------------------------------------
-- Kolom baru pada teachers
-- ------------------------------------------------------------
alter table public.teachers
  add column if not exists employee_category text references public.employee_categories (key) on delete set null,
  add column if not exists religion text,
  add column if not exists marital_status text,
  add column if not exists ktp_address text,
  add column if not exists rfid_no text;

-- Backfill kategori dari type + employment_status yang sudah ada.
update public.teachers
set employee_category = case
  when type = 'guru' and employment_status in ('GTY', 'PNS', 'ASNP3K') then 'guru_tetap'
  when type = 'guru' and employment_status in ('GTT', 'Honorer') then 'guru_tidak_tetap'
  when type = 'guru' then 'guru_tetap'
  when type = 'pengabdian' then 'lainnya'
  when type = 'karyawan' then 'administrasi'
  else 'lainnya'
end
where employee_category is null;

create index if not exists teachers_category_idx
  on public.teachers (employee_category)
  where deleted_at is null;

create index if not exists teachers_rfid_idx
  on public.teachers (rfid_no)
  where deleted_at is null and rfid_no is not null;

-- Unique RFID per entity agar satu kartu tidak menempel ke dua pegawai.
create unique index if not exists teachers_rfid_entity_unique
  on public.teachers (entity_id, rfid_no)
  where deleted_at is null and rfid_no is not null;
