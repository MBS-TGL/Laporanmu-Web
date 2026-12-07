-- ============================================================
-- 0099: Profil sekolah per entity
--
-- school_settings sebelumnya tabel satu baris (id boolean = true).
-- PK diubah ke uuid agar tiap entity punya baris sendiri. Baris
-- lama (entity_id null) tetap menjadi fallback bersama.
--
-- Klien membaca/menulis lewat RPC yang memakai current_entity_id(),
-- sehingga halaman lain tidak perlu tahu entity mana yang aktif.
-- ============================================================

alter table public.school_settings drop constraint if exists school_settings_id_check;
alter table public.school_settings drop constraint if exists school_settings_pkey;
alter table public.school_settings alter column id drop default;
alter table public.school_settings alter column id type uuid using gen_random_uuid();
alter table public.school_settings alter column id set default gen_random_uuid();
alter table public.school_settings alter column id set not null;
alter table public.school_settings add constraint school_settings_pkey primary key (id);

create unique index if not exists school_settings_entity_uidx
  on public.school_settings (entity_id)
  where entity_id is not null;

create or replace function public.current_school_settings()
returns setof public.school_settings
language sql
stable
security definer
set search_path = public
as $$
  select s.*
    from public.school_settings s
   where s.entity_id = public.current_entity_id()
      or (
        s.entity_id is null
        and not exists (
          select 1 from public.school_settings e
           where e.entity_id = public.current_entity_id()
        )
      )
   order by s.entity_id nulls last
   limit 1;
$$;

create or replace function public.save_school_settings(p_values jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.school_settings;
  v_entity uuid;
begin
  if not public.has_any_role(array['developer', 'admin']::public.app_role[]) then
    raise exception 'Hanya developer atau admin yang dapat mengubah profil sekolah';
  end if;

  v_entity := public.current_entity_id();
  v_row := jsonb_populate_record(null::public.school_settings, p_values);

  v_row.id := gen_random_uuid();
  v_row.entity_id := v_entity;
  v_row.updated_by := auth.uid();
  v_row.updated_at := now();
  v_row.school_name := coalesce(nullif(v_row.school_name, ''), 'Sekolah');
  v_row.color_primary := coalesce(nullif(v_row.color_primary, ''), '#1a5c35');
  v_row.color_secondary := coalesce(nullif(v_row.color_secondary, ''), '#c8a400');
  v_row.report_labels := coalesce(v_row.report_labels, '{}'::jsonb);

  if v_entity is not null then
    delete from public.school_settings where entity_id = v_entity;
  else
    delete from public.school_settings where entity_id is null;
  end if;

  insert into public.school_settings select (v_row).*;
end;
$$;

revoke execute on function public.current_school_settings() from public, anon;
revoke execute on function public.save_school_settings(jsonb) from public, anon;
grant execute on function public.current_school_settings() to authenticated;
grant execute on function public.save_school_settings(jsonb) to authenticated;
