import { Grid, theme } from 'antd'
import type { AuditLog } from '../types'

interface AuditDetailProps {
  log: AuditLog
}

/** Nilai satu sel data: teks pendek ditulis apa adanya, objek dirapikan. */
function renderValue(value: unknown): string {
  if (value === null || value === undefined) return '—'
  if (typeof value === 'string') return value
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  return JSON.stringify(value)
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace'

/**
 * Detail forensik satu entri audit.
 *
 * Sebelumnya `old_data` dan `new_data` dirender sebagai `JSON.stringify` mentah
 * di dalam div tanpa label: tidak terbaca, dan mendorong panel melebar di
 * ponsel. Di sini data ditampilkan sebagai pasangan kunci-nilai, dan bila kedua
 * snapshot ada, hanya kunci yang benar-benar berubah yang ditonjolkan.
 */
export function AuditDetail({ log }: AuditDetailProps) {
  const { token } = theme.useToken()
  const screens = Grid.useBreakpoint()
  const isMobile = !screens.md
  const meta: { label: string; value: string | null }[] = [
    { label: 'IP', value: log.ip_address },
    { label: 'URL', value: log.url },
    { label: 'User Agent', value: log.user_agent },
  ]

  const oldData = isPlainObject(log.old_data) ? log.old_data : null
  const newData = isPlainObject(log.new_data) ? log.new_data : null
  const hasPair = oldData !== null && newData !== null

  // Hanya kunci yang berubah. Tanpa ini, satu UPDATE panjang memaksa pembaca
  // membandingkan dua blob besar untuk menemukan satu nilai.
  const changedKeys = hasPair
    ? Array.from(new Set([...Object.keys(oldData), ...Object.keys(newData)])).filter(
        (key) => JSON.stringify(oldData[key]) !== JSON.stringify(newData[key]),
      )
    : []

  const labelStyle = {
    fontSize: 11,
    fontWeight: 600,
    letterSpacing: '0.04em',
    textTransform: 'uppercase' as const,
    color: token.colorTextTertiary,
  }

  // Ponsel: tiga kolom (field, sebelum, sesudah) tidak muat di 390px. Field
  // ditaruh di barisnya sendiri, lalu kedua nilai ditumpuk dengan label kecil
  // supaya tetap terbaca tanpa gulir horizontal.
  const pairColumns = isMobile ? 'minmax(0, 1fr)' : 'minmax(96px, 1fr) minmax(0, 2fr) minmax(0, 2fr)'
  const singleColumns = isMobile ? 'minmax(0, 1fr)' : 'minmax(96px, 1fr) minmax(0, 3fr)'

  return (
    <div style={{ display: 'grid', gap: 12 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 20px' }}>
        {meta.map((item) => (
          <div key={item.label} style={{ display: 'flex', gap: 6, minWidth: 0 }}>
            <span style={labelStyle}>{item.label}</span>
            <span
              style={{
                fontSize: 12,
                color: token.colorTextSecondary,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
                maxWidth: 320,
                fontFamily: item.label === 'URL' ? MONO : undefined,
              }}
              title={item.value ?? undefined}
            >
              {item.value ?? '—'}
            </span>
          </div>
        ))}
      </div>

      {hasPair ? (
        changedKeys.length === 0 ? (
          <p style={{ margin: 0, fontSize: 12.5, color: token.colorTextSecondary }}>
            Tidak ada perbedaan nilai antara snapshot lama dan baru.
          </p>
        ) : (
          <div style={{ display: 'grid', gap: 2 }}>
            {!isMobile && (
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: pairColumns,
                  gap: 10,
                  padding: '0 0 4px',
                }}
              >
                <span style={labelStyle}>Field</span>
                <span style={labelStyle}>Sebelum</span>
                <span style={labelStyle}>Sesudah</span>
              </div>
            )}
            {changedKeys.map((key) => (
              <div
                key={key}
                style={{
                  display: 'grid',
                  gridTemplateColumns: pairColumns,
                  gap: isMobile ? 2 : 10,
                  padding: '6px 0',
                  borderTop: `1px solid ${token.colorBorderSecondary}`,
                  fontSize: 12,
                  alignItems: 'baseline',
                }}
              >
                <code style={{ fontFamily: MONO, fontSize: 11.5, color: token.colorText }}>{key}</code>
                <span style={{ color: token.colorTextSecondary, wordBreak: 'break-word' }}>
                  {isMobile && <span style={{ ...labelStyle, display: 'block', fontSize: 10 }}>Sebelum</span>}
                  {renderValue(oldData[key])}
                </span>
                <span style={{ color: token.colorText, wordBreak: 'break-word' }}>
                  {isMobile && <span style={{ ...labelStyle, display: 'block', fontSize: 10 }}>Sesudah</span>}
                  {renderValue(newData[key])}
                </span>
              </div>
            ))}
          </div>
        )
      ) : oldData || newData ? (
        <div style={{ display: 'grid', gap: 2 }}>
          {Object.entries(oldData ?? newData ?? {}).map(([key, value]) => (
            <div
              key={key}
              style={{
                display: 'grid',
                gridTemplateColumns: singleColumns,
                gap: 10,
                padding: '5px 0',
                borderTop: `1px solid ${token.colorBorderSecondary}`,
                fontSize: 12,
                alignItems: 'baseline',
              }}
            >
              <code style={{ fontFamily: MONO, fontSize: 11.5, color: token.colorTextSecondary }}>{key}</code>
              <span style={{ color: token.colorText, wordBreak: 'break-word' }}>{renderValue(value)}</span>
            </div>
          ))}
        </div>
      ) : (
        <p style={{ margin: 0, fontSize: 12.5, color: token.colorTextSecondary }}>
          Tidak ada snapshot data untuk entri ini.
        </p>
      )}
    </div>
  )
}
