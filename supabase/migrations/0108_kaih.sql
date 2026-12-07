-- ============================================================
-- 0108: 7 KAIH — 7 Kebiasaan Anak Indonesia Hebat
--
--   1) mutabaah_habits : master nasional 7 kebiasaan (global, tanpa entity)
--   2) mutabaah_items  : subkegiatan per kebiasaan, PER ENTITY, punya poin
--   3) mutabaah_logs   : tabel lama (0103) diperluas — tahun ajaran,
--                        total poin, jumlah kegiatan, soft delete
--
-- Model nilai: setiap subkegiatan dicatat 0..3 (Tidak/Sebagian/Ya/Penuh).
-- Poin subkegiatan dibagi rata: Penuh (3) = poin penuh, Sebagian (1) = 1/3.
-- `items` jsonb berisi { item_id: nilai } dengan nilai > 0 saja.
--
-- Arsip (AGENTS.md #12): logs berperiode -> academic_year_id + guard_year.
-- Operasional -> entity_id + policy restrictive entity_scope (sudah ada di 0103).
-- Idempoten. Penomoran 0108 (0107 terakhir).
-- ============================================================

-- ------------------------------------------------------------
-- 1) Master 7 kebiasaan (nasional, sama untuk semua sekolah)
-- ------------------------------------------------------------
create table if not exists public.mutabaah_habits (
  key        text primary key check (key ~ '^[a-z][a-z0-9_]*$'),
  label      text not null,
  sort_order smallint not null default 0,
  is_active  boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_mutabaah_habits_updated_at on public.mutabaah_habits;
create trigger trg_mutabaah_habits_updated_at
  before update on public.mutabaah_habits
  for each row execute function public.set_updated_at();

insert into public.mutabaah_habits (key, label, sort_order) values
  ('bangun_pagi',    'Bangun Pagi',               1),
  ('beribadah',      'Beribadah',                 2),
  ('berolahraga',    'Berolahraga',               3),
  ('makan_sehat',    'Makan Sehat dan Bergizi',   4),
  ('gemar_belajar',  'Gemar Belajar',             5),
  ('bermasyarakat',  'Bermasyarakat',             6),
  ('tidur_cepat',    'Tidur Cepat',               7)
on conflict (key) do nothing;

alter table public.mutabaah_habits enable row level security;

drop policy if exists mutabaah_habits_select on public.mutabaah_habits;
create policy mutabaah_habits_select on public.mutabaah_habits
  for select to authenticated using (public.is_staff());

drop policy if exists mutabaah_habits_admin on public.mutabaah_habits;
create policy mutabaah_habits_admin on public.mutabaah_habits
  for all to authenticated
  using (public.has_any_role(array['developer', 'admin']::public.app_role[]))
  with check (public.has_any_role(array['developer', 'admin']::public.app_role[]));

-- ------------------------------------------------------------
-- 2) Subkegiatan per entity
-- ------------------------------------------------------------
create table if not exists public.mutabaah_items (
  id         uuid primary key default gen_random_uuid(),
  entity_id  uuid references public.entities (id) on delete cascade,
  habit_key  text not null references public.mutabaah_habits (key) on delete cascade,
  label      text not null,
  points     numeric(6,2) not null default 1 check (points >= 0),
  sort_order smallint not null default 0,
  is_active  boolean not null default true,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists mutabaah_items_entity_idx
  on public.mutabaah_items (entity_id, habit_key, sort_order)
  where deleted_at is null;

create unique index if not exists mutabaah_items_active_unique
  on public.mutabaah_items (entity_id, habit_key, label)
  where deleted_at is null;

drop trigger if exists trg_mutabaah_items_updated_at on public.mutabaah_items;
create trigger trg_mutabaah_items_updated_at
  before update on public.mutabaah_items
  for each row execute function public.set_updated_at();

drop trigger if exists trg_mutabaah_items_entity on public.mutabaah_items;
create trigger trg_mutabaah_items_entity
  before insert on public.mutabaah_items
  for each row execute function public.set_entity_default();

alter table public.mutabaah_items enable row level security;

drop policy if exists mutabaah_items_select on public.mutabaah_items;
create policy mutabaah_items_select on public.mutabaah_items
  for select to authenticated using (public.is_staff());

drop policy if exists mutabaah_items_insert on public.mutabaah_items;
create policy mutabaah_items_insert on public.mutabaah_items
  for insert to authenticated with check (public.is_staff_writer());

drop policy if exists mutabaah_items_update on public.mutabaah_items;
create policy mutabaah_items_update on public.mutabaah_items
  for update to authenticated
  using (public.is_staff_writer()) with check (public.is_staff_writer());

drop policy if exists mutabaah_items_delete on public.mutabaah_items;
create policy mutabaah_items_delete on public.mutabaah_items
  for delete to authenticated using (public.is_staff_deleter());

drop policy if exists entity_scope on public.mutabaah_items;
create policy entity_scope on public.mutabaah_items
  as restrictive for all to authenticated
  using (entity_id = public.current_entity_id())
  with check (entity_id = public.current_entity_id());

-- Seed subkegiatan bawaan untuk setiap entity yang belum punya butir.
-- Idempoten: unique partial index (entity_id, habit_key, label).
do $$
declare
  v_entity uuid;
begin
  for v_entity in
    select id from public.entities where deleted_at is null
  loop
    insert into public.mutabaah_items (entity_id, habit_key, label, points, sort_order)
    select v_entity, habit_key, label, points, sort_order
    from (values
      ('bangun_pagi',   'Bangun sebelum pukul 05.00',     1.00, 1),
      ('bangun_pagi',   'Merapikan tempat tidur',         1.00, 2),
      ('beribadah',     'Sholat subuh / ibadah pagi',     1.00, 1),
      ('beribadah',     'Membaca kitab suci',             1.00, 2),
      ('beribadah',     'Berdoa sebelum belajar',         1.00, 3),
      ('berolahraga',   'Olahraga minimal 15 menit',      1.00, 1),
      ('berolahraga',   'Mengikuti senam sekolah',        1.00, 2),
      ('makan_sehat',   'Sarapan pagi',                   1.00, 1),
      ('makan_sehat',   'Makan sayur atau buah',          1.00, 2),
      ('makan_sehat',   'Minum air putih yang cukup',     1.00, 3),
      ('gemar_belajar', 'Membaca buku',                   1.00, 1),
      ('gemar_belajar', 'Mengerjakan PR',                 1.00, 2),
      ('bermasyarakat', 'Membantu orang tua',             1.00, 1),
      ('bermasyarakat', 'Kegiatan sosial sekolah',        1.00, 2),
      ('tidur_cepat',   'Tidur sebelum pukul 21.00',      1.00, 1)
    ) as t(habit_key, label, points, sort_order)
    on conflict (entity_id, habit_key, label) where deleted_at is null do nothing;
  end loop;
end $$;

-- ------------------------------------------------------------
-- 3) mutabaah_logs — perluas tabel lama 0103
-- ------------------------------------------------------------
alter table public.mutabaah_logs
  add column if not exists academic_year_id uuid references public.academic_years (id) on delete set null,
  add column if not exists total_points numeric(8,2) not null default 0,
  add column if not exists filled_count smallint not null default 0,
  add column if not exists deleted_at timestamptz;

