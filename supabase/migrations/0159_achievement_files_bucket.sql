-- 0159: Bucket Storage lampiran prestasi (sertifikat/foto).
-- Lampiran disimpan sebagai URL publik di `student_achievements.attachment_url`,
-- jadi file harus bisa dibaca tanpa sesi (dipakai drawer dan ekspor tautan).
-- Pola penerapan sama dengan 0079: jalankan manual via SQL editor, JANGAN
-- `supabase db push` (migration history lama tidak lengkap).

insert into storage.buckets (id, name, public)
values ('achievement-files', 'achievement-files', true)
on conflict (id) do nothing;

drop policy if exists achievement_files_select on storage.objects;
create policy achievement_files_select
  on storage.objects for select
  to authenticated
  using (bucket_id = 'achievement-files');

drop policy if exists achievement_files_insert on storage.objects;
create policy achievement_files_insert
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'achievement-files' and public.is_staff_writer());

drop policy if exists achievement_files_update on storage.objects;
create policy achievement_files_update
  on storage.objects for update
  to authenticated
  using (bucket_id = 'achievement-files' and public.is_staff_writer())
  with check (bucket_id = 'achievement-files' and public.is_staff_writer());

drop policy if exists achievement_files_delete on storage.objects;
create policy achievement_files_delete
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'achievement-files' and public.is_staff_deleter());
