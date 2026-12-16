-- ============================================================
-- 0170: Tracer per jenjang + status "Lanjut sekolah"
--
-- Latar: satu lembaga bisa punya alumni SMP dan SMA pada tahun lulus yang
-- sama. Versi sebelumnya hanya punya satu dimensi angkatan, sehingga:
--   * kampanye 2026 dipakai bersama SMP dan SMA;
--   * alumni SMP tidak punya status yang cocok ("Kuliah" bukan kegiatan
--     mereka setelah lulus);
--   * rekap hanya per angkatan, tidak bisa dipisah jenjang.
--
-- Perubahan:
--   1. tracer_campaigns.level (nullable untuk kampanye lama).
--   2. alumni_profiles.current_status menerima 'schooling'.
--   3. RPC tracer_start/tracer_submit memeriksa level kampanye vs level
--      kelas terakhir alumni.
--   4. tracer_summary mengembalikan level dan jumlah schooling per jenjang.
--
-- Kampanye lama dibiarkan level = NULL agar token yang sudah beredar tetap
-- berlaku untuk kedua jenjang sampai diganti.
-- ============================================================

begin;

-- ------------------------------------------------------------
-- 1. Helper level kelas
-- ------------------------------------------------------------
create or replace function public.class_level(p_class_id uuid)
returns text
language sql
stable
set search_path = public
as $$
  select case
    when lower(btrim(coalesce(c.grade, ''))) in ('7', '8', '9', 'vii', 'viii', 'ix') then 'SMP'
    when lower(btrim(coalesce(c.grade, ''))) in ('10', '11', '12', 'x', 'xi', 'xii') then 'SMA'
    when lower(btrim(coalesce(c.grade, ''))) ~ '^(10|11|12)([^0-9]|$)' then 'SMA'
    when lower(btrim(coalesce(c.grade, ''))) ~ '^(7|8|9)([^0-9]|$)' then 'SMP'
    when lower(coalesce(c.name, '')) ~ '(^|[^a-z])(sma|aliyah|ulya)([^a-z]|$)' then 'SMA'
    when lower(coalesce(c.name, '')) ~ '(^|[^a-z])(smp|mts|tsanawiyah)([^a-z]|$)' then 'SMP'
    when lower(coalesce(c.name, '')) ~ '^\s*(10|11|12)([^0-9]|$)' then 'SMA'
    when lower(coalesce(c.name, '')) ~ '^\s*(7|8|9)([^0-9]|$)' then 'SMP'
    else null
  end
  from public.classes c
  where c.id = p_class_id;
$$;

revoke execute on function public.class_level(uuid) from public, anon, authenticated;

-- ------------------------------------------------------------
-- 2. Jenjang kampanye
-- ------------------------------------------------------------
alter table public.tracer_campaigns
  add column if not exists level text;

alter table public.tracer_campaigns
  drop constraint if exists tracer_campaigns_level_check;
alter table public.tracer_campaigns
  add constraint tracer_campaigns_level_check
  check (level is null or level in ('SMP', 'SMA'));

-- Satu kampanye aktif per angkatan + jenjang + entity. Baris lama ber-level
-- NULL dianggap satu kelompok "ALL" sehingga tetap unik seperti sebelumnya.
drop index if exists public.tracer_campaigns_year_entity_unique;
create unique index if not exists tracer_campaigns_year_level_entity_unique
  on public.tracer_campaigns (
    graduation_year,
    coalesce(level, 'ALL'),
    coalesce(entity_id, '00000000-0000-0000-0000-000000000000'::uuid)
  )
  where deleted_at is null;

-- ------------------------------------------------------------
-- 3. Status kegiatan "Lanjut sekolah"
-- ------------------------------------------------------------
alter table public.alumni_profiles
  drop constraint if exists alumni_profiles_current_status_check;
alter table public.alumni_profiles
  add constraint alumni_profiles_current_status_check
  check (current_status in ('studying', 'schooling', 'working', 'entrepreneur', 'job_seeking', 'unknown'));

