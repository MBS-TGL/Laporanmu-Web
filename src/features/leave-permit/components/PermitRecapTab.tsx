import { useMemo } from 'react'
import { Card, Empty, Table, theme, type TableColumnsType } from 'antd'
import type { LeavePermit } from '../types'

interface RecapRow {
  key: string
  className: string
  total: number
  departed: number
  returned: number
  overdue: number
}

/**
 * Rekap izin per kelas. Daftar izin menjawab "siapa yang sedang di luar";
 * rekap menjawab "kelas mana yang paling sering keluar". Dihitung dari data
 * yang sudah dimuat halaman, jadi tidak ada query tambahan.
 */
export function PermitRecapTab({ permits }: { permits: LeavePermit[] }) {
  const { token } = theme.useToken()

  const rows = useMemo<RecapRow[]>(() => {
    const map = new Map<string, RecapRow>()
    for (const permit of permits) {
      const className = permit.student?.classes?.name ?? 'Tanpa kelas'
      let row = map.get(className)
      if (!row) {
        row = { key: className, className, total: 0, departed: 0, returned: 0, overdue: 0 }
        map.set(className, row)
      }
      row.total += 1
      if (permit.status === 'departed') row.departed += 1
      if (permit.status === 'returned') row.returned += 1
      if (permit.status === 'overdue') row.overdue += 1
    }
    return [...map.values()].sort((a, b) => b.total - a.total)
  }, [permits])

  const columns: TableColumnsType<RecapRow> = [
    { title: 'Kelas', dataIndex: 'className', key: 'className' },
    {
      title: 'Total izin',
      dataIndex: 'total',
      key: 'total',
      width: 110,
      align: 'right',
      render: (v: number) => <span style={{ fontVariantNumeric: 'tabular-nums' }}>{v}</span>,
    },
    {
      title: 'Masih di luar',
      dataIndex: 'departed',
      key: 'departed',
      width: 130,
      align: 'right',
      render: (v: number) => (
        <span style={{ fontVariantNumeric: 'tabular-nums', color: v > 0 ? token.colorWarningTextActive : undefined }}>
          {v}
        </span>
      ),
    },
    {
      title: 'Sudah kembali',
      dataIndex: 'returned',
      key: 'returned',
      width: 130,
      align: 'right',
      render: (v: number) => <span style={{ fontVariantNumeric: 'tabular-nums' }}>{v}</span>,
    },
    {
      title: 'Terlambat',
      dataIndex: 'overdue',
      key: 'overdue',
      width: 110,
      align: 'right',
      render: (v: number) => (
        <span style={{ fontVariantNumeric: 'tabular-nums', color: v > 0 ? token.colorErrorTextActive : undefined }}>
          {v}
        </span>
      ),
    },
  ]

  return (
    <Card styles={{ body: { padding: 16 } }}>
      <Table<RecapRow>
        rowKey="key"
        size="small"
        columns={columns}
        dataSource={rows}
        scroll={{ x: true }}
        pagination={false}
        locale={{
          emptyText: (
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description="Belum ada izin keluar pada filter ini"
            />
          ),
        }}
      />
    </Card>
  )
}
