import { useMemo, useState } from 'react'
import {
  App,
  Button,
  Card,
  Empty,
  Grid,
  Input,
  Segmented,
  Select,
  Table,
  Tag,
  theme,
  type TableColumnsType,
} from 'antd'
import { SearchOutlined } from '@ant-design/icons'
import dayjs from 'dayjs'
import { CardList } from '../../../shared/components/CardList'
import { AppModal } from '../../../shared/components/AppModal'
import { usePermissions } from '../../../shared/hooks/useProfile'
import { usePayLibraryFine } from '../hooks'
import { formatRupiah } from '../meta'
import type { BookLoan } from '../types'

type FineFilter = '' | 'unpaid' | 'paid'

/**
 * Daftar denda sebagai antrean kerja. Sebelumnya denda hanya kolom di tab
 * Peminjaman, sehingga "denda mana yang belum lunas" tidak bisa dipantau.
 */
export function FinesTab({ loans }: { loans: BookLoan[] }) {
  const { token } = theme.useToken()
  const { message } = App.useApp()
  const { canWrite } = usePermissions()
  const screens = Grid.useBreakpoint()
  const isMobile = !screens.md
  const [filter, setFilter] = useState<FineFilter>('unpaid')
  const [search, setSearch] = useState('')
  const [paying, setPaying] = useState<BookLoan | null>(null)
  const [method, setMethod] = useState<'savings' | 'cash'>('savings')
  const payMutation = usePayLibraryFine()

  const submitPayment = () => {
    if (!paying) return
    payMutation.mutate(
      { loanId: paying.id, method },
      {
        onSuccess: (result) => {
          const balance =
            result.savings_balance === null
              ? ''
              : ` · sisa tabungan ${formatRupiah(Number(result.savings_balance))}`
          message.success(`Denda ${formatRupiah(Number(result.amount))} lunas${balance}`)
          setPaying(null)
        },
        onError: (err: Error) => message.error(err.message || 'Gagal membayar denda'),
      },
    )
  }

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase()
    return loans
      .filter((loan) => (loan.fine_amount ?? 0) > 0)
      .filter((loan) => {
        if (filter === 'unpaid') return !loan.fine_paid
        if (filter === 'paid') return loan.fine_paid
        return true
      })
      .filter((loan) => {
        if (!q) return true
        return `${loan.students?.name ?? ''} ${loan.books?.title ?? ''}`
          .toLowerCase()
          .includes(q)
      })
  }, [loans, filter, search])

  const total = useMemo(
    () => rows.reduce((sum, loan) => sum + (loan.fine_amount ?? 0), 0),
    [rows],
  )

  const columns: TableColumnsType<BookLoan> = [
    {
      title: 'Santri',
      key: 'student',
      render: (_, row) => row.students?.name ?? '—',
    },
    {
      title: 'Buku',
      key: 'book',
      render: (_, row) => row.books?.title ?? '—',
    },
    {
      title: 'Jatuh tempo',
      dataIndex: 'due_date',
      key: 'due_date',
      width: 130,
      render: (v: string | null) => (v ? dayjs(v).format('DD/MM/YYYY') : '—'),
    },
    {
      title: 'Denda',
      dataIndex: 'fine_amount',
      key: 'fine_amount',
      width: 130,
      align: 'right',
      render: (v: number) => (
        <span style={{ fontVariantNumeric: 'tabular-nums' }}>{formatRupiah(v)}</span>
      ),
    },
    {
      title: 'Status',
      dataIndex: 'fine_paid',
      key: 'fine_paid',
      width: 110,
      render: (paid: boolean) =>
        paid ? <Tag color="green">Lunas</Tag> : <Tag color="red">Belum lunas</Tag>,
    },
    {
      title: 'Aksi',
      key: 'actions',
      width: 100,
      render: (_, row) =>
        canWrite && !row.fine_paid ? (
          <Button
            size="small"
            type="primary"
            onClick={() => {
              setMethod('savings')
              setPaying(row)
            }}
          >
            Bayar
          </Button>
        ) : null,
    },
  ]

  return (
    <Card styles={{ body: { padding: 16 } }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
        <Segmented
          value={filter}
          onChange={(value) => setFilter(value as FineFilter)}
          options={[
            { label: 'Belum lunas', value: 'unpaid' },
            { label: 'Lunas', value: 'paid' },
            { label: 'Semua', value: '' },
          ]}
        />
        <Input
          allowClear
          prefix={<SearchOutlined />}
          placeholder="Cari santri atau judul buku…"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          style={{ flex: '1 1 220px', minWidth: 180 }}
        />
        <span style={{ alignSelf: 'center', fontSize: 13, color: token.colorTextSecondary }}>
          {rows.length} tagihan · total {formatRupiah(total)}
        </span>
      </div>

      {isMobile ? (
        <CardList
          flush
          items={rows}
          getKey={(row) => row.id}
          pagination={{ pageSize: 15 }}
          emptyText={
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description={
                filter === 'unpaid' ? 'Tidak ada denda yang belum lunas' : 'Tidak ada denda'
              }
            />
          }
          renderRow={(row) => (
            <div style={{ display: 'grid', gap: 4, padding: '10px 0' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                <span style={{ fontWeight: 600 }}>{row.students?.name ?? '—'}</span>
                <Tag color={row.fine_paid ? 'green' : 'red'} style={{ marginInlineEnd: 0 }}>
                  {row.fine_paid ? 'Lunas' : 'Belum lunas'}
                </Tag>
              </div>
              <div style={{ fontSize: 12.5, color: token.colorTextSecondary }}>
                {row.books?.title ?? '—'} · {formatRupiah(row.fine_amount ?? 0)}
              </div>
              {canWrite && !row.fine_paid && (
                <Button
                  size="small"
                  onClick={() => {
                    setMethod('savings')
                    setPaying(row)
                  }}
                >
                  Bayar
                </Button>
              )}
            </div>
          )}
        />
      ) : (
        <Table<BookLoan>
          rowKey="id"
          size="small"
          columns={columns}
          dataSource={rows}
          scroll={{ x: true }}
          pagination={{ pageSize: 25, showSizeChanger: false }}
          locale={{
            emptyText: (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description={
                  filter === 'unpaid' ? 'Tidak ada denda yang belum lunas' : 'Tidak ada denda'
                }
              />
            ),
          }}
        />
      )}

      <AppModal
        title="Bayar Denda"
        subtitle={
          paying
            ? `${paying.students?.name ?? 'Santri'} · ${paying.books?.title ?? 'Buku'}`
            : undefined
        }
        open={paying !== null}
        onCancel={() => setPaying(null)}
        onOk={submitPayment}
        okText="Bayar"
        cancelText="Batal"
        confirmLoading={payMutation.isPending}
        destroyOnHidden
      >
        {paying && (
          <div style={{ display: 'grid', gap: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 600 }}>
              <span>Denda</span>
              <span style={{ fontVariantNumeric: 'tabular-nums' }}>
                {formatRupiah(paying.fine_amount ?? 0)}
              </span>
            </div>
            <Select
              value={method}
              onChange={(value: 'savings' | 'cash') => setMethod(value)}
              options={[
                { value: 'savings', label: 'Potong tabungan santri' },
                { value: 'cash', label: 'Tunai' },
              ]}
            />
            <span style={{ fontSize: 12.5, color: token.colorTextSecondary }}>
              {method === 'savings'
                ? 'Saldo tabungan santri dipotong dan tercatat sebagai transaksi tabungan.'
                : 'Pembayaran tunai hanya menandai denda lunas, tanpa memotong tabungan.'}
            </span>
          </div>
        )}
      </AppModal>
    </Card>
  )
}
