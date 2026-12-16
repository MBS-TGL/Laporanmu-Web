-- ============================================================
-- 0167: Ekspor PDF resmi — nama yayasan di kop + penomoran dokumen
--
-- 1. school_settings.agency_name: baris yayasan/lembaga induk di kop PDF.
--    Sepasang dengan agency_logo_url (0123), disimpan per entity lewat
--    save_school_settings(jsonb) yang memakai jsonb_populate_record.
-- 2. export_sequences + next_export_number(): urutan resmi per entity,
--    jenis laporan, dan tahun. Atomik lewat INSERT ... ON CONFLICT DO UPDATE
--    (bukan select max()+1), sehingga ekspor paralel tidak pernah bertabrakan.
--    Format: LAP/{KODE}/{001}/{BULAN_ROMAWI}/{TAHUN}
--
-- Tidak memakai numbering_rules milik surat karena aturan surat terikat
-- jenis surat dan periode; ekspor laporan butuh kode dinamis per laporan.
-- ============================================================

alter table public.school_settings
  add column if not exists agency_name text;

comment on column public.school_settings.agency_name is
  'Nama yayasan/lembaga induk untuk baris kop dokumen PDF. Null = baris tidak dicetak.';

-- ------------------------------------------------------------
-- 1. Penghitung nomor dokumen ekspor
-- ------------------------------------------------------------
create table if not exists public.export_sequences (
  entity_id  uuid not null references public.entities (id),
  code       text not null,
  period_key text not null,
  last_seq   integer not null default 0,
  updated_at timestamptz not null default now(),
  primary key (entity_id, code, period_key)
);

alter table public.export_sequences enable row level security;
-- Tanpa policy: hanya RPC security definer yang boleh menyentuh tabel ini.

create or replace function public.next_export_number(
  p_code text,
  p_date date default current_date
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_entity uuid := public.current_entity_id();
  v_code   text;
  v_period text;
  v_seq    integer;
  v_roman  text := '';
begin
  if not public.is_staff() then
    raise exception 'Tidak berwenang menerbitkan nomor laporan';
  end if;
  if v_entity is null then
    raise exception 'Entity aktif belum ditetapkan';
  end if;

  v_code := upper(regexp_replace(
    coalesce(nullif(btrim(p_code), ''), 'LAPORAN'),
    '[^A-Za-z0-9]+', '-', 'g'
  ));
  v_code := left(btrim(v_code, '-'), 32);
  if v_code = '' then
    v_code := 'LAPORAN';
  end if;

  v_period := to_char(p_date, 'YYYY');

  insert into public.export_sequences as es (entity_id, code, period_key, last_seq, updated_at)
  values (v_entity, v_code, v_period, 1, now())
  on conflict (entity_id, code, period_key) do update
    set last_seq = es.last_seq + 1,
        updated_at = now()
  returning last_seq into v_seq;

  v_roman := case extract(month from p_date)::int
    when 1 then 'I'    when 2 then 'II'   when 3 then 'III'
    when 4 then 'IV'   when 5 then 'V'    when 6 then 'VI'
    when 7 then 'VII'  when 8 then 'VIII' when 9 then 'IX'
    when 10 then 'X'   when 11 then 'XI'  else 'XII'
  end;

  return jsonb_build_object(
    'number', format(
      'LAP/%s/%s/%s/%s',
      v_code,
      lpad(v_seq::text, 3, '0'),
      v_roman,
      extract(year from p_date)::int
    ),
    'seq', v_seq,
    'period_key', v_period,
    'code', v_code
  );
end;
$$;

revoke execute on function public.next_export_number(text, date) from public, anon;
grant execute on function public.next_export_number(text, date) to authenticated;

notify pgrst, 'reload schema';

-- ------------------------------------------------------------
-- 2. Diagnostik: harus mengembalikan 2 baris.
-- ------------------------------------------------------------
select c.column_name
from information_schema.columns c
where c.table_schema = 'public'
  and c.table_name = 'school_settings'
  and c.column_name = 'agency_name';

select to_regclass('public.export_sequences') as export_sequences;
