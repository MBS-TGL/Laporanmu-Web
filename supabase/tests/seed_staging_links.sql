-- ============================================================
-- Seed STAGING untuk menguji keterkaitan antar modul.
--
-- HANYA untuk staging/development. Semua data berprefix "UJI-" sehingga
-- mudah dibersihkan lewat cleanup_staging_links.sql.
--
-- Membuat/menautkan:
--   tahun ajaran (kalau belum ada) → kelas → 2 santri → mapel → kelas-mapel
--   → materi tugas (kelas + mapel) → sesi CBT → jadwal ujian (taut CBT)
--   → komponen SPP + kewajiban → pengadaan 2 barang (status diajukan)
--   → buku + peminjaman dengan denda belum lunas
--
-- Idempoten: baris UJI yang sudah ada dipakai ulang, bukan diduplikasi.
-- ============================================================

begin;

do $$
declare
  v_year uuid;
  v_class uuid;
  v_student uuid;
  v_subject uuid;
  v_cs uuid;
  v_exam uuid;
  v_component uuid;
  v_request uuid;
  v_book uuid;
  v_employee uuid;
  v_rkas uuid;
  v_run uuid;
  v_period text := to_char(current_date, 'YYYY-MM');
begin
  -- Tahun ajaran
  select id into v_year
    from public.academic_years
   where deleted_at is null
   order by is_active desc, start_date desc nulls last
   limit 1;

  if v_year is null then
    insert into public.academic_years (name, start_date, end_date, is_active)
    values ('UJI-Tahun Berjalan', current_date, current_date + 180, true)
    returning id into v_year;
  end if;

  -- Kelas
  select id into v_class
    from public.classes
   where name = 'UJI-Kelas 7A' and deleted_at is null
   limit 1;
  if v_class is null then
    insert into public.classes (name, grade, academic_year_id)
    values ('UJI-Kelas 7A', '7', v_year)
    returning id into v_class;
  end if;

  -- Santri (minimal dua agar daftar tidak kosong).
  -- PIN TIDAK ada di students; sejak 0066 disimpan di student_pins.
  insert into public.students (registration_code, name, gender, class_id)
  select 'UJI-001', 'UJI Santri Satu', 'L', v_class
   where not exists (
     select 1 from public.students s
      where s.registration_code = 'UJI-001' and s.deleted_at is null
   );

  insert into public.students (registration_code, name, gender, class_id)
  select 'UJI-002', 'UJI Santri Dua', 'P', v_class
   where not exists (
     select 1 from public.students s
      where s.registration_code = 'UJI-002' and s.deleted_at is null
   );

  select id into v_student
    from public.students
   where registration_code = 'UJI-001' and deleted_at is null
   limit 1;

  -- PIN portal (tabel terpisah sejak 0066). Sebagian instalasi punya
  -- bentuk tabel berbeda, jadi hanya menulis bila kolom `pin` benar-benar ada.
  if to_regclass('public.student_pins') is not null
     and exists (
       select 1 from information_schema.columns
        where table_schema = 'public'
          and table_name = 'student_pins'
          and column_name = 'pin'
     ) then
    execute 'insert into public.student_pins (student_id, pin) values ($1, $2) on conflict (student_id) do nothing'
      using v_student, '123456';
  else
    raise notice 'Seed: PIN portal dilewati (student_pins tanpa kolom pin / tabel tidak ada)';
  end if;

  -- Mapel
  select id into v_subject
    from public.subjects
   where name = 'UJI-Mapel' and deleted_at is null
   limit 1;
  if v_subject is null then
    insert into public.subjects (name, code, weekly_hours, is_active)
    values ('UJI-Mapel', 'UJI-MTK', 4, true)
    returning id into v_subject;
  end if;

  -- Kelas-mapel
  select id into v_cs
    from public.class_subjects
   where class_id = v_class and subject_id = v_subject
     and academic_year_id = v_year and deleted_at is null
   limit 1;
  if v_cs is null then
    insert into public.class_subjects (class_id, subject_id, academic_year_id)
    values (v_class, v_subject, v_year)
    returning id into v_cs;
  end if;

  -- Materi/tugas LMS: terikat kelas + mapel
  insert into public.lms_materials (title, description, kind, class_id, subject_id, published_at, due_at)
  select 'UJI-Materi Tugas', 'Data uji keterkaitan LMS → mapel', 'tugas', v_class, v_subject,
         current_date, current_date + 7
   where not exists (
     select 1 from public.lms_materials m
      where m.title = 'UJI-Materi Tugas' and m.deleted_at is null
   );

  -- Sesi CBT + jadwal ujian yang menautkannya
  select id into v_exam
    from public.cbt_exams
   where title = 'UJI-Ujian' and deleted_at is null
   limit 1;
  if v_exam is null then
    insert into public.cbt_exams (
      title, class_subject_id, duration_minutes, exam_type, is_published, published_at
    ) values ('UJI-Ujian', v_cs, 60, 'sumatif', true, now())
    returning id into v_exam;
  end if;

  insert into public.exam_schedules (
    title, exam_type, class_id, subject_id, exam_date, start_time, end_time, room, exam_id
  )
  select 'UJI-Jadwal Ujian', 'sumatif', v_class, v_subject, current_date + 14,
         '08:00', '09:00', 'UJI-Ruang 1', v_exam
   where not exists (
     select 1 from public.exam_schedules e
      where e.title = 'UJI-Jadwal Ujian' and e.deleted_at is null
   );

  -- Komponen biaya + kewajiban
  select id into v_component
    from public.spp_components
   where name = 'UJI-SPP Bulanan' and academic_year_id = v_year and deleted_at is null
   limit 1;
  if v_component is null then
    insert into public.spp_components (academic_year_id, name, amount, frequency)
    values (v_year, 'UJI-SPP Bulanan', 150000, 'bulanan')
    returning id into v_component;
  end if;

  insert into public.spp_obligations (
    student_id, component_id, academic_year_id, amount, period, due_date
  )
  select v_student, v_component, v_year, 150000, v_period, current_date + 7
   where not exists (
     select 1 from public.spp_obligations o
      where o.student_id = v_student and o.component_id = v_component
        and o.period = v_period and o.deleted_at is null
   );

  -- Pengadaan dua barang, status diajukan (agar bisa disetujui lalu diterima)
  select id into v_request
    from public.procurement_requests
   where title = 'UJI-Pengadaan' and deleted_at is null
   limit 1;
  if v_request is null then
    insert into public.procurement_requests (
      title, description, item_name, category, quantity, unit_price, total, status
    ) values (
      'UJI-Pengadaan', 'Data uji pengadaan multi-item', 'UJI-Kertas A4', 'ATK', 10, 45000, 450000, 'submitted'
    )
    returning id into v_request;

    insert into public.procurement_items (request_id, item_name, category, quantity, unit_price, total)
    values
      (v_request, 'UJI-Kertas A4', 'ATK', 10, 45000, 450000),
      (v_request, 'UJI-Tinta Printer', 'ATK', 2, 120000, 240000);
  end if;

  -- Pegawai + RKAS + payroll final (menguji payroll → RKAS)
  select id into v_employee
    from public.employees
   where name = 'UJI-Pegawai' and deleted_at is null
   limit 1;
  if v_employee is null then
    insert into public.employees (name)
    values ('UJI-Pegawai')
    returning id into v_employee;
  end if;

  select id into v_rkas
    from public.rkas_items
   where label = 'UJI-RKAS Gaji' and deleted_at is null
   limit 1;
  if v_rkas is null then
    insert into public.rkas_items (
      academic_year_id, category, label, planned_amount, realized_amount, started_at
    ) values (v_year, 'pegawai', 'UJI-RKAS Gaji', 5000000, 0, current_date)
    returning id into v_rkas;
  end if;

  select id into v_run
    from public.payroll_runs
   where note = 'UJI-Payroll' and deleted_at is null
   limit 1;
  if v_run is null then
    insert into public.payroll_runs (
      academic_year_id, period_start, period_end, rkas_item_id, note, status
    ) values (v_year, current_date, current_date, v_rkas, 'UJI-Payroll', 'draft')
    returning id into v_run;

    insert into public.payroll_items (
      academic_year_id, employee_id, run_id, period_start,
      base_amount, allowances, deductions, note
    ) values (
      v_year, v_employee, v_run, current_date, 1000000, 200000, 50000, 'UJI-Komponen gaji'
    );

    -- Finalisasi lewat UPDATE agar trigger realisasi RKAS ikut berjalan.
    update public.payroll_runs set status = 'final' where id = v_run;
  end if;

  -- Buku + peminjaman dengan denda belum lunas
  select id into v_book
    from public.books
   where title = 'UJI-Buku Paket' and deleted_at is null
   limit 1;
  if v_book is null then
    insert into public.books (title, author, copies, category)
    values ('UJI-Buku Paket', 'Tim Uji', 3, 'UJI')
    returning id into v_book;
  end if;

  insert into public.book_loans (
    book_id, student_id, borrowed_at, due_date, returned_at, fine_amount, fine_paid, condition_on_return
  )
  select v_book, v_student, current_date - 10, current_date - 3, current_date,
         5000, false, 'good'
   where not exists (
     select 1 from public.book_loans l
      where l.book_id = v_book and l.student_id = v_student and l.fine_amount > 0
   );
