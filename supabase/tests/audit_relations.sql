-- ============================================================
-- Audit relasi lintas modul. Read-only.
--
-- Satu hasil gabungan:
--   bagian TEMUAN   → relasi putus/data janggal (TEGAS harus OK)
--   bagian CAKUPAN  → berapa data yang sudah tertaut
--
-- Jalankan setelah migrasi 0150-0156.
-- ============================================================

with findings as (
  -- ── TEGAS: relasi putus ────────────────────────────────────────────────
  select 'TEGAS' as level,
         'Pengadaan diajukan/disetujui tanpa barang' as temuan,
         (select count(*) from public.procurement_requests r
           where r.deleted_at is null
             and r.status in ('submitted', 'approved')
             and not exists (
               select 1 from public.procurement_items i where i.request_id = r.id
             )) as jumlah
  union all
  select 'TEGAS', 'Komponen payroll tanpa periode',
         count(*) from public.payroll_items
   where run_id is null and deleted_at is null
  union all
  select 'TEGAS', 'Periode payroll final tanpa komponen',
         (select count(*) from public.payroll_runs r
           where r.deleted_at is null and r.status = 'final'
             and not exists (
               select 1 from public.payroll_items i
                where i.run_id = r.id and i.deleted_at is null
             ))
  union all
  select 'TEGAS', 'Pengumpulan tugas pada materi terhapus',
         (select count(*) from public.lms_submissions s
           join public.lms_materials m on m.id = s.material_id
          where s.deleted_at is null and m.deleted_at is not null)
  union all
  select 'TEGAS', 'Reservasi aktif pada buku terhapus',
         (select count(*) from public.book_reservations r
           join public.books b on b.id = r.book_id
          where r.deleted_at is null
            and r.status in ('waiting', 'ready')
            and b.deleted_at is not null)
  union all
  select 'TEGAS', 'Peminjaman aset aktif pada barang terhapus',
         (select count(*) from public.asset_loans l
           join public.inventory_items i on i.id = l.item_id
          where l.deleted_at is null and l.status = 'borrowed' and i.deleted_at is not null)

  -- ── PERINGATAN: kualitas relasi/data ──────────────────────────────────
  union all
  select 'PERINGATAN', 'Santri aktif tanpa kelas',
         count(*) from public.students
   where status = 'active' and class_id is null and deleted_at is null
  union all
  select 'PERINGATAN', 'Kelas tanpa wali kelas',
         count(*) from public.classes
   where homeroom_employee_id is null and deleted_at is null
  union all
  select 'PERINGATAN', 'Tugas tanpa kelas dan tanpa mapel',
         count(*) from public.lms_materials
   where kind = 'tugas' and deleted_at is null
     and class_id is null and subject_id is null
  union all
  select 'PERINGATAN', 'Tugas tanpa tenggat',
         count(*) from public.lms_materials
   where kind = 'tugas' and deleted_at is null and due_at is null
  union all
  select 'PERINGATAN', 'Denda lunas tanpa metode pembayaran',
         count(*) from public.book_loans
   where fine_paid and fine_method is null
  union all
  select 'PERINGATAN', 'Pengumuman publik tapi belum terbit',
         count(*) from public.announcements
   where is_public and not is_published
  union all
  select 'PERINGATAN', 'Perawatan terjadwal yang sudah lewat',
         count(*) from public.asset_maintenance
   where deleted_at is null and status = 'scheduled' and scheduled_at < current_date
  union all
  select 'PERINGATAN', 'Jadwal ujian lewat tanpa status selesai',
         count(*) from public.exam_schedules
   where deleted_at is null and exam_date < current_date
  union all
  select 'PERINGATAN', 'Tiket helpdesk terbuka lebih dari 7 hari',
         count(*) from public.helpdesk_tickets
   where deleted_at is null and status = 'open'
     and reported_at < current_date - 7
  union all
  select 'PERINGATAN', 'Materi berkelas+mapel tanpa class_subject',
         count(*) from public.lms_materials
   where kind in ('materi', 'tugas', 'referensi')
     and deleted_at is null
     and class_id is not null and subject_id is not null
     and class_subject_id is null
  union all
  select 'PERINGATAN', 'Profil dengan role tanpa baris roles',
         (select count(*) from public.profiles p
           left join public.roles r on r.key = p.role
          where p.role is not null and r.key is null)
  union all
  select 'PERINGATAN', 'Pembayaran pada kewajiban terhapus',
         (select count(*) from public.spp_payments p
           join public.spp_obligations o on o.id = p.obligation_id
          where o.deleted_at is not null)
),
coverage as (
  select 'Materi punya mapel' as metrik,
         count(*) filter (where subject_id is not null) as tertaut,
         count(*) as total
    from public.lms_materials where deleted_at is null
  union all
  select 'Jadwal ujian tertaut sesi CBT',
         count(*) filter (where exam_id is not null), count(*)
    from public.exam_schedules where deleted_at is null
  union all
  select 'Pengadaan punya baris barang',
         (select count(*) from public.procurement_requests r
           where r.deleted_at is null
             and exists (select 1 from public.procurement_items i where i.request_id = r.id)),
         (select count(*) from public.procurement_requests where deleted_at is null)
  union all
  select 'Kewajiban punya tahun ajaran',
         count(*) filter (where academic_year_id is not null), count(*)
    from public.spp_obligations where deleted_at is null
  union all
  select 'Denda lunas punya metode',
         count(*) filter (where fine_method is not null), count(*)
    from public.book_loans where fine_paid
  union all
  select 'Materi tertaut kelas-mapel',
         count(*) filter (where class_subject_id is not null), count(*)
    from public.lms_materials where deleted_at is null
  union all
  select 'Periode payroll bertaut RKAS',
         count(*) filter (where rkas_item_id is not null), count(*)
    from public.payroll_runs where deleted_at is null
  union all
  select 'Profil punya baris role',
         count(*) filter (where r.key is not null), count(*)
    from public.profiles p left join public.roles r on r.key = p.role
)
select bagian,
       level,
       item,
       tertaut,
       total,
       status
  from (
    select 1 as urut_bagian,
           case level when 'TEGAS' then 1 else 2 end as urut_level,
           'TEMUAN'::text as bagian,
           level,
           temuan as item,
           jumlah as tertaut,
           null::bigint as total,
           case
             when level = 'TEGAS' then case when jumlah = 0 then 'OK' else 'PERIKSA' end
             else case when jumlah = 0 then 'OK' else 'PANTAU' end
           end as status,
           temuan as urut_item
      from findings
    union all
    select 2, 0, 'CAKUPAN', 'INFO', metrik, tertaut, total,
           case
             when total = 0 then 'KOSONG'
             when tertaut = total then 'OK'
             else 'SEBAGIAN'
           end,
           metrik
      from coverage
  ) combined
 order by urut_bagian, urut_level, urut_item;
