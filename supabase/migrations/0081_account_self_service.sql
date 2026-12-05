-- 0081: Akun staf mengelola profilnya sendiri
--
-- Sebelumnya profiles hanya bisa di-update oleh developer/admin. Staf kini
-- boleh memperbarui nama, telepon, dan avatar miliknya lewat RPC security
-- definer; role dan email tetap tidak bisa disentuh dari jalur ini.
--
-- Penerapan: Supabase SQL Editor (jangan `supabase db push`).
-- Cek nomor migrasi lain sebelum menjalankan: 0073/0074/0078/0079 sudah
-- bertabrakan di riwayat repo ini.

create or replace function public.update_my_profile(
  p_name text,
  p_phone text default null,
  p_avatar_url text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name text := trim(coalesce(p_name, ''));
  v_phone text := nullif(trim(coalesce(p_phone, '')), '');
  v_avatar text := nullif(trim(coalesce(p_avatar_url, '')), '');
begin
  if auth.uid() is null then
    raise exception 'Tidak terautentikasi';
  end if;

  if length(v_name) < 2 or length(v_name) > 80 then
    raise exception 'Nama harus 2 sampai 80 karakter';
  end if;

  if v_phone is not null and v_phone !~ '^[0-9+ -]{8,20}$' then
    raise exception 'Nomor telepon tidak valid';
  end if;

  update public.profiles
     set name = v_name,
         phone = v_phone,
         avatar_url = v_avatar
   where id = auth.uid();

  if not found then
    raise exception 'Profil tidak ditemukan';
  end if;
end;
$$;

revoke execute on function public.update_my_profile(text, text, text) from public, anon;
grant execute on function public.update_my_profile(text, text, text) to authenticated;

-- Bucket avatar staf. Publik agar URL bisa dipakai langsung di Topbar/Akun;
-- operasi tulis dibatasi ke folder milik user ({user_id}/...).
insert into storage.buckets (id, name, public)
values ('avatars', 'avatars', true)
on conflict (id) do nothing;

drop policy if exists avatars_select on storage.objects;
create policy avatars_select
  on storage.objects for select
  to authenticated
  using (bucket_id = 'avatars');

drop policy if exists avatars_insert on storage.objects;
create policy avatars_insert
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists avatars_update on storage.objects;
create policy avatars_update
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists avatars_delete on storage.objects;
create policy avatars_delete
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
