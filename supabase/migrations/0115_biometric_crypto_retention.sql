-- ============================================================
-- 0115: Kerangka enkripsi & retensi template wajah
--
-- Tujuan (BUKAN memasang mesin pengenalan wajah):
--   * Memberi jalur resmi untuk menulis/membaca embedding TERENKRIPSI.
--   * Konsentrasi kunci di satu tempat agar mudah dirotasi/dicabut.
--   * Menegakkan syarat consent + menghapus template saat consent dicabut.
--   * Retensi otomatis: template kedaluwarsa bila tidak diperbarui.
--
-- Kejujuran desain (baca sebelum dipakai):
--   1) `pgp_sym_encrypt` di sisi database. Kunci ada di tabel
--      `face_template_key` yang RLS-nya aktif TANPA policy baca, jadi tidak
--      ada jalur PostgREST untuk membacanya. TAPI siapa pun yang memegang
--      kredensial database (postgres/supabase_admin) tetap bisa membacanya.
--      Ini melindungi dari kebocoran lewat API/backup tabel biasa, BUKAN dari
--      operator database. Untuk perlindungan penuh, kunci harus dipindah ke
--      Supabase Vault / kms saat tersedia.
--   2) Embedding hanya bisa ditulis/dibaca lewat RPC `security definer`.
--      Kolom `embedding_encrypted` tidak pernah dikirim mentah ke klien.
--   3) Tidak ada foto mentah. Tidak ada verifikasi otomatis. Mesin pengenalan
--      tetap menunggu keputusan kebijakan.
--
-- Idempoten. Penomoran 0115.
-- ============================================================

create extension if not exists pgcrypto;

-- ------------------------------------------------------------
-- 1) Kunci enkripsi — tabel tertutup, hanya fungsi definer yang membaca
-- ------------------------------------------------------------
create table if not exists public.face_template_key (
  singleton  boolean primary key default true check (singleton),
  key        text not null,
  rotated_at timestamptz not null default now()
);

alter table public.face_template_key enable row level security;

-- Tolak semua akses langsung. Tanpa policy izin, satu-satunya jalan adalah
-- fungsi security definer di bawah.
drop policy if exists face_template_key_deny_all on public.face_template_key;
create policy face_template_key_deny_all on public.face_template_key
  for all to authenticated
  using (false)
  with check (false);

insert into public.face_template_key (singleton, key)
values (true, encode(gen_random_bytes(32), 'hex'))
on conflict (singleton) do nothing;

create or replace function public._face_key()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select key from public.face_template_key where singleton = true;
$$;

revoke execute on function public._face_key() from public, anon, authenticated;

-- Catatan izin: `security definer` membuat fungsi publik (enroll/read/delete)
-- berjalan sebagai pemilik, sehingga pemanggilan internal ke `_face_key`
-- tetap berhasil walau EXECUTE-nya dicabut dari `authenticated`.

-- ------------------------------------------------------------
-- 2) Kebijakan retensi per entity
-- ------------------------------------------------------------
create table if not exists public.biometric_retention (
  entity_id        uuid primary key references public.entities (id) on delete cascade,
  retention_days   integer not null default 365 check (retention_days between 30 and 3650),
  auto_delete      boolean not null default true,
  updated_by       uuid references public.profiles (id) on delete set null,
  updated_at       timestamptz not null default now()
);

alter table public.biometric_retention enable row level security;

drop policy if exists biometric_retention_admin on public.biometric_retention;
create policy biometric_retention_admin on public.biometric_retention
  for all to authenticated
  using (public.has_any_role(array['developer', 'admin']::public.app_role[]))
  with check (public.has_any_role(array['developer', 'admin']::public.app_role[]));

drop policy if exists entity_scope on public.biometric_retention;
create policy entity_scope on public.biometric_retention
  as restrictive for all to authenticated
  using (entity_id = public.current_entity_id())
  with check (entity_id = public.current_entity_id());

