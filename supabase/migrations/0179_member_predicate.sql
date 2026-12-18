-- ============================================================
-- 0179: Predikat & deskripsi ekstrakurikuler per anggota
-- ============================================================
-- Mengganti kolom numeric score (0178) dengan predicate A-D dan
-- deskripsi. Data score lama dipetakan ke predikat sebelum kolom
-- dihapus. Null berarti belum dinilai.
-- Penerapan: Supabase SQL Editor. Idempoten.
-- ============================================================

begin;

alter table public.extracurricular_members
  add column if not exists predicate text;

alter table public.extracurricular_members
  add column if not exists note text;

do $$ begin
  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'extracurricular_members'
      and column_name = 'score'
  ) then
    update public.extracurricular_members
    set predicate = case
      when score >= 90 then 'A'
      when score >= 80 then 'B'
      when score >= 70 then 'C'
      else 'D'
    end
    where predicate is null and score is not null;

    alter table public.extracurricular_members drop column score;
  end if;
end $$;

do $$ begin
  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.extracurricular_members'::regclass
      and conname = 'extracurricular_members_predicate_check'
  ) then
    alter table public.extracurricular_members
      add constraint extracurricular_members_predicate_check
      check (predicate is null or predicate in ('A', 'B', 'C', 'D'));
  end if;
end $$;

comment on column public.extracurricular_members.predicate is
  'Predikat ekstrakurikuler anggota (A-D); null = belum dinilai';
comment on column public.extracurricular_members.note is
  'Deskripsi capaian ekstrakurikuler anggota';

commit;
