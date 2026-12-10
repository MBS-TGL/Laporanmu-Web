-- ============================================================
-- 0152: badge sidebar untuk perawatan aset jatuh tempo
--
-- Menambah `maintenance_due` di nav_badges(): jumlah jadwal
-- `asset_maintenance` berstatus scheduled dengan tanggal <= hari ini + 7
-- (termasuk yang sudah lewat).
--
-- Lanjutan 0097; badan fungsi disalin utuh lalu ditambah satu blok.
-- ============================================================

create or replace function public.nav_badges()
returns jsonb
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  v_leave integer := 0;
  v_admissions integer := 0;
  v_maintenance integer := 0;
  v_tc jsonb := null;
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

  select count(*) into v_maintenance
  from public.asset_maintenance
  where deleted_at is null
    and status = 'scheduled'
    and scheduled_at <= current_date + 7;

  if v_leave > 0 then
    v_out := v_out || jsonb_build_object('leave_overdue', v_leave);
  end if;
  if v_admissions > 0 then
    v_out := v_out || jsonb_build_object('admissions_new', v_admissions);
  end if;
  if v_maintenance > 0 then
    v_out := v_out || jsonb_build_object('maintenance_due', v_maintenance);
  end if;

  -- Satu sumber angka dengan Pusat Tugas. Seluruh pembacaan (termasuk cast
  -- teks -> integer) ada di dalam blok aman: bentuk data yang tak terduga
  -- tidak boleh mematikan badge lain, apalagi sidebar.
  begin
    select public.task_center() into v_tc;

    if coalesce((v_tc #>> '{spp,arrears_count}')::integer, 0) > 0 then
      v_out := v_out || jsonb_build_object(
        'spp_arrears', (v_tc #>> '{spp,arrears_count}')::integer
      );
    end if;
    if coalesce((v_tc #>> '{library,overdue}')::integer, 0) > 0 then
      v_out := v_out || jsonb_build_object(
        'library_overdue', (v_tc #>> '{library,overdue}')::integer
      );
    end if;
    if coalesce((v_tc #>> '{counseling,urgent}')::integer, 0) > 0 then
      v_out := v_out || jsonb_build_object(
        'counseling_urgent', (v_tc #>> '{counseling,urgent}')::integer
      );
    end if;
    if coalesce((v_tc #>> '{students,no_class}')::integer, 0) > 0 then
      v_out := v_out || jsonb_build_object(
        'students_no_class', (v_tc #>> '{students,no_class}')::integer
      );
    end if;
    if coalesce((v_tc #>> '{attendance,classes_missing_today}')::integer, 0) > 0 then
      v_out := v_out || jsonb_build_object(
        'attendance_missing', (v_tc #>> '{attendance,classes_missing_today}')::integer
      );
    end if;
  exception
    when others then
      -- Badge dari Pusat Tugas dilewati; badge lain tetap dikembalikan.
      null;
  end;

  return v_out;
end;
$$;

revoke execute on function public.nav_badges() from public, anon;
grant execute on function public.nav_badges() to authenticated;
