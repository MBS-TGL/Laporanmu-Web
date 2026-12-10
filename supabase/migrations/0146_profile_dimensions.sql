-- ============================================================
-- 0146: Dimensi Profil Lulusan (kokurikuler)
--
-- `cocurricular_dims` sudah ada sejak 0056 dan dirujuk
-- `cocurricular_scores.dim_id` (uuid). Karena itu PK tetap uuid;
-- `code` ditambahkan sebagai kunci stabil untuk modul penilaian
-- berikutnya, bukan menggantikan id.
--
-- Perubahan:
--   cocurricular_dims      + code, description, is_active
--   cocurricular_sub_dims  tabel baru, FK ke code dimensi
--
-- Idempoten: add column if not exists, seed lewat not exists,
-- backfill hanya baris yang masih null.
-- ============================================================

begin;

alter table public.cocurricular_dims
  add column if not exists code text,
  add column if not exists description text not null default '',
  add column if not exists is_active boolean not null default true;

-- ------------------------------------------------------------
-- 1. Baris lama yang namanya sama dengan dimensi resmi
-- ------------------------------------------------------------
-- Hanya satu baris aktif per nama yang diberi kode resmi; duplikat
-- (bila ada) jatuh ke backfill di langkah 3 agar unique index aman.
update public.cocurricular_dims d
   set code = v.code,
       sort_order = v.sort_order,
       description = case
         when d.description = '' then v.description
         else d.description
       end
  from (values
    ('keimanan', 'Keimanan dan Ketakwaan terhadap Tuhan YME',
     'Dimensi Keimanan dan Ketakwaan terhadap Tuhan YME mengacu pada individu yang meyakini, memahami, dan menjalankan ajaran agama dalam kehidupan sehari-hari dengan akhlak mulia.', 1),
    ('kewargaan', 'Kewargaan',
     'Dimensi Kewargaan mengacu pada individu yang peduli terhadap lingkungan sosial, menghargai keberagaman, dan berperan aktif dalam kehidupan bermasyarakat.', 2),
    ('penalaran_kritis', 'Penalaran Kritis',
     'Dimensi Penalaran Kritis mengacu pada individu yang mampu mengolah informasi, mengevaluasi argumen, dan mengambil keputusan berdasarkan bukti.', 3),
    ('kreativitas', 'Kreativitas',
     'Dimensi Kreativitas mengacu pada individu yang menghasilkan gagasan dan karya orisinal serta berani mencoba pendekatan baru.', 4),
    ('kolaborasi', 'Kolaborasi',
     'Dimensi Kolaborasi mengacu pada individu yang bekerja sama, berbagi peran, dan menghargai kontribusi orang lain untuk mencapai tujuan bersama.', 5),
    ('kemandirian', 'Kemandirian',
     'Dimensi Kemandirian mengacu pada individu yang mengelola diri, bertanggung jawab atas pilihan, dan menyelesaikan tugas tanpa bergantung pada orang lain.', 6),
    ('kesehatan', 'Kesehatan',
     'Dimensi Kesehatan mengacu pada individu yang menjaga kebugaran jasmani, kesehatan mental, dan pola hidup sehat.', 7),
    ('komunikasi', 'Komunikasi',
     'Dimensi Komunikasi mengacu pada individu yang menyampaikan gagasan secara jelas, santun, dan efektif dalam berbagai situasi.', 8)
  ) as v(code, name, description, sort_order)
 where d.deleted_at is null
   and d.code is null
   and d.id = (
     select d2.id
       from public.cocurricular_dims d2
      where d2.name = v.name
        and d2.deleted_at is null
        and d2.code is null
      order by d2.created_at, d2.id
      limit 1
   );

-- ------------------------------------------------------------
-- 2. Seed delapan dimensi resmi
-- ------------------------------------------------------------
insert into public.cocurricular_dims (code, name, description, sort_order)
select v.code, v.name, v.description, v.sort_order
  from (values
    ('keimanan', 'Keimanan dan Ketakwaan terhadap Tuhan YME',
     'Dimensi Keimanan dan Ketakwaan terhadap Tuhan YME mengacu pada individu yang meyakini, memahami, dan menjalankan ajaran agama dalam kehidupan sehari-hari dengan akhlak mulia.', 1),
    ('kewargaan', 'Kewargaan',
     'Dimensi Kewargaan mengacu pada individu yang peduli terhadap lingkungan sosial, menghargai keberagaman, dan berperan aktif dalam kehidupan bermasyarakat.', 2),
    ('penalaran_kritis', 'Penalaran Kritis',
     'Dimensi Penalaran Kritis mengacu pada individu yang mampu mengolah informasi, mengevaluasi argumen, dan mengambil keputusan berdasarkan bukti.', 3),
    ('kreativitas', 'Kreativitas',
     'Dimensi Kreativitas mengacu pada individu yang menghasilkan gagasan dan karya orisinal serta berani mencoba pendekatan baru.', 4),
    ('kolaborasi', 'Kolaborasi',
     'Dimensi Kolaborasi mengacu pada individu yang bekerja sama, berbagi peran, dan menghargai kontribusi orang lain untuk mencapai tujuan bersama.', 5),
    ('kemandirian', 'Kemandirian',
     'Dimensi Kemandirian mengacu pada individu yang mengelola diri, bertanggung jawab atas pilihan, dan menyelesaikan tugas tanpa bergantung pada orang lain.', 6),
    ('kesehatan', 'Kesehatan',
     'Dimensi Kesehatan mengacu pada individu yang menjaga kebugaran jasmani, kesehatan mental, dan pola hidup sehat.', 7),
    ('komunikasi', 'Komunikasi',
     'Dimensi Komunikasi mengacu pada individu yang menyampaikan gagasan secara jelas, santun, dan efektif dalam berbagai situasi.', 8)
  ) as v(code, name, description, sort_order)
 where not exists (
         select 1 from public.cocurricular_dims d where d.code = v.code
       )
   and not exists (
         select 1 from public.cocurricular_dims d
          where d.name = v.name and d.deleted_at is null
       );

