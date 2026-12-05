-- ============================================================
-- 0094: Persuratan — satu arsip surat + nomor berurutan dari DB
--
-- Masalah yang diselesaikan:
--   1. `generateLetterNumber()` di klien memakai Math.random() dan unit
--      hardcoded "SMPM-4", sehingga nomor surat acak (bisa bertabrakan)
--      dan hanya benar untuk satu sekolah.
--   2. `official_letters.type` hanya mengizinkan 3 surat BK dan
--      `student_id` wajib, sehingga surat tugas/undangan/sertifikat dan
--      surat masuk tidak punya tempat.
--
-- Isi migrasi:
--   1. Extend official_letters (aditif; surat BK yang sudah tercetak sah).
--   2. numbering_rules + letter_sequences.
--   3. next_letter_number() — atomik, satu statement, aman paralel.
--   4. verify_official_letter() diperluas (student_name boleh null).
--   5. Specs surat: source of truth tipe & kelompok surat.
--   6. Backfill academic_year_id & entity_id baris lama.
--
-- Surat BK (panggilan/peringatan/pujian) TETAP sah: sama-sama
-- 'outgoing' + group 'bk'. Tidak ada perubahan nilai lama.
-- ============================================================

-- ------------------------------------------------------------
-- 1. Perluas official_letters
-- ------------------------------------------------------------
alter table public.official_letters
  add column if not exists direction text not null default 'outgoing',
  add column if not exists group_key text not null default 'bk',
  add column if not exists recipient text,
  add column if not exists sender text,
  add column if not exists file_url text,
  add column if not exists numbering_rule_id uuid,
  add column if not exists academic_year_id uuid references public.academic_years (id),
  add column if not exists entity_id uuid references public.entities (id);

-- student_id tidak lagi wajib: surat tugas dan undangan tidak terikat santri.
alter table public.official_letters
  alter column student_id drop not null;

-- Jenis surat diperluas. Nama constraint lama dilepas dulu supaya migrasi
-- idempoten; tiga nilai lama tetap diterima.
do $$
declare
  v_name text;
begin
  -- Buang constraint lama yang membatasi type ke 3 nilai.
  for v_name in
    select conname
      from pg_constraint
     where conrelid = 'public.official_letters'::regclass
       and contype = 'c'
       and pg_get_constraintdef(oid) like '%' || 'panggilan' || '%'
  loop
    execute format('alter table public.official_letters drop constraint %I', v_name);
  end loop;

  -- Buang constraint milik migrasi ini agar bisa dibuat ulang.
  for v_name in
    select conname
      from pg_constraint
     where conrelid = 'public.official_letters'::regclass
       and conname in (
         'official_letters_type_check',
         'official_letters_direction_check',
         'official_letters_group_check'
       )
  loop
    execute format('alter table public.official_letters drop constraint %I', v_name);
  end loop;
end $$;

alter table public.official_letters
  add constraint official_letters_type_check
  check (type in (
    'panggilan', 'peringatan', 'pujian',
    'tugas', 'undangan', 'keterangan', 'sertifikat', 'rekomendasi', 'umum'
  ));

alter table public.official_letters
  add constraint official_letters_direction_check
  check (direction in ('outgoing', 'incoming'));

alter table public.official_letters
  add constraint official_letters_group_check
  check (group_key in ('bk', 'general', 'kedinasan', 'akademik'));

-- Surat BK selalu ditujukan ke satu santri (wali/orang tua). Kelompok lain
-- boleh tanpa santri. Ditegakkan di DB, bukan hanya di form, karena
-- `student_id` sudah tidak NOT NULL dan cetak surat butuh nama penerima.
do $$
declare
  v_name text;
begin
  for v_name in
    select conname
      from pg_constraint
     where conrelid = 'public.official_letters'::regclass
       and conname = 'official_letters_bk_student_check'
  loop
    execute format('alter table public.official_letters drop constraint %I', v_name);
  end loop;
end $$;

alter table public.official_letters
  add constraint official_letters_bk_student_check
  check (group_key <> 'bk' or student_id is not null);

create index if not exists official_letters_direction_idx
  on public.official_letters (direction, issued_date desc) where deleted_at is null;
