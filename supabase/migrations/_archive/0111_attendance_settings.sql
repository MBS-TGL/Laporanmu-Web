-- ============================================================
-- 0111: Pengaturan Presensi — mode, titik QR, shift, monitoring event
--
-- Keputusan penting:
--   * `student_attendance` (bulanan, 0011) TETAP sumber absensi harian.
--     Event QR/face/mesin adalah log mentah terpisah untuk monitoring &
--     sinkronisasi, bukan sumber kebenaran kedua.
--   * QR dinamis (token HMAC + TTL), bukan QR statis: QR statis bisa difoto
--     dan dipakai ulang dari mana saja.
--
-- Tabel:
--   attendance_settings   : satu baris per entity (toggle mode)
--   attendance_qr_points  : titik lokasi QR (koordinat, radius, min pulang)
--   attendance_shifts     : shift per kelompok hari (batas telat/pulang)
--   attendance_events     : event scan (qr/face/manual/machine)
--
-- RPC:
--   issue_qr_token(p_point_id)                    -> token bertanda tangan
--   scan_attendance_qr(token, lat, lng, student)  -> validasi + insert event
--   attendance_monitor(from, to, class)           -> rekap siswa per periode
--
-- Idempoten. Penomoran 0111. Butuh pgcrypto (gen_random_bytes, hmac) —
-- sudah dipakai 0031 (crypt/gen_salt).
-- ============================================================

create extension if not exists pgcrypto;

-- ------------------------------------------------------------
-- 0) Secret server-side untuk menandatangani token QR.
--    Disimpan di app_settings (master platform, nilai jsonb), bukan di klien.
-- ------------------------------------------------------------
insert into public.app_settings (key, value)
values ('attendance.qr_secret', jsonb_build_object('secret', encode(gen_random_bytes(32), 'hex')))
on conflict (key) do nothing;

-- ------------------------------------------------------------
-- 1) Settings per entity
-- ------------------------------------------------------------
create table if not exists public.attendance_settings (
  entity_id     uuid primary key references public.entities (id) on delete cascade,
  face_enabled  boolean not null default false,
  qr_enabled    boolean not null default false,
  face_mode     text not null default 'fast' check (face_mode in ('fast', 'secure')),
  qr_ttl_seconds integer not null default 30 check (qr_ttl_seconds between 5 and 600),
  updated_by    uuid references public.profiles (id) on delete set null,
  updated_at    timestamptz not null default now()
);

alter table public.attendance_settings enable row level security;

drop policy if exists attendance_settings_select on public.attendance_settings;
create policy attendance_settings_select on public.attendance_settings
  for select to authenticated using (public.is_staff());

drop policy if exists attendance_settings_write on public.attendance_settings;
create policy attendance_settings_write on public.attendance_settings
  for all to authenticated
  using (public.is_staff_writer()) with check (public.is_staff_writer());

drop policy if exists entity_scope on public.attendance_settings;
create policy entity_scope on public.attendance_settings
  as restrictive for all to authenticated
  using (entity_id = public.current_entity_id())
  with check (entity_id = public.current_entity_id());