-- Backfill tahun ajaran dari tanggal log
update public.mutabaah_logs
set academic_year_id = public.resolve_academic_year(log_date)
where academic_year_id is null;

create index if not exists mutabaah_logs_year_idx
  on public.mutabaah_logs (entity_id, academic_year_id, log_date desc);

-- Pastikan isolasi entity tetap ada walau 0103 diterapkan sebagian.
drop trigger if exists trg_entity_default on public.mutabaah_logs;
create trigger trg_entity_default
  before insert on public.mutabaah_logs
  for each row execute function public.set_entity_default();

drop policy if exists entity_scope on public.mutabaah_logs;
create policy entity_scope on public.mutabaah_logs
  as restrictive for all to authenticated
  using (entity_id = public.current_entity_id())
  with check (entity_id = public.current_entity_id());

-- Hitung ulang total poin baris warisan 0103 (sebelum trigger tahun dipasang,
-- agar baris pada tahun terkunci pun tetap bisa dibackfill).
update public.mutabaah_logs lg
set total_points = agg.points,
    filled_count = agg.filled
from (
  select
    lg2.id,
    round(coalesce(sum(coalesce(it.points, 1) * (e.value::numeric / 3)), 0), 2) as points,
    coalesce(count(*) filter (where e.value::int > 0), 0) as filled
  from public.mutabaah_logs lg2
  cross join lateral jsonb_each_text(lg2.items) as e
  left join public.mutabaah_items it on it.id::text = e.key
  where e.value ~ '^[0-9]+$'
  group by lg2.id
) agg
where lg.id = agg.id;

-- Tahun terkunci = read-only
drop trigger if exists trg_mutabaah_logs_year on public.mutabaah_logs;
create trigger trg_mutabaah_logs_year
  before insert or update or delete on public.mutabaah_logs
  for each row execute function public.guard_year('log_date');

-- Total poin & jumlah kegiatan dihitung dari items + master (sumber tunggal:
-- jsonb). Butir lama yang key-nya bukan uuid dihitung 1 poin, agar baris
-- warisan 0103 tetap punya angka yang masuk akal.
create or replace function public.sync_mutabaah_totals()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_points numeric := 0;
  v_filled integer := 0;
