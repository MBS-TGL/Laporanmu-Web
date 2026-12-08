import { Empty, Select, Skeleton, Tag, theme, type SelectProps } from 'antd'
import type { SourceRow, TargetAction } from '../PromotePage'

interface PromoteListMobileProps {
  rows: SourceRow[]
  loading: boolean
  /** Opsi bergrup dari halaman (kelas tujuan per tingkat + Luluskan/Dilewati). */
  targetSelectOptions: SelectProps['options']
  onTargetChange: (key: string, target: TargetAction) => void
}

/**
 * Pemetaan kelas tujuan versi ponsel (docs/UI-PATTERN.md §8).
 *
 * Langkah ini menentukan nasib seluruh santri satu kelas, dan di 390px tabel
 * dengan `scroll: 'max-content'` menyembunyikan kolom tujuan ke kanan: orang
 * bisa menekan "Lanjut" tanpa pernah melihat apa yang dipilih untuk kelas
 * yang sedang tidak terlihat. Kartu menaruh identitas kelas di atas dan
 * pemilih tujuan tepat di bawahnya, jadi keduanya selalu terbaca bersama.
 */
export function PromoteListMobile({
  rows,
  loading,
  targetSelectOptions,
  onTargetChange,
}: PromoteListMobileProps) {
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
    return <Empty description="Tidak ada santri aktif yang perlu dinaikkan" />
  }

  return (
    <div style={{ display: 'grid', gap: 10 }}>
      {rows.map((row) => {
        const value =
          row.target.type === 'class'
            ? `class:${row.target.classId}`
            : row.target.type === 'graduate'
              ? 'graduate'
              : 'skip'

        return (
          <div
            key={row.key}
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
              padding: 12,
              border: `1px solid ${token.colorBorderSecondary}`,
              borderRadius: 10,
              background: token.colorBgContainer,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, minWidth: 0 }}>
              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{ fontSize: 13, fontWeight: 600 }}>{row.className}</div>
                {row.academicYearName && (
                  <div style={{ fontSize: 11.5, color: token.colorTextTertiary }}>
                    {row.academicYearName}
                  </div>
                )}
              </div>
              {row.grade ? (
                <Tag style={{ marginInlineEnd: 0 }}>Kelas {row.grade}</Tag>
              ) : null}
            </div>

            <div style={{ fontSize: 11.5, color: token.colorTextSecondary }}>
              <span style={{ color: token.colorTextTertiary }}>Jumlah: </span>
              <b style={{ fontVariantNumeric: 'tabular-nums' }}>{row.count}</b> santri
            </div>

            <Select
              value={value}
              onChange={(raw) => {
                if (raw === 'graduate') onTargetChange(row.key, { type: 'graduate' })
                else if (raw === 'skip') onTargetChange(row.key, { type: 'skip' })
                else if (raw.startsWith('class:')) {
                  onTargetChange(row.key, { type: 'class', classId: raw.slice(6) })
                }
              }}
              options={targetSelectOptions}
              aria-label={`Kelas tujuan untuk ${row.className}`}
              style={{ width: '100%' }}
            />
          </div>
        )
      })}
    </div>
  )
}
