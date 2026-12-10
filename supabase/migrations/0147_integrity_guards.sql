-- ============================================================
-- 0145: kunci integritas
--
--   1. Stok obat hanya boleh berubah lewat ledger mutasi.
--      Perubahan langsung (form edit / impor) ditolak, kecuali dari
--      trigger `apply_medicine_movement` yang menandai transaksi.
--   2. Jadwal ujian tidak boleh bentrok ruang atau pengawas pada jam
--      yang sama.
-- ============================================================

begin;

-- ------------------------------------------------------------
-- 1. Guard stok obat
-- ------------------------------------------------------------
create or replace function public.guard_medicine_stock()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.stock is distinct from old.stock
     and coalesce(current_setting('app.medicine_move', true), '') <> 'on' then
    raise exception 'Stok obat hanya boleh diubah lewat mutasi stok (Tambah Stok / Riwayat)';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_guard_medicine_stock on public.health_medicines;
create trigger trg_guard_medicine_stock
  before update of stock on public.health_medicines
  for each row execute function public.guard_medicine_stock();

-- Tandai transaksi selama trigger mutasi menulis stok.
create or replace function public.apply_medicine_movement()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform set_config('app.medicine_move', 'on', true);

  if new.kind = 'in' then
    update public.health_medicines
       set stock = stock + new.quantity
     where id = new.medicine_id;
  elsif new.kind = 'out' then
    update public.health_medicines
       set stock = greatest(0, stock - new.quantity)
     where id = new.medicine_id;
  else
    update public.health_medicines
       set stock = new.quantity
     where id = new.medicine_id;
  end if;

  perform set_config('app.medicine_move', 'off', true);
  return new;
end;
$$;

-- ------------------------------------------------------------
-- 2. Bentrok jadwal ujian
-- ------------------------------------------------------------
create or replace function public.guard_exam_schedule_conflict()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_conflict record;
begin
  if new.deleted_at is not null then
    return new;
  end if;

  select e.title, e.room, e.start_time, e.end_time,
         (select name from public.employees m where m.id = e.supervisor_id) as supervisor
    into v_conflict
    from public.exam_schedules e
   where e.id <> new.id
     and e.deleted_at is null
     and e.exam_date = new.exam_date
     and new.start_time < e.end_time
     and new.end_time > e.start_time
     and (
       (new.room is not null and e.room = new.room)
       or (new.supervisor_id is not null and e.supervisor_id = new.supervisor_id)
     )
   limit 1;

  if v_conflict.title is not null then
    raise exception 'Bentrok dengan "%" (%) pada jam yang sama',
      v_conflict.title,
      coalesce(v_conflict.supervisor, v_conflict.room, 'jadwal lain');
  end if;

  return new;
end;
$$;

drop trigger if exists trg_guard_exam_schedule_conflict on public.exam_schedules;
create trigger trg_guard_exam_schedule_conflict
  before insert or update of exam_date, start_time, end_time, room, supervisor_id, deleted_at
  on public.exam_schedules
  for each row execute function public.guard_exam_schedule_conflict();

notify pgrst, 'reload schema';

commit;