begin
  select
    coalesce(sum(coalesce(it.points, 1) * (e.value::numeric / 3)), 0),
    coalesce(count(*) filter (where e.value::int > 0), 0)
  into v_points, v_filled
  from jsonb_each_text(new.items) as e
  left join public.mutabaah_items it on it.id::text = e.key
  where e.value ~ '^[0-9]+$';

  new.total_points := round(v_points, 2);
  new.filled_count := v_filled;
  return new;
end;
$$;

drop trigger if exists trg_mutabaah_totals on public.mutabaah_logs;
create trigger trg_mutabaah_totals
  before insert or update on public.mutabaah_logs
  for each row execute function public.sync_mutabaah_totals();

-- ------------------------------------------------------------
-- 4) RPC rekap per tanggal/kelas — semua santri aktif tampil, termasuk
--    yang belum mengisi (status "Belum Isi" seperti Sidikmu).
-- ------------------------------------------------------------
create or replace function public.kaih_recap(
  p_from date,
  p_to date,
  p_class_id uuid default null,
  p_search text default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_out jsonb;
begin
  if not public.is_staff() then
    raise exception 'Hanya staf yang dapat membaca rekap KAIH';
  end if;

  select coalesce(jsonb_agg(rec), '[]'::jsonb) into v_out
  from (
    select jsonb_build_object(
      'student_id', s.id,
      'nis', s.nis,
      'name', s.name,
      'class_id', s.class_id,
      'class_name', c.name,
      'days_filled', coalesce(agg.days_filled, 0),
      'activity_count', coalesce(agg.activity_count, 0),
      'habit_count', coalesce(agg.habit_count, 0),
      'total_points', coalesce(agg.total_points, 0),
      'status', case when coalesce(agg.days_filled, 0) > 0 then 'filled' else 'empty' end
    ) as rec
    from public.students s
    left join public.classes c on c.id = s.class_id
    left join (
      select
        lg.student_id,
        count(distinct lg.log_date) as days_filled,
        count(e.*) as activity_count,
        count(distinct it.habit_key) as habit_count,
        coalesce(sum(coalesce(it.points, 1) * (e.value::numeric / 3)), 0) as total_points
      from public.mutabaah_logs lg
      cross join lateral jsonb_each_text(lg.items) as e
      left join public.mutabaah_items it on it.id::text = e.key
      where lg.deleted_at is null
        and lg.log_date between p_from and p_to
        and lg.entity_id = public.current_entity_id()
        and e.value ~ '^[0-9]+$' and e.value::int > 0
      group by lg.student_id
    ) agg on agg.student_id = s.id
    where s.deleted_at is null
      and s.status = 'active'
      and (p_class_id is null or s.class_id = p_class_id)
      and (p_search is null or p_search = '' or s.name ilike '%' || p_search || '%' or s.nis ilike '%' || p_search || '%')
    order by s.name
  ) q;

  return v_out;
end;
$$;

revoke execute on function public.kaih_recap(date, date, uuid, text) from public, anon;
grant execute on function public.kaih_recap(date, date, uuid, text) to authenticated;

-- ------------------------------------------------------------
-- 5) RPC detail satu santri — baris harian + butir terisi
-- ------------------------------------------------------------
create or replace function public.kaih_student_detail(
  p_student_id uuid,
  p_from date,
  p_to date
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_out jsonb;
begin
  if not public.is_staff() then
    raise exception 'Hanya staf yang dapat membaca detail KAIH';
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', lg.id,
    'log_date', lg.log_date,
    'note', lg.note,
    'total_points', lg.total_points,
    'filled_count', lg.filled_count,
    'entries', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'item_id', e.key,
        'habit_key', it.habit_key,
        'label', it.label,
        'points', it.points,
        'value', e.value::int
      ) order by it.sort_order), '[]'::jsonb)
      from jsonb_each_text(lg.items) as e
      left join public.mutabaah_items it on it.id::text = e.key
      where e.value ~ '^[0-9]+$' and e.value::int > 0
    )
  ) order by lg.log_date desc), '[]'::jsonb) into v_out
  from public.mutabaah_logs lg
  where lg.student_id = p_student_id
    and lg.deleted_at is null
    and lg.log_date between p_from and p_to
    and lg.entity_id = public.current_entity_id();

  return v_out;
end;
$$;

revoke execute on function public.kaih_student_detail(uuid, date, date) from public, anon;
grant execute on function public.kaih_student_detail(uuid, date, date) to authenticated;

-- ------------------------------------------------------------
-- 6) Flag modul — bisa dimatikan tanpa mematikan Ibadah
-- ------------------------------------------------------------
insert into public.feature_flags (key, label, category, description, enabled, sort_order) values
  ('module.kaih', '7 KAIH', 'module',
   '7 Kebiasaan Anak Indonesia Hebat: master kebiasaan, subkegiatan, dan rekap harian', true, 30)
on conflict (key) do nothing;