-- ------------------------------------------------------------
-- 3) Kolom tambahan pada face_templates
--     `updated_at` dipakai retensi; `consent_id` mengikat template ke
--     persetujuan yang berlaku saat pendaftaran.
-- ------------------------------------------------------------
alter table public.face_templates
  add column if not exists updated_at timestamptz not null default now(),
  add column if not exists consent_id uuid references public.biometric_consents (id) on delete set null;

create index if not exists face_templates_retention_idx
  on public.face_templates (entity_id, updated_at)
  where deleted_at is null;

-- ------------------------------------------------------------
-- 4) Helper: consent aktif wajib ada
-- ------------------------------------------------------------
create or replace function public._face_require_consent(p_student_id uuid)
returns uuid
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_consent uuid;
begin
  select id into v_consent
  from public.biometric_consents
  where student_id = p_student_id
    and revoked_at is null
    and entity_id = public.current_entity_id()
  limit 1;

  if v_consent is null then
    raise exception 'Persetujuan wali belum ada untuk santri ini';
  end if;
  return v_consent;
end;
$$;

revoke execute on function public._face_require_consent(uuid) from public, anon, authenticated;

-- ------------------------------------------------------------
-- 5) RPC tulis: simpan embedding (plaintext hanya lewat parameter fungsi)
-- ------------------------------------------------------------
create or replace function public.enroll_face_template(
  p_student_id uuid,
  p_embedding  text,
  p_algorithm  text default 'unknown',
  p_quality    smallint default null,
  p_sample_count smallint default 1
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_consent uuid;
  v_id uuid;
  v_actor uuid := auth.uid();
  v_ip inet;
begin
  if not public.has_any_role(array['developer', 'admin']::public.app_role[]) then
    raise exception 'Hanya admin yang boleh mendaftarkan biometrik';
  end if;
  if p_embedding is null or length(p_embedding) < 16 then
    raise exception 'Embedding tidak valid';
  end if;

  v_consent := public._face_require_consent(p_student_id);

  -- Satu template aktif per santri: perbarui bila sudah ada.
  select id into v_id
  from public.face_templates
  where student_id = p_student_id and deleted_at is null
  limit 1;

  if v_id is null then
    insert into public.face_templates (
      student_id, embedding_encrypted, algorithm, quality, sample_count,
      created_by, consent_id
    ) values (
      p_student_id,
      pgp_sym_encrypt(p_embedding, public._face_key()),
      coalesce(p_algorithm, 'unknown'),
      p_quality,
      coalesce(p_sample_count, 1),
      v_actor,
      v_consent
    )
    returning id into v_id;
  else
    update public.face_templates
       set embedding_encrypted = pgp_sym_encrypt(p_embedding, public._face_key()),
           algorithm    = coalesce(p_algorithm, algorithm),
           quality      = p_quality,
           sample_count = coalesce(p_sample_count, sample_count),
           consent_id   = v_consent,
           updated_at   = now()
     where id = v_id;
  end if;

  begin
    v_ip := nullif(current_setting('request.headers', true)::jsonb ->> 'x-forwarded-for', '')::inet;
  exception when others then
    v_ip := null;
  end;

  insert into public.face_audit (student_id, action, actor_id, ip)
  values (p_student_id, 'enroll', v_actor, v_ip);

  return v_id;
end;
$$;

revoke execute on function public.enroll_face_template(uuid, text, text, smallint, smallint) from public, anon;
grant execute on function public.enroll_face_template(uuid, text, text, smallint, smallint) to authenticated;

-- ------------------------------------------------------------
-- 6) RPC baca: hanya untuk keperluan verifikasi, selalu diaudit
-- ------------------------------------------------------------
create or replace function public.read_face_template(p_student_id uuid)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_enc bytea;
  v_actor uuid := auth.uid();