end $$;

commit;

-- Ringkasan cepat setelah seed.
select 'materi ber-mapel' as metrik,
       count(*) filter (where subject_id is not null) as tertaut, count(*) as total
  from public.lms_materials where deleted_at is null
union all
select 'jadwal tertaut CBT', count(*) filter (where exam_id is not null), count(*)
  from public.exam_schedules where deleted_at is null
union all
select 'pengadaan berbaris barang',
       (select count(*) from public.procurement_requests r
         where r.deleted_at is null and r.title like 'UJI-%'
           and exists (select 1 from public.procurement_items i where i.request_id = r.id)),
       (select count(*) from public.procurement_requests where deleted_at is null and title like 'UJI-%')
union all
select 'kewajiban bertahun ajaran', count(*) filter (where academic_year_id is not null), count(*)
  from public.spp_obligations where deleted_at is null
union all
select 'denda lunas bermetode', count(*) filter (where fine_method is not null), count(*)
  from public.book_loans where fine_paid
union all
select 'materi tertaut kelas-mapel', count(*) filter (where class_subject_id is not null), count(*)
  from public.lms_materials where deleted_at is null
union all
select 'periode payroll UJI',
       (select count(*) from public.payroll_runs where note like 'UJI-%'),
       (select count(*) from public.payroll_runs where note like 'UJI-%')
union all
select 'RKAS UJI sudah terealisasi',
       (select count(*) from public.rkas_items where label like 'UJI-%' and realized_amount > 0),
       (select count(*) from public.rkas_items where label like 'UJI-%' and deleted_at is null)
union all
select 'pengadaan UJI',
       (select count(*) from public.procurement_requests where title like 'UJI-%'),
       (select count(*) from public.procurement_requests where title like 'UJI-%');
