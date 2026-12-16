import { useMemo, useState } from 'react'
import { Card, Empty, Input, Table, Typography, theme, type TableColumnsType } from 'antd'
import { HistoryOutlined, SearchOutlined } from '@ant-design/icons'
import dayjs from 'dayjs'
import { formatDisplayName } from '../../../shared/utils/displayName'
import { usePlacementHistory } from '../hooks'
import type { DormHistoryRow } from '../types'

/** Riwayat pindah kamar santri (tabel dorm_placement_history, migrasi 0165). */
export function TabHistory() {
  const { token } = theme.useToken()
  const query = usePlacementHistory()
  const [search, setSearch] = useState('')

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase()
    const list = query.data ?? []
    if (!q) return list
    return list.filter((r) =>
      [r.student?.name, r.from_dorm?.name, r.to_dorm?.name, r.actor_name]
        .filter(Boolean)
        .some((text) => String(text).toLowerCase().includes(q)),
    )
  }, [query.data, search])

  const columns: TableColumnsType<DormHistoryRow> = [
    {
      title: 'Waktu',
      key: 'time',
      width: 170,
      render: (_, row) => dayjs(row.created_at).format('DD MMM YYYY HH:mm'),
    },
    {
      title: 'Santri',
      key: 'student',
      render: (_, row) => (
        <span style={{ fontWeight: 500 }}>{row.student?.name ? formatDisplayName(row.student.name) : '-'}</span>
      ),
    },
    {
      title: 'Dari Kamar',
      key: 'from',
      render: (_, row) =>
        row.from_dorm?.name ? formatDisplayName(row.from_dorm.name) : <Typography.Text type="secondary">-</Typography.Text>,
    },
    {
      title: 'Ke Kamar',
      key: 'to',
      render: (_, row) =>
        row.to_dorm?.name ? (
          formatDisplayName(row.to_dorm.name)
        ) : (
          <Typography.Text type="secondary">Dikosongkan</Typography.Text>
        ),
    },
    {
      title: 'Oleh',
      key: 'actor',
      responsive: ['lg'],
      render: (_, row) => (row.actor_name ? formatDisplayName(row.actor_name) : '-'),
    },
  ]

  return (
    <div>
      <Card>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            flexWrap: 'wrap',
            marginBottom: 14,
            paddingBottom: 14,
            borderBottom: `1px dashed ${token.colorBorderSecondary}`,
          }}
        >
          <Input
            placeholder="Cari santri / kamar / petugas…"
            prefix={<SearchOutlined />}
            allowClear
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ flex: '1 1 160px', minWidth: 150 }}
          />
          <Typography.Text type="secondary" style={{ fontSize: 12.5, marginInlineStart: 'auto' }}>
            <HistoryOutlined style={{ marginInlineEnd: 6 }} />
            {rows.length} perpindahan terakhir
          </Typography.Text>
        </div>

        <Table<DormHistoryRow>
          rowKey="id"
          columns={columns}
          dataSource={rows}
          loading={query.isPending}
          locale={{
            emptyText: (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description={
                  search ? 'Tidak ada riwayat yang cocok' : 'Belum ada riwayat penempatan'
                }
              />
            ),
          }}
          pagination={{ pageSize: 10, showSizeChanger: false, hideOnSinglePage: true }}
          scroll={{ x: true }}
        />
      </Card>
    </div>
  )
}
