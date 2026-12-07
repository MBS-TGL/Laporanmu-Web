-- ============================================================
-- 0105: Perbaikan rekap tracer — abaikan respons dari kampanye terarsip
--
-- Masalah yang ditemukan saat uji langsung:
--   Arsipkan kampanye (soft delete), hapus profil alumni → `tracer_summary`
--   masih melaporkan `total_submitted = 1` padahal kampanye 0 dan profil 0.
--   Penyebabnya `total_submitted` menghitung `tracer_responses` tanpa
--   memeriksa apakah kampanye induknya masih hidup.
--
-- Akibat bagi pengguna: partisipasi terlihat lebih tinggi dari kenyataan,
-- dan angkanya tidak bisa diturunkan kembali setelah kampanye diarsipkan.
--
-- Migrasi ini HANYA mengganti fungsi; tidak ada perubahan tabel.
-- `0104` sengaja tidak diubah karena sudah dijalankan di DB.
-- ============================================================

create or replace function public.tracer_summary()
returns table (
  graduation_year   integer,
  total_alumni      bigint,
  total_submitted   bigint,
  studying          bigint,
  working           bigint,
  entrepreneur      bigint,
  job_seeking       bigint,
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
      select 1
      from public.tracer_responses r
      join public.tracer_campaigns c on c.id = r.campaign_id
      where r.student_id = s.id
        and r.submitted_at is not null
        and c.deleted_at is null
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
