-- ============================================================
-- 0096: Perbaiki trigger finalisasi (invoker, bukan definer)
--
-- Masalah: block_finalized_report dibuat SECURITY DEFINER, sehingga
-- current_user di dalam fungsi selalu pemilik fungsi (postgres) dan
-- pengecekan pemanggil selalu lolos. Akibatnya staf masih bisa
-- mengubah rapor final.
--
-- Perbaikan: trigger dijalankan sebagai INVOKER. Update langsung oleh
-- staf berjalan sebagai authenticated (ditolak), sedangkan RPC
-- finalize/unfinalize yang SECURITY DEFINER berjalan sebagai postgres
-- (diizinkan).
--
-- Idempoten: drop trigger dulu, ganti fungsi, lalu pasang trigger lagi.
-- ============================================================

drop trigger if exists trg_monthly_reports_final_lock on public.student_monthly_reports;
drop trigger if exists trg_semester_reports_final_lock on public.student_semester_reports;

drop function if exists public.block_finalized_report();

create function public.block_finalized_report()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if old.finalized_at is not null
     and current_user not in ('postgres', 'supabase_admin', 'service_role') then
    raise exception 'Rapor periode ini sudah difinalkan, buka finalisasi untuk mengubahnya'
      using errcode = 'P0001';
  end if;
  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

create trigger trg_monthly_reports_final_lock
  before update or delete on public.student_monthly_reports
  for each row execute function public.block_finalized_report();

create trigger trg_semester_reports_final_lock
  before update or delete on public.student_semester_reports
  for each row execute function public.block_finalized_report();
