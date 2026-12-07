-- ============================================================
-- 0074: Perbaiki generate_student_pins — sisa ambiguitas di conflict target
--
-- 0073 sudah membetulkan query cek duplikat, tetapi INSERT ... ON CONFLICT
-- (student_id) masih membuat Postgres memperlakukan conflict target sebagai
-- referensi kolom, sehingga bentrok dengan parameter OUT bernama student_id.
-- Gejala tetap: column reference "student_id" is ambiguous.
--
-- Perbaikan:
-- 1. #variable_conflict use_column, supaya nama yang bentrok di SQL dianggap
--    kolom, bukan variabel.
-- 2. Upsert ON CONFLICT diganti UPDATE lalu INSERT, sehingga tidak ada
--    conflict target yang perlu di-resolve.
-- Nama respons tetap { student_id, new_pin } agar frontend tidak berubah.
--
-- Penerapan: dashboard SQL Editor, sama seperti 0066/0073.
-- ============================================================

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
      exit when not exists (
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
