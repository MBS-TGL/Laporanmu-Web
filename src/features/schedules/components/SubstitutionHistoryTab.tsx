import { useMemo, useState } from 'react'
import { Card, DatePicker, Empty, Grid, Table, theme, type TableColumnsType } from 'antd'
import dayjs, { type Dayjs } from 'dayjs'
import { CardList } from '../../../shared/components/CardList'
import { useSubstitutionHistory } from '../hooks'
import type { SubstitutionLog } from '../types'

/**
 * Riwayat penggantian jadwal. Panel "hari ini" hanya menampilkan satu tanggal;
 * tanpa tab ini tidak ada cara menelusuri siapa menggantikan siapa pada
 * periode lampau.
 */
export function SubstitutionHistoryTab() {
  const { token } = theme.useToken()
  const screens = Grid.useBreakpoint()
  const isMobile = !screens.md
  const [range, setRange] = useState<[Dayjs, Dayjs]>(() => [dayjs().subtract(30, 'day'), dayjs()])
  const from = range[0].format('YYYY-MM-DD')
  const to = range[1].format('YYYY-MM-DD')
  const query = useSubstitutionHistory(from, to)

  const rows = useMemo(() => query.data ?? [], [query.data])

  const columns: TableColumnsType<SubstitutionLog> = [
    {
      title: 'Tanggal',
      dataIndex: 'date',
      key: 'date',
      width: 120,
      render: (v: string) => dayjs(v).format('DD/MM/YYYY'),
    },
    {
      title: 'Guru asli',
      key: 'original',
      render: (_, row) => row.original_teacher?.name ?? '—',
    },
    {
      title: 'Pengganti',
      key: 'substitute',
      render: (_, row) => row.substitute_teacher?.name ?? '—',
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
        <DatePicker.RangePicker
          value={range}
          allowClear={false}
          onChange={(value) => {
            if (value && value[0] && value[1]) setRange([value[0], value[1]])
          }}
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
              description="Belum ada penggantian jadwal pada rentang ini"
            />
          }
          renderRow={(row) => (
            <div style={{ display: 'grid', gap: 4, padding: '10px 0' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                <span style={{ fontWeight: 600 }}>{row.substitute_teacher?.name ?? '—'}</span>
                <span style={{ fontSize: 12.5, color: token.colorTextSecondary }}>
                  {dayjs(row.date).format('DD/MM/YYYY')}
                </span>
              </div>
              <div style={{ fontSize: 12.5, color: token.colorTextSecondary }}>
                Menggantikan {row.original_teacher?.name ?? '—'}
              </div>
              {row.note && <div style={{ fontSize: 12.5 }}>{row.note}</div>}
            </div>
          )}
        />
      ) : (
        <Table<SubstitutionLog>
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
                description="Belum ada penggantian jadwal pada rentang ini"
              />
            ),
          }}
        />
      )}
    </Card>
  )
}
