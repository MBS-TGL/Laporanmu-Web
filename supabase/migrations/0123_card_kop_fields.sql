-- ============================================================
-- 0123: Data kop kartu pelajar — kota/kabupaten, logo lembaga, NBM penanda tangan
--
-- Tiga data yang dibutuhkan kartu pelajar tetapi belum ada sumbernya:
--   1. Kabupaten asal cetak (baris tanda tangan: "Tanggal, 8 Desember 2026")
--      → kolom `school_town` di school_settings.
--   2. Logo lembaga di kanan kop (Dikdasmen/Tut Wuri/…)
--      → kolom `agency_logo_url`. SENGAJA kosong: logo lembaga bukan aset yang
--        boleh digambar sendiri (R-23). Kartu hanya menampilkannya bila diunggah.
--   3. NBM kepala sekolah pada baris tanda tangan
--      → `resolve_signer` ikut mengembalikan `nbm` dari `teachers`.
--
-- `save_school_settings(jsonb)` memakai `jsonb_populate_record`, jadi kolom
-- baru langsung bisa disimpan tanpa mengubah RPC. `current_school_settings()`
-- memakai `select s.*`, jadi kolom baru ikut terbaca.
-- ============================================================

-- ------------------------------------------------------------
-- 1. Kolom baru (idempoten)
-- ------------------------------------------------------------
alter table public.school_settings
  add column if not exists school_town text;

alter table public.school_settings
  add column if not exists agency_logo_url text;

comment on column public.school_settings.school_town is
  'Kota/kabupaten untuk baris tanda tangan dokumen cetak (mis. "Tanggul"). Null = dicetak sebagai garis kosong.';

comment on column public.school_settings.agency_logo_url is
  'Logo lembaga di kanan kop (mis. Dikdasmen). Null = area kanan kop dibiarkan kosong, bukan logo karangan.';

-- ------------------------------------------------------------
-- 2. resolve_signer mengembalikan NBM penanda tangan.
--    Satu-satunya perubahan: `t.nbm` ikut dipilih dan dikembalikan.
-- ------------------------------------------------------------
create or replace function public.resolve_signer(
  p_position_key text,
  p_academic_year_id uuid default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_year uuid := p_academic_year_id;
  v_row  record;
begin
  if not public.is_staff() then
    raise exception 'Tidak berwenang membaca struktur jabatan';
  end if;

  if v_year is null then
    select id into v_year
      from public.academic_years
     where is_active and deleted_at is null
     order by created_at desc
     limit 1;
  end if;

  if v_year is null then
    return jsonb_build_object('found', false, 'reason', 'Tahun ajaran belum ditetapkan');
  end if;

  select sp.key,
         sp.label,
         sp.label_ar,
         t.id   as teacher_id,
         t.name as teacher_name,
         t.nbm  as teacher_nbm,
         pa.decree_no,
         pa.started_at
    into v_row
    from public.position_assignments pa
    join public.staff_positions sp on sp.id = pa.position_id
    join public.teachers t on t.id = pa.teacher_id
   where sp.key = p_position_key
     and pa.academic_year_id = v_year
     and pa.is_primary
     and pa.deleted_at is null
     and sp.deleted_at is null
     and t.deleted_at is null
     and (pa.entity_id is null or pa.entity_id = public.current_entity_id())
   order by (pa.entity_id is not null) desc, pa.created_at
   limit 1;

  if not found then
    return jsonb_build_object(
      'found', false,
      'reason', format('Jabatan %s belum ditetapkan untuk tahun ajaran ini', p_position_key)
    );
  end if;

  return jsonb_build_object(
    'found', true,
    'teacher_id', v_row.teacher_id,
    'name', v_row.teacher_name,
    'nbm', v_row.teacher_nbm,
    'title_id', v_row.label,
    'title_ar', v_row.label_ar,
    'decree_no', v_row.decree_no,
    'started_at', v_row.started_at,
    'academic_year_id', v_year
  );
end;
$$;

revoke execute on function public.resolve_signer(text, uuid) from public, anon;
grant execute on function public.resolve_signer(text, uuid) to authenticated;

notify pgrst, 'reload schema';

-- ------------------------------------------------------------
-- 3. Diagnostik: harus mengembalikan 2 baris. Kurang dari 2 = add column gagal.
-- ------------------------------------------------------------
select c.column_name
from information_schema.columns c
where c.table_schema = 'public'
  and c.table_name = 'school_settings'
  and c.column_name in ('school_town', 'agency_logo_url')
order by c.column_name;
