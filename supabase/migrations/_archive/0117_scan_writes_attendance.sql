-- ============================================================
-- 0117: Scan QR mengisi absensi harian (tanpa menimpa isian guru)
--
-- Kebijakan yang dikunci pemilik produk:
--   1) Scan QR otomatis menandai H pada absensi bulanan.
--   2) Guru menang: scan TIDAK PERNAH menimpa sel yang sudah diisi guru.
--      Diterjemahkan menjadi satu kondisi: hanya sel KOSONG yang diisi.
--      "Apa pun yang sudah ada" dianggap keputusan guru — termasuk S/I/A/P.
--   3) Akhir pekan tetap dihitung (scan hari Sabtu/Minggu tidak dibuang).
--
-- Mengapa hanya sel kosong:
--   - Bila guru sudah menandai A lalu santri scan, hasilnya tetap A. Guru
--     memegang otoritas, dan tidak ada data guru yang hilang diam-diam.
--   - Bila sel kosong, scan menandai H sehingga guru tidak perlu mengisi dua
--     kali untuk santri yang sudah terbukti hadir.
--
-- Catatan: `student_attendance` sudah punya trigger guard_year_month (0087),
-- jadi penulisan ke tahun terkunci tetap ditolak DB.
-- Idempoten. Penomoran 0117.
-- ============================================================

-- ------------------------------------------------------------
-- 1) Satu santri + satu tanggal: isi sel H hanya bila kosong.
--    Dipakai oleh scan QR dan bisa dipanggil ulang (idempoten).
-- ------------------------------------------------------------
create or replace function public.sync_attendance_day(
  p_student_id uuid,
  p_date       date
)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_class uuid;
  v_day   text := extract(day from p_date)::text;
  v_month smallint := extract(month from p_date)::smallint;
  v_year  smallint := extract(year from p_date)::smallint;
  v_days  jsonb;
  v_existing text;
begin
  if not public.is_staff_writer() then
    raise exception 'Hanya staf yang boleh menyinkronkan absensi';
  end if;

  -- Kelas diambil dari data santri saat ini; absensi bulanan memang per kelas.
  select class_id into v_class
  from public.students
  where id = p_student_id and deleted_at is null;

  if v_class is null then
    return 'no_class';
  end if;

  -- Lock baris bila sudah ada, agar dua scan berbarengan tidak saling menimpa.
  select days into v_days
  from public.student_attendance
  where student_id = p_student_id and year = v_year and month = v_month
  for update;

  if v_days is null then
    v_days := '{}'::jsonb;
  end if;

  v_existing := v_days ->> v_day;
  -- Kondisi "guru menang": sel yang terisi apa pun tidak disentuh.
  if v_existing is not null and v_existing <> '' then
    return 'kept';
  end if;

  insert into public.student_attendance (student_id, class_id, year, month, days)
  values (p_student_id, v_class, v_year, v_month, jsonb_build_object(v_day, 'H'))
  on conflict (student_id, year, month)
  do update set
    days = public.student_attendance.days || jsonb_build_object(v_day, 'H'),
    updated_at = now();

  return 'marked';
end;
$$;

revoke execute on function public.sync_attendance_day(uuid, date) from public, anon;
grant execute on function public.sync_attendance_day(uuid, date) to authenticated;

-- ------------------------------------------------------------
-- 2) Sapu ulang: isi semua sel kosong untuk tanggal tertentu dari event QR.
--    Lebih murah dari memanggil RPC per santri saat guru menutup hari.
-- ------------------------------------------------------------
create or replace function public.sync_attendance_events(p_date date)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_rec record;
  v_marked integer := 0;
  v_result text;
begin
  if not public.is_staff_writer() then
    raise exception 'Hanya staf yang boleh menyinkronkan absensi';
  end if;

  for v_rec in
    select distinct e.student_id
    from public.attendance_events e
    where e.student_id is not null
      and e.scanned_at::date = p_date
      and e.entity_id = public.current_entity_id()
  loop
    v_result := public.sync_attendance_day(v_rec.student_id, p_date);
    if v_result = 'marked' then
      v_marked := v_marked + 1;
    end if;
  end loop;

  return v_marked;
end;
$$;

revoke execute on function public.sync_attendance_events(date) from public, anon;
grant execute on function public.sync_attendance_events(date) to authenticated;

