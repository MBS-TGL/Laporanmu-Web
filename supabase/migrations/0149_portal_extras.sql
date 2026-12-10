-- ============================================================
-- 0149: ringkasan portal wali
--
-- Satu RPC publik (kode registrasi + PIN, rate limit sama dengan
-- check_student) yang mengembalikan:
--   - pengumuman publik yang sudah terbit
--   - tugas kelas yang belum dikumpulkan
--   - tagihan yang belum lunas
--   - izin keluar terakhir
--
-- Tidak menggantikan check_student; halaman /check memanggil keduanya.
-- ============================================================

begin;

create or replace function public.portal_extras(p_code text, p_pin text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_student record;
  v_prefix text;
  v_failures integer;
begin
  if coalesce(trim(p_code), '') = '' or coalesce(trim(p_pin), '') = '' then
    return jsonb_build_object('error', 'Kode registrasi dan PIN wajib diisi');
  end if;

  v_prefix := upper(trim(p_code));

  select count(*) into v_failures
    from public.guardian_login_attempts
   where code_prefix = v_prefix
     and attempted_at > now() - interval '10 minutes';

  if v_failures >= 10 then
    return jsonb_build_object('error', 'Terlalu banyak percobaan. Coba lagi dalam 10 menit.');
  end if;

  select id, name, class_id
    into v_student
    from public.students
   where upper(trim(registration_code)) = v_prefix
     and pin = trim(p_pin)
     and deleted_at is null
   limit 1;

  if not found then
    perform public._guardian_log_failure(p_code);
    return jsonb_build_object('error', 'Kode registrasi atau PIN salah');
  end if;

  delete from public.guardian_login_attempts where code_prefix = v_prefix;

  return jsonb_build_object(
    'student', jsonb_build_object('id', v_student.id, 'name', v_student.name),
    'announcements', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', a.id, 'title', a.title, 'body', a.body,
        'category', a.category, 'published_at', a.published_at
      ) order by a.is_pinned desc, a.published_at desc nulls last), '[]'::jsonb)
      from (
        select id, title, body, category, published_at, is_pinned
          from public.announcements
         where is_published and is_public
         order by is_pinned desc, published_at desc nulls last
         limit 5
      ) a
    ),
    'assignments', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', m.id, 'title', m.title, 'due_at', m.due_at
      ) order by m.due_at nulls last, m.published_at desc), '[]'::jsonb)
      from public.lms_materials m
     where m.kind = 'tugas'
       and m.deleted_at is null
       and (m.class_id is null or m.class_id = v_student.class_id)
       and not exists (
         select 1 from public.lms_submissions s
          where s.material_id = m.id
            and s.student_id = v_student.id
            and s.deleted_at is null
       )
     limit 10
    ),
    'invoices', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', x.id, 'component', x.component, 'period', x.period,
        'amount', x.amount, 'paid', x.paid, 'due_date', x.due_date
      ) order by x.due_date nulls last), '[]'::jsonb)
      from (
        select o.id, c.name as component, o.period, o.amount, o.due_date,
               coalesce(sum(p.amount), 0) as paid
          from public.spp_obligations o
          join public.spp_components c on c.id = o.component_id
          left join public.spp_payments p on p.obligation_id = o.id
         where o.student_id = v_student.id
           and o.deleted_at is null
         group by o.id, c.name, o.period, o.amount, o.due_date
        having o.amount > coalesce(sum(p.amount), 0)
         order by o.due_date nulls last
         limit 20
      ) x
    ),
    'permits', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', l.id, 'destination', l.destination, 'leave_date', l.leave_date,
        'return_deadline', l.return_deadline, 'status', l.status
      ) order by l.leave_date desc), '[]'::jsonb)
      from (
        select id, destination, leave_date, return_deadline, status
          from public.leave_permits
         where student_id = v_student.id
         order by leave_date desc
         limit 5
      ) l
    )
  );
end;
$$;

revoke execute on function public.portal_extras(text, text) from public, anon, authenticated;
grant execute on function public.portal_extras(text, text) to anon, authenticated;

notify pgrst, 'reload schema';

commit;
