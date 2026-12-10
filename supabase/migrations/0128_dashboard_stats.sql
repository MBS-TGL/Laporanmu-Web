-- 0128_dashboard_stats.sql
--
-- Tiga agregat yang sebelumnya dihitung di browser setelah menarik baris utuh:
--
--   dashboard_counts()    : 4 permintaan `count: 'exact', head: true` terpisah
--                           (students, employees, classes, dorms) → 1 panggilan.
--                           Empat round-trip menjadi satu.
--   inventory_stats()     : scan SELURUH inventory_items lalu `.filter/.reduce`
--                           di JS → satu baris agregat.
--   class_gender_counts() : scan `students (class_id, gender)` untuk seluruh
--                           santri aktif lalu dihitung per kelas di JS → hanya
--                           satu baris per kelas yang menyeberang jaringan.
--
-- Semua `security invoker`: RLS SELECT milik pemanggil tetap berlaku, sehingga
-- angka yang keluar sama dengan yang didapat klien lewat query biasa.
--
-- CATATAN `employees`: migrasi 0127 me-rename `teachers` → `employees`, tetapi
-- urutan penerapan di tiap lingkungan bisa berbeda. Karena itu `dashboard_counts()`
-- memilih nama tabel yang benar-benar ada lewat `to_regclass`, bukan mengandaikan
-- salah satu. Tanpa ini, fungsi gagal dibuat (42P01) di lingkungan yang belum
-- menjalankan 0127.

create or replace function public.dashboard_counts()
returns json
language plpgsql
stable
security invoker
set search_path = public
as $$
declare
  v_students bigint;
  v_employees bigint;
  v_classes bigint;
  v_dorms bigint;
begin
  select count(*) into v_students from public.students where deleted_at is null;
  select count(*) into v_classes  from public.classes  where deleted_at is null;
  select count(*) into v_dorms    from public.dorms    where deleted_at is null;

  -- `employees` sesudah 0127, `teachers` sebelumnya. Keduanya punya deleted_at.
  if to_regclass('public.employees') is not null then
    execute 'select count(*) from public.employees where deleted_at is null' into v_employees;
  elsif to_regclass('public.teachers') is not null then
    execute 'select count(*) from public.teachers where deleted_at is null' into v_employees;
  else
    v_employees := 0;
  end if;

  return json_build_object(
    'students', v_students,
    'employees', v_employees,
    'classes', v_classes,
    'dorms', v_dorms
  );
end;
$$;

create or replace function public.inventory_stats()
returns json
language sql
stable
security invoker
set search_path = public
as $$
  select json_build_object(
    'total', count(*)::int,
    -- Klien: `quantity <= min_quantity`
    'lowStock', count(*) filter (where quantity <= min_quantity)::int,
    -- Klien: condition === 'light_damaged' || 'heavy_damaged'
    'damaged', count(*) filter (where condition in ('light_damaged', 'heavy_damaged'))::int,
    -- Klien: sum((price ?? 0) * (quantity ?? 0))
    'totalValue', coalesce(sum(coalesce(price, 0) * coalesce(quantity, 0)), 0)
  )
  from public.inventory_items
  where deleted_at is null;
$$;

create or replace function public.class_gender_counts()
returns table (class_id uuid, total int, male int, female int)
language sql
stable
security invoker
set search_path = public
as $$
  select
    s.class_id,
    count(*)::int as total,
    count(*) filter (where s.gender = 'L')::int as male,
    count(*) filter (where s.gender = 'P')::int as female
  from public.students s
  where s.deleted_at is null
    and s.status = 'active'
    and s.class_id is not null
  group by s.class_id;
$$;

comment on function public.dashboard_counts() is
  'Perf 0128: 4 hitungan kartu dashboard dalam satu panggilan.';
comment on function public.inventory_stats() is
  'Perf 0128: agregat inventori, menggantikan scan penuh di klien.';
comment on function public.class_gender_counts() is
  'Perf 0128: jumlah santri aktif + L/P per kelas (classes/api.ts).';

grant execute on function public.dashboard_counts() to authenticated;
grant execute on function public.inventory_stats() to authenticated;
grant execute on function public.class_gender_counts() to authenticated;

-- ---------------------------------------------------------------
-- Verifikasi (staging):
--   select public.dashboard_counts();
--   select public.inventory_stats();
--   select * from public.class_gender_counts() limit 5;
--
--   -- bandingkan dengan hitungan lama:
--   select count(*) from public.students where deleted_at is null;
--   select class_id, count(*), count(*) filter (where gender='L')
--   from public.students
--   where deleted_at is null and status = 'active' and class_id is not null
--   group by class_id order by class_id limit 5;
-- ---------------------------------------------------------------
