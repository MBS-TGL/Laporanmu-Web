import { useMemo, useState } from 'react'
import { Card, Empty, Grid, Input, Segmented, Table, Tag, theme, type TableColumnsType } from 'antd'
import { SearchOutlined } from '@ant-design/icons'
import dayjs from 'dayjs'
import { CardList } from '../../../shared/components/CardList'
import { formatRupiah } from '../meta'
import type { BookLoan } from '../types'

type FineFilter = '' | 'unpaid' | 'paid'

/**
 * Daftar denda sebagai antrean kerja. Sebelumnya denda hanya kolom di tab
 * Peminjaman, sehingga "denda mana yang belum lunas" tidak bisa dipantau.
 */
export function FinesTab({ loans }: { loans: BookLoan[] }) {
  const { token } = theme.useToken()
  const screens = Grid.useBreakpoint()
  const isMobile = !screens.md
  const [filter, setFilter] = useState<FineFilter>('unpaid')
  const [search, setSearch] = useState('')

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
    </Card>
  )
}
