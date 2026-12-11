import { useEffect, useState } from 'react'
import { Alert, Button, Card, Empty, Skeleton, Space, Tag, Typography, theme } from 'antd'
import { Link } from 'react-router-dom'
import {
  BookOutlined,
  FileDoneOutlined,
  NotificationOutlined,
  ReloadOutlined,
  WalletOutlined,
} from '@ant-design/icons'
import dayjs from 'dayjs'
import { supabase } from '../../lib/supabase'

interface ExtraAnnouncement {
  id: string
  title: string
  body: string
  category: string
  published_at: string | null
}

interface ExtraAssignment {
  id: string
  title: string
  due_at: string | null
}

interface ExtraInvoice {
  id: string
  component: string
  period: string
  amount: number
  paid: number
  due_date: string | null
}

interface ExtraPermit {
  id: string
  destination: string
  leave_date: string
  return_deadline: string
  status: string
}

interface PortalExtrasData {
  error?: string
  announcements?: ExtraAnnouncement[]
  assignments?: ExtraAssignment[]
  invoices?: ExtraInvoice[]
  permits?: ExtraPermit[]
}

const rupiah = (value: number) =>
  new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(value)

const PERMIT_LABEL: Record<string, string> = {
  issued: 'Diterbitkan',
  departed: 'Keluar',
  returned: 'Kembali',
  overdue: 'Terlambat',
  cancelled: 'Dibatalkan',
}

const PERMIT_COLOR: Record<string, string> = {
  issued: 'blue',
  departed: 'gold',
  returned: 'green',
  overdue: 'red',
  cancelled: 'default',
}

function SectionTitle({ icon, title }: { icon: React.ReactNode; title: string }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
      {icon}
      <Typography.Text strong>{title}</Typography.Text>
    </div>
  )
}

/** Ringkasan portal wali: pengumuman, tugas, tagihan, dan izin. */
export function PortalExtras({ code, pin }: { code: string; pin: string }) {
  const { token } = theme.useToken()
  const [data, setData] = useState<PortalExtrasData | null>(null)
  const [loading, setLoading] = useState(true)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let alive = true
    void (async () => {
      setLoading(true)
      const { data: result, error } = await supabase.rpc('portal_extras', {
        p_code: code,
        p_pin: pin,
      })
      if (!alive) return
      if (error) setData({ error: error.message })
      else setData((result ?? {}) as PortalExtrasData)
      setLoading(false)
    })()
    return () => {
      alive = false
    }
  }, [code, pin, reloadKey])

  const announcements = data?.announcements ?? []
  const assignments = data?.assignments ?? []
  const invoices = data?.invoices ?? []
  const permits = data?.permits ?? []
  const totalOutstanding = invoices.reduce((sum, row) => sum + (Number(row.amount) - Number(row.paid)), 0)
  const hasAnything =
    announcements.length > 0 || assignments.length > 0 || invoices.length > 0 || permits.length > 0

  const divider = <div style={{ borderTop: `1px solid ${token.colorBorderSecondary}`, margin: '16px 0' }} />

  return (
    <Card
      title="Informasi & Tagihan"
      extra={
        <Button
          size="small"
          icon={<ReloadOutlined />}
          loading={loading}
          onClick={() => setReloadKey((key) => key + 1)}
        >
          Muat ulang
        </Button>
      }
      styles={{ body: { padding: 20 } }}
      style={{ borderRadius: 12 }}
    >
      {loading && !data ? (
        <Skeleton active paragraph={{ rows: 3 }} />
      ) : data?.error ? (
        <Alert type="error" showIcon message="Gagal memuat ringkasan" description={data.error} />
      ) : !hasAnything ? (
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description="Belum ada pengumuman, tugas, tagihan, atau izin baru"
        />
      ) : (
      <Space direction="vertical" size={0} style={{ width: '100%' }}>
        {announcements.length > 0 && (
          <div>
            <SectionTitle icon={<NotificationOutlined />} title="Pengumuman" />
            <Space direction="vertical" size={10} style={{ width: '100%' }}>
              {announcements.map((item) => (
                <div key={item.id}>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                    <Typography.Text strong style={{ fontSize: 13 }}>
                      {item.title}
                    </Typography.Text>
                    <Tag style={{ marginInlineEnd: 0 }}>{item.category}</Tag>
                    {item.published_at && (
                      <span style={{ fontSize: 12, color: token.colorTextSecondary }}>
                        {dayjs(item.published_at).format('DD/MM/YYYY')}
                      </span>
                    )}
                  </div>
                  <Typography.Paragraph
                    type="secondary"
                    style={{ margin: '4px 0 0', fontSize: 12.5 }}
                    ellipsis={{ rows: 2 }}
                  >
                    {item.body}
                  </Typography.Paragraph>
                </div>
              ))}
            </Space>
          </div>
        )}

        {announcements.length > 0 && (assignments.length > 0 || invoices.length > 0 || permits.length > 0) && divider}

        {assignments.length > 0 && (
          <div>
            <SectionTitle icon={<BookOutlined />} title="Tugas Belum Dikumpulkan" />
            <Space direction="vertical" size={8} style={{ width: '100%' }}>
              {assignments.map((item) => (
                <div
                  key={item.id}
                  style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}
                >
                  <span style={{ fontSize: 13 }}>{item.title}</span>
                  <span style={{ fontSize: 12, color: token.colorTextSecondary }}>
                    {item.due_at ? `Tenggat ${dayjs(item.due_at).format('DD/MM/YYYY')}` : 'Tanpa tenggat'}
                  </span>
                </div>
              ))}
            </Space>
            <Link to="/submit">
              <Button size="small" type="link" style={{ paddingInline: 0, marginTop: 6 }}>
                Kumpulkan tugas
              </Button>
            </Link>
          </div>
        )}

        {assignments.length > 0 && (invoices.length > 0 || permits.length > 0) && divider}

        {invoices.length > 0 && (
          <div>
            <SectionTitle icon={<WalletOutlined />} title="Tagihan Belum Lunas" />
            <Space direction="vertical" size={8} style={{ width: '100%' }}>
              {invoices.map((item) => (
                <div
                  key={item.id}
                  style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}
                >
                  <span style={{ fontSize: 13 }}>
                    {item.component}
                    {item.period ? ` · ${item.period}` : ''}
                  </span>
                  <span style={{ fontSize: 13, fontVariantNumeric: 'tabular-nums' }}>
                    {rupiah(Number(item.amount) - Number(item.paid))}
                  </span>
                </div>
              ))}
            </Space>
            <div style={{ marginTop: 8, fontSize: 13, fontWeight: 600 }}>
              Total tunggakan: {rupiah(totalOutstanding)}
            </div>
          </div>
        )}

        {invoices.length > 0 && permits.length > 0 && divider}

        {permits.length > 0 && (
          <div>
            <SectionTitle icon={<FileDoneOutlined />} title="Izin Keluar Terakhir" />
            <Space direction="vertical" size={8} style={{ width: '100%' }}>
              {permits.map((item) => (
                <div
                  key={item.id}
                  style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}
                >
                  <span style={{ fontSize: 13 }}>
                    {dayjs(item.leave_date).format('DD/MM/YYYY')} · {item.destination}
                  </span>
                  <Tag color={PERMIT_COLOR[item.status] ?? 'default'} style={{ marginInlineEnd: 0 }}>
                    {PERMIT_LABEL[item.status] ?? item.status}
                  </Tag>
                </div>
              ))}
            </Space>
          </div>
        )}
      </Space>
      )}
    </Card>
  )
}
