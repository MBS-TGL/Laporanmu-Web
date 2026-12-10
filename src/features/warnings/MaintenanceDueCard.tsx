import { useQuery } from '@tanstack/react-query'
import { Card, Empty, Tag, Typography, theme } from 'antd'
import { ToolOutlined } from '@ant-design/icons'
import dayjs from 'dayjs'
import { Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase'

interface DueMaintenance {
  id: string
  title: string
  scheduled_at: string
  items?: { name: string } | null
  assignee?: { name: string } | null
}

/** Jadwal perawatan yang jatuh tempo dalam 7 hari atau sudah lewat. */
export function MaintenanceDueCard() {
  const { token } = theme.useToken()
  const dueSoon = dayjs().add(7, 'day').format('YYYY-MM-DD')

  const query = useQuery({
    queryKey: ['asset-maintenance', 'due', dueSoon],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('asset_maintenance')
        .select('id, title, scheduled_at, items:inventory_items(name), assignee:employees(name)')
        .eq('status', 'scheduled')
        .lte('scheduled_at', dueSoon)
        .is('deleted_at', null)
        .order('scheduled_at', { ascending: true })
        .limit(20)
      if (error) throw error
      return (data ?? []) as unknown as DueMaintenance[]
    },
  })

  const rows = query.data ?? []
  if (rows.length === 0) return null

  return (
    <Card
      title={
        <span>
          <ToolOutlined style={{ marginRight: 8 }} />
          Perawatan Aset Jatuh Tempo
        </span>
      }
      extra={<Link to="/inventory?tab=maintenance">Buka Perawatan</Link>}
      styles={{ body: { padding: 16 } }}
      style={{ marginBottom: 12 }}
    >
      {rows.map((row) => {
        const overdue = dayjs(row.scheduled_at).isBefore(dayjs(), 'day')
        return (
          <div
            key={row.id}
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              gap: 8,
              flexWrap: 'wrap',
              padding: '8px 0',
              borderTop: `1px solid ${token.colorBorderSecondary}`,
            }}
          >
            <div>
              <Typography.Text strong style={{ fontSize: 13 }}>
                {row.items?.name ?? '—'}
              </Typography.Text>
              <div style={{ fontSize: 12, color: token.colorTextSecondary }}>
                {row.title}
                {row.assignee?.name ? ` · ${row.assignee.name}` : ''}
              </div>
            </div>
            <Tag color={overdue ? 'red' : 'gold'} style={{ marginInlineEnd: 0 }}>
              {overdue ? 'Lewat ' : ''}
              {dayjs(row.scheduled_at).format('DD/MM/YYYY')}
            </Tag>
          </div>
        )
      })}
      {rows.length === 0 && <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} />}
    </Card>
  )
}
