-- ============================================================
-- 0076: PIN di-hash + rate limit per IP
--
-- 1. student_pins.pin (plaintext) diganti student_pins.pin_hash.
--    PIN lama di-backfill dengan bcrypt, jadi PIN wali tetap sama.
-- 2. generate_student_pins / reset_student_pin mengembalikan PIN baru
--    sekali (plaintext) untuk ditampilkan staf, tetapi hanya menyimpan hash.
--    Setelah ini PIN tidak bisa dibaca ulang dari database.
-- 3. check_student dan portal_login membandingkan hash, bukan teks.
-- 4. login_ip_attempts membatasi percobaan per IP (30 per 10-15 menit),
--    di samping batas per kode yang sudah ada.
--
-- Catatan biaya bcrypt: cost 6 dipilih karena PIN 6 digit hanya punya
-- 1 juta kemungkinan, sementara generate massal bisa ratusan PIN sekali
-- jalan. Hash tetap melindungi dump database, tanpa membuat RPC timeout.
--
-- Penerapan: dashboard SQL Editor, jalankan seluruh file sekaligus.
-- ============================================================

create extension if not exists pgcrypto;

-- ------------------------------------------------------------
-- Helper hash PIN (schema pgcrypto bisa di public atau extensions)
-- ------------------------------------------------------------
create or replace function public.pin_hash_of(p_pin text)
returns text
language sql
volatile
security definer
set search_path = public, extensions
as $$
  select crypt(p_pin, gen_salt('bf', 6))
$$;

create or replace function public.pin_matches(p_pin text, p_hash text)
returns boolean
language sql
immutable
security definer
set search_path = public, extensions
as $$
  select p_hash is not null and crypt(p_pin, p_hash) = p_hash
$$;

revoke execute on function public.pin_hash_of(text) from public, anon, authenticated;
revoke execute on function public.pin_matches(text, text) from public, anon, authenticated;

-- ------------------------------------------------------------
-- Migrasi kolom pin -> pin_hash
-- ------------------------------------------------------------
alter table public.student_pins add column if not exists pin_hash text;

update public.student_pins
   set pin_hash = public.pin_hash_of(pin)
 where pin_hash is null and pin is not null;

delete from public.student_pins where pin_hash is null;
alter table public.student_pins alter column pin_hash set not null;

-- ------------------------------------------------------------
-- Rate limit per IP
-- ------------------------------------------------------------
create table if not exists public.login_ip_attempts (
  ip text not null,
  attempted_at timestamptz not null default now()
);

create index if not exists login_ip_attempts_idx
  on public.login_ip_attempts (ip, attempted_at);

alter table public.login_ip_attempts enable row level security;

create or replace function public._request_ip()
returns text
language sql
stable
as $$
  select coalesce(
    nullif(trim(split_part(
      coalesce(current_setting('request.headers', true)::jsonb ->> 'x-forwarded-for', ''),
      ',', 1
    )), ''),
    ''
  )
$$;

revoke execute on function public._request_ip() from public, anon, authenticated;

