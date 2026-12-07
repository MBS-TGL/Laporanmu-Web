-- 0084: Peringatan Dini Santri (PRD SIAKAD Fase A)
--
-- Satu RPC agregat yang mengembalikan santri aktif beserta alasan "perlu
-- perhatian" dari data yang sudah ada: absensi, poin, nilai, kesehatan,
-- izin keluar. Ambang disimpan di app_settings key `warning.thresholds`
-- sehingga bisa diubah tanpa deploy; nilai default dipakai bila key kosong.
--
-- Aditif: hanya membuat/replace fungsi. Tidak mengubah tabel mana pun.
-- Penerapan: Supabase SQL Editor (jangan `supabase db push`).
-- Cek nomor migrasi lain dulu: repo ini sudah punya nomor kembar (0073, 0074,
-- 0078, 0079).

create or replace function public.student_warnings(
  p_days integer default 30,
  p_class_ids uuid[] default null
)
returns table (
  student_id uuid,
  student_name text,
  class_name text,
  dorm_name text,
  total_points integer,
  attendance_pct integer,
  attendance_recorded integer,
  risk_score integer,
  reasons text[]
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_days integer := greatest(least(coalesce(p_days, 30), 180), 7);
  v_from date := (current_date - (v_days || ' days')::interval)::date;
  v_cfg jsonb;
  v_att_min integer;
  v_point_max integer;
  v_grade_min integer;
  v_health_max integer;
  v_permits_max integer;
begin
  if not public.is_staff() then
    raise exception 'Hanya staf yang dapat membaca peringatan santri';
  end if;

  select value into v_cfg from public.app_settings where key = 'warning.thresholds';
  v_att_min := coalesce((v_cfg ->> 'attendance_min_pct')::int, 85);
  v_point_max := coalesce((v_cfg ->> 'points_max')::int, -20);
  v_grade_min := coalesce((v_cfg ->> 'grade_min_avg')::int, 65);
  v_health_max := coalesce((v_cfg ->> 'health_visits_max')::int, 3);
  v_permits_max := coalesce((v_cfg ->> 'permits_overdue_max')::int, 0);

  return query
  with base as (
    select s.id, s.name, s.class_id, s.dorm_id, s.total_points,
           c.name as class_name, d.name as dorm_name
    from public.students s
    left join public.classes c on c.id = s.class_id and c.deleted_at is null
    left join public.dorms d on d.id = s.dorm_id and d.deleted_at is null
    where s.status = 'active'
      and s.deleted_at is null
      and (p_class_ids is null or s.class_id = any(p_class_ids))
  ),
  -- Absensi: hanya hari yang benar-benar jatuh di rentang v_from..hari ini.
  -- Tanggal dihitung dari awal bulan + (hari-1) lewat CASE (cast aman), bukan
  -- make_date(year, month, day) yang bisa "date out of range" untuk kunci 31
  -- pada bulan 30 hari.
  att as (
    select a.student_id,
           count(*)::int as recorded,
           count(*) filter (where e.status = 'H')::int as present
    from public.student_attendance a
    cross join lateral jsonb_each_text(a.days) as e(day_key, status)
    cross join lateral (
      select
        safe_day,
        (date_trunc('month', make_date(a.year::int, a.month::int, 1))
          + (safe_day - 1) * interval '1 day')::date as day_date
      from (
        select case when e.day_key ~ '^[0-9]{1,2}$' then (e.day_key)::int end as safe_day
      ) c
      where safe_day is not null
    ) d
    where d.day_date between v_from and current_date
      and extract(day from d.day_date)::int = d.safe_day
    group by a.student_id
  ),
  -- Poin pelanggaran dalam rentang (reports.points hanya negatif untuk pelanggaran).
  pts as (
    select r.student_id, coalesce(sum(r.points), 0)::int as points
    from public.reports r
    where r.points < 0
      and r.reported_at::date >= v_from
    group by r.student_id
  ),
  -- Rata-rata nilai ternormalisasi 0-100 dalam rentang tanggal assessment.
  -- score = 0 dilewati: pada praktiknya berarti "belum dinilai / tidak
  -- mengerjakan", bukan nilai nol, dan kalau dihitung menghasilkan sinyal palsu
  -- ("rata-rata 0") untuk santri yang sebenarnya baik.
  -- Minimal 2 nilai agar satu assessment tidak menyimpulkan apa pun.
  grd as (
    select sc.student_id,
           round(avg(sc.score * 100.0 / nullif(a.max_score, 0)))::int as avg_pct,
           count(*)::int as grade_count
    from public.assessment_scores sc
    join public.assessments a on a.id = sc.assessment_id and a.deleted_at is null
    where sc.score > 0
      and coalesce(a.assessment_date, a.created_at::date) >= v_from
    group by sc.student_id
    having count(*) >= 2
  ),
  -- Kunjungan kesehatan dalam rentang.
  hlt as (
    select h.student_id, count(*)::int as visits
    from public.health_logs h
    where h.student_id is not null
      and h.date >= v_from
    group by h.student_id
  ),
  -- Izin keluar yang lewat tenggat dan belum kembali.
  -- Status di DB bisa masih 'departed' walau tenggat sudah lewat (UI menghitung
  -- "overdue" secara efektif di klien), jadi keduanya harus dihitung.
  prm as (
    select lp.student_id, count(*)::int as overdue
    from public.leave_permits lp
    where lp.status = 'overdue'
       or (lp.status = 'departed' and lp.return_deadline < now())
    group by lp.student_id
  ),
  scored as (
    select b.*,
           coalesce(att.recorded, 0) as recorded,
           case
             when coalesce(att.recorded, 0) = 0 then null
             else round(att.present * 100.0 / att.recorded)::int
           end as attendance_pct,
           coalesce(pts.points, 0) as period_points,
           grd.avg_pct,
           coalesce(grd.grade_count, 0) as grade_count,
           coalesce(hlt.visits, 0) as health_visits,
           coalesce(prm.overdue, 0) as permits_overdue
    from base b
    left join att on att.student_id = b.id
    left join pts on pts.student_id = b.id
    left join grd on grd.student_id = b.id
    left join hlt on hlt.student_id = b.id
    left join prm on prm.student_id = b.id
  ),
  flagged as (
    select s.*,
           array_remove(array[
             case when s.attendance_pct is not null and s.attendance_pct < v_att_min
                  then format('Kehadiran %s%% (batas %s%%)', s.attendance_pct, v_att_min) end,
             case when s.total_points <= v_point_max
                  then format('Poin %s (batas %s)', s.total_points, v_point_max) end,
             case when s.period_points < 0
                  then format('%s poin pelanggaran dalam %s hari', s.period_points, v_days) end,
             case when s.avg_pct is not null and s.avg_pct < v_grade_min
                  then format('Rata-rata nilai %s dari %s nilai (batas %s)', s.avg_pct, s.grade_count, v_grade_min) end,
             case when s.health_visits > v_health_max
                  then format('%s kunjungan kesehatan', s.health_visits) end,
             case when s.permits_overdue > v_permits_max
                  then format('%s izin keluar lewat tenggat', s.permits_overdue) end
           ], null) as reasons
    from scored s
  )
  select f.id,
         f.name,
         f.class_name,
         f.dorm_name,
         f.total_points,
         f.attendance_pct,
         f.recorded,
         (
           case when f.attendance_pct is not null and f.attendance_pct < v_att_min then 3 else 0 end
         + case when f.total_points <= v_point_max then 3 else 0 end
         + case when f.period_points < 0 then 2 else 0 end
         + case when f.avg_pct is not null and f.avg_pct < v_grade_min then 2 else 0 end
         + case when f.health_visits > v_health_max then 1 else 0 end
         + case when f.permits_overdue > v_permits_max then 2 else 0 end
         )::int,
         f.reasons
  from flagged f
  where cardinality(f.reasons) > 0
  order by 8 desc, f.name;
end;
$$;

revoke execute on function public.student_warnings(int, uuid[]) from public, anon;
grant execute on function public.student_warnings(int, uuid[]) to authenticated;

-- Ambang default. `on conflict do nothing` supaya penyesuaian manual tidak tertimpa.
insert into public.app_settings (key, value)
values (
  'warning.thresholds',
  '{"attendance_min_pct": 85, "points_max": -20, "grade_min_avg": 65, "health_visits_max": 3, "permits_overdue_max": 0}'::jsonb
)
on conflict (key) do nothing;
