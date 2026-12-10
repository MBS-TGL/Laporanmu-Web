import { useMemo, useState } from 'react'
import { Card, Empty, Grid, Input, Select, Table, Tag, theme, type TableColumnsType } from 'antd'
import { SearchOutlined } from '@ant-design/icons'
import dayjs from 'dayjs'
import { CardList } from '../../../shared/components/CardList'
import { useAllSavingsTxns } from '../hooks'
import { formatRupiah } from '../api'
import type { SavingsTxnRow } from '../api'
import type { SavingsTxnKind } from '../types'

const KIND_LABEL: Record<SavingsTxnKind, string> = {
  deposit: 'Setor',
  withdrawal: 'Tarik',
}

/**
 * Transaksi lintas rekening. Sebelumnya riwayat hanya ada di drawer per
 * rekening, jadi "transaksi hari ini" tidak bisa dipantau tanpa membuka
 * santri satu per satu.
 */
export function TransactionsTab() {
  const { token } = theme.useToken()
  const screens = Grid.useBreakpoint()
  const isMobile = !screens.md
  const query = useAllSavingsTxns()
  const [search, setSearch] = useState('')
  const [kind, setKind] = useState<SavingsTxnKind | undefined>()

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase()
    return (query.data ?? []).filter((row) => {
      if (kind && row.kind !== kind) return false
      if (!q) return true
      const student = row.savings_accounts?.students
      return `${student?.name ?? ''} ${student?.registration_code ?? ''} ${row.note ?? ''}`
        .toLowerCase()
        .includes(q)
    })
  }, [query.data, search, kind])

  const columns: TableColumnsType<SavingsTxnRow> = [
    {
      title: 'Tanggal',
      dataIndex: 'occurred_at',
      key: 'occurred_at',
      width: 120,
      render: (v: string) => dayjs(v).format('DD/MM/YYYY'),
    },
    {
      title: 'Santri',
      key: 'student',
      render: (_, row) => row.savings_accounts?.students?.name ?? '—',
    },
    {
      title: 'Jenis',
      dataIndex: 'kind',
      key: 'kind',
      width: 100,
      render: (v: SavingsTxnKind) => (
        <Tag color={v === 'deposit' ? 'green' : 'blue'}>{KIND_LABEL[v]}</Tag>
      ),
    },
    {
      title: 'Nominal',
      dataIndex: 'amount',
      key: 'amount',
      width: 140,
      align: 'right',
      render: (v: number) => (
        <span style={{ fontVariantNumeric: 'tabular-nums' }}>{formatRupiah(v)}</span>
      ),
    },
    {
      title: 'Saldo',
      dataIndex: 'balance_after',
      key: 'balance_after',
      width: 140,
      align: 'right',
      responsive: ['lg'],
      render: (v: number) => (
        <span style={{ fontVariantNumeric: 'tabular-nums' }}>{formatRupiah(v)}</span>
      ),
    },
    {
      title: 'Petugas',
      key: 'actor',
      width: 150,
      responsive: ['lg'],
      render: (_, row) => row.profiles?.name ?? '—',
    },
    {
      title: 'Catatan',
      dataIndex: 'note',
      key: 'note',
      render: (v: string | null) => v || '—',
    },
  ]

  return (
    <Card styles={{ body: { padding: 16 } }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
        <Input
          allowClear
          prefix={<SearchOutlined />}
          placeholder="Cari santri, kode registrasi, atau catatan…"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          style={{ flex: '1 1 220px', minWidth: 180 }}
        />
        <Select
          allowClear
          placeholder="Semua jenis"
          value={kind}
          onChange={(value) => setKind(value ?? undefined)}
          style={{ minWidth: 140 }}
          options={[
            { value: 'deposit', label: 'Setor' },
            { value: 'withdrawal', label: 'Tarik' },
          ]}
        />
      </div>

      {isMobile ? (
        <CardList
          flush
          items={rows}
          loading={query.isPending}
          getKey={(row) => row.id}
          pagination={{ pageSize: 15 }}
          emptyText={
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description={
                search || kind ? 'Tidak ada transaksi yang cocok' : 'Belum ada transaksi'
              }
            />
          }
          renderRow={(row) => (
            <div style={{ display: 'grid', gap: 4, padding: '10px 0' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                <span style={{ fontWeight: 600 }}>
                  {row.savings_accounts?.students?.name ?? '—'}
                </span>
                <Tag color={row.kind === 'deposit' ? 'green' : 'blue'} style={{ marginInlineEnd: 0 }}>
                  {KIND_LABEL[row.kind]}
                </Tag>
              </div>
              <div style={{ fontSize: 12.5, color: token.colorTextSecondary }}>
                {formatRupiah(row.amount)} · {dayjs(row.occurred_at).format('DD/MM/YYYY')}
              </div>
              {row.note && <div style={{ fontSize: 12.5 }}>{row.note}</div>}
            </div>
          )}
        />
      ) : (
        <Table<SavingsTxnRow>
          rowKey="id"
          size="small"
          columns={columns}
          dataSource={rows}
          loading={query.isPending}
          scroll={{ x: true }}
          pagination={{ pageSize: 25, showSizeChanger: false }}
          locale={{
            emptyText: (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description={
                  search || kind ? 'Tidak ada transaksi yang cocok' : 'Belum ada transaksi'
                }
              />
            ),
          }}
        />
      )}
    </Card>
  )
}
