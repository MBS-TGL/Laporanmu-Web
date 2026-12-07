-- ============================================================
-- 0104: Tracer Alumni — profil setelah lulus + kampanye angket publik
--
-- Latar: alumni hanya `students.status = 'graduated'`. Tidak ada tempat
-- menyimpan data setelah lulus (kuliah, bekerja, wirausaha), padahal itu
-- bukti utama akreditasi dan bahan pemasaran sekolah.
--
-- Isi migrasi:
--   1. alumni_profiles   profil alumni (1 baris per santri lulus).
--   2. tracer_campaigns  kampanye angket per angkatan, token acak.
--   3. tracer_responses  isian alumni (token + kode registrasi).
--   4. RPC publik tracer_start / tracer_submit, pola `0049_evaluasi.sql`.
--   5. RPC staff tracer_summary() untuk rekap per angkatan.
--
-- Keamanan: token disimpan sebagai hash SHA-256, bukan teks. Token mentah
-- hanya ditampilkan sekali saat kampanye dibuat, sama seperti token CBT.
-- ============================================================

-- pgcrypto: digest() untuk hash token. Di Supabase biasanya sudah ada di
-- schema `extensions`, karena itu semua fungsi di bawah memakai
-- `set search_path = public, extensions`.
create extension if not exists pgcrypto;

