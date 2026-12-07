-- ============================================================
-- 0099: Perbaikan index pemegang utama per entity
--
-- Bug di `0093_staff_positions_org.sql`: unique index pemegang utama
-- dibangun atas (position_id, academic_year_id) saja. `staff_positions`
-- bersifat global (tanpa entity_id), sehingga dua lembaga tidak bisa
-- sama-sama memiliki "Kepala Sekolah" utama pada tahun ajaran yang sama:
-- baris lembaga kedua ditolak sebagai duplikat milik lembaga pertama.
--
-- Index lama sudah terpasang di DB produksi, jadi 0093 tidak diubah (file
-- yang sudah dijalankan tidak boleh diedit). Perbaikan dikirim sebagai
-- migrasi baru yang idempoten.
--
-- Nomor 0099: 0096, 0097, dan 0098 sudah dipakai pekerjaan paralel
-- (finalize trigger, nav badges, lapisan analitik).
-- ============================================================

-- Unique index lama tidak menyertakan entity. Lepas lalu buat ulang.
drop index if exists public.position_assignments_primary_unique;

-- `coalesce` wajib: unique index menganggap NULL berbeda satu sama lain,
-- sehingga tanpa ini dua baris tanpa entity tetap lolos. Nilai nol UUID
-- dipakai sebagai penanda "tanpa entity", bukan data sah.
create unique index if not exists position_assignments_primary_unique
  on public.position_assignments (
    position_id,
    academic_year_id,
    coalesce(entity_id, '00000000-0000-0000-0000-000000000000'::uuid)
  )
  where is_primary and deleted_at is null;

-- `resolve_signer` juga dibuat ulang: bila ada baris ber-entity dan baris
-- tanpa entity sekaligus, hasil `limit 1` tanpa `order by` tidak
-- deterministik. Penugasan eksplisit lembaga ini harus menang.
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
