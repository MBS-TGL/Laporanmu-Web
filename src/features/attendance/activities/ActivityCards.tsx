import { Button, theme } from 'antd'
import { ACTIVITY_KEYS, ACTIVITY_LABEL, ACTIVITY_STATUS_META } from './constants'
import { summarizeActivityMarks } from './marks'
import type { ActivityKey, ActivityStatus, StudentActivityMarks } from './types'
import type { ReportCardStudent } from '../../report-cards/types'

interface ActivityCardsProps {
  students: ReportCardStudent[]
  getMarks: (studentId: string) => StudentActivityMarks
  onChange: (studentId: string, activity: ActivityKey) => void
  readOnly: boolean
  onOpenStudent: (studentId: string) => void
  emptyText: string
}

/**
 * Daftar santri sebagai kartu untuk layar di bawah `md`.
 * Setiap kegiatan adalah tombol 48px yang bersiklus sama seperti kotak di
 * tabel desktop, ditata dua kolom supaya kedelapan kegiatan tetap terbaca
 * tanpa geser horizontal.
 */
export function ActivityCards({
  students,
  getMarks,
  onChange,
  readOnly,
  onOpenStudent,
  emptyText,
}: ActivityCardsProps) {
  const { token } = theme.useToken()

  if (students.length === 0) {
    return (
      <div style={{ padding: 24, textAlign: 'center', color: token.colorTextSecondary, fontSize: 13 }}>
        {emptyText}
      </div>
    )
  }

  const statusStyle = (status: ActivityStatus | '') => {
    if (status === 'H') {
      return {
        background: token.colorSuccessBg,
        border: token.colorSuccessBorder,
        color: token.colorSuccessText,
      }
    }
    if (status === 'U') {
      return {
        background: token.colorWarningBg,
        border: token.colorWarningBorder,
        color: token.colorWarningText,
      }
    }
    if (status === 'A') {
      return {
        background: token.colorErrorBg,
        border: token.colorErrorBorder,
        color: token.colorErrorText,
      }
    }
    return {
      background: token.colorFillQuaternary,
      border: token.colorBorderSecondary,
      color: token.colorTextTertiary,
    }
  }

  return (
    <div style={{ display: 'grid', gap: 10 }}>
      {students.map((s) => {
        const marks = getMarks(s.id)
        const summary = summarizeActivityMarks(marks)

        return (
          <div
            key={s.id}
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
              padding: 12,
              borderRadius: 10,
              border: `1px solid ${token.colorBorderSecondary}`,
              background: token.colorBgContainer,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
              <div style={{ minWidth: 0, flex: 1 }}>
                <Button
                  type="link"
                  onClick={() => onOpenStudent(s.id)}
                  style={{
                    padding: 0,
                    height: 'auto',
                    minHeight: 44,
                    fontWeight: 600,
                    fontSize: 13.5,
                    whiteSpace: 'normal',
                    textAlign: 'left',
                    lineHeight: 1.3,
                  }}
                >
                  {s.name}
                </Button>
                <div style={{ fontSize: 11.5, color: token.colorTextTertiary }}>
                  {s.registration_code}
                </div>
              </div>
              <span
                style={{
                  fontSize: 11.5,
                  color: token.colorTextTertiary,
                  fontVariantNumeric: 'tabular-nums',
                  flexShrink: 0,
                }}
              >
                {summary.filled}/{ACTIVITY_KEYS.length} terisi
              </span>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                gap: 6,
              }}
            >
              {ACTIVITY_KEYS.map((key) => {
                const status = marks[key] ?? ''
                const meta = status ? ACTIVITY_STATUS_META[status] : null
                const colors = statusStyle(status)
                const label = ACTIVITY_LABEL[key]
                return (
                  <button
                    key={key}
                    type="button"
                    disabled={readOnly}
                    onClick={() => onChange(s.id, key)}
                    aria-label={`${label} ${s.name}: ${meta?.label ?? 'belum diisi'}`}
                    title={`${label}: ${meta?.label ?? 'belum diisi'}`}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 6,
                      height: 48,
                      padding: '0 10px',
                      borderRadius: 10,
                      border: `1px solid ${colors.border}`,
                      background: colors.background,
                      color: token.colorText,
                      cursor: readOnly ? 'not-allowed' : 'pointer',
                      opacity: readOnly ? 0.7 : 1,
                      fontFamily: 'inherit',
                    }}
                  >
                    <span
                      style={{
                        fontSize: 12,
                        fontWeight: 600,
                        minWidth: 0,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {label}
                    </span>
                    <span
                      style={{
                        fontSize: 13,
                        fontWeight: 800,
                        color: colors.color,
                        fontVariantNumeric: 'tabular-nums',
                        flexShrink: 0,
                      }}
                    >
                      {status || '·'}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>
        )
      })}
    </div>
  )
}
