-- ============================================================
-- 0116: Tutup jalur tulis langsung ke tabel biometrik
--
-- Temuan (audit setelah 0115):
--   0112 memberi admin policy `for all` pada `face_templates`,
--   `biometric_consents`, dan `face_audit`, dan Supabase memberi hak
--   INSERT/UPDATE/DELETE tabel kepada role `authenticated`. Akibatnya admin
--   bisa menulis LANGSUNG lewat PostgREST, melewati:
--     - syarat consent (`_face_require_consent`),
--     - enkripsi (`pgp_sym_encrypt` di `enroll_face_template`),
--     - pencatatan audit.
--   RPC di 0115 jadi formalitas, bukan satu-satunya pintu.
--
-- Perbaikan:
--   1) Cabut INSERT/UPDATE/DELETE tabel dari `authenticated` dan `anon`.
--      SELECT tetap diizinkan, tetapi untuk `face_templates` dibatasi
--      per kolom agar ciphertext tidak pernah terkirim ke klien.
--   2) Semua tulis lewat RPC `security definer` (berjalan sebagai pemilik,
--      tidak terpengaruh pencabutan hak di atas).
--   3) Tambah RPC `record_biometric_consent` supaya pencatatan persetujuan
--      juga tidak lagi lewat INSERT langsung dari klien.
--
-- Catatan: repo tidak memakai `force row level security`, jadi pemilik tabel
-- (postgres) tidak terpengaruh — perilaku RPC tetap sama seperti 0115.
-- Idempoten. Penomoran 0116.
-- ============================================================

-- ------------------------------------------------------------
-- 1) Cabut jalur tulis langsung
-- ------------------------------------------------------------
revoke insert, update, delete, truncate on public.face_templates from authenticated, anon;
revoke insert, update, delete, truncate on public.biometric_consents from authenticated, anon;
revoke insert, update, delete, truncate on public.face_audit from authenticated, anon;

-- `face_templates`: baca metadata saja. Tanpa ini, `select('*')` mengembalikan
-- ciphertext ke browser — bukan plaintext, tapi tidak perlu dan memperbesar
-- permukaan risiko (mis. bila kunci bocor, ciphertext sudah ada di klien).
revoke select on public.face_templates from authenticated, anon;
grant select (
  id, entity_id, student_id, algorithm, quality, sample_count,
  created_by, created_at, updated_at, deleted_at, consent_id
) on public.face_templates to authenticated;

-- Konsentrasi dan audit boleh dibaca utuh oleh admin (dibatasi RLS di 0112).
grant select on public.biometric_consents to authenticated;
grant select on public.face_audit to authenticated;

-- ------------------------------------------------------------
-- 2) RPC pencatatan persetujuan (menggantikan INSERT langsung dari klien)
-- ------------------------------------------------------------
create or replace function public.record_biometric_consent(
  p_student_id    uuid,
  p_guardian_name text,
  p_document_url  text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
  v_actor uuid := auth.uid();
begin
  if not public.has_any_role(array['developer', 'admin']::public.app_role[]) then
    raise exception 'Hanya admin yang boleh mencatat persetujuan biometrik';
  end if;
  if p_guardian_name is null or length(trim(p_guardian_name)) < 2 then
    raise exception 'Nama wali wajib diisi';
  end if;
  if not exists (
    select 1 from public.students
    where id = p_student_id and deleted_at is null
  ) then
    raise exception 'Santri tidak ditemukan';
  end if;

  -- Unique partial index 0112 menjaga satu konsen aktif per santri.
  insert into public.biometric_consents (
    student_id, guardian_name, document_url, created_by
  ) values (
    p_student_id, trim(p_guardian_name), nullif(trim(p_document_url), ''), v_actor
  )
  returning id into v_id;

  insert into public.face_audit (student_id, action, actor_id)
  values (p_student_id, 'consent', v_actor);

  return v_id;
end;
$$;

revoke execute on function public.record_biometric_consent(uuid, text, text) from public, anon;
grant execute on function public.record_biometric_consent(uuid, text, text) to authenticated;

-- ------------------------------------------------------------
-- 3) Verifikasi cepat untuk operator (dijalankan manual bila perlu)
--    Hasil yang diharapkan: privilege_type hanya SELECT (dan kolom terbatas)
--    untuk `authenticated` pada ketiga tabel.
--
--    select table_name, privilege_type
--      from information_schema.role_table_grants
--     where grantee = 'authenticated'
--       and table_name in ('face_templates','biometric_consents','face_audit');
-- ------------------------------------------------------------
