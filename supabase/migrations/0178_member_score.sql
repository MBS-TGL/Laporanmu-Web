-- ============================================================
-- 0178: Nilai ekstrakurikuler per anggota
-- ============================================================
-- Aditif: kolom score (0-100) pada extracurricular_members,
-- dipakai modul Ekstrakurikuler dan ditarik ke Rapor Umum.
-- Null berarti anggota belum dinilai.
-- Penerapan: Supabase SQL Editor. Idempoten.
-- ============================================================

begin;

alter table public.extracurricular_members
  add column if not exists score numeric(5,2);

do $$ begin
  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.extracurricular_members'::regclass
      and conname = 'extracurricular_members_score_check'
  ) then
    alter table public.extracurricular_members
      add constraint extracurricular_members_score_check
      check (score is null or (score >= 0 and score <= 100));
  end if;
end $$;

comment on column public.extracurricular_members.score is
  'Nilai ekstrakurikuler anggota (0-100); null = belum dinilai';

commit;
