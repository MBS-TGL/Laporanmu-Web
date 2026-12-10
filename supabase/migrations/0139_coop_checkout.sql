-- ============================================================
-- 0139: koperasi terhubung stok & tabungan
--
--   1. `savings_apply_txn` masih mengecek NAMA ROLE keras, sehingga
--      bendahara (role baru) tidak bisa mencatat setoran/penarikan.
--      Diganti dengan `has_permission('savings:create')`.
--   2. `coop_checkout` mencatat penjualan, mengurangi stok, dan bila
--      diminta memotong tabungan santri — semuanya satu transaksi.
-- ============================================================

begin;

-- ------------------------------------------------------------
-- 1. Izin transaksi tabungan mengikuti matriks
-- ------------------------------------------------------------
create or replace function public.savings_apply_txn(
  p_account_id uuid,
  p_kind public.savings_txn_kind,
  p_amount numeric,
  p_note text default null,
  p_occurred_at date default current_date
)
returns public.savings_accounts
language plpgsql
security definer
set search_path = public
as $$
declare
  v_account public.savings_accounts;
  v_after numeric(14, 2);
begin
  if not public.has_permission('savings:create') then
    raise exception 'Hanya staff tertentu yang boleh mencatat transaksi tabungan';
  end if;

  if p_amount is null or p_amount <= 0 then
    raise exception 'Jumlah transaksi harus lebih besar dari nol';
  end if;

  select * into v_account
  from public.savings_accounts
  where id = p_account_id and deleted_at is null
  for update;

  if v_account.id is null then
    raise exception 'Rekening tabungan tidak ditemukan';
  end if;

  if v_account.status = 'closed' then
    raise exception 'Rekening sudah ditutup — buka rekening baru untuk santri ini';
  end if;

  if p_kind = 'withdrawal' and v_account.balance < p_amount then
    raise exception 'Saldo tidak cukup — saldo saat ini Rp %', to_char(v_account.balance, 'FM999999999990');
  end if;

  v_after := case when p_kind = 'deposit' then v_account.balance + p_amount else v_account.balance - p_amount end;

  insert into public.savings_transactions (account_id, kind, amount, balance_after, note, occurred_at, created_by)
  values (p_account_id, p_kind, p_amount, v_after, p_note, p_occurred_at, auth.uid());

  update public.savings_accounts
  set balance = v_after
  where id = p_account_id;

  select * into v_account from public.savings_accounts where id = p_account_id;
  return v_account;
end;
$$;

revoke execute on function public.savings_apply_txn(uuid, public.savings_txn_kind, numeric, text, date)
  from public, anon;
grant execute on function public.savings_apply_txn(uuid, public.savings_txn_kind, numeric, text, date)
  to authenticated;

-- ------------------------------------------------------------
-- 2. Checkout koperasi
-- ------------------------------------------------------------
create or replace function public.coop_checkout(
  p_product_id uuid,
  p_quantity integer,
  p_student_id uuid default null,
  p_use_savings boolean default false,
  p_note text default null,
  p_sold_at date default current_date
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_product record;
  v_total numeric(12, 2);
  v_sale_id uuid;
  v_account record;
  v_balance numeric(14, 2);
begin
  if not public.has_permission('finance:create') then
    raise exception 'Tidak berwenang mencatat penjualan koperasi';
  end if;

  if p_quantity is null or p_quantity <= 0 then
    raise exception 'Jumlah harus lebih dari nol';
  end if;

  select * into v_product
    from public.coop_products
   where id = p_product_id and deleted_at is null
   for update;

  if v_product.id is null then
    raise exception 'Produk tidak ditemukan';
  end if;

  if not v_product.is_active then
    raise exception 'Produk % sedang tidak aktif', v_product.name;
  end if;

  if v_product.stock < p_quantity then
    raise exception 'Stok % tidak cukup: tersedia %, diminta %', v_product.name, v_product.stock, p_quantity;
  end if;

  v_total := v_product.price * p_quantity;

  insert into public.coop_sales (product_id, student_id, quantity, unit_price, total, sold_at, note)
  values (
    p_product_id,
    p_student_id,
    p_quantity,
    v_product.price,
    v_total,
    coalesce(p_sold_at, current_date),
    nullif(trim(p_note), '')
  )
  returning id into v_sale_id;

  update public.coop_products
     set stock = stock - p_quantity
   where id = p_product_id;

  if p_use_savings then
    if p_student_id is null then
      raise exception 'Pilih santri dulu untuk pembayaran dari tabungan';
    end if;

    select * into v_account
      from public.savings_accounts
     where student_id = p_student_id
       and deleted_at is null
       and status = 'active'
     limit 1;

    if v_account.id is null then
      raise exception 'Santri belum punya rekening tabungan aktif';
    end if;

    perform public.savings_apply_txn(
      v_account.id,
      'withdrawal'::public.savings_txn_kind,
      v_total,
      'Koperasi: ' || v_product.name,
      coalesce(p_sold_at, current_date)
    );

    select balance into v_balance from public.savings_accounts where id = v_account.id;
  end if;

  return jsonb_build_object(
    'sale_id', v_sale_id,
    'total', v_total,
    'savings_balance', v_balance
  );
end;
$$;

revoke execute on function public.coop_checkout(uuid, integer, uuid, boolean, text, date)
  from public, anon;
grant execute on function public.coop_checkout(uuid, integer, uuid, boolean, text, date)
  to authenticated;

notify pgrst, 'reload schema';

commit;
