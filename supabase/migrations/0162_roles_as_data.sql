-- ============================================================
-- 0162: role sebagai data
--
-- `profiles.role` sudah bertipe text sejak 0120. Yang kurang adalah
-- keterikatan ke tabel `roles` dan jaminan bahwa role kustom bisa dibuat
-- dari tab Peran tanpa migrasi.
--
--   1. Backfill baris `roles` untuk role yang sudah dipakai profil.
--   2. Pasang FK profiles.role → roles.key (NOT VALID bila ada nilai
--      yang belum punya baris, agar migrasi tidak gagal di produksi).
-- ============================================================

begin;

-- 1. Pastikan setiap role yang dipakai profil punya baris di roles.
insert into public.roles (key, label, color, description, sort_order, is_locked)
select distinct
       p.role,
       initcap(replace(p.role, '_', ' ')),
       'default',
       'Dibuat otomatis dari profil saat migrasi 0162',
       200,
       false
  from public.profiles p
 where p.role is not null
   and not exists (select 1 from public.roles r where r.key = p.role)
on conflict (key) do nothing;

-- 2. FK profiles.role → roles.key (sekali saja).
do $$
begin
  if not exists (
    select 1 from pg_constraint
     where conname = 'profiles_role_fkey'
       and conrelid = 'public.profiles'::regclass
  ) then
    alter table public.profiles
      add constraint profiles_role_fkey
      foreign key (role) references public.roles (key)
      on update cascade on delete restrict
      not valid;
  end if;

  if not exists (
    select 1
      from public.profiles p
      left join public.roles r on r.key = p.role
     where p.role is not null and r.key is null
  ) then
    alter table public.profiles validate constraint profiles_role_fkey;
  else
    raise notice 'profiles_role_fkey dibiarkan NOT VALID: ada role tanpa baris roles';
  end if;
end $$;

notify pgrst, 'reload schema';

commit;
