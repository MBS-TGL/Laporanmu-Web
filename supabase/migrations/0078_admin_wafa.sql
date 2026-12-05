-- ------------------------------------------------------------
-- 0078: Daftarkan wafa_progress ke RPC admin
--
-- Migrasi 0077 menambah tabel riwayat ujian Wafa, tetapi tabel itu tidak
-- masuk registry admin. Akibatnya baris yang dihapus lewat tab Wafa tidak
-- pernah muncul di Tempat Sampah dan DatabasePage melaporkan 0 baris.
--
-- Isi:
--   1. admin_table_stats(): tambah (wafa_progress, true). Daftar tabel di
--      fungsi ini hardcoded (0062), berbeda dengan admin_trash_items yang
--      generik. Jadi tabel baru wajib ditambahkan di sini, tidak cukup
--      hanya di TABLE_CONFIG.
--   2. admin_trash_items(): cabang elsif yang meng-inject students(name)
--      supaya judul sampah bisa berbentuk "Budi · Wafa 5 · 12 Nov 2026".
--
-- Kedua fungsi disalin utuh dari 0062 lalu disisipi satu baris/satu cabang.
-- create or replace tidak menyentuh ACL, jadi revoke/grant 0066 tetap
-- berlaku; baris grant di bawah hanya ulangan yang idempoten.
-- ------------------------------------------------------------
create or replace function public.admin_table_stats()
returns table ("key" text, total bigint, active bigint, latest_created_at timestamptz)
language plpgsql
stable
security invoker
set search_path = public
as $$
declare
  t        record;
  v_total  bigint;
  v_active bigint;
  v_latest timestamptz;
begin
  for t in
    select * from (values
      ('students', true),
      ('teachers', true),
      ('classes', true),
      ('dorms', true),
      ('academic_years', true),
      ('point_rules', false),
      ('reports', false),
      ('gate_logs', false),
      ('student_attendance', false),
      ('announcements', false),
      ('profiles', false),
      ('audit_logs', false),
      ('subjects', true),
      ('schedules', true),
      ('tahfidz_records', true),
      ('wafa_progress', true),
      ('halaqah_groups', true),
      ('extracurriculars', true),
      ('books', true),
      ('book_loans', false),
      ('savings_accounts', true),
      ('savings_transactions', false),
      ('inventory_items', true),
      ('leave_permits', false),
      ('health_logs', false),
      ('counseling_logs', false),
      ('suspensions', false),
      ('subject_attendance', false),
      ('instruments', true),
      ('instrument_responses', false),
      ('api_keys', false),
      ('api_request_log', false),
      ('entities', true),
      ('portal_sessions', false),
      ('portal_login_attempts', false),
      ('push_subscriptions', false),
      ('worship_items', true),
      ('worship_mastery', false),
      ('worship_scores', false),
      ('curriculum_cps', true),
      ('curriculum_tps', true),
      ('cocurricular_dims', true),
      ('graduation_checks', false)
    ) as cfg(key, soft_delete)
  loop
    begin
      if t.soft_delete then
        execute format(
          'select count(*), count(*) filter (where deleted_at is null), max(created_at) from public.%I',
          t.key
        ) into v_total, v_active, v_latest;
      else
        execute format(
          'select count(*), null::bigint, max(created_at) from public.%I',
          t.key
        ) into v_total, v_active, v_latest;
      end if;
      "key" := t.key;
      total := v_total;
      active := v_active;
      latest_created_at := v_latest;
      return next;
    exception when undefined_table or undefined_column then
      continue; -- tabel belum ada di deployment ini → dilewati
    end;
  end loop;
end;
$$;

create or replace function public.admin_trash_items(p_tables text[])
returns table (table_name text, id uuid, deleted_at timestamptz, payload jsonb)
language plpgsql
stable
security invoker
set search_path = public
as $$
declare
  t text;
begin
  for t in select unnest(p_tables)
  loop
    begin
      if t = 'schedules' then
        return query execute format($f$
          select 'schedules'::text, x.id, x.deleted_at,
            to_jsonb(x) || jsonb_build_object(
              'classes', jsonb_build_object('name', c.name),
              'subjects', jsonb_build_object('name', s.name))
          from public.schedules x
          left join public.classes c on c.id = x.class_id
          left join public.subjects s on s.id = x.subject_id
          where x.deleted_at is not null
          order by x.deleted_at desc limit 200 $f$);
      elsif t = 'tahfidz_records' then
        return query execute format($f$
          select 'tahfidz_records'::text, x.id, x.deleted_at,
            to_jsonb(x) || jsonb_build_object(
              'students', jsonb_build_object('name', st.name))
          from public.tahfidz_records x
          left join public.students st on st.id = x.student_id
          where x.deleted_at is not null
          order by x.deleted_at desc limit 200 $f$);
      elsif t = 'savings_accounts' then
        return query execute format($f$
          select 'savings_accounts'::text, x.id, x.deleted_at,
            to_jsonb(x) || jsonb_build_object(
              'students', jsonb_build_object('name', st.name))
          from public.savings_accounts x
          left join public.students st on st.id = x.student_id
          where x.deleted_at is not null
          order by x.deleted_at desc limit 200 $f$);
      elsif t = 'wafa_progress' then
        return query execute format($f$
          select 'wafa_progress'::text, x.id, x.deleted_at,
            to_jsonb(x) || jsonb_build_object(
              'students', jsonb_build_object('name', st.name))
          from public.wafa_progress x
          left join public.students st on st.id = x.student_id
          where x.deleted_at is not null
          order by x.deleted_at desc limit 200 $f$);
      else
        return query execute format(
          'select %L::text, x.id, x.deleted_at, to_jsonb(x)
             from public.%I x
            where x.deleted_at is not null
            order by x.deleted_at desc limit 200',
          t, t);
      end if;
    exception when undefined_table or undefined_column then
      continue; -- tabel/kolom belum ada → dilewati
    end;
  end loop;
end;
$$;

-- Jaring pengaman idempoten (identik dengan 0066 bagian 4)
revoke execute on function public.admin_table_stats() from public, anon;
grant execute on function public.admin_table_stats() to authenticated;

revoke execute on function public.admin_trash_items(text[]) from public, anon;
grant execute on function public.admin_trash_items(text[]) to authenticated;
