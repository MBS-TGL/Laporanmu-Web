-- ============================================================
-- 0075: Tolak PIN lemah saat generate/reset PIN santri
--
-- PIN 6 digit dengan pola berulang (111111, 121212) atau berurutan
-- (123456, 654321) mudah ditebak dan sering dipakai orang. Kedua RPC
-- pembuat PIN kini mengulang undian sampai mendapat PIN yang bukan lemah.
--
-- PIN lama tidak diubah. PIN 4 digit lama tetap bisa dipakai login;
-- validasi di check_student tidak berubah.
--
-- Penerapan: dashboard SQL Editor.
-- ============================================================

create or replace function public.is_weak_pin(p_pin text)
returns boolean
language sql
immutable
as $$
  select
    p_pin is null
    or p_pin !~ '^[0-9]{6}$'
    or p_pin ~ '^([0-9])\1{5}$'
    or p_pin ~ '^(.{2})\1{2}$'
    or p_pin ~ '^(.{3})\1$'
    or p_pin in (
      '012345', '123456', '234567', '345678', '456789',
      '987654', '876543', '765432', '654321', '543210'
    )
$$;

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
      exit when not public.is_weak_pin(v_pin)
        and not exists (
          select 1 from public.student_pins sp
          where sp.student_id = v_id and sp.pin = v_pin
        );
    end loop;

    update public.student_pins sp
       set pin = v_pin, updated_at = now()
     where sp.student_id = v_id;

    if not found then
      insert into public.student_pins (student_id, pin, updated_at)
      values (v_id, v_pin, now());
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
    exit when not public.is_weak_pin(v_pin)
      and not exists (
        select 1 from public.student_pins
        where student_id = p_student_id and pin = v_pin
      );
  end loop;

  insert into public.student_pins (student_id, pin, updated_at)
  values (p_student_id, v_pin, now())
  on conflict (student_id)
  do update set pin = excluded.pin, updated_at = now();

  return v_pin;
end;
$$;

revoke execute on function public.reset_student_pin(uuid) from public, anon;
grant execute on function public.reset_student_pin(uuid) to authenticated;