begin
  if not public.has_any_role(array['developer', 'admin']::public.app_role[]) then
    raise exception 'Hanya admin yang boleh membaca biometrik';
  end if;

  select embedding_encrypted into v_enc
  from public.face_templates
  where student_id = p_student_id
    and deleted_at is null
    and entity_id = public.current_entity_id()
  limit 1;

  if v_enc is null then
    return null;
  end if;

  insert into public.face_audit (student_id, action, actor_id)
  values (p_student_id, 'verify', v_actor);

  return pgp_sym_decrypt(v_enc, public._face_key());
end;
$$;

revoke execute on function public.read_face_template(uuid) from public, anon;
grant execute on function public.read_face_template(uuid) to authenticated;

-- ------------------------------------------------------------
-- 7) RPC hapus: hapus permanen + audit
-- ------------------------------------------------------------
create or replace function public.delete_face_template(p_student_id uuid)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer;
  v_actor uuid := auth.uid();
begin
  if not public.has_any_role(array['developer', 'admin']::public.app_role[]) then
    raise exception 'Hanya admin yang boleh menghapus biometrik';
  end if;

  update public.face_templates
     set deleted_at = now()
   where student_id = p_student_id
     and deleted_at is null
     and entity_id = public.current_entity_id();
  get diagnostics v_count = row_count;

  insert into public.face_audit (student_id, action, actor_id)
  values (p_student_id, 'delete', v_actor);

  return v_count;
end;
$$;

revoke execute on function public.delete_face_template(uuid) from public, anon;
grant execute on function public.delete_face_template(uuid) to authenticated;

-- ------------------------------------------------------------
-- 8) Hermetisasi: consent dicabut → template wajib hilang
--    Dijalankan di DB, bukan hanya di klien, agar pencabutan tidak bisa
--    "lupa" menghapus template.
-- ------------------------------------------------------------
create or replace function public.revoke_biometric_consent(p_consent_id uuid)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_student uuid;
  v_count integer;
  v_actor uuid := auth.uid();
begin
  if not public.has_any_role(array['developer', 'admin']::public.app_role[]) then
    raise exception 'Hanya admin yang boleh mencabut persetujuan';
  end if;

  select student_id into v_student
  from public.biometric_consents
  where id = p_consent_id
    and revoked_at is null
    and entity_id = public.current_entity_id();

  if v_student is null then
    raise exception 'Persetujuan tidak ditemukan atau sudah dicabut';
  end if;

  update public.biometric_consents set revoked_at = now() where id = p_consent_id;

  update public.face_templates
     set deleted_at = now()
   where student_id = v_student and deleted_at is null;
  get diagnostics v_count = row_count;

  insert into public.face_audit (student_id, action, actor_id)
  values (v_student, 'consent_revoke', v_actor);

  return v_count;
end;
$$;

revoke execute on function public.revoke_biometric_consent(uuid) from public, anon;
grant execute on function public.revoke_biometric_consent(uuid) to authenticated;

-- ------------------------------------------------------------
-- 9) Retensi otomatis
-- ------------------------------------------------------------
create or replace function public.purge_expired_face_templates()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer := 0;
  v_row record;
begin
  for v_row in
    select ft.id, ft.student_id, ft.entity_id
    from public.face_templates ft
    left join public.biometric_retention r on r.entity_id = ft.entity_id
    where ft.deleted_at is null
      and coalesce(r.auto_delete, true)
      and ft.updated_at < now() - make_interval(days => coalesce(r.retention_days, 365))
  loop
    update public.face_templates set deleted_at = now() where id = v_row.id;
    insert into public.face_audit (student_id, action, actor_id)
    values (v_row.student_id, 'delete', null);
    v_count := v_count + 1;
  end loop;

  return v_count;
end;
$$;

revoke execute on function public.purge_expired_face_templates() from public, anon, authenticated;

-- Jadwal harian, hanya bila pg_cron tersedia (pola 0101/0098).
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    begin
      execute 'select cron.unschedule(''purge-face-templates'')';
    exception when others then
      null;
    end;
    execute 'select cron.schedule(''purge-face-templates'', ''15 19 * * *'', ''select public.purge_expired_face_templates()'')';
  end if;
end $$;
