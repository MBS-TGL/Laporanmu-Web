-- ============================================================
-- 0089: Tahun ajaran untuk keuangan, simpanan, perpustakaan,
--        layanan, dan gerbang
--
-- spp_obligations/spp_components sudah punya academic_year_id →
-- cukup trigger kunci. Tabel lain ditambah kolom + backfill.
-- ============================================================

alter table public.spp_payments add column if not exists academic_year_id uuid references public.academic_years (id);
alter table public.savings_transactions add column if not exists academic_year_id uuid references public.academic_years (id);
alter table public.book_loans add column if not exists academic_year_id uuid references public.academic_years (id);
alter table public.health_logs add column if not exists academic_year_id uuid references public.academic_years (id);
alter table public.counseling_logs add column if not exists academic_year_id uuid references public.academic_years (id);
alter table public.leave_permits add column if not exists academic_year_id uuid references public.academic_years (id);
alter table public.gate_logs add column if not exists academic_year_id uuid references public.academic_years (id);

create index if not exists spp_payments_year_idx
  on public.spp_payments (academic_year_id) where academic_year_id is not null;
create index if not exists savings_txn_year_idx
  on public.savings_transactions (academic_year_id) where academic_year_id is not null;
create index if not exists book_loans_year_idx
  on public.book_loans (academic_year_id) where academic_year_id is not null;
create index if not exists health_logs_year_idx
  on public.health_logs (academic_year_id) where academic_year_id is not null;
create index if not exists counseling_logs_year_idx
  on public.counseling_logs (academic_year_id) where academic_year_id is not null;
create index if not exists leave_permits_year_idx
  on public.leave_permits (academic_year_id) where academic_year_id is not null;
create index if not exists gate_logs_year_idx
  on public.gate_logs (academic_year_id) where academic_year_id is not null;

-- Backfill
update public.spp_payments p
   set academic_year_id = o.academic_year_id
  from public.spp_obligations o
 where o.id = p.obligation_id
   and p.academic_year_id is null;

update public.savings_transactions t
   set academic_year_id = public.resolve_academic_year(t.occurred_at)
 where t.academic_year_id is null;

update public.book_loans l
   set academic_year_id = public.resolve_academic_year(l.borrowed_at)
 where l.academic_year_id is null;

update public.health_logs h
   set academic_year_id = public.resolve_academic_year(h.date)
 where h.academic_year_id is null;

update public.counseling_logs c
   set academic_year_id = public.resolve_academic_year(c.date)
 where c.academic_year_id is null;

update public.leave_permits l
   set academic_year_id = public.resolve_academic_year(l.leave_date)
 where l.academic_year_id is null;

update public.gate_logs g
   set academic_year_id = public.resolve_academic_year(g.occurred_at::date)
 where g.academic_year_id is null;

-- Trigger kunci tahun
create or replace function public.sync_payment_year()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare v_year uuid;
begin
  if tg_op = 'DELETE' then
    perform public.assert_year_writable(old.academic_year_id);
    return old;
  end if;
  if tg_op = 'UPDATE' then
    perform public.assert_year_writable(old.academic_year_id);
  end if;
  v_year := new.academic_year_id;
  if v_year is null then
    select academic_year_id into v_year
      from public.spp_obligations where id = new.obligation_id;
  end if;
  new.academic_year_id := v_year;
  perform public.assert_year_writable(v_year);
  return new;
end;
$$;

drop trigger if exists trg_spp_obligations_year on public.spp_obligations;
create trigger trg_spp_obligations_year
  before insert or update or delete on public.spp_obligations
  for each row execute function public.guard_year();

drop trigger if exists trg_spp_payments_year on public.spp_payments;
create trigger trg_spp_payments_year
  before insert or update or delete on public.spp_payments
  for each row execute function public.sync_payment_year();

drop trigger if exists trg_savings_txn_year on public.savings_transactions;
create trigger trg_savings_txn_year
  before insert or update or delete on public.savings_transactions
  for each row execute function public.guard_year('occurred_at');

drop trigger if exists trg_book_loans_year on public.book_loans;
create trigger trg_book_loans_year
  before insert or update or delete on public.book_loans
  for each row execute function public.guard_year('borrowed_at');

drop trigger if exists trg_health_logs_year on public.health_logs;
create trigger trg_health_logs_year
  before insert or update or delete on public.health_logs
  for each row execute function public.guard_year('date');

drop trigger if exists trg_counseling_logs_year on public.counseling_logs;
create trigger trg_counseling_logs_year
  before insert or update or delete on public.counseling_logs
  for each row execute function public.guard_year('date');

drop trigger if exists trg_leave_permits_year on public.leave_permits;
create trigger trg_leave_permits_year
  before insert or update or delete on public.leave_permits
  for each row execute function public.guard_year('leave_date');

drop trigger if exists trg_gate_logs_year on public.gate_logs;
create trigger trg_gate_logs_year
  before insert or update or delete on public.gate_logs
  for each row execute function public.guard_year('occurred_at');