create or replace function public._guardian_log_failure(p_code text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_ip text;
begin
  delete from public.guardian_login_attempts
    where attempted_at < now() - interval '1 day';
  delete from public.login_ip_attempts
    where attempted_at < now() - interval '1 day';

  insert into public.guardian_login_attempts (code_prefix)
    values (upper(trim(coalesce(p_code, ''))));

  v_ip := public._request_ip();
  if v_ip <> '' then
    insert into public.login_ip_attempts (ip) values (v_ip);
  end if;
end;
$$;

revoke execute on function public._guardian_log_failure(text) from public, anon, authenticated;

-- ------------------------------------------------------------
-- Generate & reset PIN: simpan hash, kembalikan plaintext sekali
-- ------------------------------------------------------------
create or replace function public.generate_student_pins(p_ids uuid[])
returns table (student_id uuid, new_pin text)
language plpgsql
security definer
set search_path = public
as $$
#variable_conflict use_column
declare
  v_id uuid;
  v_pin text;
begin
  if not public.has_any_role(array['developer', 'admin', 'manager']::public.app_role[]) then
    raise exception 'Hanya developer, admin, atau manager yang dapat membuat PIN siswa';
  end if;

  if p_ids is null or array_length(p_ids, 1) = 0 then
    raise exception 'Pilih minimal satu siswa';
  end if;

  for v_id in select unnest(p_ids) loop
    if not exists (
      select 1 from public.students
      where id = v_id and deleted_at is null
    ) then
      continue;
    end if;

    loop
      v_pin := lpad((floor(random() * 1000000))::integer::text, 6, '0');
      exit when not public.is_weak_pin(v_pin);
    end loop;

    update public.student_pins sp
       set pin_hash = public.pin_hash_of(v_pin), updated_at = now()
     where sp.student_id = v_id;

    if not found then
      insert into public.student_pins (student_id, pin_hash, updated_at)
      values (v_id, public.pin_hash_of(v_pin), now());
    end if;

    student_id := v_id;
    new_pin := v_pin;
    return next;
  end loop;
end;
$$;

revoke execute on function public.generate_student_pins(uuid[]) from public, anon;
grant execute on function public.generate_student_pins(uuid[]) to authenticated;

create or replace function public.reset_student_pin(p_student_id uuid)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_pin text;
begin
  if not public.has_any_role(array['developer', 'admin', 'manager']::public.app_role[]) then
    raise exception 'Hanya developer, admin, atau manager yang dapat mengatur ulang PIN';
  end if;

  if not exists (
    select 1 from public.students where id = p_student_id and deleted_at is null
  ) then
    raise exception 'Santri tidak ditemukan';
  end if;

  loop
    v_pin := lpad((floor(random() * 1000000))::integer::text, 6, '0');
    exit when not public.is_weak_pin(v_pin);
  end loop;

  insert into public.student_pins (student_id, pin_hash, updated_at)
  values (p_student_id, public.pin_hash_of(v_pin), now())
  on conflict (student_id)
  do update set pin_hash = excluded.pin_hash, updated_at = now();

  return v_pin;
end;
$$;

revoke execute on function public.reset_student_pin(uuid) from public, anon;
grant execute on function public.reset_student_pin(uuid) to authenticated;

-- ------------------------------------------------------------
-- check_student: hash + batas per kode dan per IP
-- ------------------------------------------------------------
create or replace function public.check_student(p_code text, p_pin text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_student record;
  v_result jsonb;
  v_prefix text;
  v_failures integer;
  v_ip text;
  v_ip_failures integer;
  v_ay uuid;
begin
  if p_code is null or p_pin is null or length(trim(p_code)) = 0 or length(trim(p_pin)) = 0 then
    return jsonb_build_object('error', 'Kode registrasi dan PIN wajib diisi');
  end if;

  v_prefix := upper(trim(p_code));

  select count(*) into v_failures
  from public.guardian_login_attempts
  where code_prefix = v_prefix
    and attempted_at > now() - interval '10 minutes';

  if v_failures >= 10 then
    return jsonb_build_object(
      'error', 'Terlalu banyak percobaan. Coba lagi dalam 10 menit.'
    );
  end if;

  v_ip := public._request_ip();
  if v_ip <> '' then
    select count(*) into v_ip_failures
    from public.login_ip_attempts
    where ip = v_ip
      and attempted_at > now() - interval '10 minutes';

    if v_ip_failures >= 30 then
      return jsonb_build_object(
        'error', 'Terlalu banyak percobaan dari jaringan ini. Coba lagi dalam 10 menit.'
      );
    end if;
  end if;

  select s.id, s.name, s.registration_code, s.nisn, s.gender, s.status,
         s.total_points, s.photo_url,
         c.name as class_name,
         d.name as dorm_name
  into v_student
  from public.students s
  left join public.classes c on c.id = s.class_id
  left join public.dorms d on d.id = s.dorm_id
  where upper(trim(s.registration_code)) = v_prefix
    and exists (
      select 1 from public.student_pins sp
      where sp.student_id = s.id
        and public.pin_matches(trim(p_pin), sp.pin_hash)
    )
    and s.deleted_at is null
  limit 1;

  if not found then
    perform public._guardian_log_failure(p_code);
    return jsonb_build_object('error', 'Kode registrasi atau PIN salah');
  end if;

  delete from public.guardian_login_attempts where code_prefix = v_prefix;

  select id into v_ay from public.academic_years
  where is_active and deleted_at is null
  order by start_date desc nulls last limit 1;

  select jsonb_build_object(
    'student', to_jsonb(v_student),
    'reports', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', r.id, 'points', r.points, 'notes', r.notes,
        'reported_at', r.reported_at, 'rule_name', pr.name
      ) order by r.reported_at desc), '[]'::jsonb)
      from public.reports r
      left join public.point_rules pr on pr.id = r.rule_id
      where r.student_id = v_student.id
    ),
    'report_cards', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'month', m.month, 'year', m.year,
        'character_score', m.character_score, 'worship_score', m.worship_score,
        'cleanliness_score', m.cleanliness_score, 'quran_score', m.quran_score,
        'language_score', m.language_score, 'notes', m.notes
      ) order by m.year desc, m.month desc), '[]'::jsonb)
      from public.student_monthly_reports m
      where m.student_id = v_student.id
    ),
    'semester_reports', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'semester', sr.semester,
        'academic_year', ay.name,
        'scores', sr.scores,
        'subject_names', coalesce((
          select jsonb_object_agg(sub.id, sub.name)
          from public.subjects sub
          where sub.deleted_at is null
            and sub.id::text in (
              select jsonb_object_keys(sr.scores)
            )
        ), '{}'::jsonb),
        'extras', sr.extras
      ) order by ay.name desc, sr.semester desc), '[]'::jsonb)
      from public.student_semester_reports sr
      join public.academic_years ay on ay.id = sr.academic_year_id
      where sr.student_id = v_student.id
        and sr.report_type = 'general'
    ),
    'attendance', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'year', a.year, 'month', a.month,
        'hadir', (select count(*) from jsonb_object_keys(a.days) k where a.days ->> k = 'H'),
        'sakit', (select count(*) from jsonb_object_keys(a.days) k where a.days ->> k = 'S'),
        'izin', (select count(*) from jsonb_object_keys(a.days) k where a.days ->> k = 'I'),
        'alpa', (select count(*) from jsonb_object_keys(a.days) k where a.days ->> k = 'A'),
        'pulang', (select count(*) from jsonb_object_keys(a.days) k where a.days ->> k = 'P')
      ) order by a.year desc, a.month desc), '[]'::jsonb)
      from (
        select * from public.student_attendance sa
        where sa.student_id = v_student.id
        order by sa.year desc, sa.month desc
        limit 3
      ) a
    ),
    'suspensions', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', sp.id, 'level', sp.level,
        'start_date', sp.start_date, 'end_date', sp.end_date,
        'status', sp.status
      ) order by sp.start_date desc), '[]'::jsonb)
      from public.suspensions sp
      where sp.student_id = v_student.id
    ),
    'savings', (
      select jsonb_build_object(
        'balance', sa.balance,
        'status', sa.status,
        'opened_at', sa.opened_at,
        'transactions', coalesce((
          select jsonb_agg(jsonb_build_object(
            'id', t.id, 'kind', t.kind, 'amount', t.amount,
            'balance_after', t.balance_after, 'note', t.note,
            'occurred_at', t.occurred_at
          ) order by t.occurred_at desc, t.created_at desc)
          from (
            select st.id, st.kind, st.amount, st.balance_after,
                   st.note, st.occurred_at, st.created_at
            from public.savings_transactions st
            where st.account_id = sa.id
            order by st.occurred_at desc, st.created_at desc
            limit 30
          ) t
        ), '[]'::jsonb)
      )
      from public.savings_accounts sa
      where sa.student_id = v_student.id
        and sa.deleted_at is null
      order by sa.opened_at desc
      limit 1
    ),
    'spp', jsonb_build_object(
      'items', coalesce((
        select jsonb_agg(jsonb_build_object(
          'component', comp.name, 'period', o.period, 'amount', o.amount,
          'paid', coalesce(pay.total, 0), 'due_date', o.due_date
        ) order by o.due_date nulls last, o.created_at)
        from public.spp_obligations o
        join public.spp_components comp on comp.id = o.component_id
        left join (
          select obligation_id, sum(amount) as total
          from public.spp_payments group by obligation_id
        ) pay on pay.obligation_id = o.id
        where o.deleted_at is null and o.student_id = v_student.id
          and (v_ay is null or o.academic_year_id = v_ay)
      ), '[]'::jsonb),
      'total_due', coalesce((
        select sum(o.amount)
        from public.spp_obligations o
        where o.deleted_at is null and o.student_id = v_student.id
          and (v_ay is null or o.academic_year_id = v_ay)
      ), 0),
      'total_paid', coalesce((
        select sum(p.amount)
        from public.spp_payments p
        join public.spp_obligations o on o.id = p.obligation_id
        where o.deleted_at is null and o.student_id = v_student.id
          and (v_ay is null or o.academic_year_id = v_ay)
      ), 0)
    )
  )
  into v_result;

  return v_result;