-- ------------------------------------------------------------
-- 3. Backfill kode untuk dimensi buatan admin
-- ------------------------------------------------------------
-- Slug + id penuh supaya tetap unik dan deterministik. Baris yang
-- sudah dihapus diberi prefiks `deleted_` agar tidak menabrak kode
-- dimensi resmi yang mungkin bernama sama.
update public.cocurricular_dims
   set code = case
     when deleted_at is null then
       coalesce(
         nullif(trim(both '_' from lower(regexp_replace(name, '[^a-zA-Z0-9]+', '_', 'g'))), ''),
         'dimensi'
       ) || '_' || replace(id::text, '-', '')
     else 'deleted_' || replace(id::text, '-', '')
   end
 where code is null;

alter table public.cocurricular_dims alter column code set not null;

create unique index if not exists cocurricular_dims_code_key
  on public.cocurricular_dims (code);

comment on column public.cocurricular_dims.code is
  'Kunci stabil untuk penilaian kokurikuler. Tidak boleh diubah lewat UPDATE.';

-- ------------------------------------------------------------
-- 4. Kode tidak boleh berubah
-- ------------------------------------------------------------
create or replace function public.guard_cocurricular_dim_code()
returns trigger
language plpgsql
as $$
begin
  if new.code is distinct from old.code then
    raise exception 'Kode dimensi kokurikuler tidak boleh diubah';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_cocurricular_dims_code_guard on public.cocurricular_dims;
create trigger trg_cocurricular_dims_code_guard
  before update of code on public.cocurricular_dims
  for each row execute function public.guard_cocurricular_dim_code();

-- ------------------------------------------------------------
-- 5. Sub dimensi
-- ------------------------------------------------------------
create table if not exists public.cocurricular_sub_dims (
  id             uuid primary key default gen_random_uuid(),
  dimension_code text not null references public.cocurricular_dims (code) on delete cascade,
  name           text not null,
  description    text not null default '',
  is_active      boolean not null default true,
  sort_order     integer not null default 0,
  deleted_at     timestamptz,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create index if not exists cocurricular_sub_dims_dim_idx
  on public.cocurricular_sub_dims (dimension_code, sort_order)
  where deleted_at is null;

drop trigger if exists trg_cocurricular_sub_dims_updated_at on public.cocurricular_sub_dims;
create trigger trg_cocurricular_sub_dims_updated_at
  before update on public.cocurricular_sub_dims
  for each row execute function public.set_updated_at();

-- ------------------------------------------------------------
-- 6. RLS: pola master data yang sama dengan cocurricular_dims
-- ------------------------------------------------------------
alter table public.cocurricular_sub_dims enable row level security;

drop policy if exists cocurricular_sub_dims_select on public.cocurricular_sub_dims;
create policy cocurricular_sub_dims_select on public.cocurricular_sub_dims
  for select to authenticated using (public.is_staff());

drop policy if exists cocurricular_sub_dims_insert on public.cocurricular_sub_dims;
create policy cocurricular_sub_dims_insert on public.cocurricular_sub_dims
  for insert to authenticated with check (public.is_staff_writer());

drop policy if exists cocurricular_sub_dims_update on public.cocurricular_sub_dims;
create policy cocurricular_sub_dims_update on public.cocurricular_sub_dims
  for update to authenticated
  using (public.is_staff_writer()) with check (public.is_staff_writer());

drop policy if exists cocurricular_sub_dims_delete on public.cocurricular_sub_dims;
create policy cocurricular_sub_dims_delete on public.cocurricular_sub_dims
  for delete to authenticated using (public.is_staff_deleter());

-- Gating matriks izin (0120) untuk tabel baru: modul documents.
drop policy if exists rbac_insert_cocurricular_sub_dims on public.cocurricular_sub_dims;
create policy rbac_insert_cocurricular_sub_dims on public.cocurricular_sub_dims
  as restrictive for insert to authenticated
  with check (public.has_permission('documents:create'));

drop policy if exists rbac_update_cocurricular_sub_dims on public.cocurricular_sub_dims;
create policy rbac_update_cocurricular_sub_dims on public.cocurricular_sub_dims
  as restrictive for update to authenticated
  using (public.has_permission('documents:update'))
  with check (public.has_permission('documents:update'));

drop policy if exists rbac_delete_cocurricular_sub_dims on public.cocurricular_sub_dims;
create policy rbac_delete_cocurricular_sub_dims on public.cocurricular_sub_dims
  as restrictive for delete to authenticated
  using (public.has_permission('documents:delete'));

commit;
