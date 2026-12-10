-- ============================================================
-- 0150: Referensi kokurikuler (Sidikmu)
--
-- 1. `cocurricular_sub_dims.is_locked` + seed sub dimensi standar
--    nasional. Baris terkunci tidak boleh diubah/dihapus; hanya
--    `sort_order` yang boleh bergeser saat admin mengurutkan
--    tambahannya.
-- 2. `cocurricular_meeting_scores` untuk mode penilaian
--    per pertemuan (satu catatan per tanggal).
-- 3. Seed `app_settings.cocurricular.mode` (default semester).
--
-- Idempoten: add column if not exists, seed lewat not exists,
-- create table/index/policy if not exists (atau drop+create).
-- ============================================================

begin;

-- ------------------------------------------------------------
-- 1. Sub dimensi standar nasional
-- ------------------------------------------------------------
alter table public.cocurricular_sub_dims
  add column if not exists is_locked boolean not null default false;

comment on column public.cocurricular_sub_dims.is_locked is
  'Sub dimensi standar nasional: isi tidak boleh diubah atau dihapus, hanya urutan boleh bergeser.';

insert into public.cocurricular_sub_dims
  (dimension_code, name, description, sort_order, is_locked)
select v.dimension_code, v.name, v.description, v.sort_order, true
  from (values
    ('keimanan', 'Hubungan dengan Lingkungan Alam',
     'Menjaga keseimbangan dan kelestarian lingkungan alam dengan menggunakan pengetahuan yang dimilikinya bersama-sama dengan orang lain.', 1),
    ('keimanan', 'Hubungan dengan sesama Manusia',
     'Menunjukkan perilaku akhlak mulia dengan menumbuhkan sikap kasih sayang, kejujuran, keadilan, dan tanggung jawab secara konsisten dalam kehidupan pribadi dan sosial serta mampu mengajak orang lain.', 2),
    ('keimanan', 'Hubungan dengan Tuhan Yang Maha Esa',
     'Memahami dan mengamalkan ajaran Tuhan Yang Maha Esa lebih mendalam berdasarkan kesadaran diri secara konsisten dan mampu mengajak orang lain dalam kehidupan sehari-hari.', 3),

    ('kemandirian', 'Bertanggung Jawab',
     'Menetapkan target pembelajaran dan melakukan upaya untuk mencapainya dengan bimbingan minimal.', 1),
    ('kemandirian', 'Kepemimpinan',
     'Memotivasi dan mengorganisasi teman sebaya untuk mencapai target yang ditetapkan bersama secara tuntas.', 2),
    ('kemandirian', 'Pengembangan Diri',
     'Mengaktualisasi rencana pengembangan diri untuk mewujudkan cita-cita serta mampu beradaptasi dengan perubahan dan menghadapi tantangan dengan bimbingan minimal.', 3),

    ('kesehatan', 'Hidup bersih dan sehat',
     'Mengajak orang lain untuk bersama-sama menjaga kebersihan diri dan keluarga guna meraih kesehatan yang prima.', 1),
    ('kesehatan', 'Kebugaran, Kesehatan Fisik, dan Kesehatan Mental',
     'Mengajak orang lain agar meningkatkan kebugaran, kesehatan fisik, dan kesehatan mental dengan berolahraga secara teratur, menerapkan pola makan sehat dan bergizi seimbang, mencegah dan mengatasi stres, serta mengendalikan emosi dengan bimbingan minimal.', 2),
    ('kesehatan', 'Kesehatan Lingkungan',
     'Mengajak teman sebaya untuk meningkatkan kesehatan lingkungan rumah dan sekolah.', 3),

    ('kewargaan', 'Kewargaan Global',
     'Berperilaku sesuai aturan, norma, dan nilai sosial budaya yang berlaku di lingkup global dan menghargai keberagaman dunia, dengan tetap menjaga identitas diri dan budaya nasional, serta mampu mengajak orang lain melakukan hal yang sama.', 1),
    ('kewargaan', 'Kewargaan Lokal',
     'Berperilaku sesuai aturan, norma, dan nilai sosial budaya yang berlaku di masyarakatnya dan mampu mengajak orang lain untuk melakukan hal yang sama secara mandiri.', 2),
    ('kewargaan', 'Kewargaan Nasional',
     'Berperilaku sesuai aturan, norma, dan nilai sosial budaya yang berlaku di lingkup nasional dan berinisiatif untuk menjaga NKRI, serta mampu mengajak orang lain melakukan hal yang sama.', 3),

    ('kolaborasi', 'Berbagi',
     'Mengambil inisiatif untuk saling berkontribusi dalam pemanfaatan bersama sumber daya, pengetahuan, dan gagasan untuk tujuan saling memberdayakan.', 1),
    ('kolaborasi', 'Kerja Sama',
     'Mengambil inisiatif untuk bekerja sama dengan berbagai pihak dari dalam dan luar satuan pendidikan untuk peningkatan kualitas bersama.', 2),
    ('kolaborasi', 'Peduli',
     'Mengajak teman untuk peduli berkolaborasi.', 3),

    ('komunikasi', 'Berbicara',
     'Menyampaikan, menggali, dan menanggapi secara lisan berbagai jenis informasi dengan cara yang benar, tepat, lancar, dan efektif.', 1),
    ('komunikasi', 'Membaca',
     'Membaca secara aktif sejumlah teks tertulis yang dipilih untuk mendapatkan informasi eksplisit dan implisit, serta memberikan tanggapan relevan dan kritis.', 2),
    ('komunikasi', 'Menulis',
     'Menyampaikan, menggali, dan menanggapi informasi secara tertulis dengan beberapa jenis teks terpilih dengan cara yang benar, tepat, lancar, dan efektif.', 3),
    ('komunikasi', 'Menyimak',
     'Mendengarkan secara aktif sejumlah teks lisan yang dipilih untuk mendapatkan informasi eksplisit dan implisit, serta memberikan tanggapan relevan dan kritis.', 4),

    ('kreativitas', 'Fleksibilitas Berpikir',
     'Menemukan beberapa alternatif solusi masalah di lingkungan sekitar dan mengevaluasi alternatif solusinya.', 1),
    ('kreativitas', 'Gagasan Baru',
     'Mengembangkan beberapa gagasan inovatif untuk menyelesaikan masalah di lingkungan yang lebih luas.', 2),
    ('kreativitas', 'Karya',
     'Menciptakan tindakan dan/atau karya kreatif yang kompleks serta dapat mengevaluasi dampaknya bagi orang lain dan lingkungan sekitarnya.', 3),

    ('penalaran_kritis', 'Pengambilan Keputusan',
     'Membuat keputusan secara logis dengan membandingkan beberapa pendapat atau sudut pandang serta beberapa informasi yang relevan secara mandiri, dan mempertimbangkan dampak yang ditimbulkan.', 1),
    ('penalaran_kritis', 'Penyampaian Argumentasi',
     'Menyampaikan argumen yang logis secara runut, didukung data dan bukti kuat yang relevan, serta mampu menghargai dan menanggapi argumen orang lain.', 2),
    ('penalaran_kritis', 'Penyelesaian Masalah',
     'Menyelesaikan masalah sederhana dan menghasilkan solusi logis dan kontekstual yang tepat secara mandiri.', 3)
  ) as v(dimension_code, name, description, sort_order)
 where not exists (
   select 1
     from public.cocurricular_sub_dims s
    where s.dimension_code = v.dimension_code
      and s.name = v.name
      and s.deleted_at is null
 );

