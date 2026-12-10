import { useMemo, useState } from 'react'
import { Alert, Avatar, Button, Empty, Input, Skeleton, Space, Tooltip, theme } from 'antd'
import { CheckCircleOutlined, DisconnectOutlined, ReloadOutlined, SearchOutlined } from '@ant-design/icons'
import { Badge, Panel } from '../ui'
import type { EmployeeLinkBrief } from '../api'

/** Berapa guru yang tampil sebelum "Lihat semua" — panel samping tak boleh
 *  memanjang tanpa batas saat guru yang belum tertaut banyak. */
const PREVIEW_COUNT = 8

// Panel "Guru Belum Punya Akun Terhubung" — antrian kerja utama halaman
// Pengguna, diletakkan sebagai kartu samping tabel akun.
export function UnlinkedCard({
  employees,
  loading,
  isError,
  onRetry,
  canManage,
  onLink,
}: {
  employees: EmployeeLinkBrief[]
  loading: boolean
  isError: boolean
  onRetry: () => void
  canManage: boolean
  onLink: (employee: EmployeeLinkBrief) => void
}) {
  const { token } = theme.useToken()
  const [query, setQuery] = useState('')
  const [expanded, setExpanded] = useState(false)

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return employees
    return employees.filter((t) => `${t.name} ${t.nbm ?? ''}`.toLowerCase().includes(q))
  }, [employees, query])

  // Pencarian selalu menampilkan semua hasil; tanpa pencarian dibatasi pratinjau.
  const shown = expanded || query ? filtered : filtered.slice(0, PREVIEW_COUNT)
  const remaining = filtered.length - shown.length

  return (
    <Panel
      title={
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
          <DisconnectOutlined style={{ color: token.colorWarning }} />
          Guru Belum Punya Akun
        </span>
      }
      extra={
        employees.length > 0 ? (
          <Badge tone={employees.length > 0 ? 'warning' : 'success'} mono>
            {employees.length}
          </Badge>
        ) : undefined
      }
      flush
    >
      {employees.length > PREVIEW_COUNT && (
        <div style={{ padding: '10px 14px', borderBottom: `1px solid ${token.colorBorderSecondary}` }}>
          <Input
            size="small"
            allowClear
            placeholder="Cari nama guru…"
            prefix={<SearchOutlined style={{ color: token.colorTextTertiary }} />}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      )}

      {isError ? (
        <div style={{ padding: 14 }}>
          <Alert
            type="error"
            showIcon
            message="Gagal memuat data guru"
            action={
              <Button size="small" icon={<ReloadOutlined />} onClick={onRetry}>
                Coba lagi
              </Button>
            }
          />
        </div>
      ) : loading ? (
        <div style={{ padding: '12px 14px' }}>
          <Skeleton avatar active paragraph={{ rows: 1 }} />
          <Skeleton avatar active paragraph={{ rows: 1 }} />
          <Skeleton avatar active paragraph={{ rows: 1 }} />
        </div>
      ) : employees.length === 0 ? (
        <div style={{ padding: '28px 14px', textAlign: 'center' }}>
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description={
              <Space size={6}>
                <CheckCircleOutlined style={{ color: token.colorSuccess }} />
                <span style={{ fontSize: 13 }}>Semua guru sudah terhubung ke akun</span>
              </Space>
            }
          />
        </div>
      ) : shown.length === 0 ? (
        <div style={{ padding: '20px 14px', textAlign: 'center', fontSize: 12.5, color: token.colorTextSecondary }}>
          Tidak ada guru yang cocok dengan pencarian.
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          {shown.map((t, idx) => (
            <div
              key={t.id}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                padding: '8px 14px',
                borderTop: idx === 0 ? undefined : `1px solid ${token.colorBorderSecondary}`,
              }}
            >
              <Avatar
                size={28}
                style={{ background: token.colorFillSecondary, color: token.colorTextSecondary, fontSize: 11, fontWeight: 600, flexShrink: 0 }}
              >
                {initials(t.name)}
              </Avatar>
              <Tooltip title={[t.nbm, t.email].filter(Boolean).join(' · ') || 'Tanpa NBM & email'}>
                <span
                  style={{
                    flex: 1,
                    minWidth: 0,
                    fontSize: 13,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {t.name}
                </span>
              </Tooltip>
              {canManage && (
                <Button size="small" onClick={() => onLink(t)} style={{ flexShrink: 0 }}>
                  Hubungkan
                </Button>
              )}
            </div>
          ))}
        </div>
      )}

      {employees.length > 0 && !isError && !loading && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
            padding: '6px 12px',
            borderTop: `1px solid ${token.colorBorderSecondary}`,
            background: token.colorFillQuaternary,
            fontSize: 12,
            color: token.colorTextSecondary,
          }}
        >
          <span style={{ fontVariantNumeric: 'tabular-nums' }}>
            {shown.length} dari {filtered.length} guru
          </span>
          {remaining > 0 && (
            <Button type="link" size="small" style={{ padding: 0, height: 'auto', fontSize: 12 }} onClick={() => setExpanded(true)}>
              Lihat semua ({filtered.length})
            </Button>
          )}
          {expanded && !query && remaining === 0 && filtered.length > PREVIEW_COUNT && (
            <Button type="link" size="small" style={{ padding: 0, height: 'auto', fontSize: 12 }} onClick={() => setExpanded(false)}>
              Ringkas
            </Button>
          )}
        </div>
      )}
    </Panel>
  )
}

/** Inisial 2 huruf pertama dari nama guru untuk avatar ringkas. */
function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[1][0]).toUpperCase()
}