create index if not exists official_letters_year_idx
  on public.official_letters (academic_year_id) where deleted_at is null;

-- Backfill tahun dari tanggal terbit, entity dari santri (surat BK selalu
-- punya student_id). Baris tanpa tahun yang bisa diresolusi dibiarkan null.
--
-- Trigger user dimatikan selama backfill, pola yang sama dengan 0092:
-- `0094_ops_year_followup.sql` dari sesi lain bisa sudah memasang
-- `guard_year` di tabel ini, dan backfill pada tahun terkunci akan ditolak
-- `P0001`. Disable ini ikut ter-rollback bila backfill gagal (satu file =
-- satu transaksi), jadi trigger tidak pernah tertinggal mati.
do $$
begin
  if to_regclass('public.official_letters') is not null then
    alter table public.official_letters disable trigger user;
  end if;
end $$;

do $$
declare
  v_default uuid;
begin
  select id into v_default
    from public.entities
   where deleted_at is null and is_active
   order by sort_order, created_at
   limit 1;

  update public.official_letters l
     set academic_year_id = public.resolve_academic_year(l.issued_date)
   where l.academic_year_id is null;

  update public.official_letters l
     set entity_id = s.entity_id
    from public.students s
   where l.student_id = s.id and l.entity_id is null;

  update public.official_letters
     set entity_id = v_default
   where entity_id is null and v_default is not null;
end $$;

do $$
begin
  if to_regclass('public.official_letters') is not null then
    alter table public.official_letters enable trigger user;
  end if;
end $$;

-- `0093_entity_coverage.sql` sudah memasang `entity_id`, trigger
-- `trg_entity_default`, dan policy `entity_scope` di tabel ini. Bagian di
-- bawah hanya jaring pengaman bila migrasi itu belum dijalankan; nama
-- trigger sengaja SAMA agar tidak ada dua trigger default entity.

-- Tahunan: menolak tulis pada tahun terkunci (docs/ARCHIVE.md).
-- `0094_ops_year_followup.sql` memasang trigger dengan nama yang sama.
drop trigger if exists trg_official_letters_year on public.official_letters;
create trigger trg_official_letters_year
  before insert or update or delete on public.official_letters
  for each row execute function public.guard_year('issued_date');

drop policy if exists entity_scope on public.official_letters;
create policy entity_scope on public.official_letters
  as restrictive for all to authenticated
  using (entity_id = public.current_entity_id())
  with check (entity_id = public.current_entity_id());

-- ------------------------------------------------------------
-- 2. Aturan nomor + penomoran berurutan
--
-- Idempotensi: `create table if not exists` TIDAK menambah kolom ke tabel
-- yang sudah dibuat percobaan migrasi yang gagal. Percobaan pertama pernah
-- membuat `numbering_rules` tanpa `letter_type`/`code`, sehingga index di
-- bawah gagal dengan 42703.
--
-- Tabel versi lama itu hanya berisi seed bawaan migrasi yang belum pernah
-- berhasil (bukan data pengguna), jadi aman dibuang dan dibuat ulang dengan
-- definisi final. Deteksinya lewat keberadaan kolom `letter_type`, bukan
-- lewat nama versi.
-- ------------------------------------------------------------
do $$
begin
  if to_regclass('public.numbering_rules') is not null
     and not exists (
       select 1
         from information_schema.columns
        where table_schema = 'public'
          and table_name = 'numbering_rules'
          and column_name = 'letter_type'
     ) then
    -- `letter_sequences` merujuk tabel ini lewat FK, jadi harus dibuang lebih
    -- dulu. Kedua tabel hanya berisi data percobaan yang gagal; tidak ada
    -- surat yang pernah terbit, sehingga penghitung tidak perlu dipertahankan.
    drop table if exists public.letter_sequences;
    drop table public.numbering_rules;
  end if;
end $$;