-- ------------------------------------------------------------
-- 1. Profil alumni
-- ------------------------------------------------------------
create table if not exists public.alumni_profiles (
  id                uuid primary key default gen_random_uuid(),
  student_id        uuid not null unique references public.students (id) on delete cascade,
  graduation_year   integer,
  current_status    text not null default 'unknown'
    check (current_status in ('studying', 'working', 'entrepreneur', 'job_seeking', 'unknown')),
  institution       text,
  program           text,
  city              text,
  phone             text,
  email             text,
  note              text,
  entity_id         uuid references public.entities (id),
  verified_at       timestamptz,
  deleted_at        timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create index if not exists alumni_profiles_year_idx
  on public.alumni_profiles (graduation_year) where deleted_at is null;
create index if not exists alumni_profiles_status_idx
  on public.alumni_profiles (current_status) where deleted_at is null;
create index if not exists alumni_profiles_entity_idx
  on public.alumni_profiles (entity_id) where deleted_at is null;

drop trigger if exists trg_alumni_profiles_updated_at on public.alumni_profiles;
create trigger trg_alumni_profiles_updated_at
  before update on public.alumni_profiles
  for each row execute function public.set_updated_at();

drop trigger if exists trg_alumni_profiles_entity on public.alumni_profiles;
create trigger trg_alumni_profiles_entity
  before insert on public.alumni_profiles
  for each row execute function public.set_entity_default();

alter table public.alumni_profiles enable row level security;

drop policy if exists "alumni_profiles_select" on public.alumni_profiles;
drop policy if exists "alumni_profiles_insert" on public.alumni_profiles;
drop policy if exists "alumni_profiles_update" on public.alumni_profiles;
drop policy if exists "alumni_profiles_delete" on public.alumni_profiles;
drop policy if exists entity_scope on public.alumni_profiles;

create policy "alumni_profiles_select" on public.alumni_profiles
  for select to authenticated using (public.is_staff());
create policy "alumni_profiles_insert" on public.alumni_profiles
  for insert to authenticated with check (public.is_staff_writer());
create policy "alumni_profiles_update" on public.alumni_profiles
  for update to authenticated
  using (public.is_staff_writer()) with check (public.is_staff_writer());
create policy "alumni_profiles_delete" on public.alumni_profiles
  for delete to authenticated using (public.is_staff_deleter());
create policy entity_scope on public.alumni_profiles
  as restrictive for all to authenticated
  using (entity_id = public.current_entity_id())
  with check (entity_id = public.current_entity_id());

-- ------------------------------------------------------------
-- 2. Kampanye tracer per angkatan
-- ------------------------------------------------------------
create table if not exists public.tracer_campaigns (
  id               uuid primary key default gen_random_uuid(),
  title            text not null,
  graduation_year  integer not null,
  questions        jsonb not null default '[]'::jsonb,
  token_hash       text unique,
  token_prefix     text,
  token_expires_at timestamptz,
  is_published     boolean not null default false,
  published_at     timestamptz,
  entity_id        uuid references public.entities (id),
  deleted_at       timestamptz,
  -- Diisi otomatis dari sesi pembuat; kampanye buatan staf selalu punya jejak.
  created_by       uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create index if not exists tracer_campaigns_year_idx
  on public.tracer_campaigns (graduation_year) where deleted_at is null;
create index if not exists tracer_campaigns_entity_idx
  on public.tracer_campaigns (entity_id) where deleted_at is null;

-- Satu kampanye aktif per angkatan per entity. Tanpa ini, dua kampanye untuk
-- angkatan yang sama membuat rekap tracer_summary menghitung ganda.
create unique index if not exists tracer_campaigns_year_entity_unique
  on public.tracer_campaigns (graduation_year, coalesce(entity_id, '00000000-0000-0000-0000-000000000000'::uuid))
  where deleted_at is null;

drop trigger if exists trg_tracer_campaigns_updated_at on public.tracer_campaigns;
create trigger trg_tracer_campaigns_updated_at
  before update on public.tracer_campaigns
  for each row execute function public.set_updated_at();

drop trigger if exists trg_tracer_campaigns_entity on public.tracer_campaigns;
create trigger trg_tracer_campaigns_entity
  before insert on public.tracer_campaigns
  for each row execute function public.set_entity_default();

alter table public.tracer_campaigns enable row level security;

drop policy if exists "tracer_campaigns_select" on public.tracer_campaigns;
drop policy if exists "tracer_campaigns_insert" on public.tracer_campaigns;
drop policy if exists "tracer_campaigns_update" on public.tracer_campaigns;
drop policy if exists "tracer_campaigns_delete" on public.tracer_campaigns;
drop policy if exists entity_scope on public.tracer_campaigns;

create policy "tracer_campaigns_select" on public.tracer_campaigns
  for select to authenticated using (public.is_staff());
create policy "tracer_campaigns_insert" on public.tracer_campaigns
  for insert to authenticated with check (public.is_staff_writer());
create policy "tracer_campaigns_update" on public.tracer_campaigns
  for update to authenticated
  using (public.is_staff_writer()) with check (public.is_staff_writer());
create policy "tracer_campaigns_delete" on public.tracer_campaigns
  for delete to authenticated using (public.is_staff_deleter());
create policy entity_scope on public.tracer_campaigns
  as restrictive for all to authenticated
  using (entity_id = public.current_entity_id())
  with check (entity_id = public.current_entity_id());

-- ------------------------------------------------------------
-- 3. Isian alumni
-- ------------------------------------------------------------
create table if not exists public.tracer_responses (
  id            uuid primary key default gen_random_uuid(),
  campaign_id   uuid not null references public.tracer_campaigns (id) on delete cascade,
  student_id    uuid not null references public.students (id) on delete cascade,
  answers       jsonb not null default '{}'::jsonb,
  submitted_at  timestamptz,
  entity_id     uuid references public.entities (id),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint tracer_responses_unique unique (campaign_id, student_id)
);

create index if not exists tracer_responses_campaign_idx
  on public.tracer_responses (campaign_id);
create index if not exists tracer_responses_entity_idx
  on public.tracer_responses (entity_id);

drop trigger if exists trg_tracer_responses_updated_at on public.tracer_responses;
create trigger trg_tracer_responses_updated_at
  before update on public.tracer_responses
  for each row execute function public.set_updated_at();

drop trigger if exists trg_tracer_responses_entity on public.tracer_responses;
create trigger trg_tracer_responses_entity
  before insert on public.tracer_responses
  for each row execute function public.set_entity_default();

alter table public.tracer_responses enable row level security;
-- Isian hanya lewat RPC security definer; staf hanya membaca.

drop policy if exists "tracer_responses_select" on public.tracer_responses;
drop policy if exists entity_scope on public.tracer_responses;

create policy "tracer_responses_select" on public.tracer_responses
  for select to authenticated using (public.is_staff());
create policy entity_scope on public.tracer_responses
  as restrictive for all to authenticated
  using (entity_id = public.current_entity_id())
  with check (entity_id = public.current_entity_id());

-- ------------------------------------------------------------
-- 4. RPC publik
-- ------------------------------------------------------------
create or replace function public._tracer_check_token(p_token text)
returns public.tracer_campaigns
language plpgsql
stable
security definer
set search_path = public, extensions
as $$
declare
  v_campaign public.tracer_campaigns;
  v_norm     text;
begin
  v_norm := upper(regexp_replace(btrim(coalesce(p_token, '')), '[^A-Za-z0-9]', '', 'g'));
  if length(v_norm) < 16 then
    raise exception 'Token tracer tidak valid';
  end if;

  select * into v_campaign
  from public.tracer_campaigns c
  where c.token_hash = encode(digest(v_norm, 'sha256'), 'hex')
    and c.is_published
    and c.deleted_at is null
    and (c.token_expires_at is null or c.token_expires_at >= now())
  limit 1;

  if not found then
    raise exception 'Token tracer tidak valid atau sudah kedaluwarsa';
  end if;

  return v_campaign;
end;
$$;

revoke execute on function public._tracer_check_token(text) from public, anon, authenticated;

create or replace function public.tracer_start(
  p_token text,
  p_student_code text
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_campaign public.tracer_campaigns;
  v_student  public.students;
  v_response public.tracer_responses;
begin
  v_campaign := public._tracer_check_token(p_token);

  select * into v_student
  from public.students s
  where s.deleted_at is null
    and s.status = 'graduated'
    and (
      upper(btrim(s.registration_code)) = upper(btrim(p_student_code))
      or s.nis = btrim(p_student_code)
      or s.nisn = btrim(p_student_code)
    )
    and (
      v_campaign.entity_id is null
      or s.entity_id is null
      or s.entity_id = v_campaign.entity_id
    )
  limit 1;

  if not found then
    raise exception 'Alumni tidak ditemukan. Periksa kembali kode registrasi, NIS, atau NISN.';
  end if;

  -- Angkatan harus cocok: mencegah alumni 2020 mengisi angket angkatan 2024.
  if v_student.graduation_year is not null
     and v_student.graduation_year <> v_campaign.graduation_year then
    raise exception 'Angket ini untuk angkatan %, sedangkan Anda lulus tahun %.',
      v_campaign.graduation_year, v_student.graduation_year;
  end if;

  select * into v_response
  from public.tracer_responses r
  where r.campaign_id = v_campaign.id and r.student_id = v_student.id;

  if found and v_response.submitted_at is not null then
    return jsonb_build_object('status', 'submitted', 'student_name', v_student.name);
  end if;

  if not found then
    -- entity_id diambil dari kampanye, bukan set_entity_default(): pemanggil
    -- anon akan jatuh ke entity pertama yang aktif, yang belum tentu unit
    -- tempat alumni ini terdaftar.
    --
    -- `on conflict` bukan hiasan: dua tab yang dibuka bersamaan bisa lolos
    -- pengecekan di atas sekaligus. Update tanpa perubahan hanya untuk
    -- mengembalikan baris yang sudah ada.
    insert into public.tracer_responses as r (campaign_id, student_id, entity_id)
    values (v_campaign.id, v_student.id, coalesce(v_campaign.entity_id, v_student.entity_id))
    on conflict (campaign_id, student_id) do update
      set entity_id = coalesce(r.entity_id, excluded.entity_id)
    returning * into v_response;
  end if;

  -- Baris bisa sudah terkirim karena balapan dua tab. Periksa lagi setelah
  -- upsert supaya tidak menawarkan form isian kepada yang sudah selesai.
  if v_response.submitted_at is not null then
    return jsonb_build_object('status', 'submitted', 'student_name', v_student.name);
  end if;

  return jsonb_build_object(
    'status', 'in_progress',
    'student_name', v_student.name,
    'campaign_title', v_campaign.title,
    'graduation_year', v_campaign.graduation_year,
    'answers', v_response.answers,
    'questions', v_campaign.questions
  );
end;
$$;

revoke execute on function public.tracer_start(text, text) from public, anon, authenticated;
grant execute on function public.tracer_start(text, text) to anon, authenticated;

create or replace function public.tracer_submit(
  p_token text,
  p_student_code text,
  p_answers jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_campaign public.tracer_campaigns;
  v_student  public.students;
  v_status   text := nullif(btrim(coalesce(p_answers ->> 'current_status', '')), '');
  v_year_raw text := btrim(coalesce(p_answers ->> 'graduation_year', ''));
  v_year     integer;
begin
  -- Endpoint ini publik: jangan pernah cast langsung dari input. Teks
  -- non-numerik akan melempar galat Postgres mentah ke halaman alumni.
  v_year := case when v_year_raw ~ '^[0-9]{4}$' then v_year_raw::integer end;

  v_campaign := public._tracer_check_token(p_token);

  select * into v_student
  from public.students s
  where s.deleted_at is null
    and s.status = 'graduated'
    and (
      upper(btrim(s.registration_code)) = upper(btrim(p_student_code))
      or s.nis = btrim(p_student_code)
      or s.nisn = btrim(p_student_code)
    )
    and (
      v_campaign.entity_id is null
      or s.entity_id is null
      or s.entity_id = v_campaign.entity_id
    )
  limit 1;

  if not found then
    raise exception 'Alumni tidak ditemukan';
  end if;

  -- Nilai dari klien tidak dipercaya: status di luar daftar akan menabrak
  -- check constraint dengan pesan Postgres mentah, jadi validasi di sini.
  if v_status is not null
     and v_status not in ('studying', 'working', 'entrepreneur', 'job_seeking', 'unknown') then
    raise exception 'Status alumni tidak dikenal: %', v_status;
  end if;

  update public.tracer_responses
  set answers = coalesce(p_answers, '{}'::jsonb),
      submitted_at = now(),
      entity_id = coalesce(entity_id, v_campaign.entity_id, v_student.entity_id)
  where campaign_id = v_campaign.id and student_id = v_student.id;

  if not found then
    raise exception 'Angket belum dimulai untuk alumni ini';
  end if;

  -- Pemetaan ke profil alumni dilakukan di sini, bukan di klien, supaya satu
  -- sumber kebenaran. Field kosong tidak menimpa data yang sudah ada.
  insert into public.alumni_profiles (
    student_id, graduation_year, current_status, institution, program,
    city, phone, email, note, entity_id, verified_at
  )
  values (
    v_student.id,
    coalesce(v_year, v_campaign.graduation_year),
    coalesce(v_status, 'unknown'),
    nullif(p_answers ->> 'institution', ''),
    nullif(p_answers ->> 'program', ''),
    nullif(p_answers ->> 'city', ''),
    nullif(p_answers ->> 'phone', ''),
    nullif(p_answers ->> 'email', ''),
    nullif(p_answers ->> 'note', ''),
    coalesce(v_campaign.entity_id, v_student.entity_id),
    now()
  )
  on conflict (student_id) do update set
    graduation_year = coalesce(excluded.graduation_year, public.alumni_profiles.graduation_year),
    current_status  = case
                        when excluded.current_status = 'unknown'
                          then public.alumni_profiles.current_status
                        else excluded.current_status
                      end,
    institution = coalesce(excluded.institution, public.alumni_profiles.institution),
    program     = coalesce(excluded.program, public.alumni_profiles.program),
    city        = coalesce(excluded.city, public.alumni_profiles.city),
    phone       = coalesce(excluded.phone, public.alumni_profiles.phone),
    email       = coalesce(excluded.email, public.alumni_profiles.email),
    note        = coalesce(excluded.note, public.alumni_profiles.note),
    entity_id   = coalesce(public.alumni_profiles.entity_id, excluded.entity_id),
    -- Alumni yang mengisi ulang harus muncul lagi walau profilnya pernah diarsipkan.
    deleted_at  = null,
    verified_at = now(),
    updated_at  = now();

  return jsonb_build_object('ok', true);
end;
$$;

revoke execute on function public.tracer_submit(text, text, jsonb) from public, anon, authenticated;
grant execute on function public.tracer_submit(text, text, jsonb) to anon, authenticated;

-- ------------------------------------------------------------
-- 5. Rekap per angkatan untuk staf
-- ------------------------------------------------------------
create or replace function public.tracer_summary()
returns table (
  graduation_year   integer,
  total_alumni      bigint,
  total_submitted   bigint,
  studying          bigint,
  working           bigint,
  entrepreneur      bigint,
  job_seeking       bigint,
  -- Sengaja `unknown_count`, bukan `unknown`: `unknown` adalah nama tipe
  -- bawaan Postgres dan berisiko dibaca parser sebagai tipe, bukan kolom.
  unknown_count     bigint
)
language sql
stable
security definer
set search_path = public
as $$
  select
    s.graduation_year,
    count(*) as total_alumni,
    count(*) filter (where exists (
      select 1 from public.tracer_responses r
       where r.student_id = s.id and r.submitted_at is not null
    )) as total_submitted,
    count(*) filter (where p.current_status = 'studying') as studying,
    count(*) filter (where p.current_status = 'working') as working,
    count(*) filter (where p.current_status = 'entrepreneur') as entrepreneur,
    count(*) filter (where p.current_status = 'job_seeking') as job_seeking,
    count(*) filter (where p.current_status is null or p.current_status = 'unknown') as unknown_count
  from public.students s
  left join public.alumni_profiles p
    on p.student_id = s.id and p.deleted_at is null
  where s.deleted_at is null
    and s.status = 'graduated'
    and public.is_staff()
    and (s.entity_id is null or s.entity_id = public.current_entity_id())
  group by s.graduation_year
  order by s.graduation_year desc nulls last;
$$;

revoke execute on function public.tracer_summary() from public, anon;
grant execute on function public.tracer_summary() to authenticated;
