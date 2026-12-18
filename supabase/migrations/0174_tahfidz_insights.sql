-- ============================================================
-- 0174: Ringkasan analitik tahfizh per santri
-- ============================================================
-- Aditif: hanya membuat fungsi. Sumber data: tahfidz_records dan
-- tahfidz_targets (keduanya sudah ber-academic_year_id).
-- Satu baris per santri aktif yang punya setoran atau target pada tahun
-- terpilih; agregasi dilakukan di DB agar klien tidak menarik seluruh setoran.
--
-- Scope musyrif: pemanggil mengirim p_student_ids anggota kelompoknya.
-- Penerapan: Supabase SQL Editor. Idempoten (create or replace).
-- ============================================================

begin;

create or replace function public.tahfidz_insights(
  p_academic_year_id uuid,
  p_student_ids uuid[] default null
)
returns table (
  student_id uuid,
  student_name text,
  class_name text,
  ziyadah integer,
  murojaah integer,
  excellent integer,
  good integer,
  needs_work integer,
  unrated integer,
  verified integer,
  total integer,
  last_recorded_at date,
  target_juz integer,
  completed_juz integer,
  has_target boolean
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_staff() then
    raise exception 'Hanya staf yang dapat membaca analitik tahfizh';
  end if;

  return query
  with base as (
    select s.id, s.name, c.name as class_name
    from public.students s
    left join public.classes c on c.id = s.class_id and c.deleted_at is null
    where s.status = 'active'
      and s.deleted_at is null
      and (s.entity_id is null or s.entity_id = public.current_entity_id())
      and (p_student_ids is null or s.id = any(p_student_ids))
  ),
  rec as (
    select
      r.student_id,
      count(*) filter (where r.kind = 'ziyadah')::int as ziyadah,
      count(*) filter (where r.kind = 'murojaah')::int as murojaah,
      count(*) filter (where r.quality = 'excellent')::int as excellent,
      count(*) filter (where r.quality = 'good')::int as good,
      count(*) filter (where r.quality = 'needs_work')::int as needs_work,
      count(*) filter (where r.quality is null)::int as unrated,
      count(*) filter (where r.verified_by_employee is not null)::int as verified,
      count(*)::int as total,
      max(r.recorded_at) as last_recorded_at
    from public.tahfidz_records r
    where r.deleted_at is null
      and (p_academic_year_id is null or r.academic_year_id = p_academic_year_id)
      and (p_student_ids is null or r.student_id = any(p_student_ids))
    group by r.student_id
  ),
  tgt as (
    select
      t.student_id,
      t.target_juz,
      coalesce(array_length(t.completed_juz, 1), 0)::int as completed_juz
    from public.tahfidz_targets t
    where t.deleted_at is null
      and t.student_id is not null
      and (p_academic_year_id is null or t.academic_year_id = p_academic_year_id)
      and (p_student_ids is null or t.student_id = any(p_student_ids))
  )
  select
    b.id,
    b.name,
    b.class_name,
    coalesce(rec.ziyadah, 0)::int,
    coalesce(rec.murojaah, 0)::int,
    coalesce(rec.excellent, 0)::int,
    coalesce(rec.good, 0)::int,
    coalesce(rec.needs_work, 0)::int,
    coalesce(rec.unrated, 0)::int,
    coalesce(rec.verified, 0)::int,
    coalesce(rec.total, 0)::int,
    rec.last_recorded_at,
    coalesce(tgt.target_juz, 0)::int,
    coalesce(tgt.completed_juz, 0)::int,
    tgt.target_juz is not null
  from base b
  left join rec on rec.student_id = b.id
  left join tgt on tgt.student_id = b.id
  where coalesce(rec.total, 0) > 0
     or tgt.target_juz is not null
  order by coalesce(rec.total, 0) desc, b.name;
end;
$$;

revoke execute on function public.tahfidz_insights(uuid, uuid[]) from public, anon;
grant execute on function public.tahfidz_insights(uuid, uuid[]) to authenticated;

notify pgrst, 'reload schema';

commit;
