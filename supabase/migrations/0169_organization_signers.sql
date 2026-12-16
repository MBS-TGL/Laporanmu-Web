-- ============================================================
-- 0169: Organisasi — pemetaan penanda tangan dokumen dan spesimen TTD
--
-- Isi:
--   1. position_assignments.signature_url — URL publik spesimen tanda
--      tangan pemegang utama (disimpan per penugasan supaya SK dan
--      spesimen mengikuti periode yang sama).
--   2. document_signers — pemetaan dokumen resmi ke jabatan penanda
--      tangan per lembaga; baris hanya ada bila dipilih berbeda dari
--      bawaan kode, jadi tidak ada seed yang memaksa.
--   3. Bucket signature-specimens (publik dibaca, tulis staf penulis).
--
-- Idempoten. Jalankan manual lewat SQL Editor (bukan `supabase db push`).
-- ============================================================

begin;

alter table public.position_assignments
  add column if not exists signature_url text;

create table if not exists public.document_signers (
  id           uuid primary key default gen_random_uuid(),
  entity_id    uuid references public.entities (id) on delete cascade,
  document_key text not null,
  position_id  uuid not null references public.staff_positions (id) on delete restrict,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  constraint document_signers_entity_document_unique unique (entity_id, document_key)
);

drop trigger if exists trg_document_signers_updated_at on public.document_signers;
create trigger trg_document_signers_updated_at
  before update on public.document_signers
  for each row execute function public.set_updated_at();

drop trigger if exists trg_document_signers_entity on public.document_signers;
create trigger trg_document_signers_entity
  before insert on public.document_signers
  for each row execute function public.set_entity_default();

alter table public.document_signers enable row level security;

drop policy if exists "document_signers_select" on public.document_signers;
drop policy if exists "document_signers_insert" on public.document_signers;
drop policy if exists "document_signers_update" on public.document_signers;
drop policy if exists "document_signers_delete" on public.document_signers;
drop policy if exists entity_scope on public.document_signers;

create policy "document_signers_select" on public.document_signers
  for select to authenticated using (public.is_staff());
create policy "document_signers_insert" on public.document_signers
  for insert to authenticated with check (public.is_staff_writer());
create policy "document_signers_update" on public.document_signers
  for update to authenticated
  using (public.is_staff_writer()) with check (public.is_staff_writer());
create policy "document_signers_delete" on public.document_signers
  for delete to authenticated using (public.is_staff_deleter());

create policy entity_scope on public.document_signers
  as restrictive for all to authenticated
  using (entity_id = public.current_entity_id())
  with check (entity_id = public.current_entity_id());

insert into storage.buckets (id, name, public)
values ('signature-specimens', 'signature-specimens', true)
on conflict (id) do nothing;

drop policy if exists signature_specimens_select on storage.objects;
create policy signature_specimens_select
  on storage.objects for select
  to authenticated
  using (bucket_id = 'signature-specimens');

drop policy if exists signature_specimens_insert on storage.objects;
create policy signature_specimens_insert
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'signature-specimens' and public.is_staff_writer());

drop policy if exists signature_specimens_update on storage.objects;
create policy signature_specimens_update
  on storage.objects for update
  to authenticated
  using (bucket_id = 'signature-specimens' and public.is_staff_writer())
  with check (bucket_id = 'signature-specimens' and public.is_staff_writer());

drop policy if exists signature_specimens_delete on storage.objects;
create policy signature_specimens_delete
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'signature-specimens' and public.is_staff_deleter());

notify pgrst, 'reload schema';

commit;
