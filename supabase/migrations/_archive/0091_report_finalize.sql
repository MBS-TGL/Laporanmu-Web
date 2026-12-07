-- ============================================================
-- 0091: Finalisasi rapor + snapshot tampilan
--
-- * student_monthly_reports: + snapshot jsonb (rapor semester sudah
--   punya snapshot dari 0087).
-- * RPC finalize_report_cards / unfinalize_report_cards.
-- * Trigger block_finalized_report: baris yang sudah final tidak
--   dapat diubah/dihapus (kecuali lewat RPC unfinalize).
--
-- Snapshot menyimpan settings/kop/template/label/identitas saat
-- finalisasi, supaya cetak ulang di tahun-tahun berikutnya tetap
-- identik walau template sekolah berubah.
-- ============================================================

alter table public.student_monthly_reports
  add column if not exists snapshot jsonb;

-- ------------------------------------------------------------
-- Trigger: kunci baris final
-- ------------------------------------------------------------
create or replace function public.block_finalized_report()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if old.finalized_at is not null
     and coalesce(current_setting('app.allow_finalized_write', true), 'off') <> 'on' then
    raise exception 'Rapor periode ini sudah difinalkan — buka finalisasi untuk mengubahnya'
      using errcode = 'P0001';
  end if;
  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_monthly_reports_final_lock on public.student_monthly_reports;
create trigger trg_monthly_reports_final_lock
  before update or delete on public.student_monthly_reports
  for each row execute function public.block_finalized_report();

drop trigger if exists trg_semester_reports_final_lock on public.student_semester_reports;
create trigger trg_semester_reports_final_lock
  before update or delete on public.student_semester_reports
  for each row execute function public.block_finalized_report();

-- ------------------------------------------------------------
-- RPC finalisasi
-- p_kind: 'monthly' | 'semester'
-- ------------------------------------------------------------
create or replace function public.finalize_report_cards(
  p_kind text,
  p_student_ids uuid[],
  p_snapshot jsonb default null,
  p_month integer default null,
  p_year integer default null,
  p_semester integer default null,
  p_academic_year_id uuid default null,
  p_report_type text default null
)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer;
begin
  if not public.is_staff_writer() then
    raise exception 'Tidak berwenang memfinalkan rapor';
  end if;
  if p_student_ids is null or array_length(p_student_ids, 1) is null then
    raise exception 'Tidak ada santri yang dipilih';
  end if;

  if p_kind = 'monthly' then
    update public.student_monthly_reports
       set finalized_at = now(),
           finalized_by = auth.uid(),
           snapshot = coalesce(p_snapshot, snapshot)
     where student_id = any(p_student_ids)
       and month = p_month
       and year = p_year;
  elsif p_kind = 'semester' then
    update public.student_semester_reports
       set finalized_at = now(),
           finalized_by = auth.uid(),
           snapshot = coalesce(p_snapshot, snapshot)
     where student_id = any(p_student_ids)
       and report_type = p_report_type
       and semester = p_semester
       and academic_year_id = p_academic_year_id;
  else
    raise exception 'Jenis rapor tidak dikenal: %', p_kind;
  end if;

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

create or replace function public.unfinalize_report_cards(
  p_kind text,
  p_student_ids uuid[],
  p_month integer default null,
  p_year integer default null,
  p_semester integer default null,
  p_academic_year_id uuid default null,
  p_report_type text default null
)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer;
begin
  if not public.is_staff_deleter() then
    raise exception 'Hanya developer atau admin yang dapat membuka finalisasi rapor';
  end if;

  perform set_config('app.allow_finalized_write', 'on', true);

  if p_kind = 'monthly' then
    update public.student_monthly_reports
       set finalized_at = null,
           finalized_by = null,
           snapshot = null
     where student_id = any(p_student_ids)
       and month = p_month
       and year = p_year;
  elsif p_kind = 'semester' then
    update public.student_semester_reports
       set finalized_at = null,
           finalized_by = null,
           snapshot = null
     where student_id = any(p_student_ids)
       and report_type = p_report_type
       and semester = p_semester
       and academic_year_id = p_academic_year_id;
  else
    raise exception 'Jenis rapor tidak dikenal: %', p_kind;
  end if;

  get diagnostics v_count = row_count;
  perform set_config('app.allow_finalized_write', 'off', true);
  return v_count;
end;
$$;

revoke execute on function public.finalize_report_cards(text, uuid[], jsonb, integer, integer, integer, uuid, text) from public, anon, authenticated;
grant execute on function public.finalize_report_cards(text, uuid[], jsonb, integer, integer, integer, uuid, text) to authenticated;

revoke execute on function public.unfinalize_report_cards(text, uuid[], integer, integer, integer, uuid, text) from public, anon, authenticated;
grant execute on function public.unfinalize_report_cards(text, uuid[], integer, integer, integer, uuid, text) to authenticated;
