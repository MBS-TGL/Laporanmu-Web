-- ============================================================
-- Verifikasi multi-tenant, finalisasi, dan kunci tahun
--
-- Jalankan di SQL Editor, seluruh file sekaligus (Run without RLS).
-- Semua perubahan dibungkus satu transaksi dan diakhiri ROLLBACK.
--
-- Hasil akhir tampil sebagai tabel public.verify_out:
--   PASS berarti sesuai harapan, FAIL berarti ada kebocoran.
-- ============================================================

begin;

insert into public.entities (id, name, code, type, is_active)
values ('00000000-0000-0000-0000-0000000b0001', 'Uji Entity B', 'uji-b', 'cabang', true)
on conflict (id) do nothing;

create temp table _staff on commit drop as
select m.profile_id, m.entity_id as home_entity
  from public.entity_members m
  join public.profiles p on p.id = m.profile_id
 where m.deleted_at is null
   and p.role in ('manager', 'teacher')
 order by m.is_default desc, m.created_at
 limit 1;

create temp table _year on commit drop as
select id, name
  from public.academic_years
 where deleted_at is null and is_active
 order by start_date desc nulls last
 limit 1;

drop table if exists public.verify_out;
create table public.verify_out (n int, check_name text, status text, detail text);
grant select, insert on public.verify_out to authenticated;

do $$
begin
  if not exists (select 1 from _staff) then
    raise exception 'Tidak ada staf role manager/teacher dengan baris entity_members. Tambahkan satu dulu.';
  end if;
  if not exists (select 1 from _year) then
    raise exception 'Tidak ada tahun ajaran aktif. Aktifkan satu tahun dulu.';
  end if;
end $$;

-- Data entity B
insert into public.students (id, registration_code, name, status, entity_id)
values ('00000000-0000-0000-0000-0000000c0001', 'UJI-B-001', 'Santri Uji B', 'active',
        '00000000-0000-0000-0000-0000000b0001')
on conflict (id) do nothing;

insert into public.books (id, title, entity_id)
values ('00000000-0000-0000-0000-0000000d0002', 'Buku Uji B',
        '00000000-0000-0000-0000-0000000b0001')
on conflict (id) do nothing;

insert into public.student_monthly_reports
  (student_id, month, year, entity_id, academic_year_id, character_score)
select '00000000-0000-0000-0000-0000000c0001', 1, 2026,
       '00000000-0000-0000-0000-0000000b0001', y.id, 8
  from _year y
on conflict (student_id, month, year) do nothing;

-- Data entity staf sendiri
insert into public.books (id, title, entity_id)
select '00000000-0000-0000-0000-0000000d0001', 'Buku Uji Sendiri', home_entity
  from _staff
on conflict (id) do nothing;

insert into public.students (id, registration_code, name, status, entity_id)
select '00000000-0000-0000-0000-0000000c0002', 'UJI-A-001', 'Santri Uji Sendiri', 'active',
       home_entity
  from _staff
on conflict (id) do nothing;

insert into public.student_monthly_reports
  (student_id, month, year, entity_id, academic_year_id, character_score)
select '00000000-0000-0000-0000-0000000c0002', 1, 2026, s.home_entity, y.id, 8
  from _staff s cross join _year y
on conflict (student_id, month, year) do nothing;

insert into public.student_monthly_reports
  (student_id, month, year, entity_id, academic_year_id, character_score)
select '00000000-0000-0000-0000-0000000c0002', 2, 2026, s.home_entity, y.id, 8
  from _staff s cross join _year y
on conflict (student_id, month, year) do nothing;

-- ------------------------------------------------------------
-- Uji isolasi sebagai staf entity sendiri
-- ------------------------------------------------------------
select set_config(
  'request.jwt.claims',
  (select json_build_object('sub', profile_id, 'role', 'authenticated')::text from _staff),
  true
);
select set_config(
  'request.jwt.claim.sub',
  (select profile_id::text from _staff),
  true
);
select set_config(
  'request.headers',
  (select json_build_object('app.current_entity', home_entity)::text from _staff),
  true
);

set local role authenticated;

do $$
declare
  v_bigint bigint;
begin
  select count(*) into v_bigint from public.books
   where id = '00000000-0000-0000-0000-0000000d0001';
  insert into public.verify_out values (1, 'Buku entity sendiri terbaca',
    case when v_bigint = 1 then 'PASS' else 'FAIL' end, v_bigint::text);

  select count(*) into v_bigint from public.books
   where entity_id = '00000000-0000-0000-0000-0000000b0001';
  insert into public.verify_out values (2, 'Buku entity B tersembunyi',
    case when v_bigint = 0 then 'PASS' else 'FAIL' end, v_bigint::text);
end $$;

-- Spoof header ke entity B
select set_config(
  'request.headers',
  '{"app.current_entity":"00000000-0000-0000-0000-0000000b0001"}',
  true
);

do $$
declare
  v_bigint bigint;
begin
  select count(*) into v_bigint from public.books
   where entity_id = '00000000-0000-0000-0000-0000000b0001';
  insert into public.verify_out values (3, 'Spoof header ditolak',
    case when v_bigint = 0 then 'PASS' else 'FAIL' end, v_bigint::text);
end $$;

reset role;

-- ------------------------------------------------------------
-- Uji finalisasi: staf tidak boleh mengubah baris final
-- ------------------------------------------------------------
update public.student_monthly_reports
   set finalized_at = now()
 where student_id = '00000000-0000-0000-0000-0000000c0002'
   and month = 1;

select set_config(
  'request.jwt.claims',
  (select json_build_object('sub', profile_id, 'role', 'authenticated')::text from _staff),
  true
);
select set_config(
  'request.jwt.claim.sub',
  (select profile_id::text from _staff),
  true
);
select set_config(
  'request.headers',
  (select json_build_object('app.current_entity', home_entity)::text from _staff),
  true
);

set local role authenticated;

do $$
begin
  begin
    update public.student_monthly_reports
       set finalized_at = null
     where student_id = '00000000-0000-0000-0000-0000000c0002'
       and month = 1;
    insert into public.verify_out values (4, 'Rapor final menolak perubahan staf', 'FAIL', 'update lolos');
  exception when sqlstate 'P0001' then
    insert into public.verify_out values (4, 'Rapor final menolak perubahan staf', 'PASS', 'P0001');
  end;
end $$;

reset role;

-- ------------------------------------------------------------
-- Uji kunci tahun: update periode terkunci harus ditolak
-- ------------------------------------------------------------
update public.academic_years
   set is_locked = true
 where id = (select id from _year);

do $$
begin
  begin
    update public.student_monthly_reports
       set finalized_at = null
     where student_id = '00000000-0000-0000-0000-0000000c0002'
       and month = 2;
    insert into public.verify_out values (5, 'Tahun terkunci menolak update', 'FAIL', 'update lolos');
  exception when sqlstate 'P0001' then
    insert into public.verify_out values (5, 'Tahun terkunci menolak update', 'PASS', 'P0001');
  end;
end $$;

-- Hasil akhir
select n, check_name, status, detail
  from public.verify_out
 order by n;

-- Gagalkan eksekusi (termasuk CI) bila ada satu FAIL.
do $$
begin
  if exists (select 1 from public.verify_out where status = 'FAIL') then
    raise exception 'Verifikasi multi-tenant gagal: ada baris FAIL';
  end if;
end $$;

rollback;