-- Kunci isi baris standar. `sort_order` tetap boleh berubah agar
-- pengurutan manual tidak tertahan; soft delete ikut ditolak.
create or replace function public.guard_locked_sub_dim()
returns trigger
language plpgsql
as $$
begin
  if tg_op = 'DELETE' then
    if old.is_locked then
      raise exception 'Sub dimensi standar nasional tidak bisa dihapus';
    end if;
    return old;
  end if;

  if old.is_locked and (
    new.name is distinct from old.name
    or new.description is distinct from old.description
    or new.is_active is distinct from old.is_active
    or new.dimension_code is distinct from old.dimension_code
    or (old.deleted_at is null and new.deleted_at is not null)
  ) then
    raise exception 'Sub dimensi standar nasional tidak bisa diubah';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_cocurricular_sub_dims_lock on public.cocurricular_sub_dims;
create trigger trg_cocurricular_sub_dims_lock
  before update or delete on public.cocurricular_sub_dims
  for each row execute function public.guard_locked_sub_dim();

-- ------------------------------------------------------------
-- 2. Nilai per pertemuan
-- ------------------------------------------------------------
create table if not exists public.cocurricular_meeting_scores (
  id               uuid primary key default gen_random_uuid(),
  entity_id        uuid references public.entities (id) on delete cascade,
  student_id       uuid not null references public.students (id) on delete cascade,
  dim_id           uuid not null references public.cocurricular_dims (id) on delete cascade,
  academic_year_id uuid not null references public.academic_years (id) on delete cascade,
  semester         public.semester_type not null,
  meeting_date     date not null,
  predicate        text not null check (predicate in ('Sangat Baik', 'Baik', 'Cukup', 'Perlu Bimbingan')),
  description      text,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint cocurricular_meeting_scores_unique
    unique (student_id, dim_id, academic_year_id, semester, meeting_date)
);

