-- ============================================================
-- 0154: pembayaran denda perpustakaan
--
--   book_loans.fine_paid_at / fine_method
--   pay_library_fine(loan_id, method)
--     - method 'savings': potong tabungan santri secara atomik dan
--       catat transaksi tabungan
--     - method 'cash'   : tandai lunas tunai (tanpa ledger tabungan)
--   fine_paid hanya berubah lewat RPC ini.
-- ============================================================

begin;

alter table public.book_loans
  add column if not exists fine_paid_at timestamptz,
  add column if not exists fine_method text
    check (fine_method is null or fine_method in ('savings', 'cash'));

create or replace function public.pay_library_fine(
  p_loan_id uuid,
  p_method text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_loan record;
  v_account record;
  v_after numeric(14, 2);
  v_title text;
begin
  if not public.has_permission('library:update') then
    raise exception 'Tidak berwenang mencatat pembayaran denda';
  end if;

  if p_method not in ('savings', 'cash') then
    raise exception 'Metode pembayaran tidak dikenal';
  end if;

  select l.*, b.title as book_title
    into v_loan
    from public.book_loans l
    left join public.books b on b.id = l.book_id
   where l.id = p_loan_id
   for update of l;

  if v_loan.id is null then
    raise exception 'Peminjaman tidak ditemukan';
  end if;

  if coalesce(v_loan.fine_amount, 0) <= 0 then
    raise exception 'Peminjaman ini tidak punya denda';
  end if;

  if v_loan.fine_paid then
    raise exception 'Denda sudah lunas';
  end if;

  v_title := coalesce(v_loan.book_title, 'buku');

  if p_method = 'savings' then
    select * into v_account
      from public.savings_accounts
     where student_id = v_loan.student_id
       and deleted_at is null
       and status = 'active'
     limit 1
     for update;

    if v_account.id is null then
      raise exception 'Santri belum punya rekening tabungan aktif';
    end if;

    if v_account.balance < v_loan.fine_amount then
      raise exception 'Saldo tabungan tidak cukup — saldo Rp %', to_char(v_account.balance, 'FM999999999990');
    end if;

    v_after := v_account.balance - v_loan.fine_amount;

    insert into public.savings_transactions (
      account_id, kind, amount, balance_after, note, occurred_at, created_by
    ) values (
      v_account.id, 'withdrawal', v_loan.fine_amount, v_after,
      'Denda perpustakaan: ' || v_title, current_date, auth.uid()
    );

    update public.savings_accounts
       set balance = v_after
     where id = v_account.id;
  end if;

  update public.book_loans
     set fine_paid = true,
         fine_paid_at = now(),
         fine_method = p_method
   where id = p_loan_id;

  return jsonb_build_object(
    'loan_id', p_loan_id,
    'method', p_method,
    'amount', v_loan.fine_amount,
    'savings_balance', case when p_method = 'savings' then v_after else null end
  );
end;
$$;

revoke execute on function public.pay_library_fine(uuid, text) from public, anon;
grant execute on function public.pay_library_fine(uuid, text) to authenticated;

notify pgrst, 'reload schema';

commit;