-- ------------------------------------------------------------
-- 3) scan_attendance_qr: tulis event LALU isi sel kosong.
--    Versi 0117 (signature sama dengan 0111/0114).
-- ------------------------------------------------------------
create or replace function public.scan_attendance_qr(
  p_token text,
  p_lat numeric,
  p_lng numeric,
  p_student_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_decoded text;
  v_payload text;
  v_sig text;
  v_secret text;
  v_point_id uuid;
  v_exp bigint;
  v_point public.attendance_qr_points;
  v_distance double precision;
  v_now_epoch bigint := extract(epoch from now())::bigint;
  v_status text := 'present';
  v_shift public.attendance_shifts;
  v_dow integer := extract(isodow from now())::int;
  v_time time := now()::time;
  v_late time;
  v_early time;
  v_event_id uuid;
  v_marked text;
begin
  if not public.is_staff_writer() then
    raise exception 'Hanya staf yang dapat mencatat presensi QR';
  end if;

  v_decoded := convert_from(decode(p_token, 'base64'), 'utf8');
  v_payload := split_part(v_decoded, '.', 1);
  v_sig := split_part(v_decoded, '.', 2);

  begin
    v_point_id := split_part(v_payload, '|', 1)::uuid;
    v_exp := split_part(v_payload, '|', 2)::bigint;
  exception
    when others then
      raise exception 'Token QR tidak terbaca, pindai ulang';
  end;

  if v_point_id is null or v_exp is null or v_sig = '' then
    raise exception 'Token QR tidak terbaca, pindai ulang';
  end if;

  v_secret := public._attendance_qr_secret();
  if encode(hmac(v_payload, coalesce(v_secret, ''), 'sha256'), 'hex') <> v_sig then
    raise exception 'Token QR tidak sah';
  end if;
  if v_now_epoch > v_exp then
    raise exception 'Token QR kedaluwarsa, pindai ulang';
  end if;

  select * into v_point
  from public.attendance_qr_points
  where id = v_point_id and deleted_at is null and is_active
    and entity_id = public.current_entity_id();
  if not found then
    raise exception 'Titik QR tidak aktif';
  end if;

  if v_point.latitude is not null and v_point.longitude is not null
     and p_lat is not null and p_lng is not null then
    v_distance := 6371000 * 2 * asin(sqrt(
      power(sin(radians(p_lat - v_point.latitude) / 2), 2) +
      cos(radians(v_point.latitude)) * cos(radians(p_lat)) *
      power(sin(radians(p_lng - v_point.longitude) / 2), 2)
    ));
    if v_distance > v_point.radius_m then
      raise exception 'Anda berada di luar radius titik presensi (%.0f m dari %d m)', v_distance, v_point.radius_m;
    end if;
  end if;

  select * into v_shift
  from public.attendance_shifts
  where entity_id = public.current_entity_id() and is_active and deleted_at is null
  order by created_at limit 1;

  if found then
    if v_dow between 1 and 4 then
      v_late := v_shift.mon_thu_late; v_early := v_shift.mon_thu_early;
    elsif v_dow = 5 then
      v_late := v_shift.fri_late; v_early := v_shift.fri_early;
    else
      v_late := v_shift.sat_sun_late; v_early := v_shift.sat_sun_early;
    end if;
    if v_late is not null and v_time > v_late then
      v_status := 'late';
    elsif v_early is not null and v_time < v_early then
      v_status := 'early_leave';
    end if;
  end if;

  insert into public.attendance_events (
    student_id, qr_point_id, shift_id, mode, direction, status, distance_m
  ) values (
    p_student_id, v_point.id, case when v_shift.id is null then null else v_shift.id end,
    'qr', 'in', v_status, v_distance
  )
  returning id into v_event_id;

  -- Isi absensi harian: hanya sel kosong, jadi isian guru tidak pernah hilang.
  v_marked := public.sync_attendance_day(p_student_id, current_date);

  return jsonb_build_object(
    'ok', true,
    'event_id', v_event_id,
    'status', v_status,
    'attendance', v_marked
  );
end;
$$;

revoke execute on function public.scan_attendance_qr(text, numeric, numeric, uuid) from public, anon;
grant execute on function public.scan_attendance_qr(text, numeric, numeric, uuid) to authenticated;
