-- ------------------------------------------------------------
-- 0077: Riwayat ujian tingkat Wafa per santri (wafa_progress)
--
-- Masalah: sejak 0074 tingkat Wafa cuma satu kolom terakhir di `students`
-- (`wafa_level` + `wafa_level_updated_at`). Begitu santri naik tingkat, riwayat
-- ujian sebelumnya hilang dan "Belum Ujian Wafa" tidak bisa dijawab dari data.
--
-- Keputusan: tabel riwayat terpisah, satu baris satu ujian. Kolom
-- `students.wafa_level` tetap disalin (denormalisasi sengaja) supaya kartu
-- santri / MemberDrawer tetap bisa tampil tanpa join, karena daftar ini yang
-- dibaca puluhan kali sementara riwayat dibuka sesekali.
--
-- Izin menulis sengaja disamakan dengan `students`: bila peran boleh mengubah
-- `wafa_level`, peran yang sama boleh menulis riwayat. Peran yang lebih rendah
-- (mis. musyrif) tetap boleh MEMBACA riwayat tapi tidak menulis, sehingga dua
-- sumber tidak pernah bisa berbeda.
--
-- Idempoten: `if not exists` + `drop policy/trigger if exists`.
-- ------------------------------------------------------------

create table if not exists public.wafa_progress (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students (id) on delete cascade,
  level public.wafa_level not null,
  exam_date date not null default current_date,
  notes text,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists wafa_progress_student_idx
  on public.wafa_progress (student_id, exam_date desc, created_at desc)
  where deleted_at is null;

drop trigger if exists trg_wafa_progress_updated_at on public.wafa_progress;
create trigger trg_wafa_progress_updated_at
  before update on public.wafa_progress
  for each row execute function public.set_updated_at();

alter table public.wafa_progress enable row level security;

comment on table public.wafa_progress is
  'Riwayat ujian tingkat Wafa per santri. Menulis baris ini berarti wafa_level santri naik ke level tersebut.';

-- Baca: semua staf, sama seperti students.
drop policy if exists "wafa_progress_select" on public.wafa_progress;
create policy "wafa_progress_select" on public.wafa_progress
  for select to authenticated
  using (public.is_staff());

-- Tulis/hapus: disamakan dengan policy students (is_staff_writer / is_staff_deleter).
drop policy if exists "wafa_progress_insert" on public.wafa_progress;
create policy "wafa_progress_insert" on public.wafa_progress
  for insert to authenticated
  with check (public.is_staff_writer());

drop policy if exists "wafa_progress_update" on public.wafa_progress;
create policy "wafa_progress_update" on public.wafa_progress
  for update to authenticated
  using (public.is_staff_writer()) with check (public.is_staff_writer());

drop policy if exists "wafa_progress_delete" on public.wafa_progress;
create policy "wafa_progress_delete" on public.wafa_progress
  for delete to authenticated
  using (public.is_staff_deleter());
