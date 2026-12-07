-- ============================================================
-- 0107: Penilaian sumatif halaqah per surat
--
-- Masalah yang diselesaikan: `tahfidz_records` (0022) hanya menyimpan satu
-- kolom `quality` global per setoran. Tidak ada jumlah ayat salah, tidak ada
-- nilai makharijul huruf dan tajwid terpisah per surat, dan tidak ada ujian
-- tajwid. Rapor yang ada (`report-cards`) hanya membaca jumlah setoran.
--
-- Yang dibuat di sini adalah DATA penilaian, bukan tipe rapor baru.
-- Kertasnya menumpang blok cetak di `report-cards/print` (lihat rencana
-- `.commandcode/plans/halaqah-penilaian-per-surat.md` §7).
--
-- Unit kepemilikan: satu baris kepala per (santri, semester, tahun ajaran);
-- satu baris item per surat di dalamnya.
--
-- Kewajiban arsip (docs/ARCHIVE.md):
--   * academic_year_id + trigger guard_year (tahun terkunci = read-only)
--   * entity_id + set_entity_default + policy restrictive entity_scope
--   * snapshot kelas & kelompok disimpan di baris kepala (bukan join sekarang)
--
-- Penomoran 0107: 0106 sudah dipakai (`0106_tracer_summary_ralat.sql`).
-- Penerapan: Supabase SQL Editor (jangan `supabase db push`). Idempoten.
-- ============================================================

-- ------------------------------------------------------------
-- 1) Kepala penilaian: satu periode penilaian per santri
-- ------------------------------------------------------------
create table if not exists public.halaqah_assessments (
  id                 uuid primary key default gen_random_uuid(),
  entity_id          uuid references public.entities (id),
  academic_year_id   uuid not null references public.academic_years (id),
  semester           smallint not null check (semester in (1, 2)),
  /** Snapshot kelompok saat dinilai; jangan join ke keadaan kelompok sekarang. */
  group_id           uuid references public.halaqah_groups (id) on delete set null,
  /** Snapshot kelas saat dinilai (ARCHIVE.md prinsip 3). */
  class_id           uuid references public.classes (id) on delete set null,
  student_id         uuid not null references public.students (id) on delete cascade,
  teacher_id         uuid references public.teachers (id) on delete set null,

  -- Ujian tajwid: skor = benar / total, dibulatkan di klien.
  tajwid_total       smallint check (tajwid_total is null or tajwid_total >= 0),
  tajwid_correct     smallint check (tajwid_correct is null or tajwid_correct >= 0),
  tajwid_material    text,

  -- Tab Catatan
  adab_comment       text,
  tafhizh_comment    text,
  tajwid_comment     text,
  tasmi_note         text,
  narrator_name      text,

  finalized_at       timestamptz,
  finalized_by       uuid references public.profiles (id) on delete set null,
  deleted_at         timestamptz,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),

  constraint halaqah_assessment_tajwid_check check (
    tajwid_correct is null or tajwid_total is null or tajwid_correct <= tajwid_total
  )
);

-- Satu penilaian aktif per santri per semester per tahun.
create unique index if not exists halaqah_assessment_student_period_idx
  on public.halaqah_assessments (student_id, semester, academic_year_id)
  where deleted_at is null;

create index if not exists halaqah_assessment_year_idx
  on public.halaqah_assessments (academic_year_id)
  where deleted_at is null;
create index if not exists halaqah_assessment_group_idx
  on public.halaqah_assessments (group_id, semester, academic_year_id)
  where deleted_at is null;
create index if not exists halaqah_assessment_entity_idx
  on public.halaqah_assessments (entity_id)
  where deleted_at is null;

drop trigger if exists trg_halaqah_assessments_updated_at on public.halaqah_assessments;
create trigger trg_halaqah_assessments_updated_at
  before update on public.halaqah_assessments
  for each row execute function public.set_updated_at();

-- entity_id diisi DB, bukan klien.
drop trigger if exists trg_halaqah_assessments_entity on public.halaqah_assessments;
create trigger trg_halaqah_assessments_entity
  before insert on public.halaqah_assessments
  for each row execute function public.set_entity_default();

-- Tahun terkunci = read-only. Tanpa argumen tanggal: kepala memang tidak
-- punya kolom tanggal periode, jadi academic_year_id wajib dikirim klien
-- (kolomnya `not null`, jadi tidak bisa lolos dengan NULL).
drop trigger if exists trg_halaqah_assessments_year on public.halaqah_assessments;
create trigger trg_halaqah_assessments_year
  before insert or update or delete on public.halaqah_assessments
  for each row execute function public.guard_year();

-- ------------------------------------------------------------
-- 2) Item: satu baris per surat yang dinilai
-- ------------------------------------------------------------
create table if not exists public.halaqah_assessment_items (
  id              uuid primary key default gen_random_uuid(),
  assessment_id   uuid not null references public.halaqah_assessments (id) on delete cascade,
  entity_id       uuid references public.entities (id),
  -- Diturunkan trigger dari kepala (pola assessment_scores, 0087), bukan kiriman klien.
  academic_year_id uuid references public.academic_years (id),
  surah_number    smallint not null references public.quran_surahs (number),
  ayat_from       smallint check (ayat_from is null or ayat_from >= 1),
  ayat_to         smallint check (ayat_to is null or ayat_to >= 1),
  ayat_total      smallint not null check (ayat_total > 0),
  ayat_wrong      smallint not null default 0 check (ayat_wrong >= 0),
  /** very_good | good | fair — labelnya di klien (ASSESSMENT_GRADE_META). */
  makharijul      text check (makharijul in ('very_good', 'good', 'fair')),
  tajwid_grade    text check (tajwid_grade in ('very_good', 'good', 'fair')),
  is_repeated     boolean not null default false,
  note            text,
  sort_order      smallint not null default 0,
  created_at      timestamptz not null default now(),

  constraint halaqah_item_wrong_check check (ayat_wrong <= ayat_total),
  constraint halaqah_item_range_check check (
    ayat_from is null or ayat_to is null or ayat_to >= ayat_from
  )
);

