-- ============================================================
-- 0114: Tutup kebocoran secret QR presensi
--
-- Temuan: 0111 menyimpan secret penanda tangan token QR di
-- `app_settings['attendance.qr_secret']`. Policy `app_settings_select_staff`
-- (0037) bertipe `using (true)`, jadi SEMUA staf bisa membaca secret itu lewat
-- API lalu memalsukan token QR dari lokasi mana pun. QR dinamis kehilangan
-- gunanya.
--
-- Perbaikan (aditif, tanpa menyunting 0111 yang sudah dijalankan):
--   1) Pindahkan secret ke tabel khusus tanpa policy baca untuk `authenticated`.
--      Hanya dibaca RPC `security definer` (issue/scan), yang memeriksa peran
--      sendiri. RLS aktif + tanpa policy SELECT = tidak ada yang bisa membacanya
--      dari API.
--   2) Buang baris secret lama dari `app_settings` agar tidak lagi terbaca.
--   3) Tulis ulang `issue_qr_token` dan `scan_attendance_qr` agar membaca dari
--      tabel baru. Signature tidak berubah.
--   4) Rotasi secret lama (nilai barunya tidak pernah bocor).
--
-- Idempoten. Penomoran 0114.
-- ============================================================

create table if not exists public.attendance_qr_secret (
  singleton  boolean primary key default true check (singleton),
  secret     text not null,
  rotated_at timestamptz not null default now()
);

-- RLS aktif TANPA policy baca: tidak ada jalur baca via PostgREST untuk
-- `authenticated`/`anon`. Hanya fungsi security definer yang boleh membaca.
alter table public.attendance_qr_secret enable row level security;

drop policy if exists attendance_qr_secret_deny_all on public.attendance_qr_secret;
create policy attendance_qr_secret_deny_all on public.attendance_qr_secret
  for all to authenticated
  using (false)
  with check (false);

-- Tulis secret BARU (rotasi). Token yang beredar sebelum migrasi ini gugur.
insert into public.attendance_qr_secret (singleton, secret)
values (true, encode(gen_random_bytes(32), 'hex'))
on conflict (singleton) do update
  set secret = encode(gen_random_bytes(32), 'hex'),
      rotated_at = now();

-- Hapus salinan lama yang bocor.
delete from public.app_settings where key = 'attendance.qr_secret';

-- ------------------------------------------------------------
-- RPC pembaca secret — hanya security definer, tidak diekspos ke klien.
-- ------------------------------------------------------------
create or replace function public._attendance_qr_secret()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select secret from public.attendance_qr_secret where singleton = true;
$$;

revoke execute on function public._attendance_qr_secret() from public, anon, authenticated;

-- ------------------------------------------------------------
-- issue_qr_token — versi 0114 (secret dari tabel tertutup)
-- ------------------------------------------------------------
create or replace function public.issue_qr_token(p_point_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, extensions
as $$
declare
  v_point public.attendance_qr_points;
  v_secret text;
  v_ttl integer;
  v_payload text;
  v_sig text;
begin
  if not public.is_staff_writer() then
    raise exception 'Hanya staf yang dapat menerbitkan token QR';
  end if;

  select * into v_point
  from public.attendance_qr_points
  where id = p_point_id
    and deleted_at is null
    and is_active
    and entity_id = public.current_entity_id();

  if not found then
    raise exception 'Titik QR tidak ditemukan atau tidak aktif';
  end if;

  v_secret := public._attendance_qr_secret();

  select qr_ttl_seconds into v_ttl
  from public.attendance_settings
  where entity_id = public.current_entity_id();
  v_ttl := coalesce(v_ttl, 30);

  v_payload := p_point_id::text || '|' || extract(epoch from (now() + make_interval(secs => v_ttl)))::bigint::text;
  v_sig := encode(hmac(v_payload, coalesce(v_secret, ''), 'sha256'), 'hex');

  return jsonb_build_object(
    'token', encode(convert_to(v_payload || '.' || v_sig, 'utf8'), 'base64'),
    'expires_at', now() + make_interval(secs => v_ttl),
    'ttl', v_ttl
  );
end;
$$;

revoke execute on function public.issue_qr_token(uuid) from public, anon;
grant execute on function public.issue_qr_token(uuid) to authenticated;

-- ------------------------------------------------------------
-- scan_attendance_qr — versi 0114 (secret dari tabel tertutup)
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
begin
  if not public.is_staff_writer() then
    raise exception 'Hanya staf yang dapat mencatat presensi QR';
  end if;

  v_decoded := convert_from(decode(p_token, 'base64'), 'utf8');
  v_payload := split_part(v_decoded, '.', 1);
  v_sig := split_part(v_decoded, '.', 2);

  -- Token rusak/terpotong harus ditolak sebagai pesan jelas, bukan error 500.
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

  return jsonb_build_object('ok', true, 'event_id', v_event_id, 'status', v_status);
end;
$$;

revoke execute on function public.scan_attendance_qr(text, numeric, numeric, uuid) from public, anon;
grant execute on function public.scan_attendance_qr(text, numeric, numeric, uuid) to authenticated;
