import { useMemo, useState } from 'react'
import { Card, Empty, Grid, Input, Select, Table, Tag, theme, type TableColumnsType } from 'antd'
import { SearchOutlined } from '@ant-design/icons'
import dayjs from 'dayjs'
import { CardList } from '../../../shared/components/CardList'
import { useAllMovements } from '../hooks'
import { MOVEMENT_LABEL, type InventoryMovementRow } from '../api'
import type { MovementKind } from '../types'

const KIND_COLOR: Record<MovementKind, string> = {
  in: 'green',
  out: 'blue',
  damage: 'orange',
  loss: 'red',
  adjustment: 'default',
}

const KIND_OPTIONS = (Object.keys(MOVEMENT_LABEL) as MovementKind[]).map((kind) => ({
  value: kind,
  label: MOVEMENT_LABEL[kind],
}))

/**
 * Riwayat mutasi lintas barang. Dulu riwayat hanya bisa dilihat per barang
 * lewat modal, sehingga pertanyaan "siapa mengubah stok bulan ini" tidak bisa
 * dijawab tanpa membuka barang satu per satu.
 */
export function MovementsTab({ active }: { active: boolean }) {
  const { token } = theme.useToken()
  const screens = Grid.useBreakpoint()
  const isMobile = !screens.md
  const query = useAllMovements()
  const [search, setSearch] = useState('')
  const [kind, setKind] = useState<MovementKind | undefined>()

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase()
    return (query.data ?? []).filter((row) => {
      if (kind && row.kind !== kind) return false
      if (!q) return true
      const itemName = row.inventory_items?.name ?? ''
      return `${itemName} ${row.note ?? ''} ${row.profiles?.name ?? ''}`.toLowerCase().includes(q)
    })
  }, [query.data, search, kind])

  const columns: TableColumnsType<InventoryMovementRow> = [
    {
      title: 'Waktu',
      dataIndex: 'created_at',
      key: 'created_at',
      width: 150,
      render: (v: string) => dayjs(v).format('DD/MM/YYYY HH:mm'),
    },
    {
      title: 'Barang',
      key: 'item',
      render: (_, row) => row.inventory_items?.name ?? '—',
    },
    {
      title: 'Jenis',
      dataIndex: 'kind',
      key: 'kind',
      width: 130,
      render: (value: MovementKind) => <Tag color={KIND_COLOR[value]}>{MOVEMENT_LABEL[value]}</Tag>,
    },
    {
      title: 'Jumlah',
      dataIndex: 'quantity',
      key: 'quantity',
      width: 90,
      align: 'right',
      render: (v: number) => <span style={{ fontVariantNumeric: 'tabular-nums' }}>{v}</span>,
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
          placeholder="Cari barang, catatan, atau petugas…"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          style={{ flex: '1 1 220px', minWidth: 180 }}
        />
        <Select
          allowClear
          placeholder="Semua jenis"
          options={KIND_OPTIONS}
          value={kind}
          onChange={(value) => setKind(value ?? undefined)}
          style={{ minWidth: 160 }}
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
                rows.length === 0 && (search || kind)
                  ? 'Tidak ada mutasi yang cocok'
                  : 'Belum ada mutasi stok'
              }
            />
          }
          renderRow={(row) => (
            <div style={{ display: 'grid', gap: 4, padding: '10px 0' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                <span style={{ fontWeight: 600 }}>{row.inventory_items?.name ?? '—'}</span>
                <Tag color={KIND_COLOR[row.kind]} style={{ marginInlineEnd: 0 }}>
                  {MOVEMENT_LABEL[row.kind]}
                </Tag>
              </div>
              <div style={{ fontSize: 12.5, color: token.colorTextSecondary }}>
                {row.quantity > 0 ? `+${row.quantity}` : row.quantity} ·{' '}
                {dayjs(row.created_at).format('DD/MM/YYYY HH:mm')}
              </div>
              {row.note && <div style={{ fontSize: 12.5 }}>{row.note}</div>}
            </div>
          )}
        />
      ) : (
        <Table<InventoryMovementRow>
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
                  search || kind ? 'Tidak ada mutasi yang cocok' : 'Belum ada mutasi stok'
                }
              />
            ),
          }}
        />
      )}

      {!active && null}
    </Card>
  )
}
