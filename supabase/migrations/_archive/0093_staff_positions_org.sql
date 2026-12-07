-- ============================================================
-- 0093: Struktur organisasi — jabatan fungsional per tahun ajaran
--
-- Latar: profiles.role hanya developer/admin/manager/teacher/pending,
-- dan teachers.employment_status hanya status kepegawaian. Tidak ada
-- tempat untuk "siapa Kepala Sekolah tahun ini", sehingga nama
-- penanda tangan rapor (school_settings.headmaster_name) diisi manual
-- dan menjadi basi saat pejabat berganti.
--
-- Isi migrasi:
--   1. staff_positions      master jabatan (tanpa entity: konsepnya sama
--                           untuk semua lembaga).
--   2. position_assignments penugasan per guru per tahun ajaran per entity.
--   3. resolve_signer()     RPC pengisi blok tanda tangan.
--
-- Sengaja TIDAK dimasukkan sebagai jabatan:
--   * wali_kelas -> classes.homeroom_teacher_id
--   * musyrif    -> halaqah_groups.musyrif_id
-- Keduanya sudah punya model sendiri; menyalinnya ke sini berarti dua
-- sumber kebenaran untuk data yang sama.
--
-- Idempoten: create table if not exists, drop policy/trigger if exists.
-- ============================================================