create index if not exists halaqah_item_assessment_idx
  on public.halaqah_assessment_items (assessment_id, sort_order);
create index if not exists halaqah_item_entity_idx
  on public.halaqah_assessment_items (entity_id);
create index if not exists halaqah_item_year_idx
  on public.halaqah_assessment_items (academic_year_id)
  where academic_year_id is not null;
-- Satu surat cukup satu baris per penilaian (cegah dobel input surat sama).
create unique index if not exists halaqah_item_unique_surah_idx
  on public.halaqah_assessment_items (assessment_id, surah_number);

drop trigger if exists trg_halaqah_items_entity on public.halaqah_assessment_items;
create trigger trg_halaqah_items_entity
  before insert on public.halaqah_assessment_items
  for each row execute function public.set_entity_default();

-- Item mewarisi tahun dari kepala dan ikut terkunci bila tahun ditutup.
-- Pola sama dengan `sync_assessment_score_year` (0087).
create or replace function public.sync_halaqah_item_year()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_year uuid;
begin
  if tg_op = 'DELETE' then
    perform public.assert_year_writable(old.academic_year_id);
    return old;
  end if;

  if tg_op = 'UPDATE' then
    perform public.assert_year_writable(old.academic_year_id);
  end if;

  v_year := new.academic_year_id;
  if v_year is null then
    select academic_year_id into v_year
      from public.halaqah_assessments
     where id = new.assessment_id;
  end if;

  new.academic_year_id := v_year;
  perform public.assert_year_writable(v_year);
  return new;
end;
$$;

drop trigger if exists trg_halaqah_items_year on public.halaqah_assessment_items;
create trigger trg_halaqah_items_year
  before insert or update or delete on public.halaqah_assessment_items
  for each row execute function public.sync_halaqah_item_year();

-- ------------------------------------------------------------
-- 3) RLS
--
-- Baca: semua staf. Tulis: staf penulis. Hapus: staf penghapus.
-- Scope musyrif ditegakkan di klien (`useScopedHalaqah`), sama seperti
-- Setoran/Absensi halaqah; policy DB tetap level staf agar admin & musyrif
-- memakai jalur yang sama.
-- ------------------------------------------------------------
alter table public.halaqah_assessments enable row level security;
alter table public.halaqah_assessment_items enable row level security;

drop policy if exists halaqah_assessments_select on public.halaqah_assessments;
drop policy if exists halaqah_assessments_insert on public.halaqah_assessments;
drop policy if exists halaqah_assessments_update on public.halaqah_assessments;
drop policy if exists halaqah_assessments_delete on public.halaqah_assessments;
drop policy if exists entity_scope on public.halaqah_assessments;

create policy halaqah_assessments_select on public.halaqah_assessments
  for select to authenticated using (public.is_staff());
create policy halaqah_assessments_insert on public.halaqah_assessments
  for insert to authenticated with check (public.is_staff_writer());
create policy halaqah_assessments_update on public.halaqah_assessments
  for update to authenticated
  using (public.is_staff_writer()) with check (public.is_staff_writer());
create policy halaqah_assessments_delete on public.halaqah_assessments
  for delete to authenticated using (public.is_staff_deleter());
-- WAJIB restrictive: mempersempit policy di atas, bukan menambah izin.
create policy entity_scope on public.halaqah_assessments
  as restrictive for all to authenticated
  using (entity_id = public.current_entity_id())
  with check (entity_id = public.current_entity_id());

drop policy if exists halaqah_items_select on public.halaqah_assessment_items;
drop policy if exists halaqah_items_insert on public.halaqah_assessment_items;
drop policy if exists halaqah_items_update on public.halaqah_assessment_items;
drop policy if exists halaqah_items_delete on public.halaqah_assessment_items;
drop policy if exists entity_scope on public.halaqah_assessment_items;

create policy halaqah_items_select on public.halaqah_assessment_items
  for select to authenticated using (public.is_staff());
create policy halaqah_items_insert on public.halaqah_assessment_items
  for insert to authenticated with check (public.is_staff_writer());
create policy halaqah_items_update on public.halaqah_assessment_items
  for update to authenticated
  using (public.is_staff_writer()) with check (public.is_staff_writer());
create policy halaqah_items_delete on public.halaqah_assessment_items
  for delete to authenticated using (public.is_staff_deleter());
create policy entity_scope on public.halaqah_assessment_items
  as restrictive for all to authenticated
  using (entity_id = public.current_entity_id())
  with check (entity_id = public.current_entity_id());

-- ------------------------------------------------------------
-- 4) Komentar skema (alasan, bukan sekadar label)
-- ------------------------------------------------------------
comment on table public.halaqah_assessments is
  'Penilaian sumatif halaqah per santri per semester. Bukan rapor: dicetak sebagai blok di report-cards.';
comment on table public.halaqah_assessment_items is
  'Penilaian per surat: jumlah ayat salah, makharijul huruf, dan tajwid. Tahun mengikuti kepala.';
comment on column public.halaqah_assessments.group_id is
  'Snapshot kelompok saat dinilai. Jangan dibaca sebagai keanggotaan sekarang.';
comment on column public.halaqah_assessments.class_id is
  'Snapshot kelas saat dinilai (ARCHIVE.md prinsip 3), bukan students.class_id.';
