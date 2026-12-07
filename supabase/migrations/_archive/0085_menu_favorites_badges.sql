-- 0085: Favorit menu + badge angka sidebar (PRD SIAKAD Fase C)
--
-- 1) menu_favorites: halaman yang disematkan per pengguna. RLS baris milik sendiri.
-- 2) nav_badges(): satu RPC ringan berisi angka "butuh tindakan" per menu.
--    Hanya sumber yang benar-benar punya status menunggu di data:
--      leave_overdue   -> izin berangkat yang lewat tenggat (termasuk yang masih
--                         berstatus 'departed' karena UI menghitung overdue di klien)
--      admissions_new  -> pendaftar PPDB tahap 'registered'
--
-- Aditif: satu tabel baru + satu fungsi. Penerapan: Supabase SQL Editor.

create table if not exists public.menu_favorites (
  user_id uuid not null references public.profiles (id) on delete cascade,
  item_to text not null,
  sort_order smallint not null default 0,
  created_at timestamptz not null default now(),
  primary key (user_id, item_to)
);

alter table public.menu_favorites enable row level security;

drop policy if exists menu_favorites_select on public.menu_favorites;
create policy menu_favorites_select
  on public.menu_favorites for select
  to authenticated
  using (user_id = auth.uid());

drop policy if exists menu_favorites_insert on public.menu_favorites;
create policy menu_favorites_insert
  on public.menu_favorites for insert
  to authenticated
  with check (user_id = auth.uid());

drop policy if exists menu_favorites_update on public.menu_favorites;
create policy menu_favorites_update
  on public.menu_favorites for update
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists menu_favorites_delete on public.menu_favorites;
create policy menu_favorites_delete
  on public.menu_favorites for delete
  to authenticated
  using (user_id = auth.uid());

create or replace function public.nav_badges()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_leave integer := 0;
  v_admissions integer := 0;
  v_out jsonb := '{}'::jsonb;
begin
  if not public.is_staff() then
    raise exception 'Hanya staf yang dapat membaca badge navigasi';
  end if;

  select count(*) into v_leave
  from public.leave_permits
  where status = 'overdue'
     or (status = 'departed' and return_deadline < now());

  select count(*) into v_admissions
  from public.admissions
  where deleted_at is null and stage = 'registered';

  if v_leave > 0 then v_out := v_out || jsonb_build_object('leave_overdue', v_leave); end if;
  if v_admissions > 0 then
    v_out := v_out || jsonb_build_object('admissions_new', v_admissions);
  end if;

  return v_out;
end;
$$;

revoke execute on function public.nav_badges() from public, anon;
grant execute on function public.nav_badges() to authenticated;
