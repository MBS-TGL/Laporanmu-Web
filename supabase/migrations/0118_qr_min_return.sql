-- ============================================================
-- 0118: `min_return_minutes` benar-benar dibaca scan_attendance_qr
--
-- Sebelumnya kolom ini tersimpan di `attendance_qr_points` (0111 baris 78)
-- tetapi tidak pernah dibaca RPC: arah scan selalu 'in', dan jeda antar scan
-- hanya cooldown 1,5 detik di klien. Kontrolnya disembunyikan dari form
-- karena menampilkan saklar yang tidak berpengaruh adalah janji palsu.
--
-- Aturan yang dikunci di sini:
--   1) Scan KEDUA di titik yang sama pada hari yang sama = 'out' (pulang);
--      scan berikutnya bergantian in/out. Arah ditentukan dari event terakhir,
--      bukan dari jam, agar tidak ada dua 'in' berturut-turut.
--   2) Jeda: bila scan berikutnya datang kurang dari `min_return_minutes`
--      menit setelah scan terakhir di titik itu, ditolak dengan pesan jelas.
--      Nilai 0 mematikan jeda (mis. titik gerbang yang dilewati berulang).
--   3) Status: 'in' → telat bila melewati batas masuk shift; 'out' →
--      early_leave bila lebih awal dari batas pulang shift. Selebihnya
--      'present'. Shift tetap opsional; tanpa shift semua 'present'.
--
-- `wa_guardian`/`wa_parent` TIDAK diubah: belum ada pengirim WA server-side,
-- kolomnya dibiarkan untuk implementasi terpisah.
--
-- Idempoten (create or replace). Penomoran 0118.
--
-- PENTING: `search_path` WAJIB memuat `extensions`. pgcrypto di Supabase
-- dipasang di schema itu, dan `hmac()` di bawah dipanggil tanpa kualifikasi.
-- Versi pertama file ini hanya `public`, sehingga menjalankannya menimpa
-- perbaikan 0119 dan memunculkan lagi:
--   function hmac(text, text, unknown) does not exist (42883)
-- ============================================================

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
  v_direction text := 'in';
  v_last_scan timestamptz;
  v_last_direction text;
  v_gap_minutes numeric;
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

  -- Radius (haversine) — hanya bila titik dan perangkat sama-sama punya koordinat.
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

  -- Scan terakhir santri ini di titik ini pada hari ini. `security definer`
  -- melewati RLS, jadi entity_id WAJIB difilter manual (pola
  -- sync_attendance_events di 0117).
  select e.scanned_at, e.direction
  into v_last_scan, v_last_direction
  from public.attendance_events e
  where e.student_id = p_student_id
    and e.qr_point_id = v_point.id
    and e.mode = 'qr'
    and e.entity_id = public.current_entity_id()
    and e.scanned_at::date = current_date
  order by e.scanned_at desc
  limit 1;

  if v_last_scan is not null then
    v_gap_minutes := extract(epoch from (now() - v_last_scan)) / 60;

    -- Jeda: 0 = mati. Toleransi 0,5 menit agar jam perangkat yang sedikit
    -- maju tidak memicu penolakan yang membingungkan.
    if v_point.min_return_minutes > 0
       and v_gap_minutes < v_point.min_return_minutes - 0.5 then
      raise exception
        'Sudah tercatat %.0f menit lalu di titik ini. Tunggu %s menit sebelum scan berikutnya.',
        floor(v_gap_minutes), v_point.min_return_minutes;
    end if;

    -- Bergantian: setelah 'in' berikutnya 'out', dan sebaliknya.
    v_direction := case when v_last_direction = 'in' then 'out' else 'in' end;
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

    -- Telat hanya relevan saat masuk; pulang awal hanya relevan saat pulang.
    if v_direction = 'in' then
      if v_late is not null and v_time > v_late then
        v_status := 'late';
      end if;
    else
      if v_early is not null and v_time < v_early then
        v_status := 'early_leave';
      end if;
    end if;
  end if;

  insert into public.attendance_events (
    student_id, qr_point_id, shift_id, mode, direction, status, distance_m
  ) values (
    p_student_id, v_point.id, case when v_shift.id is null then null else v_shift.id end,
    'qr', v_direction, v_status, v_distance
  )
  returning id into v_event_id;

  -- Isi absensi harian: hanya sel kosong, jadi isian guru tidak pernah hilang.
  v_marked := public.sync_attendance_day(p_student_id, current_date);

  return jsonb_build_object(
    'ok', true,
    'event_id', v_event_id,
    'status', v_status,
    'direction', v_direction,
    'attendance', v_marked
  );
end;
$$;

revoke execute on function public.scan_attendance_qr(text, numeric, numeric, uuid) from public, anon;
grant execute on function public.scan_attendance_qr(text, numeric, numeric, uuid) to authenticated;
