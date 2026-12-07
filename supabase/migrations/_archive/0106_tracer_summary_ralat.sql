-- ============================================================
-- 0106: Ralat 0105 — rekap tracer memakai SATU sumber, bukan dua
--
-- 0105 keliru. Saya membuat `total_submitted` mengabaikan respons dari
-- kampanye yang sudah diarsipkan, sementara kolom kegiatan (studying /
-- working / dst.) tetap menghitung profil alumni. Hasil uji langsung:
--
--     sebelum arsip : submitted 1, working 1
--     sesudah arsip : submitted 0, working 1   <-- tidak bisa dijelaskan
--
-- Akar masalahnya lebih dalam: rekap membaca DUA tabel berbeda untuk satu
-- baris yang sama (`tracer_responses` untuk partisipasi, `alumni_profiles`
-- untuk kegiatan). Setiap kali aturan salah satunya berubah, keduanya
-- bertentangan.
--
-- Keputusan: rekap hanya membaca `alumni_profiles`. Alasannya:
--   1. `alumni_profiles` adalah data INDUK — satu baris per alumni, hasil
--      pemetaan di `tracer_submit` maupun isian manual staf. `tracer_responses`
--      adalah catatan mentah per kampanye.
--   2. Dengan satu sumber, `total_submitted + unknown_count = total_alumni`
--      selalu benar secara konstruksi, bukan kebetulan.
--   3. Respons yatim (kampanye uji, isian batal) tidak lagi bisa menggelembungkan
--      partisipasi, karena yang dihitung adalah profilnya, bukan catatannya.
--
-- Definisi: alumni dianggap "sudah mengisi" bila punya profil dengan status
-- yang diketahui. `unknown` berarti belum/tidak terisi.
--
-- Tidak ada perubahan tabel. 0104 dan 0105 sengaja TIDAK diubah karena
-- sudah dijalankan di DB.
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
    count(*) filter (
      where p.current_status is not null and p.current_status <> 'unknown'
    ) as total_submitted,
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
