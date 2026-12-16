import { useMemo } from 'react'
import { Card, Empty, Grid, Table, Tag, theme, type TableColumnsType } from 'antd'
import { useQuery } from '@tanstack/react-query'
import { WalletOutlined } from '@ant-design/icons'
import { StatChip } from '../../../shared/components/StatChip'
import { CardList } from '../../../shared/components/CardList'
import { supabase } from '../../../lib/supabase'
import { formatRupiah } from '../sppUtil'

interface CashSource {
  key: string
  label: string
  direction: 'in' | 'out'
  amount: number
}

const sumField = (
  rows: Record<string, unknown>[] | null | undefined,
  field: 'amount' | 'total' | 'cost' | 'fine_amount',
) => (rows ?? []).reduce((total, row) => total + Number(row[field] ?? 0), 0)

const sumAmount = (rows: { amount?: number | null }[] | null | undefined) => sumField(rows, 'amount')

/**
 * Ringkasan kas sederhana: semua uang masuk dan keluar dari sumber yang
 * sudah ada (SPP, tabungan, koperasi, ZIS, denda, gaji, pengadaan, perawatan).
 * Bukan pembukuan akuntansi — hanya satu tempat untuk melihat arus.
 */
async function fetchCashSources(): Promise<CashSource[]> {
  const [payments, savings, coop, zis, fines, payroll, procurement, maintenance] = await Promise.all([
    supabase.from('spp_payments').select('amount'),
    supabase.from('savings_transactions').select('kind, amount'),
    supabase.from('coop_sales').select('total').is('deleted_at', null),
    supabase.from('zis_donations').select('amount').is('deleted_at', null),
    supabase.from('book_loans').select('fine_amount').eq('fine_paid', true),
    supabase
      .from('payroll_runs')
      .select('id, items:payroll_items(base_amount, allowances, deductions)')
      .eq('status', 'final')
      .is('deleted_at', null),
    supabase
      .from('procurement_requests')
      .select('total')
      .eq('status', 'purchased')
      .is('deleted_at', null),
    supabase
      .from('asset_maintenance')
      .select('cost')
      .eq('status', 'done')
      .is('deleted_at', null),
  ])

  for (const result of [payments, savings, coop, zis, fines, payroll, procurement, maintenance]) {
    if (result.error) throw result.error
  }

  const savingsRows = (savings.data ?? []) as { kind: string; amount: number }[]
  const deposits = sumAmount(savingsRows.filter((row) => row.kind === 'deposit'))
  const withdrawals = sumAmount(savingsRows.filter((row) => row.kind === 'withdrawal'))

  const payrollTotal = (
    (payroll.data ?? []) as {
      items?: { base_amount: number; allowances: number; deductions: number }[]
    }[]
  ).reduce(
    (total, run) =>
      total +
      (run.items ?? []).reduce(
        (inner, item) =>
          inner + Number(item.base_amount ?? 0) + Number(item.allowances ?? 0) - Number(item.deductions ?? 0),
        0,
      ),
    0,
  )

  return [
    { key: 'spp', label: 'Pembayaran tagihan', direction: 'in', amount: sumAmount(payments.data) },
    { key: 'savings-in', label: 'Setoran tabungan', direction: 'in', amount: deposits },
    { key: 'coop', label: 'Penjualan koperasi', direction: 'in', amount: sumField(coop.data, 'total') },
    { key: 'zis', label: 'Penerimaan ZIS', direction: 'in', amount: sumAmount(zis.data) },
    { key: 'fines', label: 'Denda perpustakaan', direction: 'in', amount: sumField(fines.data, 'fine_amount') },
    { key: 'payroll', label: 'Gaji pegawai', direction: 'out', amount: payrollTotal },
    { key: 'procurement', label: 'Pengadaan barang', direction: 'out', amount: sumField(procurement.data, 'total') },
    { key: 'maintenance', label: 'Perawatan aset', direction: 'out', amount: sumField(maintenance.data, 'cost') },
    { key: 'savings-out', label: 'Penarikan tabungan', direction: 'out', amount: withdrawals },
  ]
}

export function CashTab() {
  const { token } = theme.useToken()
  const screens = Grid.useBreakpoint()
  const isMobile = !screens.md
  const query = useQuery({ queryKey: ['finance', 'cash'], queryFn: fetchCashSources })

  const rows = useMemo(() => (query.data ?? []).filter((row) => row.amount > 0), [query.data])
  const inflow = rows.filter((row) => row.direction === 'in').reduce((sumValue, row) => sumValue + row.amount, 0)
  const outflow = rows.filter((row) => row.direction === 'out').reduce((sumValue, row) => sumValue + row.amount, 0)

  const columns: TableColumnsType<CashSource> = useMemo(
    () => [
      { title: 'Sumber', dataIndex: 'label', key: 'label' },
      {
        title: 'Arah',
        dataIndex: 'direction',
        key: 'direction',
        width: 110,
        render: (value: CashSource['direction']) =>
          value === 'in' ? <Tag color="green">Masuk</Tag> : <Tag color="red">Keluar</Tag>,
      },
      {
        title: 'Nominal',
        dataIndex: 'amount',
        key: 'amount',
        width: 170,
        align: 'right',
        render: (value: number) => (
          <span style={{ fontVariantNumeric: 'tabular-nums' }}>{formatRupiah(value)}</span>
        ),
      },
    ],
    [],
  )

  return (
    <Card styles={{ body: { padding: 16 } }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
        <StatChip icon={<WalletOutlined />} label="Total masuk" value={formatRupiah(inflow)} color="emerald" loading={query.isPending} />
        <StatChip icon={<WalletOutlined />} label="Total keluar" value={formatRupiah(outflow)} color="rose" loading={query.isPending} />
        <StatChip
          icon={<WalletOutlined />}
          label="Selisih kas"
          value={formatRupiah(inflow - outflow)}
          color="indigo"
          loading={query.isPending}
        />
      </div>

      {isMobile ? (
        <CardList
          flush
          items={rows}
          loading={query.isPending}
          getKey={(row) => row.key}
          pagination={{ pageSize: 10 }}
          emptyText={<Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Belum ada arus kas" />}
          renderRow={(row) => (
            <div style={{ display: 'grid', gap: 4, padding: '10px 0' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                <span style={{ fontWeight: 600 }}>{row.label}</span>
                <span style={{ fontVariantNumeric: 'tabular-nums' }}>{formatRupiah(row.amount)}</span>
              </div>
              <div style={{ fontSize: 12.5, color: token.colorTextSecondary }}>
                {row.direction === 'in' ? 'Uang masuk' : 'Uang keluar'}
              </div>
            </div>
          )}
        />
      ) : (
        <Table<CashSource>
          rowKey="key"
          size="small"
          columns={columns}
          dataSource={rows}
          loading={query.isPending}
          scroll={{ x: true }}
          pagination={false}
          locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Belum ada arus kas" /> }}
        />
      )}
    </Card>
  )
}
