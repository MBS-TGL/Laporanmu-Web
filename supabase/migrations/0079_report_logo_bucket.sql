-- 0079: Bucket Storage logo kertas rapor.
-- Dua slot logo (unit/kiri dan pondok/kanan) bisa memakai preset lokal, URL,
-- atau gambar hasil upload. File disimpan di bucket publik supaya URL-nya bisa
-- dipakai dokumen cetak yang di-clone ke jendela terpisah.
-- Pola penerapan sama dengan 0059: jalankan manual via SQL editor, JANGAN
-- `supabase db push` (migration history lama tidak lengkap).

insert into storage.buckets (id, name, public)
values ('report-logos', 'report-logos', true)
on conflict (id) do nothing;

drop policy if exists report_logos_select on storage.objects;
create policy report_logos_select
  on storage.objects for select
  to authenticated
  using (bucket_id = 'report-logos');

drop policy if exists report_logos_insert on storage.objects;
create policy report_logos_insert
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'report-logos' and public.is_staff_writer());

drop policy if exists report_logos_update on storage.objects;
create policy report_logos_update
  on storage.objects for update
  to authenticated
  using (bucket_id = 'report-logos' and public.is_staff_writer())
  with check (bucket_id = 'report-logos' and public.is_staff_writer());

drop policy if exists report_logos_delete on storage.objects;
create policy report_logos_delete
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'report-logos' and public.is_staff_deleter());
