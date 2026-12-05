-- Preflight produksi: arsip, multi-tenant, analitik.
-- Jalankan setelah 0098/0100/0101. Target ada di komentar tiap blok.

-- 1. RPC wajib ada (target: 6 baris).
select proname
  from pg_proc
 where proname in (
   'analytics_overview',
   'refresh_analytics',
   'current_school_settings',
   'save_school_settings',
   'integrity_status',
   'archive_integrity'
 )
 order by proname;

-- 2. Matview analitik ada (target: 6 baris).
select matviewname
  from pg_matviews
 where schemaname = 'analytics'
 order by matviewname;

-- 3. Refresh state terisi (target: 1 baris, refreshed_at tidak null).
select * from analytics.refresh_state;

-- 4. Integritas tahun (target: 0 baris).
select tabel, tahun_kosong
  from public.archive_integrity()
 where tahun_kosong > 0
 order by tahun_kosong desc, tabel;

-- 5. Profil sekolah (target: minimal 1 baris; per_entity boleh 0 saat awal).
select
  count(*) filter (where entity_id is null) as shared,
  count(*) filter (where entity_id is not null) as per_entity
from public.school_settings;

-- 6. Job cron (target: 2 baris, active = true). Akan error bila pg_cron belum aktif.
select jobid, jobname, schedule, active
  from cron.job
 where jobname in ('refresh-analytics', 'run-integrity')
 order by jobname;

-- 7. Snapshot roster sudah terisi pada rapor final (target: > 0 bila sudah ada finalisasi).
select count(*) as finalized_with_roster
  from public.student_monthly_reports
 where finalized_at is not null
   and jsonb_array_length(coalesce(snapshot -> 'roster', '[]'::jsonb)) > 0;
