-- ============================================================
-- Bersihkan data UJI- hasil seed_staging_links.sql.
-- HANYA menyentuh baris berprefix "UJI-". Jalankan di staging.
-- ============================================================

begin;

delete from public.exam_schedules where title like 'UJI-%';
delete from public.cbt_exams where title like 'UJI-%';
delete from public.lms_materials where title like 'UJI-%';

delete from public.payroll_items where note like 'UJI-%';
delete from public.payroll_runs where note like 'UJI-%';
delete from public.rkas_items where label like 'UJI-%';
delete from public.employees where name like 'UJI-%';

delete from public.book_loans l
 using public.books b
 where l.book_id = b.id and b.title like 'UJI-%';
delete from public.books where title like 'UJI-%';

delete from public.procurement_items i
 using public.procurement_requests r
 where i.request_id = r.id and r.title like 'UJI-%';
delete from public.procurement_requests where title like 'UJI-%';

delete from public.spp_obligations o
 using public.students s
 where o.student_id = s.id and s.registration_code like 'UJI-%';
delete from public.spp_obligations o
 using public.spp_components c
 where o.component_id = c.id and c.name like 'UJI-%';
delete from public.spp_components where name like 'UJI-%';

delete from public.class_subjects cs
 using public.classes c
 where cs.class_id = c.id and c.name like 'UJI-%';

delete from public.students where registration_code like 'UJI-%';
delete from public.classes where name like 'UJI-%';
delete from public.subjects where name like 'UJI-%';
delete from public.academic_years where name like 'UJI-%';

commit;

select 'seed UJI tersisa' as cek,
       (select count(*) from public.students where registration_code like 'UJI-%')
     + (select count(*) from public.classes where name like 'UJI-%')
     + (select count(*) from public.lms_materials where title like 'UJI-%')
     + (select count(*) from public.procurement_requests where title like 'UJI-%')
     + (select count(*) from public.books where title like 'UJI-%') as jumlah;
