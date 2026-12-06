import { theme } from 'antd'
import { Badge, Panel } from '../ui'

export interface ActionItem {
  key: string
  label: string
  /** Angka temuan; kosong untuk langkah setup. */
  count?: number
  /** Warna angka: temuan yang bisa diperbaiki vs yang butuh manusia. */
  tone?: 'error' | 'warning' | 'neutral'
  /** Aksi kanan; hanya untuk langkah setup. Temuan cukup baris yang bisa diklik. */
  action?: { label: string; onClick: () => void }
}

interface ActionPanelProps {
  items: ActionItem[]
  totalFindings: number
  /** Tombol perbaikan menyeluruh, bila ada temuan yang bisa diperbaiki otomatis. */
  repair?: React.ReactNode
  /** Menggantikan daftar saat pemeriksaan gagal; daftar kosong akan berbohong. */
  errorText?: string
  loading?: boolean
  emptyText: string
  onOpenFindings: () => void
}

/**
 * Daftar tindakan: temuan integritas dan langkah setup yang belum selesai.
 *
 * Dulu panel ini `height: 100%` agar sejajar grafik di sebelahnya, padahal
 * isinya tiga baris. Hasilnya kartu setinggi 420px dengan ±300px kosong di
 * dalamnya. Sekarang tingginya mengikuti isi, dan baris memakai satu ritme:
 * angka 34px rata kanan, label, satu chevron. Seluruh baris menjadi target
 * klik (bukan selebar label), dan hover menandai baris yang sedang disorot.
 */
export function ActionPanel({
  items,
  totalFindings,
  repair,
  errorText,
  loading,
  emptyText,
  onOpenFindings,
}: ActionPanelProps) {
  const { token } = theme.useToken()

  return (
    <Panel
      title={
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
          Perlu Tindakan
          {totalFindings > 0 && (
            <Badge tone="error" mono>
              {totalFindings} temuan
            </Badge>
          )}
        </span>
      }
      description={
        items.length === 0 ? 'Tidak ada yang menunggu ditindaklanjuti' : 'Selesaikan langsung dari daftar berikut'
      }
      extra={repair}
      flush
    >
      {errorText ? (
        <div style={{ padding: '10px 12px', fontSize: 12, color: token.colorTextSecondary }}>{errorText}</div>
      ) : loading ? (
        <div style={{ padding: '10px 12px', fontSize: 12, color: token.colorTextTertiary }}>Memeriksa…</div>
      ) : items.length === 0 ? (
        <div style={{ padding: '10px 12px', fontSize: 12, color: token.colorTextSecondary }}>{emptyText}</div>
      ) : (
        <div>
          {items.map((item, index) => (
            <div
              key={item.key}
              role={item.action ? undefined : 'button'}
              tabIndex={item.action ? undefined : 0}
              onClick={item.action ? undefined : onOpenFindings}
              onKeyDown={
                item.action
                  ? undefined
                  : (event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault()
                        onOpenFindings()
                      }
                    }
              }
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                minHeight: 34,
                padding: '5px 12px',
                borderTop: index === 0 ? undefined : `1px dashed ${token.colorBorderSecondary}`,
                cursor: item.action ? 'default' : 'pointer',
                transition: 'background .15s',
              }}
              onMouseEnter={(event) => {
                event.currentTarget.style.background = token.colorFillQuaternary
              }}
              onMouseLeave={(event) => {
                event.currentTarget.style.background = 'transparent'
              }}
            >
              {/* Kolom angka hanya untuk temuan. Langkah setup tidak punya
                  hitungan, jadi kolomnya dilepas: titik pengganti angka
                  membuat daftar terlihat bolong dan labelnya menjorok. */}
              {item.count !== undefined && (
                <span
                  style={{
                    minWidth: 34,
                    flexShrink: 0,
                    textAlign: 'right',
                    fontVariantNumeric: 'tabular-nums',
                    fontSize: 12.5,
                    fontWeight: 600,
                    color: item.tone === 'warning' ? token.colorWarning : token.colorError,
                  }}
                >
                  {item.count}
                </span>
              )}
              <span
                style={{
                  minWidth: 0,
                  flex: 1,
                  fontSize: 12.5,
                  color: token.colorText,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {item.label}
              </span>
              {item.action ? (
                <button
                  type="button"
                  onClick={item.action.onClick}
                  style={{
                    flexShrink: 0,
                    padding: '2px 8px',
                    border: `1px solid ${token.colorBorderSecondary}`,
                    borderRadius: 6,
                    background: token.colorBgContainer,
                    color: token.colorPrimary,
                    font: 'inherit',
                    fontSize: 11.5,
                    fontWeight: 500,
                    cursor: 'pointer',
                  }}
                >
                  {item.action.label}
                </button>
              ) : (
                <span aria-hidden="true" style={{ flexShrink: 0, fontSize: 12, color: token.colorTextTertiary }}>
                  ›
                </span>
              )}
            </div>
          ))}
        </div>
      )}
    </Panel>
  )
}