-- ------------------------------------------------------------
-- 4. RPC mulai isian: periksa jenjang
-- ------------------------------------------------------------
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
  v_level    text;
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

  if v_student.graduation_year is not null
     and v_student.graduation_year <> v_campaign.graduation_year then
    raise exception 'Angket ini untuk angkatan %, sedangkan Anda lulus tahun %.',
      v_campaign.graduation_year, v_student.graduation_year;
  end if;

  v_level := public.class_level(coalesce(v_student.last_class_id, v_student.class_id));
  if v_campaign.level is not null
     and v_level is not null
     and v_level <> v_campaign.level then
    raise exception 'Angket ini untuk alumni % angkatan %, sedangkan data Anda tercatat sebagai alumni %.',
      v_campaign.level, v_campaign.graduation_year, v_level;
  end if;

  select * into v_response
  from public.tracer_responses r
  where r.campaign_id = v_campaign.id and r.student_id = v_student.id;

  if found and v_response.submitted_at is not null then
    return jsonb_build_object('status', 'submitted', 'student_name', v_student.name);
  end if;

  if not found then
    insert into public.tracer_responses as r (campaign_id, student_id, entity_id)
    values (v_campaign.id, v_student.id, coalesce(v_campaign.entity_id, v_student.entity_id))
    on conflict (campaign_id, student_id) do update
      set entity_id = coalesce(r.entity_id, excluded.entity_id)
    returning * into v_response;
  end if;

  if v_response.submitted_at is not null then
    return jsonb_build_object('status', 'submitted', 'student_name', v_student.name);
  end if;

  return jsonb_build_object(
    'status', 'in_progress',
    'student_name', v_student.name,
    'campaign_title', v_campaign.title,
    'graduation_year', v_campaign.graduation_year,
    'level', v_campaign.level,
    'answers', v_response.answers,
    'questions', v_campaign.questions
  );
end;
$$;

revoke execute on function public.tracer_start(text, text) from public, anon, authenticated;
grant execute on function public.tracer_start(text, text) to anon, authenticated;

-- ------------------------------------------------------------
-- 5. RPC kirim isian: level dan status baru
-- ------------------------------------------------------------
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
  v_level    text;
begin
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

  v_level := public.class_level(coalesce(v_student.last_class_id, v_student.class_id));
  if v_campaign.level is not null
     and v_level is not null
     and v_level <> v_campaign.level then
    raise exception 'Angket ini untuk alumni % angkatan %, sedangkan data Anda tercatat sebagai alumni %.',
      v_campaign.level, v_campaign.graduation_year, v_level;
  end if;

  if v_status is not null
     and v_status not in ('studying', 'schooling', 'working', 'entrepreneur', 'job_seeking', 'unknown') then
    raise exception 'Status alumni tidak dikenal: %', v_status;
  end if;

  if v_status = 'schooling' and v_level = 'SMA' then
    raise exception 'Status lanjut sekolah hanya untuk alumni SMP';
  end if;

  update public.tracer_responses
  set answers = coalesce(p_answers, '{}'::jsonb),
      submitted_at = now(),
      entity_id = coalesce(entity_id, v_campaign.entity_id, v_student.entity_id)
  where campaign_id = v_campaign.id and student_id = v_student.id;

  if not found then
    raise exception 'Angket belum dimulai untuk alumni ini';
  end if;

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
    deleted_at  = null,
    verified_at = now(),
    updated_at  = now();

  return jsonb_build_object('ok', true);
end;
$$;

revoke execute on function public.tracer_submit(text, text, jsonb) from public, anon, authenticated;
grant execute on function public.tracer_submit(text, text, jsonb) to anon, authenticated;

-- ------------------------------------------------------------
-- 6. Rekap per angkatan + jenjang
-- ------------------------------------------------------------
drop function if exists public.tracer_summary();

create function public.tracer_summary()
returns table (
  graduation_year integer,
  level           text,
  total_alumni    bigint,
  total_submitted bigint,
  studying        bigint,
  schooling       bigint,
  working         bigint,
  entrepreneur    bigint,
  job_seeking     bigint,
  unknown_count   bigint
)
language sql
stable
security definer
set search_path = public
as $$
  select
    s.graduation_year,
    public.class_level(coalesce(s.last_class_id, s.class_id)) as level,
    count(*) as total_alumni,
    count(*) filter (
      where p.current_status is not null and p.current_status <> 'unknown'
    ) as total_submitted,
    count(*) filter (where p.current_status = 'studying') as studying,
    count(*) filter (where p.current_status = 'schooling') as schooling,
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
  group by
    s.graduation_year,
    public.class_level(coalesce(s.last_class_id, s.class_id))
  order by
    s.graduation_year desc nulls last,
    public.class_level(coalesce(s.last_class_id, s.class_id)) asc nulls last;
$$;

revoke execute on function public.tracer_summary() from public, anon;
grant execute on function public.tracer_summary() to authenticated;

notify pgrst, 'reload schema';

commit;
