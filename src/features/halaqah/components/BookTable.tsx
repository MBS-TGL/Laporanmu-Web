import { 
  Button, 
  Card, 
  Empty, 
  Grid, 
  Space, 
  Table, 
  Tag, 
  Typography, 
  theme 
} from 'antd'
import type { TableColumnsType } from 'antd'
import { CheckCircleFilled, CheckCircleOutlined } from '@ant-design/icons'
import type { BookDay, BookCell } from '../bookGrid'
import { StatusTag } from '../../../shared/components/StatusTag'

const DAY_NAMES = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab']

interface BookTableProps {
  rows: BookDay[]
  loading?: boolean
  canWrite: boolean
  isVerifying: boolean
  onVerifyDay: (ids: string[]) => void
  emptyText: string
}

export function BookTable({ 
  rows, 
  loading, 
  canWrite, 
  isVerifying, 
  onVerifyDay,
  emptyText
}: BookTableProps) {
  const { token } = theme.useToken()
  const screens = Grid.useBreakpoint()
  const isMobile = !screens.md

  const columns: TableColumnsType<BookDay> = [
    {
      title: 'Tanggal',
      key: 'date',
      width: 104,
      render: (_, r) => (
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 6 }}>
          <span style={{ fontSize: 15, fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
            {String(r.day).padStart(2, '0')}
          </span>
          <span style={{ fontSize: 12, color: token.colorTextSecondary }}>{DAY_NAMES[r.date.day()]}</span>
          {r.isToday ? (
            <Tag color="blue" style={{ margin: 0, fontSize: 11, lineHeight: '16px', padding: '0 5px' }}>
              Hari ini
            </Tag>
          ) : null}
        </div>
      ),
    },
    {
      title: 'Ziyadah (Hafalan Baru)',
      key: 'ziyadah',
      render: (_, r) => <DayEntries items={r.cell.ziyadah} notes={r.cell.ziyadahNote} hue="emerald" />,
    },
    {
      title: 'Murojaah (Mengulang)',
      key: 'murojaah',
      render: (_, r) => <DayEntries items={r.cell.murojaah} notes={r.cell.murojaahNote} hue="sky" />,
    },
    {
      title: 'Paraf',
      key: 'paraf',
      width: 150,
      render: (_, r) => (
        <ParafStatus 
          cell={r.cell} 
          canWrite={canWrite} 
          loading={isVerifying} 
          onVerify={() => onVerifyDay(r.cell.pendingIds)} 
        />
      ),
    },
  ]

  // Bulan tanpa setoran sama sekali → jangan tampilkan 31 baris/kartu kosong.
  const showEmpty = rows.length === 0 || rows.every((r) => r.cell.ids.length === 0)

  if (loading && showEmpty) {
    return (
      <div style={{ padding: 8 }}>
        <Card loading style={{ minHeight: 160 }} />
      </div>
    )
  }

  if (showEmpty) {
    return (
      <div style={{ padding: 16 }}>
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={emptyText} />
      </div>
    )
  }

  if (isMobile) {
    // Ponsel: daftar kartu, bukan tabel yang diperkecil (R-03).
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: '4px 12px 12px' }}>
        {rows.map((r) => (
          <Card 
            key={r.key} 
            size="small"
            styles={{ body: { padding: 12 } }}
            style={{ 
              borderLeft: r.isToday ? `4px solid ${token.colorPrimary}` : undefined,
              opacity: r.isFuture ? 0.6 : 1
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8, marginBottom: 8 }}>
              <Space size={4} wrap>
                <span style={{ fontSize: 16, fontWeight: 700 }}>{String(r.day).padStart(2, '0')}</span>
                <span style={{ fontSize: 13, color: token.colorTextSecondary }}>{DAY_NAMES[r.date.day()]}</span>
                {r.isToday && <Tag color="blue" style={{ margin: 0 }}>Hari ini</Tag>}
              </Space>
              <ParafStatus 
                cell={r.cell} 
                canWrite={canWrite} 
                loading={isVerifying} 
                onVerify={() => onVerifyDay(r.cell.pendingIds)} 
              />
            </div>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {r.cell.ziyadah.length > 0 && (
                <div>
                  <div style={{ fontSize: 11, fontWeight: 700, color: token.colorTextTertiary, textTransform: 'uppercase', marginBottom: 4 }}>Ziyadah</div>
                  <DayEntries items={r.cell.ziyadah} notes={r.cell.ziyadahNote} hue="emerald" />
                </div>
              )}
              {r.cell.murojaah.length > 0 && (
                <div>
                  <div style={{ fontSize: 11, fontWeight: 700, color: token.colorTextTertiary, textTransform: 'uppercase', marginBottom: 4 }}>Murojaah</div>
                  <DayEntries items={r.cell.murojaah} notes={r.cell.murojaahNote} hue="sky" />
                </div>
              )}
              {r.cell.ids.length === 0 && (
                <Typography.Text type="secondary" style={{ fontSize: 13, fontStyle: 'italic' }}>
                  Tidak ada setoran
                </Typography.Text>
              )}
            </div>
          </Card>
        ))}
      </div>
    )
  }

  return (
    <div style={{ padding: '0 4px 8px', overflowX: 'auto' }}>
      <Table<BookDay>
        className="book-table"
        size="small"
        dataSource={rows}
        columns={columns}
        pagination={false}
        loading={loading}
        rowClassName={(r) =>
          [
            r.cell.ids.length === 0 ? 'ps-empty' : '', 
            r.isToday ? 'ps-today' : '', 
            r.isFuture ? 'ps-future' : ''
          ]
            .filter(Boolean)
            .join(' ')
        }
        locale={{
          emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={emptyText} />,
        }}
      />
      {/* Baris hari ini disorot, hari depan diredupkan: arah baca cepat ke
          tanggal berjalan (R-19), bukan dekorasi. */}
      <style>{`
        .book-table .ps-today > td { background: ${token.colorPrimaryBg} !important; }
        .book-table .ps-today > td:first-child { box-shadow: inset 3px 0 0 ${token.colorPrimary}; }
        .book-table .ps-future > td { opacity: 0.5; }
        .book-table .ps-empty > td { color: ${token.colorTextQuaternary}; }
      `}</style>
    </div>
  )
}

