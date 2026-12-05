-- Kontrak skema untuk CI. Read-only, tidak menulis data.
-- Dipakai oleh job `db-contract` dengan koneksi staging.
-- Gagal = RAISE EXCEPTION, sehingga psql keluar dengan status bukan nol.

do $$
declare
  v_missing text;
  v_count int;
begin
  select string_agg(r.name, ', ' order by r.name)
    into v_missing
    from (values
      ('archive_integrity'),
      ('analytics_overview'),
      ('refresh_analytics'),
      ('current_school_settings'),
      ('save_school_settings'),
      ('integrity_status')
    ) as r(name)
   where not exists (
     select 1
       from pg_proc p
       join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public'
        and p.proname = r.name
   );

  if v_missing is not null then
    raise exception 'RPC belum ada: %', v_missing;
  end if;

  select count(*) into v_count
    from pg_matviews
   where schemaname = 'analytics';
  if v_count < 6 then
    raise exception 'Matview analitik kurang: % (butuh 6)', v_count;
  end if;

  if not exists (select 1 from analytics.refresh_state) then
    raise exception 'analytics.refresh_state kosong';
  end if;

  select count(*) into v_count
    from public.archive_integrity()
   where tahun_kosong > 0;
  if v_count > 0 then
    raise exception 'Ada % tabel arsip tanpa tahun ajaran', v_count;
  end if;

  if not exists (select 1 from public.school_settings) then
    raise exception 'school_settings kosong';
  end if;

  if not exists (
    select 1
      from information_schema.columns
     where table_schema = 'public'
       and table_name = 'school_settings'
       and column_name = 'id'
       and data_type = 'uuid'
  ) then
    raise exception 'school_settings.id belum uuid; jalankan 0100';
  end if;

  if to_regclass('cron.job') is not null then
    select count(*) into v_count
      from cron.job
     where jobname in ('refresh-analytics', 'run-integrity')
       and active;
    if v_count < 2 then
      raise warning 'Job cron belum lengkap: % dari 2', v_count;
    end if;
  else
    raise warning 'pg_cron belum aktif; cek job otomatis dilewati';
  end if;
end $$;

select 'ci contract ok' as status;
