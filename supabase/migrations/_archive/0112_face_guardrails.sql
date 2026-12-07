-- ============================================================
-- 0112: Face Recognition — guardrail data biometrik (BUKAN mesin pengenalan)
--
-- Keputusan produk: data biometrik anak hanya boleh disimpan setelah ada
-- persetujuan wali, akses admin-only, audit, dan kebijakan retensi. Mesin
-- pengenalan wajah TIDAK dipasang di fase ini; file ini hanya menyiapkan
-- data layer yang aman.
--
--   * biometric_consents : persetujuan wali (aktif/revoked)
--   * face_templates     : embedding terenkripsi (bukan foto mentah)
--   * face_audit         : jejak enroll/verify/delete/consent_revoke
--
-- RLS: hanya developer/admin. Manager/guru tidak otomatis mendapat akses.
-- Flag `module.face_recognition` default false.
-- Idempoten. Penomoran 0112.
-- ============================================================

-- ------------------------------------------------------------
-- 1) Persetujuan wali
-- ------------------------------------------------------------
create table if not exists public.biometric_consents (
  id            uuid primary key default gen_random_uuid(),
  entity_id     uuid references public.entities (id) on delete cascade,
  student_id    uuid not null references public.students (id) on delete cascade,
  guardian_name text not null,
  consent_at    timestamptz not null default now(),
  document_url  text,
  revoked_at    timestamptz,
  created_by    uuid references public.profiles (id) on delete set null,
  created_at    timestamptz not null default now()
);

create unique index if not exists biometric_consents_active_unique
  on public.biometric_consents (entity_id, student_id)
  where revoked_at is null;

create index if not exists biometric_consents_student_idx
  on public.biometric_consents (student_id);

drop trigger if exists trg_biometric_consents_entity on public.biometric_consents;
create trigger trg_biometric_consents_entity
  before insert on public.biometric_consents
  for each row execute function public.set_entity_default();

alter table public.biometric_consents enable row level security;

drop policy if exists biometric_consents_admin on public.biometric_consents;
create policy biometric_consents_admin on public.biometric_consents
  for all to authenticated
  using (public.has_any_role(array['developer', 'admin']::public.app_role[]))
  with check (public.has_any_role(array['developer', 'admin']::public.app_role[]));

drop policy if exists entity_scope on public.biometric_consents;
create policy entity_scope on public.biometric_consents
  as restrictive for all to authenticated
  using (entity_id = public.current_entity_id())
  with check (entity_id = public.current_entity_id());

-- ------------------------------------------------------------
-- 2) Template wajah (embedding terenkripsi)
--    `embedding_encrypted` HANYA berisi ciphertext. Kunci enkripsi disimpan
--    di secret/Vault, bukan di kolom ini. Foto mentah tidak pernah disimpan.
-- ------------------------------------------------------------
create table if not exists public.face_templates (
  id                  uuid primary key default gen_random_uuid(),
  entity_id           uuid references public.entities (id) on delete cascade,
  student_id          uuid not null references public.students (id) on delete cascade,
  embedding_encrypted bytea not null,
  algorithm           text not null default 'unknown',
  quality             smallint,
  sample_count        smallint not null default 1,
  created_by          uuid references public.profiles (id) on delete set null,
  created_at          timestamptz not null default now(),
  deleted_at          timestamptz
);

create index if not exists face_templates_student_idx
  on public.face_templates (student_id)
  where deleted_at is null;

drop trigger if exists trg_face_templates_entity on public.face_templates;
create trigger trg_face_templates_entity
  before insert on public.face_templates
  for each row execute function public.set_entity_default();

alter table public.face_templates enable row level security;

drop policy if exists face_templates_admin on public.face_templates;
create policy face_templates_admin on public.face_templates
  for all to authenticated
  using (public.has_any_role(array['developer', 'admin']::public.app_role[]))
  with check (public.has_any_role(array['developer', 'admin']::public.app_role[]));

drop policy if exists entity_scope on public.face_templates;
create policy entity_scope on public.face_templates
  as restrictive for all to authenticated
  using (entity_id = public.current_entity_id())
  with check (entity_id = public.current_entity_id());

-- ------------------------------------------------------------
-- 3) Audit akses biometrik
-- ------------------------------------------------------------
create table if not exists public.face_audit (
  id         uuid primary key default gen_random_uuid(),
  entity_id  uuid references public.entities (id) on delete cascade,
  student_id uuid references public.students (id) on delete set null,
  action     text not null check (action in ('enroll', 'verify', 'delete', 'consent', 'consent_revoke')),
  actor_id   uuid references public.profiles (id) on delete set null,
  ip         inet,
  created_at timestamptz not null default now()
);

create index if not exists face_audit_student_idx
  on public.face_audit (student_id, created_at desc);

drop trigger if exists trg_face_audit_entity on public.face_audit;
create trigger trg_face_audit_entity
  before insert on public.face_audit
  for each row execute function public.set_entity_default();

alter table public.face_audit enable row level security;

drop policy if exists face_audit_admin on public.face_audit;
create policy face_audit_admin on public.face_audit
  for all to authenticated
  using (public.has_any_role(array['developer', 'admin']::public.app_role[]))
  with check (public.has_any_role(array['developer', 'admin']::public.app_role[]));

drop policy if exists entity_scope on public.face_audit;
create policy entity_scope on public.face_audit
  as restrictive for all to authenticated
  using (entity_id = public.current_entity_id())
  with check (entity_id = public.current_entity_id());

-- ------------------------------------------------------------
-- 4) Flag modul — mati default
-- ------------------------------------------------------------
insert into public.feature_flags (key, label, category, description, enabled, sort_order) values
  ('module.face_recognition', 'Presensi Wajah', 'module',
   'Data biometrik dan persetujuan wali; mesin pengenalan belum aktif', false, 50)
on conflict (key) do nothing;