create index if not exists cocurricular_meeting_scores_year_idx
  on public.cocurricular_meeting_scores (academic_year_id, meeting_date);
create index if not exists cocurricular_meeting_scores_student_idx
  on public.cocurricular_meeting_scores (student_id, meeting_date);

drop trigger if exists trg_cocurricular_meeting_scores_updated_at on public.cocurricular_meeting_scores;
create trigger trg_cocurricular_meeting_scores_updated_at
  before update on public.cocurricular_meeting_scores
  for each row execute function public.set_updated_at();

drop trigger if exists trg_cocurricular_meeting_scores_year on public.cocurricular_meeting_scores;
create trigger trg_cocurricular_meeting_scores_year
  before insert or update or delete on public.cocurricular_meeting_scores
  for each row execute function public.guard_year('meeting_date');

drop trigger if exists trg_cocurricular_meeting_scores_entity on public.cocurricular_meeting_scores;
create trigger trg_cocurricular_meeting_scores_entity
  before insert on public.cocurricular_meeting_scores
  for each row execute function public.set_entity_default();

alter table public.cocurricular_meeting_scores enable row level security;

drop policy if exists cocurricular_meeting_scores_select on public.cocurricular_meeting_scores;
create policy cocurricular_meeting_scores_select on public.cocurricular_meeting_scores
  for select to authenticated
  using (public.is_staff() and (entity_id is null or entity_id = public.current_entity_id()));

drop policy if exists cocurricular_meeting_scores_insert on public.cocurricular_meeting_scores;
create policy cocurricular_meeting_scores_insert on public.cocurricular_meeting_scores
  for insert to authenticated with check (public.is_staff_writer());

drop policy if exists cocurricular_meeting_scores_update on public.cocurricular_meeting_scores;
create policy cocurricular_meeting_scores_update on public.cocurricular_meeting_scores
  for update to authenticated
  using (public.is_staff_writer()) with check (public.is_staff_writer());

drop policy if exists cocurricular_meeting_scores_delete on public.cocurricular_meeting_scores;
create policy cocurricular_meeting_scores_delete on public.cocurricular_meeting_scores
  for delete to authenticated using (public.is_staff_deleter());

drop policy if exists entity_scope on public.cocurricular_meeting_scores;
create policy entity_scope on public.cocurricular_meeting_scores
  as restrictive for all to authenticated
  using (entity_id = public.current_entity_id())
  with check (entity_id = public.current_entity_id());

drop policy if exists rbac_insert_cocurricular_meeting_scores on public.cocurricular_meeting_scores;
create policy rbac_insert_cocurricular_meeting_scores on public.cocurricular_meeting_scores
  as restrictive for insert to authenticated
  with check (public.has_permission('documents:create'));

drop policy if exists rbac_update_cocurricular_meeting_scores on public.cocurricular_meeting_scores;
create policy rbac_update_cocurricular_meeting_scores on public.cocurricular_meeting_scores
  as restrictive for update to authenticated
  using (public.has_permission('documents:update'))
  with check (public.has_permission('documents:update'));

drop policy if exists rbac_delete_cocurricular_meeting_scores on public.cocurricular_meeting_scores;
create policy rbac_delete_cocurricular_meeting_scores on public.cocurricular_meeting_scores
  as restrictive for delete to authenticated
  using (public.has_permission('documents:delete'));

-- ------------------------------------------------------------
-- 3. Mode penilaian
-- ------------------------------------------------------------
insert into public.app_settings (key, value)
values ('cocurricular.mode', '{"mode": "semester"}'::jsonb)
on conflict (key) do nothing;

commit;