-- ------------------------------------------------------------
-- 1. Master jabatan
-- ------------------------------------------------------------
create table if not exists public.staff_positions (
  id          uuid primary key default gen_random_uuid(),
  key         text not null unique,
  label       text not null,
  label_ar    text,
  description text,
  group_key   text not null default 'leadership'
    check (group_key in ('leadership', 'academic', 'administration', 'support')),
  sort_order  smallint not null default 0,
  is_signing  boolean not null default false,
  deleted_at  timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists staff_positions_group_idx
  on public.staff_positions (group_key, sort_order)
  where deleted_at is null;

drop trigger if exists trg_staff_positions_updated_at on public.staff_positions;
create trigger trg_staff_positions_updated_at
  before update on public.staff_positions
  for each row execute function public.set_updated_at();

alter table public.staff_positions enable row level security;

drop policy if exists "staff_positions_select" on public.staff_positions;
drop policy if exists "staff_positions_insert" on public.staff_positions;
drop policy if exists "staff_positions_update" on public.staff_positions;
drop policy if exists "staff_positions_delete" on public.staff_positions;

create policy "staff_positions_select" on public.staff_positions
  for select to authenticated using (public.is_staff());
create policy "staff_positions_insert" on public.staff_positions
  for insert to authenticated with check (public.is_staff_writer());
create policy "staff_positions_update" on public.staff_positions
  for update to authenticated
  using (public.is_staff_writer()) with check (public.is_staff_writer());
create policy "staff_positions_delete" on public.staff_positions
  for delete to authenticated using (public.is_staff_deleter());

-- Seed jabatan dasar. on conflict do nothing supaya label yang sudah
-- disesuaikan sekolah tidak tertimpa bila migrasi dijalankan ulang.
insert into public.staff_positions
  (key, label, label_ar, description, group_key, sort_order, is_signing)
values
  ('kepala_sekolah', 'Kepala Sekolah', 'رئيس المدرسة',
   'Memimpin penyelenggaraan pendidikan dan menandatangani rapor serta surat resmi.',
   'leadership', 1, true),
  ('pengasuh', 'Pengasuh', 'المشرف',
   'Membina kesantrian dan menandatangani dokumen pondok.',
   'leadership', 2, true),
  ('waka_kurikulum', 'Wakil Kepala Bidang Kurikulum', 'نائب رئيس المدرسة للمناهج',
   'Menyusun kurikulum, jadwal, dan evaluasi pembelajaran.',
   'leadership', 3, false),
  ('waka_kesiswaan', 'Wakil Kepala Bidang Kesiswaan', 'نائب رئيس المدرسة للطلاب',
   'Membina kedisiplinan, kegiatan, dan kesantrian.',
   'leadership', 4, false),
  ('kepala_tu', 'Kepala Tata Usaha', 'رئيس الشؤون الإدارية',
   'Mengelola administrasi, persuratan, dan kepegawaian.',
   'administration', 10, true),
  ('operator_dapodik', 'Operator Dapodik', 'مشغل البيانات',
   'Mengelola data pokok pendidikan.',
   'administration', 11, false),
  ('bendahara', 'Bendahara', 'أمين الصندوق',
   'Mengelola keuangan lembaga.',
   'administration', 12, true),
  ('kepala_perpustakaan', 'Kepala Perpustakaan', 'رئيس المكتبة',
   'Mengelola koleksi dan layanan perpustakaan.',
   'academic', 20, false),
  ('kepala_lab', 'Kepala Laboratorium', 'رئيس المختبر',
   'Mengelola laboratorium dan peralatan praktik.',
   'academic', 21, false),
  ('guru_bk', 'Guru Bimbingan Konseling', 'مرشد الطلاب',
   'Memberikan layanan bimbingan dan konseling.',
   'support', 30, false)
on conflict (key) do nothing;

-- ------------------------------------------------------------
-- 2. Penugasan jabatan
-- ------------------------------------------------------------
create table if not exists public.position_assignments (
  id               uuid primary key default gen_random_uuid(),
  position_id      uuid not null references public.staff_positions (id) on delete restrict,
  teacher_id       uuid not null references public.teachers (id) on delete cascade,
  academic_year_id uuid not null references public.academic_years (id) on delete restrict,
  entity_id        uuid references public.entities (id),
  -- Wajib: guard_year('started_at') butuh tanggal untuk menentukan tahun
  -- ajaran. Tanpa tanggal, penugasan tidak bisa masuk arsip per periode.
  started_at       date not null default current_date,
  ended_at         date,
  is_primary       boolean not null default false,
  decree_no        text,
  note             text,
  deleted_at       timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint position_assignments_range_check
    check (ended_at is null or ended_at >= started_at)
);

-- Satu guru tidak boleh memegang jabatan yang sama dua kali pada tahun
-- yang sama (mis. dua baris "Kepala Sekolah" untuk orang yang sama).
create unique index if not exists position_assignments_unique
  on public.position_assignments (position_id, teacher_id, academic_year_id)
  where deleted_at is null;

-- Satu pemegang utama per jabatan per tahun. Jabatan yang memang
-- dipegang banyak orang (mis. Guru BK) dibiarkan is_primary = false.
--
-- CATATAN: index ini belum menyertakan entity_id, sehingga dua lembaga tidak
-- bisa sama-sama punya pemegang utama untuk jabatan yang sama. Perbaikan ada
-- di `0099_primary_per_entity.sql`; file ini sengaja dibiarkan apa adanya
-- karena sudah dijalankan di DB.
create unique index if not exists position_assignments_primary_unique
  on public.position_assignments (position_id, academic_year_id)
  where is_primary and deleted_at is null;

create index if not exists position_assignments_year_idx
  on public.position_assignments (academic_year_id) where deleted_at is null;
create index if not exists position_assignments_teacher_idx
  on public.position_assignments (teacher_id) where deleted_at is null;
create index if not exists position_assignments_position_idx
  on public.position_assignments (position_id) where deleted_at is null;
create index if not exists position_assignments_entity_idx
  on public.position_assignments (entity_id) where deleted_at is null;

drop trigger if exists trg_position_assignments_updated_at on public.position_assignments;
create trigger trg_position_assignments_updated_at
  before update on public.position_assignments
  for each row execute function public.set_updated_at();

drop trigger if exists trg_position_assignments_entity on public.position_assignments;
create trigger trg_position_assignments_entity
  before insert on public.position_assignments
  for each row execute function public.set_entity_default();

-- Tahunan: menolak tulis pada tahun yang terkunci (docs/ARCHIVE.md).
drop trigger if exists trg_position_assignments_year on public.position_assignments;
create trigger trg_position_assignments_year
  before insert or update or delete on public.position_assignments
  for each row execute function public.guard_year('started_at');

-- Tahun ajaran pada baris harus cocok dengan tanggal mulai bertugas.
-- Tanpa ini, penugasan bisa tercatat di periode yang salah dan lolos dari
-- kunci tahun yang seharusnya melindunginya.
create or replace function public.check_assignment_year()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_resolved uuid;
begin
  if tg_op = 'DELETE' then
    return old;
  end if;

  v_resolved := public.resolve_academic_year(new.started_at);
  if v_resolved is not null and v_resolved <> new.academic_year_id then
    raise exception 'Tanggal mulai bertugas tidak berada dalam tahun ajaran yang dipilih'
      using errcode = 'P0001';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_position_assignments_year_check on public.position_assignments;
create trigger trg_position_assignments_year_check
  before insert or update of started_at, academic_year_id on public.position_assignments
  for each row execute function public.check_assignment_year();

alter table public.position_assignments enable row level security;

drop policy if exists "position_assignments_select" on public.position_assignments;
drop policy if exists "position_assignments_insert" on public.position_assignments;
drop policy if exists "position_assignments_update" on public.position_assignments;
drop policy if exists "position_assignments_delete" on public.position_assignments;
drop policy if exists entity_scope on public.position_assignments;

create policy "position_assignments_select" on public.position_assignments
  for select to authenticated using (public.is_staff());
create policy "position_assignments_insert" on public.position_assignments
  for insert to authenticated with check (public.is_staff_writer());
create policy "position_assignments_update" on public.position_assignments
  for update to authenticated
  using (public.is_staff_writer()) with check (public.is_staff_writer());
create policy "position_assignments_delete" on public.position_assignments
  for delete to authenticated using (public.is_staff_deleter());

-- Isolasi entity wajib (AGENTS.md aturan 12, pola 0092): policy restrictive
-- terpisah, bukan digabung ke policy permissive. Baris lama tanpa entity
-- sudah diisi trigger set_entity_default saat insert, jadi pembandingan
-- langsung aman.
create policy entity_scope on public.position_assignments
  as restrictive for all to authenticated
  using (entity_id = public.current_entity_id())
  with check (entity_id = public.current_entity_id());

-- ------------------------------------------------------------
-- 3. RPC pengisi blok tanda tangan
--    Mengembalikan pemegang utama sebuah jabatan pada tahun ajaran
--    tertentu, atau found = false bila belum ditetapkan. Klien tidak
--    boleh menebak nama: lebih jujur menampilkan "belum ditetapkan"
--    daripada mencetak nama lama.
-- ------------------------------------------------------------
create or replace function public.resolve_signer(
  p_position_key text,
  p_academic_year_id uuid default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_year uuid := p_academic_year_id;
  v_row  record;
begin
  if not public.is_staff() then
    raise exception 'Tidak berwenang membaca struktur jabatan';
  end if;

  if v_year is null then
    select id into v_year
      from public.academic_years
     where is_active and deleted_at is null
     order by created_at desc
     limit 1;
  end if;

  if v_year is null then
    return jsonb_build_object('found', false, 'reason', 'Tahun ajaran belum ditetapkan');
  end if;

  select sp.key,
         sp.label,
         sp.label_ar,
         t.id   as teacher_id,
         t.name as teacher_name,
         pa.decree_no,
         pa.started_at
    into v_row
    from public.position_assignments pa
    join public.staff_positions sp on sp.id = pa.position_id
    join public.teachers t on t.id = pa.teacher_id
   where sp.key = p_position_key
     and pa.academic_year_id = v_year
     and pa.is_primary
     and pa.deleted_at is null
     and sp.deleted_at is null
     and t.deleted_at is null
     and (pa.entity_id is null or pa.entity_id = public.current_entity_id())
   -- Deterministik bila ada baris ber-entity dan baris tanpa entity:
   -- penugasan yang eksplisit untuk lembaga ini menang atas baris umum.
   -- (Versi di DB produksi sudah memakai ini; 0096 yang menuliskannya.)
   order by (pa.entity_id is not null) desc, pa.created_at
   limit 1;

  if not found then
    return jsonb_build_object(
      'found', false,
      'reason', format('Jabatan %s belum ditetapkan untuk tahun ajaran ini', p_position_key)
    );
  end if;

  return jsonb_build_object(
    'found', true,
    'teacher_id', v_row.teacher_id,
    'name', v_row.teacher_name,
    'title_id', v_row.label,
    'title_ar', v_row.label_ar,
    'decree_no', v_row.decree_no,
    'started_at', v_row.started_at,
    'academic_year_id', v_year
  );
end;
$$;

revoke execute on function public.resolve_signer(text, uuid) from public, anon;
grant execute on function public.resolve_signer(text, uuid) to authenticated;
