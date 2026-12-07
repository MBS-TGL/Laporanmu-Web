-- ============================================================
-- 0100: Job integritas arsip
--
-- Menjalankan archive_integrity() terjadwal, menyimpan hasilnya
-- di analytics.integrity_log, dan menyediakan RPC status untuk
-- developer/admin. Tabel yang tahunnya kosong harus 0.
-- ============================================================

create table if not exists analytics.integrity_log (
  id bigserial primary key,
  checked_at timestamptz not null default now(),
  tabel text not null,
  tahun_kosong bigint not null
);

create index if not exists integrity_log_checked_idx
  on analytics.integrity_log (checked_at desc);

create or replace function analytics.run_integrity()
returns integer
language plpgsql
security definer
set search_path = public, analytics
as $$
declare
  v_count integer;
begin
  with inserted as (
    insert into analytics.integrity_log (tabel, tahun_kosong)
    select tabel, tahun_kosong from public.archive_integrity()
    returning 1
  )
  select count(*) into v_count from inserted;

  delete from analytics.integrity_log
   where checked_at < now() - interval '90 days';

  return v_count;
end;
$$;

create or replace function public.integrity_status()
returns table (tabel text, tahun_kosong bigint, checked_at timestamptz)
language plpgsql
stable
security definer
set search_path = public, analytics
as $$
declare
  v_batch timestamptz;
begin
  if not public.has_any_role(array['developer', 'admin']::public.app_role[]) then
    raise exception 'Hanya developer atau admin yang dapat melihat status integritas';
  end if;

  select max(l.checked_at) into v_batch from analytics.integrity_log l;
  if v_batch is null then
    return;
  end if;

  return query
    select l.tabel, l.tahun_kosong, l.checked_at
      from analytics.integrity_log l
     where l.checked_at = v_batch
     order by l.tahun_kosong desc, l.tabel;
end;
$$;

revoke execute on function public.integrity_status() from public, anon;
grant execute on function public.integrity_status() to authenticated;

select analytics.run_integrity();

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    begin
      execute 'select cron.unschedule(''run-integrity'')';
    exception when others then
      null;
    end;
    execute 'select cron.schedule(''run-integrity'', ''30 17 * * *'', ''select analytics.run_integrity()'')';
  end if;
end $$;
