-- ============================================================
-- 0090: Kunci / buka tahun ajaran (arsip immutable)
--
-- lock_academic_year   — tutup periode: is_locked = true. Setelah
--   ini seluruh trigger guard_year menolak tulis data periode itu.
-- unlock_academic_year — buka lagi (butuh developer/admin).
--
-- locked_at / locked_by disimpan untuk jejak siapa & kapan.
-- ============================================================

alter table public.academic_years
  add column if not exists locked_at timestamptz,
  add column if not exists locked_by uuid references public.profiles (id) on delete set null;

create or replace function public.lock_academic_year(p_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.has_any_role(array['developer', 'admin']::public.app_role[]) then
    raise exception 'Hanya developer atau admin yang dapat mengunci tahun ajaran';
  end if;

  if not exists (
    select 1 from public.academic_years
     where id = p_id and deleted_at is null
  ) then
    raise exception 'Tahun ajaran tidak ditemukan';
  end if;

  update public.academic_years
     set is_locked = true,
         locked_at = now(),
         locked_by = auth.uid()
   where id = p_id;
end;
$$;

create or replace function public.unlock_academic_year(p_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.has_any_role(array['developer', 'admin']::public.app_role[]) then
    raise exception 'Hanya developer atau admin yang dapat membuka tahun ajaran';
  end if;

  update public.academic_years
     set is_locked = false,
         locked_at = null,
         locked_by = null
   where id = p_id and deleted_at is null;
end;
$$;

revoke execute on function public.lock_academic_year(uuid) from public, anon, authenticated;
grant execute on function public.lock_academic_year(uuid) to authenticated;

revoke execute on function public.unlock_academic_year(uuid) from public, anon, authenticated;
grant execute on function public.unlock_academic_year(uuid) to authenticated;
