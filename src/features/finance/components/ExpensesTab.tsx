import { useMemo } from 'react'
import { Card, Empty, Grid, Table, Tag, theme, type TableColumnsType } from 'antd'
import { WalletOutlined } from '@ant-design/icons'
import { useQuery } from '@tanstack/react-query'
import dayjs from 'dayjs'
import { StatChip } from '../../../shared/components/StatChip'
import { CardList } from '../../../shared/components/CardList'
import { supabase } from '../../../lib/supabase'
import { formatRupiah } from '../sppUtil'

interface ExpenseRow {
  key: string
  date: string
  category: 'Gaji' | 'Pengadaan' | 'Perawatan'
  description: string
  amount: number
}

const CATEGORY_COLOR: Record<ExpenseRow['category'], string> = {
  Gaji: 'geekblue',
  Pengadaan: 'gold',
  Perawatan: 'cyan',
}

async function fetchExpenses(): Promise<ExpenseRow[]> {
  const [payroll, procurement, maintenance] = await Promise.all([
    supabase
      .from('payroll_runs')
      .select('id, period_start, period_end, items:payroll_items(base_amount, allowances, deductions)')
      .eq('status', 'final')
      .is('deleted_at', null)
      .limit(500),
    supabase
      .from('procurement_requests')
      .select('id, title, total, purchased_at')
      .eq('status', 'purchased')
      .is('deleted_at', null)
      .limit(500),
    supabase
      .from('asset_maintenance')
      .select('id, title, cost, completed_at, scheduled_at')
      .eq('status', 'done')
      .is('deleted_at', null)
      .limit(500),
  ])

  if (payroll.error) throw payroll.error
  if (procurement.error) throw procurement.error
  if (maintenance.error) throw maintenance.error

  const rows: ExpenseRow[] = []

  for (const run of (payroll.data ?? []) as {
    id: string
    period_start: string
    period_end: string | null
    items?: { base_amount: number; allowances: number; deductions: number }[]
  }[]) {
    const amount = (run.items ?? []).reduce(
      (sum, item) =>
        sum + Number(item.base_amount ?? 0) + Number(item.allowances ?? 0) - Number(item.deductions ?? 0),
      0,
    )
    if (amount <= 0) continue
    const end = run.period_end ? ` – ${dayjs(run.period_end).format('DD/MM/YYYY')}` : ''
    rows.push({
      key: `payroll-${run.id}`,
      date: run.period_start,
      category: 'Gaji',
      description: `Payroll ${dayjs(run.period_start).format('DD/MM/YYYY')}${end}`,
      amount,
    })
  }

  for (const request of (procurement.data ?? []) as {
    id: string
    title: string
    total: number
    purchased_at: string | null
  }[]) {
    rows.push({
      key: `procurement-${request.id}`,
      date: (request.purchased_at ?? '').slice(0, 10),
      category: 'Pengadaan',
      description: request.title,
      amount: Number(request.total ?? 0),
    })
  }

  for (const item of (maintenance.data ?? []) as {
    id: string
    title: string
    cost: number
    completed_at: string | null
    scheduled_at: string
  }[]) {
    if (Number(item.cost ?? 0) <= 0) continue
    rows.push({
      key: `maintenance-${item.id}`,
      date: (item.completed_at ?? item.scheduled_at).slice(0, 10),
      category: 'Perawatan',
      description: item.title,
      amount: Number(item.cost ?? 0),
    })
  }

  return rows.sort((a, b) => b.date.localeCompare(a.date))
}

/** Pengeluaran operasional: gaji final, pengadaan diterima, perawatan selesai. */
export function ExpensesTab() {
  const { token } = theme.useToken()
  const screens = Grid.useBreakpoint()
  const isMobile = !screens.md
  const query = useQuery({ queryKey: ['finance', 'expenses'], queryFn: fetchExpenses })
  const rows = useMemo(() => query.data ?? [], [query.data])
  const total = useMemo(() => rows.reduce((sum, row) => sum + row.amount, 0), [rows])

  const columns: TableColumnsType<ExpenseRow> = [
    {
      title: 'Tanggal',
      dataIndex: 'date',
      key: 'date',
      width: 120,
      render: (v: string) => (v ? dayjs(v).format('DD/MM/YYYY') : '—'),
    },
    {
      title: 'Kategori',
      dataIndex: 'category',
      key: 'category',
      width: 120,
      render: (v: ExpenseRow['category']) => <Tag color={CATEGORY_COLOR[v]}>{v}</Tag>,
    },
    { title: 'Keterangan', dataIndex: 'description', key: 'description' },
    {
      title: 'Nominal',
      dataIndex: 'amount',
      key: 'amount',
      width: 150,
      align: 'right',
      render: (v: number) => <span style={{ fontVariantNumeric: 'tabular-nums' }}>{formatRupiah(v)}</span>,
    },
  ]

  return (
    <Card styles={{ body: { padding: 16 } }}>
      <StatChip
        icon={<WalletOutlined />}
        label="Total pengeluaran"
        value={formatRupiah(total)}
        color="rose"
        loading={query.isPending}
      />

      <div style={{ marginTop: 12 }}>
        {isMobile ? (
          <CardList
            flush
            items={rows}
            loading={query.isPending}
            getKey={(row) => row.key}
            pagination={{ pageSize: 10 }}
            emptyText={<Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Belum ada pengeluaran" />}
            renderRow={(row) => (
              <div style={{ display: 'grid', gap: 4, padding: '10px 0' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                  <span style={{ fontWeight: 600 }}>{row.description}</span>
                  <span style={{ fontVariantNumeric: 'tabular-nums' }}>{formatRupiah(row.amount)}</span>
                </div>
                <div style={{ fontSize: 12.5, color: token.colorTextSecondary }}>
                  {row.category} · {row.date ? dayjs(row.date).format('DD/MM/YYYY') : '—'}
                </div>
              </div>
            )}
          />
        ) : (
          <Table<ExpenseRow>
            rowKey="key"
            size="small"
            columns={columns}
            dataSource={rows}
            loading={query.isPending}
            scroll={{ x: true }}
            pagination={{ pageSize: 20, showSizeChanger: false }}
            locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Belum ada pengeluaran" /> }}
          />
        )}
      </div>
    </Card>
  )
}