create table if not exists public.numbering_rules (
  id           uuid primary key default gen_random_uuid(),
  name         text not null,
  unit_code    text not null,
  group_key    text not null default 'general'
    check (group_key in ('bk', 'general', 'kedinasan', 'akademik')),
  -- Satu aturan berlaku untuk satu jenis surat. Per kelompok saja tidak
  -- cukup: Surat Keterangan dan Surat Umum sama-sama 'general' tetapi butuh
  -- urutan dan prefix sendiri (SKET vs SU).
  letter_type  text not null default 'umum'
    check (letter_type in (
      'panggilan', 'peringatan', 'pujian',
      'tugas', 'undangan', 'keterangan', 'sertifikat', 'rekomendasi', 'umum'
    )),
  code         text not null default '',
  -- Format dengan placeholder {seq} {code} {unit} {roman_month} {month} {year}.
  format       text not null default '{seq:3}/{code}/{unit}/{roman_month}/{year}',
  -- year | month | never. Menentukan kunci periode penghitung.
  reset_period text not null default 'year'
    check (reset_period in ('year', 'month', 'never')),
  is_default   boolean not null default false,
  entity_id    uuid references public.entities (id),
  deleted_at   timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

-- Satu aturan aktif per jenis surat per entity: dua aturan untuk jenis yang
-- sama akan membuat penomoran bercabang tanpa alasan.
drop index if exists public.numbering_rules_type_unique;
create unique index if not exists numbering_rules_type_unique
  on public.numbering_rules (entity_id, letter_type)
  where deleted_at is null;

-- Index lama menunjuk `group_key`; nama yang sama tidak boleh dipakai untuk
-- kolom berbeda, jadi dilepas dulu.
drop index if exists public.numbering_rules_active_idx;
create index if not exists numbering_rules_active_idx
  on public.numbering_rules (letter_type) where deleted_at is null;

drop trigger if exists trg_numbering_rules_updated_at on public.numbering_rules;
create trigger trg_numbering_rules_updated_at
  before update on public.numbering_rules
  for each row execute function public.set_updated_at();

drop trigger if exists trg_numbering_rules_entity on public.numbering_rules;
create trigger trg_numbering_rules_entity
  before insert on public.numbering_rules
  for each row execute function public.set_entity_default();

alter table public.numbering_rules enable row level security;

drop policy if exists "numbering_rules_select" on public.numbering_rules;
drop policy if exists "numbering_rules_insert" on public.numbering_rules;
drop policy if exists "numbering_rules_update" on public.numbering_rules;
drop policy if exists "numbering_rules_delete" on public.numbering_rules;
drop policy if exists entity_scope on public.numbering_rules;

create policy "numbering_rules_select" on public.numbering_rules
  for select to authenticated using (public.is_staff());
create policy "numbering_rules_insert" on public.numbering_rules
  for insert to authenticated with check (public.is_staff_writer());
create policy "numbering_rules_update" on public.numbering_rules
  for update to authenticated
  using (public.is_staff_writer()) with check (public.is_staff_writer());
create policy "numbering_rules_delete" on public.numbering_rules
  for delete to authenticated using (public.is_staff_deleter());
create policy entity_scope on public.numbering_rules
  as restrictive for all to authenticated
  using (entity_id = public.current_entity_id())
  with check (entity_id = public.current_entity_id());

-- Penghitung per (aturan, periode). Bukan per entitas: nomor surat hanya
-- unik di dalam aturan, dan aturan sudah per entitas.
create table if not exists public.letter_sequences (
  rule_id    uuid not null references public.numbering_rules (id) on delete cascade,
  period_key text not null,
  last_seq   integer not null default 0,
  updated_at timestamptz not null default now(),
  primary key (rule_id, period_key)
);

alter table public.letter_sequences enable row level security;
-- Tanpa policy: hanya RPC security definer yang boleh menyentuh tabel ini.

-- ------------------------------------------------------------
-- 3. Penomoran atomik
--    Satu INSERT ... ON CONFLICT DO UPDATE, jadi dua pemanggilan paralel
--    tidak pernah mendapat nomor yang sama. Tidak ada select max()+1.
-- ------------------------------------------------------------
create or replace function public.next_letter_number(
  p_rule_id uuid,
  p_date date default current_date
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_rule   public.numbering_rules;
  v_period text;
  v_seq    integer;
  v_roman  text := '';
  v_number text;
begin
  if not public.is_staff_writer() then
    raise exception 'Tidak berwenang menerbitkan nomor surat';
  end if;

  select * into v_rule
    from public.numbering_rules
   where id = p_rule_id and deleted_at is null;
  if not found then
    raise exception 'Aturan penomoran tidak ditemukan';
  end if;
  if v_rule.entity_id is not null and v_rule.entity_id <> public.current_entity_id() then
    raise exception 'Aturan penomoran ini milik lembaga lain';
  end if;

  v_period := case v_rule.reset_period
    when 'month' then to_char(p_date, 'YYYY-MM')
    when 'year'  then to_char(p_date, 'YYYY')
    else 'all'
  end;

  insert into public.letter_sequences as ls (rule_id, period_key, last_seq, updated_at)
  values (p_rule_id, v_period, 1, now())
  on conflict (rule_id, period_key) do update
    set last_seq = ls.last_seq + 1,
        updated_at = now()
  returning last_seq into v_seq;

  v_roman := case extract(month from p_date)::int
    when 1 then 'I'    when 2 then 'II'   when 3 then 'III'
    when 4 then 'IV'   when 5 then 'V'    when 6 then 'VI'
    when 7 then 'VII'  when 8 then 'VIII' when 9 then 'IX'
    when 10 then 'X'   when 11 then 'XI'  else 'XII'
  end;

  -- Garansi anti-tabrakan: urutan dinaikkan per periode, jadi `{seq}` saja
  -- sudah unik. Bila format kustom tidak memuatnya, tambahkan di belakang
  -- tanpa mengubah format yang sudah dipilih sekolah.
  v_number := v_rule.format;
  if position('{seq' in v_number) = 0 then
    v_number := v_number || '-{seq}';
  end if;

  v_number := replace(v_number, '{seq:3}', lpad(v_seq::text, 3, '0'));
  v_number := replace(v_number, '{seq}', v_seq::text);
  v_number := replace(v_number, '{code}', v_rule.code);
  v_number := replace(v_number, '{unit}', v_rule.unit_code);
  v_number := replace(v_number, '{roman_month}', v_roman);
  v_number := replace(v_number, '{month}', lpad(extract(month from p_date)::int::text, 2, '0'));
  v_number := replace(v_number, '{year}', extract(year from p_date)::int::text);

  return jsonb_build_object(
    'number', v_number,
    'seq', v_seq,
    'period_key', v_period,
    'rule_id', p_rule_id
  );
end;
$$;

revoke execute on function public.next_letter_number(uuid, date) from public, anon;
grant execute on function public.next_letter_number(uuid, date) to authenticated;

-- ------------------------------------------------------------
-- 3b. Pratinjau nomor berikutnya TANPA menaikkan urutan.
--     Nomor hanya benar-benar dipakai saat surat diterbitkan, sehingga
--     pengguna yang membuka form lalu batal tidak menghanguskan nomor.
-- ------------------------------------------------------------
create or replace function public.peek_letter_number(
  p_rule_id uuid,
  p_date date default current_date
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_rule   public.numbering_rules;
  v_period text;
  v_next   integer;
  v_roman  text := '';
  v_number text;
begin
  if not public.is_staff() then
    raise exception 'Tidak berwenang membaca nomor surat';
  end if;

  select * into v_rule
    from public.numbering_rules
   where id = p_rule_id and deleted_at is null;
  if not found then
    raise exception 'Aturan penomoran tidak ditemukan';
  end if;

  v_period := case v_rule.reset_period
    when 'month' then to_char(p_date, 'YYYY-MM')
    when 'year'  then to_char(p_date, 'YYYY')
    else 'all'
  end;

  select coalesce(last_seq, 0) + 1 into v_next
    from public.letter_sequences
   where rule_id = p_rule_id and period_key = v_period;
  v_next := coalesce(v_next, 1);

  v_roman := case extract(month from p_date)::int
    when 1 then 'I'    when 2 then 'II'   when 3 then 'III'
    when 4 then 'IV'   when 5 then 'V'    when 6 then 'VI'
    when 7 then 'VII'  when 8 then 'VIII' when 9 then 'IX'
    when 10 then 'X'   when 11 then 'XI'  else 'XII'
  end;

  v_number := v_rule.format;
  if position('{seq' in v_number) = 0 then
    v_number := v_number || '-{seq}';
  end if;

  v_number := replace(v_number, '{seq:3}', lpad(v_next::text, 3, '0'));
  v_number := replace(v_number, '{seq}', v_next::text);
  v_number := replace(v_number, '{code}', v_rule.code);
  v_number := replace(v_number, '{unit}', v_rule.unit_code);
  v_number := replace(v_number, '{roman_month}', v_roman);
  v_number := replace(v_number, '{month}', lpad(extract(month from p_date)::int::text, 2, '0'));
  v_number := replace(v_number, '{year}', extract(year from p_date)::int::text);

  return jsonb_build_object('number', v_number, 'seq', v_next, 'period_key', v_period);
end;
$$;

revoke execute on function public.peek_letter_number(uuid, date) from public, anon;
grant execute on function public.peek_letter_number(uuid, date) to authenticated;

-- ------------------------------------------------------------
-- 3c. Terbitkan surat dalam satu transaksi.
--     Nomor diambil dan baris di-insert pada transaksi yang sama, jadi
--     tidak mungkin ada surat terbit tanpa nomor, atau nomor terpakai
--     dua kali.
--
-- `drop function` wajib: fungsi ini mengembalikan tipe baris
-- `public.official_letters`, dan tipe itu berubah saat kolom baru
-- ditambahkan di bagian 1 (42P13 "cannot change return type").
-- ------------------------------------------------------------
drop function if exists public.issue_official_letter(jsonb);

create function public.issue_official_letter(p_payload jsonb)
returns public.official_letters
language plpgsql
security definer
set search_path = public
as $$
declare
  v_type      text := p_payload ->> 'type';
  v_group     text := p_payload ->> 'group_key';
  v_date      date := coalesce((p_payload ->> 'issued_date')::date, current_date);
  v_rule      uuid := nullif(p_payload ->> 'numbering_rule_id', '')::uuid;
  v_student   uuid := nullif(p_payload ->> 'student_id', '')::uuid;
  v_number    jsonb;
  v_token     text;
  v_row       public.official_letters;
  v_chars     text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_i         integer;
begin
  if not public.is_staff_writer() then
    raise exception 'Tidak berwenang menerbitkan surat';
  end if;

  if v_group = 'bk' and v_student is null then
    raise exception 'Surat bimbingan konseling wajib terikat ke satu santri';
  end if;

  -- Aturan: pakai yang diminta bila sah, selain itu aturan jenis surat ini.
  if v_rule is null then
    select id into v_rule
      from public.numbering_rules
     where letter_type = v_type
       and deleted_at is null
       and (entity_id is null or entity_id = public.current_entity_id())
     order by is_default desc, created_at
     limit 1;
  end if;

  if v_rule is null then
    raise exception 'Belum ada aturan penomoran untuk jenis surat ini'
      using errcode = 'P0001';
  end if;

  v_number := public.next_letter_number(v_rule, v_date);

  -- Token verifikasi 12 karakter, sama panjang dengan token lama.
  v_token := 'LT-';
  for v_i in 1..12 loop
    v_token := v_token || substr(v_chars, 1 + floor(random() * length(v_chars))::int, 1);
  end loop;

  insert into public.official_letters (
    student_id, type, group_key, direction, letter_no, subject, body_text,
    verify_token, issued_date, recipient, sender, numbering_rule_id,
    related_report_id, academic_year_id
  ) values (
    v_student,
    v_type,
    v_group,
    coalesce(nullif(p_payload ->> 'direction', ''), 'outgoing'),
    v_number ->> 'number',
    btrim(p_payload ->> 'subject'),
    btrim(coalesce(p_payload ->> 'body_text', '')),
    v_token,
    v_date,
    nullif(p_payload ->> 'recipient', ''),
    nullif(p_payload ->> 'sender', ''),
    v_rule,
    nullif(p_payload ->> 'related_report_id', '')::uuid,
    public.resolve_academic_year(v_date)
  )
  returning * into v_row;

  return v_row;
end;
$$;

revoke execute on function public.issue_official_letter(jsonb) from public, anon;
grant execute on function public.issue_official_letter(jsonb) to authenticated;

-- ------------------------------------------------------------
-- 4. Verifikasi publik: student_name boleh null, tambah direction/group
--    Bentuk respons hanya BERTAMBAH, sehingga QR yang sudah tercetak
--    di surat BK lama tetap valid.
-- ------------------------------------------------------------
create or replace function public.verify_official_letter(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_letter record;
begin
  select
    ol.id,
    ol.letter_no,
    ol.type,
    ol.group_key,
    ol.direction,
    ol.subject,
    ol.body_text,
    ol.issued_date,
    ol.recipient,
    s.name as student_name,
    s.registration_code,
    c.name as class_name
  into v_letter
  from public.official_letters ol
  left join public.students s on s.id = ol.student_id
  left join public.classes c on c.id = s.class_id
  where ol.verify_token = trim(p_token)
    and ol.deleted_at is null;

  if not found then
    return jsonb_build_object('valid', false, 'error', 'Surat tidak ditemukan atau token tidak valid.');
  end if;

  return jsonb_build_object(
    'valid', true,
    'letter_no', v_letter.letter_no,
    'type', v_letter.type,
    'group_key', v_letter.group_key,
    'direction', v_letter.direction,
    'subject', v_letter.subject,
    'body_text', v_letter.body_text,
    'issued_date', v_letter.issued_date,
    'recipient', v_letter.recipient,
    'student_name', v_letter.student_name,
    'registration_code', v_letter.registration_code,
    'class_name', v_letter.class_name
  );
end;
$$;

revoke execute on function public.verify_official_letter(text) from public;
grant execute on function public.verify_official_letter(text) to anon, authenticated;

-- ------------------------------------------------------------
-- 5. Specs surat: satu-satunya daftar tipe, kelompok, dan prefix
--
-- `drop function` wajib: `returns table (...)` adalah OUT parameter, dan
-- `create or replace` menolak perubahan tipe kembalian (42P13). Percobaan
-- migrasi sebelumnya sempat membuat fungsi ini dengan kolom output bernama
-- `type`; nama itu juga bentrok dengan kata kunci SQL.
-- ------------------------------------------------------------
drop function if exists public.official_letter_specs();

create function public.official_letter_specs()
returns table (letter_type text, group_key text, label text, prefix text, needs_student boolean)
language sql
immutable
as $$
  values
    ('panggilan',  'bk',        'Surat Panggilan',            'SP-ORTU',   true),
    ('peringatan', 'bk',        'Surat Peringatan (SP)',      'SP-SANTRI', true),
    ('pujian',     'bk',        'Surat Pujian / Prestasi',    'PIAGAM',    true),
    ('tugas',      'kedinasan', 'Surat Tugas',                'ST',        false),
    ('undangan',   'kedinasan', 'Surat Undangan',             'UND',       false),
    ('keterangan', 'general',   'Surat Keterangan',           'SKET',      false),
    ('sertifikat', 'akademik',  'Sertifikat',                 'SERT',      false),
    ('rekomendasi', 'akademik', 'Surat Rekomendasi',          'REKOM',     true),
    ('umum',       'general',   'Surat Umum',                 'SU',        false)
$$;

grant execute on function public.official_letter_specs() to authenticated;

-- ------------------------------------------------------------
-- 6. Seed aturan penomoran: satu aturan per jenis surat per entity.
--    Unit dari kode entity, prefix dari `official_letter_specs()`, sehingga
--    Surat Keterangan dan Surat Umum tidak berbagi urutan meski satu
--    kelompok. Format contoh: 001/SKET/MBS-TANGGUL/III/2026.
--
--    Jalankan ulang file ini setelah menambah entity baru: seed hanya
--    membuat aturan untuk entity yang sudah ada saat migrasi dijalankan.
-- ------------------------------------------------------------
insert into public.numbering_rules
  (name, unit_code, group_key, letter_type, code, format, reset_period, is_default, entity_id)
select
  'Penomoran ' || s.label,
  upper(coalesce(nullif(regexp_replace(e.code, '[^A-Za-z0-9]', '', 'g'), ''), 'SEKOLAH')),
  s.group_key,
  s.letter_type,
  s.prefix,
  '{seq:3}/{code}/{unit}/{roman_month}/{year}',
  'year',
  true,
  e.id
from public.entities e
cross join public.official_letter_specs() s
where e.deleted_at is null and e.is_active
  and not exists (
    select 1 from public.numbering_rules r
     where r.entity_id = e.id
       and r.letter_type = s.letter_type
       and r.deleted_at is null
  );
