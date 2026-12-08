import { Button, Empty, Popconfirm, Skeleton, Tag, theme } from 'antd'
import { SafetyOutlined } from '@ant-design/icons'
import type { BiometricConsent } from './api'

interface ConsentsListMobileProps {
  rows: BiometricConsent[]
  loading: boolean
  onRevoke: (row: BiometricConsent) => void
}

/**
 * Persetujuan biometrik versi ponsel (docs/UI-PATTERN.md §8).
 *
 * Lima kolom dengan `scroll: 'max-content'`; di 390px nama santri dan tombol
 * "Cabut" berjauhan sehingga aksi destruktif itu sulit dipastikan untuk baris
 * yang mana. Kartu menempelkan identitas dan aksinya dalam satu blok.
 */
export function ConsentsListMobile({ rows, loading, onRevoke }: ConsentsListMobileProps) {
  const { token } = theme.useToken()

  if (loading) {
    return (
      <div style={{ display: 'grid', gap: 10 }}>
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} active paragraph={{ rows: 2 }} />
        ))}
      </div>
    )
  }

  if (rows.length === 0) {
    return <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Belum ada persetujuan biometrik" />
  }

  return (
    <div style={{ display: 'grid', gap: 10 }}>
      {rows.map((row) => (
        <div
          key={row.id}
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 4,
            padding: 12,
            border: `1px solid ${token.colorBorderSecondary}`,
            borderRadius: 10,
            background: token.colorBgContainer,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, minWidth: 0 }}>
            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ fontSize: 13, fontWeight: 600 }}>
                {row.students?.name ?? '—'}
              </div>
              <div style={{ fontSize: 11.5, color: token.colorTextTertiary }}>
                {row.students?.registration_code ?? '—'} ·{' '}
                {row.students?.classes?.name ?? 'Tanpa kelas'}
              </div>
            </div>
            {row.revoked_at ? (
              <Tag style={{ marginInlineEnd: 0 }}>Dicabut</Tag>
            ) : (
              <Tag color="success" style={{ marginInlineEnd: 0 }}>
                Aktif
              </Tag>
            )}
          </div>

          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '2px 14px',
              fontSize: 11.5,
              color: token.colorTextSecondary,
            }}
          >
            <span>
              <span style={{ color: token.colorTextTertiary }}>Wali: </span>
              {row.guardian_name}
            </span>
            <span>
              <span style={{ color: token.colorTextTertiary }}>Tanggal: </span>
              {new Date(row.consent_at).toLocaleDateString('id-ID')}
            </span>
          </div>

          {!row.revoked_at && (
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 2 }}>
              <Popconfirm
                title="Cabut persetujuan biometrik?"
                description="Template wajah santri ini ikut dihapus permanen."
                okText="Cabut"
                cancelText="Batal"
                onConfirm={() => onRevoke(row)}
              >
                <Button
                  danger
                  icon={<SafetyOutlined />}
                  aria-label={`Cabut persetujuan ${row.students?.name ?? ''}`}
                  style={{ minHeight: 44 }}
                >
                  Cabut
                </Button>
              </Popconfirm>
            </div>
          )}
        </div>
      ))}
    </div>
  )
}