function DayEntries({ items, notes, hue }: { items: string[]; notes: string[]; hue: 'emerald' | 'sky' }) {
  const { token } = theme.useToken()
  if (items.length === 0) return <span style={{ color: token.colorTextQuaternary }}>—</span>
  
  const colors = {
    emerald: { bg: '#dcfce7', fg: '#15803d' },
    sky: { bg: '#e0f2fe', fg: '#0369a1' }
  }
  const c = colors[hue]
  
  return (
    <div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
        {items.map((text, i) => (
          <span
            key={`${text}-${i}`}
            style={{
              padding: '2px 8px',
              borderRadius: 6,
              background: c.bg,
              color: c.fg,
              fontSize: 12.5,
              fontWeight: 600,
              whiteSpace: 'nowrap',
            }}
          >
            {text}
          </span>
        ))}
      </div>
      {notes.length > 0 ? (
        <div style={{ marginTop: 4, fontSize: 12, color: token.colorTextSecondary, lineHeight: 1.5 }}>
          {notes.join(' · ')}
        </div>
      ) : null}
    </div>
  )
}

function ParafStatus({ 
  cell, 
  canWrite, 
  loading, 
  onVerify 
}: { 
  cell: BookCell, 
  canWrite: boolean, 
  loading: boolean, 
  onVerify: () => void 
}) {
  if (cell.ids.length === 0) return null

  if (cell.verified) {
    // Nama pemaraf tampil sebagai teks (bukan tooltip) supaya bisa dibaca di
    // layar sentuh; jumlah pemaraf ekstra ditandai "+N", bukan disembunyikan.
    const more = cell.verifierNames.length - 1
    return (
      <span
        aria-label={`Diparaf oleh ${cell.verifierNames.join(', ')}`}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 6,
          color: '#15803d',
          fontSize: 13,
          fontWeight: 500,
        }}
      >
        <CheckCircleFilled aria-hidden />
        <span
          style={{
            maxWidth: 130,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {(cell.verifierNames[0] || 'Diparaf') + (more > 0 ? ` +${more}` : '')}
        </span>
      </span>
    )
  }

  const partial = cell.pendingIds.length < cell.ids.length
  const label = partial ? `Paraf sisa (${cell.pendingIds.length})` : 'Paraf'

  return canWrite ? (
    <Button 
      size="small" 
      type={partial ? 'default' : 'primary'}
      loading={loading} 
      onClick={onVerify}
      style={{ fontSize: 12 }}
    >
      {label}
    </Button>
  ) : (
    <StatusTag color="warning" icon={<CheckCircleOutlined />}>
      Belum lunas
    </StatusTag>
  )
}
