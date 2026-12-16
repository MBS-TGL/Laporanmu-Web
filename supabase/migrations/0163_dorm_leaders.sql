-- ============================================================
-- 0163: Peran pengurus kamar (ketua kamar / mudabbir)
--
-- Ketua kamar dan mudabbir adalah santri penghuni kamar (bukan
-- pegawai). Peran disimpan di baris santri karena seorang santri
-- hanya menempati satu kamar pada satu waktu (`students.dorm_id`)
-- dan peran otomatis terlihat di data santri.
--
-- Aturan:
--   * `dorm_role` hanya boleh 'ketua' atau 'mudabbir'.
--   * Peran hanya sah bila santri punya kamar (`dorm_id` tidak null).
--   * Peran direset saat santri pindah atau dikeluarkan dari kamar.
-- ============================================================

begin;

alter table public.students
  add column if not exists dorm_role text;

alter table public.students
  drop constraint if exists students_dorm_role_check;
alter table public.students
  add constraint students_dorm_role_check
  check (
    dorm_role is null
    or (dorm_role in ('ketua', 'mudabbir') and dorm_id is not null)
  );

-- Santri tanpa kamar tidak boleh menyimpan peran lama.
update public.students
set dorm_role = null
where dorm_role is not null and dorm_id is null;

create index if not exists students_dorm_leaders_idx
  on public.students (dorm_id)
  where dorm_role is not null and deleted_at is null;

create or replace function public.reset_dorm_role_on_move()
returns trigger
language plpgsql
as $$
begin
  if new.dorm_id is distinct from old.dorm_id then
    new.dorm_role := null;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_students_reset_dorm_role on public.students;
create trigger trg_students_reset_dorm_role
  before update of dorm_id on public.students
  for each row execute function public.reset_dorm_role_on_move();

commit;