end;
$$;

revoke execute on function public.check_student(text, text) from public, anon, authenticated;
grant execute on function public.check_student(text, text) to public;

-- ------------------------------------------------------------
-- portal_login: hash + batas per kode dan per IP
-- ------------------------------------------------------------
create or replace function public.portal_login(p_code text, p_pin text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public, extensions
as $$
declare
  v_code text;
  v_pin text;
  v_student record;
  v_raw text;
  v_token text;
  v_expires timestamptz;
  v_flag boolean;
  v_ip text;
  v_ip_failures integer;
begin
  select enabled into v_flag from public.feature_flags where key = 'system.student_portal';
  if coalesce(v_flag, true) = false then
    raise exception 'Portal santri sedang dinonaktifkan. Hubungi staf sekolah.';
  end if;

  v_code := nullif(trim(coalesce(p_code, '')), '');
  v_pin := regexp_replace(coalesce(p_pin, ''), '\D', '', 'g');
  if v_code is null or length(v_pin) < 4 then
    raise exception 'Kode registrasi dan PIN wajib diisi';
  end if;

  delete from public.portal_login_attempts where attempted_at < now() - interval '1 day';
  insert into public.portal_login_attempts (code_prefix) values (lower(left(v_code, 12)));
  if (
    select count(*) from public.portal_login_attempts
    where code_prefix = lower(left(v_code, 12))
      and attempted_at > now() - interval '15 minutes'
  ) > 5 then
    raise exception 'Terlalu banyak percobaan. Tunggu 15 menit lalu coba lagi.';
  end if;

  v_ip := public._request_ip();
  if v_ip <> '' then
    delete from public.login_ip_attempts
      where attempted_at < now() - interval '1 day';
    insert into public.login_ip_attempts (ip) values (v_ip);

    select count(*) into v_ip_failures
    from public.login_ip_attempts
    where ip = v_ip
      and attempted_at > now() - interval '15 minutes';

    if v_ip_failures > 30 then
      raise exception 'Terlalu banyak percobaan dari jaringan ini. Tunggu 15 menit lalu coba lagi.';
    end if;
  end if;

  select s.id, s.name, sp.pin_hash, c.name as class_name
    into v_student
  from public.students s
  left join public.classes c on c.id = s.class_id
  left join public.student_pins sp on sp.student_id = s.id
  where lower(regexp_replace(s.registration_code, '\s', '', 'g')) = lower(regexp_replace(v_code, '\s', '', 'g'))
    and s.deleted_at is null
    and s.status = 'active'
  limit 1;

  if v_student.id is null
     or v_student.pin_hash is null
     or not public.pin_matches(v_pin, v_student.pin_hash) then
    raise exception 'Kode registrasi atau PIN salah';
  end if;

  delete from public.portal_sessions
  where student_id = v_student.id and expires_at < now();

  v_raw := encode(gen_random_bytes(24), 'hex');
  v_token := v_raw;
  v_expires := now() + interval '12 hours';

  insert into public.portal_sessions (student_id, token_hash, token_prefix, expires_at)
  values (v_student.id, encode(digest(v_token, 'sha256'), 'hex'), left(v_token, 8), v_expires);

  return jsonb_build_object(
    'token', v_token,
    'expires_at', v_expires,
    'student', jsonb_build_object('name', v_student.name, 'class_name', v_student.class_name)
  );
end;
$$;

revoke execute on function public.portal_login(text, text) from public;
grant execute on function public.portal_login(text, text) to anon, authenticated;

-- ------------------------------------------------------------
-- Terakhir: hapus kolom plaintext
-- ------------------------------------------------------------
alter table public.student_pins alter column pin drop not null;
alter table public.student_pins drop column if exists pin;
