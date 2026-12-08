-- ============================================================
-- 0122: Pastikan setiap staf punya keanggotaan entity
--
-- Gejala (2026-12-08): setelah migrasi 0120, akun guru melihat tabel kosong
-- di Santri, Kelas, Jadwal, dan Penilaian, sedangkan admin normal.
--
-- Sebab: policy baca dua tabel inti memuat syarat entity:
--     is_staff() and (entity_id is null or entity_id = current_entity_id())
-- dan `entities_select` (0092) mensyaratkan staf menjadi anggota entity,
-- KECUALI developer/admin. Akibatnya:
--   - admin: bypass anggota -> header terkirim -> current_entity_id() terisi;
--   - guru tanpa baris entity_members: daftar entity kosong -> header tidak
--     pernah terkirim -> current_entity_id() null -> SEMUA baris ber-entity_id
--     tersaring (tabel tampak kosong, bukan error).
--
-- Kenapa guru bisa tidak punya baris: keanggotaan hanya dibuat trigger
-- trg_profiles_entity_membership saat profil dibuat atau role berubah.
-- Migrasi 0120 melepas trigger itu untuk mengubah tipe kolom (0A000); bila
-- pembuatan ulangnya tidak berjalan di database ini, staf yang dibuat
-- sesudahnya tidak pernah mendapat keanggotaan. Profil yang dibuat sebelum
-- 0092 juga hanya mendapat keanggotaan lewat backfill 0092.
--
-- File ini idempoten: aman dijalankan berulang.
-- ============================================================

-- ------------------------------------------------------------
-- 1. Backfill: setiap staf non-pending menjadi anggota entity default.
--    Sama dengan backfill 0092 (entity aktif pertama menurut sort_order).
-- ------------------------------------------------------------
do $$
begin
  if to_regclass('public.entities') is null
     or to_regclass('public.entity_members') is null then
    raise notice 'entities/entity_members belum ada; lewati backfill';
    return;
  end if;

  insert into public.entity_members (profile_id, entity_id, is_default)
  select p.id, e.id, true
  from public.profiles p
  cross join lateral (
    select id from public.entities
     where deleted_at is null and is_active
     order by sort_order, created_at
     limit 1
  ) e
  where p.role::text <> 'pending'
    and not exists (
      select 1 from public.entity_members m
      where m.profile_id = p.id
        and m.deleted_at is null
    );
end $$;

-- ------------------------------------------------------------
-- 2. Pastikan trigger pembuat keanggotaan terpasang.
--    `ensure_entity_membership()` didefinisikan oleh 0120 (isi sama dengan
--    0092). Bila file ini dijalankan pada DB yang belum menerapkan 0120,
--    fungsi itu mungkin sudah ada dari 0092; selain itu dilewati dengan
--    pemberitahuan, karena isinya butuh tabel entities/entity_members.
-- ------------------------------------------------------------
do $$
begin
  if to_regproc('public.ensure_entity_membership()') is null then
    raise notice 'ensure_entity_membership() belum ada; lewati pemasangan trigger';
    return;
  end if;

  execute 'drop trigger if exists trg_profiles_entity_membership on public.profiles';
  execute 'create trigger trg_profiles_entity_membership
           after insert or update of role on public.profiles
           for each row execute function public.ensure_entity_membership()';
end $$;

-- ------------------------------------------------------------
-- 3. Segarkan cache schema PostgREST agar perubahan langsung terbaca.
-- ------------------------------------------------------------
notify pgrst, 'reload schema';

-- ------------------------------------------------------------
-- 4. Diagnostik. Kedua hitungan diharapkan 0, kecuali `entity aktif` = 0
--    (berarti belum ada lembaga aktif: backfill memang tidak bisa mengisi).
-- ------------------------------------------------------------
select
  (select count(*) from public.entities where deleted_at is null and is_active) as "entity aktif",
  (
    select count(*) from public.profiles p
    where p.role::text not in ('pending')
      and not exists (
        select 1 from public.entity_members m
        where m.profile_id = p.id and m.deleted_at is null
      )
  ) as "staf tanpa entity",
  (
    select count(*) from pg_trigger
    where tgname = 'trg_profiles_entity_membership' and not tgisinternal
  ) as "trigger terpasang";
