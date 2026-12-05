-- ============================================================
-- 0086: Arsip per tahun ajaran — fondasi
--
-- * student_enrollments — riwayat santri per tahun ajaran (kelas
--   historis). Sumber kebenaran untuk "santri ini kelas apa di
--   2026/2027", tidak pernah memakai students.class_id saat ini.
-- * Helper resolve_academic_year(date) + penjaga is_locked.
-- * Trigger di students menyinkronkan enrollment otomatis saat
--   naik kelas / lulus / pindah / keluar.
-- * Backfill dari data yang ada (kelas sekarang / last_class_id).
--
-- Catatan: enrollment sengaja TIDAK diblokir is_locked — master
-- santri (nama, telepon) tetap boleh diperbarui; yang dikunci
-- adalah tabel operasional berperiode (0087-0089).
-- ============================================================

-- ------------------------------------------------------------
-- 1. Riwayat enrollment
-- ------------------------------------------------------------
create table if not exists public.student_enrollments (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students (id) on delete cascade,
  academic_year_id uuid not null references public.academic_years (id) on delete restrict,
  class_id uuid references public.classes (id) on delete set null,
  dorm_id uuid references public.dorms (id) on delete set null,
  entity_id uuid references public.entities (id),
  status text not null default 'active'
    check (status in ('active', 'promoted', 'graduated', 'transferred', 'left')),
  started_at date,
  ended_at date,
  notes text,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists student_enrollments_active_unique
  on public.student_enrollments (student_id, academic_year_id)
  where deleted_at is null;
create index if not exists student_enrollments_year_idx
  on public.student_enrollments (academic_year_id) where deleted_at is null;
create index if not exists student_enrollments_class_idx
  on public.student_enrollments (class_id) where deleted_at is null;
create index if not exists student_enrollments_entity_idx
  on public.student_enrollments (entity_id) where deleted_at is null;

drop trigger if exists trg_student_enrollments_updated_at on public.student_enrollments;
create trigger trg_student_enrollments_updated_at
  before update on public.student_enrollments
  for each row execute function public.set_updated_at();

drop trigger if exists trg_student_enrollments_entity on public.student_enrollments;
create trigger trg_student_enrollments_entity before insert on public.student_enrollments
  for each row execute function public.set_entity_default();

alter table public.student_enrollments enable row level security;

drop policy if exists "student_enrollments_select" on public.student_enrollments;
drop policy if exists "student_enrollments_insert" on public.student_enrollments;
drop policy if exists "student_enrollments_update" on public.student_enrollments;
drop policy if exists "student_enrollments_delete" on public.student_enrollments;
create policy "student_enrollments_select" on public.student_enrollments
  for select to authenticated
  using (public.is_staff() and (entity_id is null or entity_id = public.current_entity_id()));
create policy "student_enrollments_insert" on public.student_enrollments
  for insert to authenticated with check (public.is_staff_writer());
create policy "student_enrollments_update" on public.student_enrollments
  for update to authenticated
  using (public.is_staff_writer()) with check (public.is_staff_writer());
create policy "student_enrollments_delete" on public.student_enrollments
  for delete to authenticated using (public.is_staff_deleter());

-- ------------------------------------------------------------
-- 2. Helper tahun ajaran
-- ------------------------------------------------------------

-- Tahun ajaran yang menaungi sebuah tanggal. Utamakan rentang
-- start_date/end_date; fallback nama "YYYY/YYYY+1" (Juli–Juni).
create or replace function public.resolve_academic_year(p_date date)
returns uuid
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_id uuid;
  v_year integer;
  v_name text;
begin
  if p_date is null then
    return null;
  end if;

  select id into v_id
    from public.academic_years
   where deleted_at is null
     and start_date is not null and end_date is not null
     and p_date between start_date and end_date
   order by start_date desc
   limit 1;
  if v_id is not null then
    return v_id;
  end if;

  v_year := extract(year from p_date)::int;
  v_name := case
    when extract(month from p_date)::int >= 7 then v_year || '/' || (v_year + 1)
    else (v_year - 1) || '/' || v_year
  end;
  select id into v_id
    from public.academic_years
   where deleted_at is null and name = v_name
   limit 1;
  return v_id;
end;
$$;

-- Varian untuk tabel berperiode year+month (absensi, halaqah, dst.).
create or replace function public.resolve_academic_year_month(p_year integer, p_month integer)
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select public.resolve_academic_year(make_date(p_year, p_month, 15));
$$;

create or replace function public.academic_year_is_locked(p_year uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (select is_locked from public.academic_years where id = p_year),
    false
  );
$$;

create or replace function public.assert_year_writable(p_year uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if public.academic_year_is_locked(p_year) then
    raise exception 'Tahun ajaran % terkunci — data tidak dapat diubah', p_year
      using errcode = 'P0001';
  end if;
end;
$$;

-- ------------------------------------------------------------
-- 3. Trigger generik: isi academic_year_id + tolak tulis bila
--    tahun terkunci. Dipasang di tabel yang punya academic_year_id.
--    Argumen trigger = nama kolom tanggal (opsional).
-- ------------------------------------------------------------
create or replace function public.guard_year()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_date_column text := tg_argv[0];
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
  if v_year is null and v_date_column is not null then
    v_year := public.resolve_academic_year((to_jsonb(new) ->> v_date_column)::date);
    new.academic_year_id := v_year;
  end if;

  perform public.assert_year_writable(v_year);
  return new;
end;
$$;

-- Varian untuk tabel dengan kolom `year` + `month` (tidak ada kolom tanggal).
create or replace function public.guard_year_month()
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

  v_year := coalesce(
    new.academic_year_id,
    public.resolve_academic_year_month(new.year, new.month)
  );
  new.academic_year_id := v_year;
  perform public.assert_year_writable(v_year);
  return new;
end;
$$;

-- ------------------------------------------------------------
-- 4. Sinkronisasi enrollment saat data santri berubah.
--    - aktif + punya kelas → tutup enrollment tahun lain, buka
--      enrollment tahun kelas tujuan.
--    - lulus/pindah/keluar → tutup enrollment terbuka.
-- ------------------------------------------------------------
create or replace function public.sync_student_enrollment()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_class uuid := coalesce(new.class_id, new.last_class_id);
  v_year uuid;
  v_status text;
  v_row public.student_enrollments;
begin
  if new.deleted_at is not null then
    update public.student_enrollments
       set status = 'left', ended_at = coalesce(ended_at, now())
     where student_id = new.id and deleted_at is null and ended_at is null;
    return new;
  end if;

  if new.status <> 'active' then
    v_status := case new.status
      when 'graduated' then 'graduated'
      when 'transferred' then 'transferred'
      else 'left'
    end;
    update public.student_enrollments
       set status = v_status, ended_at = coalesce(ended_at, now())
     where student_id = new.id and deleted_at is null and ended_at is null;
    return new;
  end if;

  -- status aktif: butuh kelas (sekarang atau kelas terakhir)
  if v_class is null then
    return new;
  end if;

  select coalesce(c.academic_year_id, ay.id)
    into v_year
    from public.classes c
    left join lateral (
      select id from public.academic_years
       where deleted_at is null and is_active
       order by start_date desc nulls last, created_at desc
       limit 1
    ) ay on true
   where c.id = v_class;

  if v_year is null then
    return new;
  end if;

  -- Tutup enrollment terbuka pada tahun lain (kenaikan kelas)
  update public.student_enrollments
     set status = 'promoted', ended_at = coalesce(ended_at, now())
   where student_id = new.id and deleted_at is null and ended_at is null
     and academic_year_id is distinct from v_year;

  insert into public.student_enrollments
    (student_id, academic_year_id, class_id, dorm_id, status, started_at)
  values
    (new.id, v_year, v_class, new.dorm_id, 'active', current_date)
  on conflict (student_id, academic_year_id) where deleted_at is null
  do update set
    class_id = excluded.class_id,
    dorm_id = excluded.dorm_id,
    status = 'active',
    ended_at = null,
    updated_at = now();

  return new;
end;
$$;

drop trigger if exists trg_students_sync_enrollment on public.students;
create trigger trg_students_sync_enrollment
  after insert or update of class_id, status, dorm_id, last_class_id, deleted_at on public.students
  for each row execute function public.sync_student_enrollment();

-- ------------------------------------------------------------
-- 5. Backfill dari kondisi sekarang
--    Santri aktif → kelas sekarang; alumni → last_class_id.
--    Jika kelas belum punya academic_year_id, pakai tahun aktif.
-- ------------------------------------------------------------
insert into public.student_enrollments
  (student_id, academic_year_id, class_id, dorm_id, status, started_at)
select
  s.id,
  coalesce(c.academic_year_id, ay.id),
  coalesce(s.class_id, s.last_class_id),
  s.dorm_id,
  case s.status
    when 'graduated' then 'graduated'
    when 'transferred' then 'transferred'
    when 'left' then 'left'
    else 'active'
  end,
  coalesce(s.admitted_at, s.created_at::date)
from public.students s
left join public.classes c on c.id = coalesce(s.class_id, s.last_class_id)
left join lateral (
  select id from public.academic_years
   where deleted_at is null and is_active
   order by start_date desc nulls last, created_at desc
   limit 1
) ay on true
where s.deleted_at is null
  and coalesce(c.academic_year_id, ay.id) is not null
  and not exists (
    select 1 from public.student_enrollments e
     where e.student_id = s.id
       and e.academic_year_id = coalesce(c.academic_year_id, ay.id)
       and e.deleted_at is null
  );

-- ------------------------------------------------------------
-- 6. Audit tabel baru ke Trash/Arsip admin (opsional, tidak wajib).
--    Dibuat sebagai komentar agar tidak bergantung pada seed admin.
-- ------------------------------------------------------------