-- ------------------------------------------------------------
-- 2) Titik lokasi QR
-- ------------------------------------------------------------
create table if not exists public.attendance_qr_points (
  id                uuid primary key default gen_random_uuid(),
  entity_id         uuid references public.entities (id) on delete cascade,
  name              text not null,
  category          text not null default 'other'
                    check (category in ('dashboard', 'gate', 'dorm', 'class', 'other')),
  latitude          numeric(10,7),
  longitude         numeric(10,7),
  radius_m          integer not null default 50 check (radius_m between 5 and 5000),
  min_return_minutes integer not null default 15 check (min_return_minutes between 0 and 1440),
  wa_guardian       boolean not null default false,
  wa_parent         boolean not null default false,
  is_active         boolean not null default true,
  deleted_at        timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create index if not exists attendance_qr_points_entity_idx
  on public.attendance_qr_points (entity_id, category)
  where deleted_at is null;

drop trigger if exists trg_attendance_qr_points_updated_at on public.attendance_qr_points;
create trigger trg_attendance_qr_points_updated_at
  before update on public.attendance_qr_points
  for each row execute function public.set_updated_at();

drop trigger if exists trg_attendance_qr_points_entity on public.attendance_qr_points;
create trigger trg_attendance_qr_points_entity
  before insert on public.attendance_qr_points
  for each row execute function public.set_entity_default();

alter table public.attendance_qr_points enable row level security;

drop policy if exists attendance_qr_points_select on public.attendance_qr_points;
create policy attendance_qr_points_select on public.attendance_qr_points
  for select to authenticated using (public.is_staff());

drop policy if exists attendance_qr_points_write on public.attendance_qr_points;
create policy attendance_qr_points_write on public.attendance_qr_points
  for all to authenticated
  using (public.is_staff_writer()) with check (public.is_staff_writer());

drop policy if exists entity_scope on public.attendance_qr_points;
create policy entity_scope on public.attendance_qr_points
  as restrictive for all to authenticated
  using (entity_id = public.current_entity_id())
  with check (entity_id = public.current_entity_id());

-- ------------------------------------------------------------
-- 3) Shift per kelompok hari
-- ------------------------------------------------------------
create table if not exists public.attendance_shifts (
  id           uuid primary key default gen_random_uuid(),
  entity_id    uuid references public.entities (id) on delete cascade,
  name         text not null,
  mon_thu_late  time,
  mon_thu_early time,
  fri_late      time,
  fri_early     time,
  sat_sun_late  time,
  sat_sun_early time,
  is_active    boolean not null default true,
  deleted_at   timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index if not exists attendance_shifts_entity_idx
  on public.attendance_shifts (entity_id)
  where deleted_at is null;

drop trigger if exists trg_attendance_shifts_updated_at on public.attendance_shifts;
create trigger trg_attendance_shifts_updated_at
  before update on public.attendance_shifts
  for each row execute function public.set_updated_at();

drop trigger if exists trg_attendance_shifts_entity on public.attendance_shifts;
create trigger trg_attendance_shifts_entity
  before insert on public.attendance_shifts
  for each row execute function public.set_entity_default();

alter table public.attendance_shifts enable row level security;

drop policy if exists attendance_shifts_select on public.attendance_shifts;
create policy attendance_shifts_select on public.attendance_shifts
  for select to authenticated using (public.is_staff());

drop policy if exists attendance_shifts_write on public.attendance_shifts;
create policy attendance_shifts_write on public.attendance_shifts
  for all to authenticated
  using (public.is_staff_writer()) with check (public.is_staff_writer());

drop policy if exists entity_scope on public.attendance_shifts;
create policy entity_scope on public.attendance_shifts
  as restrictive for all to authenticated
  using (entity_id = public.current_entity_id())
  with check (entity_id = public.current_entity_id());

-- ------------------------------------------------------------
-- 4) Event scan (log mentah terpadu)
-- ------------------------------------------------------------
create table if not exists public.attendance_events (
  id               uuid primary key default gen_random_uuid(),
  entity_id        uuid references public.entities (id) on delete cascade,
  academic_year_id uuid references public.academic_years (id) on delete set null,
  student_id       uuid references public.students (id) on delete cascade,
  teacher_id       uuid references public.teachers (id) on delete set null,
  qr_point_id      uuid references public.attendance_qr_points (id) on delete set null,
  shift_id         uuid references public.attendance_shifts (id) on delete set null,
  mode             text not null default 'qr' check (mode in ('qr', 'face', 'manual', 'machine')),
  direction        text not null default 'in' check (direction in ('in', 'out')),
  scanned_at       timestamptz not null default now(),
  status           text not null default 'present'
                   check (status in ('present', 'late', 'early_leave', 'unknown')),
  distance_m       numeric(8,2),
  device_info      jsonb,
  created_at       timestamptz not null default now(),
  constraint attendance_event_subject_check check (student_id is not null or teacher_id is not null)
);

create index if not exists attendance_events_time_idx
  on public.attendance_events (entity_id, scanned_at desc);
create index if not exists attendance_events_student_idx
  on public.attendance_events (student_id, scanned_at desc);
create index if not exists attendance_events_year_idx
  on public.attendance_events (academic_year_id);

