-- 0095: Perluas nav_badges() dengan angka dari task_center()
--
-- Alasan tidak menulis query baru: sidebar dan Pusat Tugas harus menampilkan
-- angka yang SAMA. Kalau logika dihitung dua kali, keduanya bisa menyimpang
-- dan pengguna kehilangan kepercayaan pada keduanya.
--
-- Badge baru (hanya tampil bila > 0, pola 0085):
--   spp_arrears       <- task_center().spp.arrears_count
--   library_overdue   <- task_center().library.overdue
--   counseling_urgent <- task_center().counseling.urgent
--   students_no_class <- task_center().students.no_class
--
-- leave_overdue & admissions_new TETAP dihitung di sini seperti 0085
-- (dua query ringan, perilakunya sudah dipakai dan tidak boleh berubah).
--
-- Penerapan: Supabase SQL Editor (jangan `supabase db push`).
-- Catatan: 0093 dan 0094 sudah terpakai dua kali; nomor ini sengaja 0095.
--
-- VOLATILE, bukan STABLE seperti 0085: fungsi ini kini memanggil
-- task_center() yang volatile dan mengeksekusi DELETE (bersih-bersih
-- task_dismissals > 30 hari). Menandainya STABLE akan salah secara semantik.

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

  -- Dua badge lama tetap dihitung langsung (query ringan, perilaku tidak berubah).
  if v_leave > 0 then
    v_out := v_out || jsonb_build_object('leave_overdue', v_leave);
  end if;
  if v_admissions > 0 then
    v_out := v_out || jsonb_build_object('admissions_new', v_admissions);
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