drop trigger if exists trg_attendance_events_entity on public.attendance_events;
create trigger trg_attendance_events_entity
  before insert on public.attendance_events
  for each row execute function public.set_entity_default();

drop trigger if exists trg_attendance_events_year on public.attendance_events;
create trigger trg_attendance_events_year
  before insert or update or delete on public.attendance_events
  for each row execute function public.guard_year('scanned_at');

alter table public.attendance_events enable row level security;

drop policy if exists attendance_events_select on public.attendance_events;
create policy attendance_events_select on public.attendance_events
  for select to authenticated using (public.is_staff());

drop policy if exists attendance_events_insert on public.attendance_events;
create policy attendance_events_insert on public.attendance_events
  for insert to authenticated with check (public.is_staff_writer());

drop policy if exists attendance_events_delete on public.attendance_events;
create policy attendance_events_delete on public.attendance_events
  for delete to authenticated using (public.is_staff_deleter());

drop policy if exists entity_scope on public.attendance_events;
create policy entity_scope on public.attendance_events
  as restrictive for all to authenticated
  using (entity_id = public.current_entity_id())
  with check (entity_id = public.current_entity_id());

-- ------------------------------------------------------------
-- 5) RPC: terbitkan token QR titik presensi
--    Token = base64url(point_id|exp_epoch.hmac_sha256(payload, secret))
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

  select value ->> 'secret' into v_secret from public.app_settings where key = 'attendance.qr_secret';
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
-- 6) RPC: scan QR — validasi tanda tangan, TTL, radius, shift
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
  v_point_id := split_part(v_payload, '|', 1)::uuid;
  v_exp := split_part(v_payload, '|', 2)::bigint;

  select value ->> 'secret' into v_secret from public.app_settings where key = 'attendance.qr_secret';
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

  -- Jarak haversine (meter) bila koordinat titik tersedia.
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

  -- Ambil shift aktif pertama untuk menilai telat/pulang awal.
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

-- ------------------------------------------------------------
-- 7) RPC: monitoring presensi per periode & kelas
-- ------------------------------------------------------------
create or replace function public.attendance_monitor(
  p_from date,
  p_to date,
  p_class_id uuid default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_out jsonb;
begin
  if not public.is_staff() then
    raise exception 'Hanya staf yang dapat membaca monitoring presensi';
  end if;

  select coalesce(jsonb_agg(rec order by rec ->> 'name'), '[]'::jsonb) into v_out
  from (
    select jsonb_build_object(
      'student_id', s.id,
      'nis', s.nis,
      'name', s.name,
      'class_name', c.name,
      'scans', coalesce(agg.scans, 0),
      'first_scan', agg.first_scan,
      'last_scan', agg.last_scan,
      'late_count', coalesce(agg.late_count, 0),
      'status', case when coalesce(agg.scans, 0) > 0 then 'present' else 'absent' end
    ) as rec
    from public.students s
    left join public.classes c on c.id = s.class_id
    left join (
      select
        e.student_id,
        count(*) as scans,
        min(e.scanned_at) as first_scan,
        max(e.scanned_at) as last_scan,
        count(*) filter (where e.status = 'late') as late_count
      from public.attendance_events e
      where e.student_id is not null
        and e.scanned_at::date between p_from and p_to
        and e.entity_id = public.current_entity_id()
      group by e.student_id
    ) agg on agg.student_id = s.id
    where s.deleted_at is null
      and s.status = 'active'
      and (p_class_id is null or s.class_id = p_class_id)
  ) q;

  return v_out;
end;
$$;

revoke execute on function public.attendance_monitor(date, date, uuid) from public, anon;
grant execute on function public.attendance_monitor(date, date, uuid) to authenticated;

-- ------------------------------------------------------------
-- 8) Flag modul — tab pengaturan hanya muncul bila saklar ini ada
-- ------------------------------------------------------------
insert into public.feature_flags (key, label, category, description, enabled, sort_order) values
  ('attendance.qr_mode', 'Presensi QR', 'attendance',
   'Titik lokasi QR, shift, dan monitoring presensi', true, 40),
  ('attendance.face_mode', 'Presensi Wajah', 'attendance',
   'Presensi dengan pengenalan wajah (wajib kebijakan biometrik)', false, 41)
on conflict (key) do nothing;
