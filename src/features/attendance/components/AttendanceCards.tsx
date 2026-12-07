import { Button, theme } from 'antd'
import { NEXT_STATUS, STATUS_META, STATUS_ORDER, WEEKDAY_SHORT } from '../constants'
import type { AttendanceStatus } from '../types'
import type { ReportCardStudent } from '../../report-cards/types'

/** Ringkasan satu santri: jumlah tiap status. */
interface StudentSummary {
  H: number
  S: number
  I: number
  A: number
  P: number
}

interface DayCellsProps {
  daysInMonth: number
  year: number
  month: number
  today?: number
  getStatus: (day: number) => AttendanceStatus | ''
  onChange?: (day: number, status: AttendanceStatus | '') => void
  readOnly: boolean
}

/**
 * Kotak tanggal satu bulan.
 *
 * Di ponsel, matriks 31 kolom tidak mungkin dibaca, jadi bentuknya berubah:
 * kotak 30px yang membungkus 7 per baris, satu baris per minggu, dengan sel
 * kosong di depan supaya tanggal 1 jatuh di kolom hari yang benar. Angka
 * tanggal tetap tampil supaya guru tahu hari ke berapa.
 *
 * Ketukan bersiklus sama seperti desktop (kosong → H → S → I → A → P → kosong),
 * bukan toggle dua status: kalau berbeda, guru yang memakai ponsel kehilangan
 * jalur cepat yang sama.
 *
 * Ukuran 30px di bawah 44px karena ini grid data, bukan kumpulan tombol
 * terpisah; jarak 4px memisahkan satu tanggal dari tetangganya. Aksi yang
 * memang butuh target 44px adalah tombol status di bawah grid.
 */
function DayCells({
  daysInMonth,
  year,
  month,
  today,
  getStatus,
  onChange,
  readOnly,
}: DayCellsProps) {
  const { token } = theme.useToken()

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(7, minmax(0, 1fr))',
        gap: 4,
      }}
    >
      {WEEKDAY_SHORT.map((w) => (
        <div
          key={w}
          style={{
            fontSize: 10,
            textAlign: 'center',
            color: token.colorTextTertiary,
            letterSpacing: '0.04em',
            textTransform: 'uppercase',
          }}
        >
          {w}
        </div>
      ))}
      {/* Sel kosong sampai tanggal 1 jatuh di kolom yang benar */}
      {Array.from({ length: new Date(year, month - 1, 1).getDay() }).map((_, i) => (
        <div key={`pad-${i}`} />
      ))}
      {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((day) => {
        const status = getStatus(day)
        const meta = status ? STATUS_META[status] : null
        const isToday = day === today
        const weekend = [0, 6].includes(new Date(year, month - 1, day).getDay())

        return (
          <button
            key={day}
            type="button"
            disabled={readOnly}
            onClick={() => onChange?.(day, NEXT_STATUS[status] ?? '')}
            aria-label={`Hari ${day}${status ? `, ${meta?.label}` : ', belum diisi'}`}
            style={{
              position: 'relative',
              height: 30,
              padding: 0,
              borderRadius: 6,
              border: `1px solid ${
                isToday ? token.colorPrimary : status ? meta!.color : token.colorBorderSecondary
              }`,
              background: status ? `${meta!.color}1a` : weekend ? token.colorFillQuaternary : token.colorBgContainer,
              color: status ? meta!.color : weekend ? token.colorTextTertiary : token.colorTextSecondary,
              fontSize: 11.5,
              fontWeight: status || isToday ? 700 : 500,
              fontVariantNumeric: 'tabular-nums',
              cursor: readOnly ? 'not-allowed' : 'pointer',
              lineHeight: 1,
            }}
          >
            {day}
          </button>
        )
      })}
    </div>
  )
}

interface StatusPickerProps {
  value: AttendanceStatus | ''
  onChange: (status: AttendanceStatus | '') => void
  disabled: boolean
}

/**
 * Lima tombol status untuk satu hari, 44px.
 *
 * Di tabel desktop kelima status ini berjejer dalam satu sel 260px. Di ponsel
 * mereka jadi baris tombol penuh selebar layar, karena inilah tindakan utama
 * halaman: menandai hadir, sakit, izin, alpa, atau pulang awal.
 */
export function StatusPicker({ value, onChange, disabled }: StatusPickerProps) {
  const { token } = theme.useToken()

  return (
    <div style={{ display: 'flex', gap: 6 }}>
      {STATUS_ORDER.map((st) => {
        const meta = STATUS_META[st]
        const active = value === st
        return (
          <button
            key={st}
            type="button"
            disabled={disabled}
            onClick={() => onChange(active ? '' : st)}
            aria-pressed={active}
            title={meta.label}
            style={{
              flex: 1,
              minWidth: 0,
              height: 44,
              borderRadius: 10,
              border: `1px solid ${active ? meta.color : token.colorBorder}`,
              background: active ? meta.color : token.colorBgContainer,
              color: active ? '#fff' : meta.color,
              fontWeight: 700,
              fontSize: 13,
              cursor: disabled ? 'not-allowed' : 'pointer',
              opacity: disabled ? 0.6 : 1,
            }}
          >
            {st}
          </button>
        )
      })}
    </div>
  )
}

interface AttendanceCardsProps {
  students: ReportCardStudent[]
  daysInMonth: number
  year: number
  month: number
  today?: number
  getStatus: (studentId: string, day: number) => AttendanceStatus | ''
  onChange?: (studentId: string, day: number, status: AttendanceStatus | '') => void
  readOnly: boolean
  emptyText: string
  onOpenStudent: (id: string) => void
}

/**
 * Daftar santri sebagai kartu untuk layar di bawah `md` (docs/UI-PATTERN.md §8).
 *
 * Menggantikan dua tampilan sekaligus, karena keduanya punya masalah yang sama
 * di 390px:
 *
 * - Tab "Harian": tabel 3 kolom dengan lima tombol status 34px di dalam sel.
 *   Di ponsel tombolnya berdesakan dan di bawah target sentuh.
 * - Tab "Rekap": tabel 10 kolom; yang terbaca hanya nama.
 *
 * Satu kartu = satu santri. Nama membuka detail, ringkasan status jadi baris
 * angka, dan kotak tanggal menunjukkan pola kehadiran sebulan sekaligus.
 */
export function AttendanceCards({
  students,
  daysInMonth,
  year,
  month,
  today,
  getStatus,
  onChange,
  readOnly,
  emptyText,
  onOpenStudent,
}: AttendanceCardsProps) {
  const { token } = theme.useToken()

  if (students.length === 0) {
    return (
      <div style={{ padding: 24, textAlign: 'center', color: token.colorTextSecondary, fontSize: 13 }}>
        {emptyText}
      </div>
    )
  }

  return (
    <div style={{ display: 'grid', gap: 10 }}>
      {students.map((s) => {
        const counts = STATUS_ORDER.reduce(
          (acc, st) => {
            let n = 0
            for (let d = 1; d <= daysInMonth; d += 1) if (getStatus(s.id, d) === st) n += 1
            acc[st] = n
            return acc
          },
          { H: 0, S: 0, I: 0, A: 0, P: 0 } as StudentSummary,
        )
        const filled = counts.H + counts.S + counts.I + counts.A + counts.P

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
                  style={{ padding: 0, height: 'auto', fontWeight: 600, fontSize: 13.5 }}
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
                {filled}/{daysInMonth} terisi
              </span>
            </div>

            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: '4px 10px',
                fontSize: 11.5,
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              {STATUS_ORDER.map((st) => (
                <span key={st} style={{ color: counts[st] > 0 ? STATUS_META[st].color : token.colorTextTertiary }}>
                  <span style={{ color: token.colorTextTertiary }}>{STATUS_META[st].label} </span>
                  {counts[st]}
                </span>
              ))}
            </div>

            {today !== undefined && (
              <div>
                <div
                  style={{
                    fontSize: 11,
                    color: token.colorTextTertiary,
                    marginBottom: 5,
                  }}
                >
                  Hari {today}
                </div>
                <StatusPicker
                  value={getStatus(s.id, today)}
                  onChange={(st) => onChange?.(s.id, today, st)}
                  disabled={readOnly}
                />
              </div>
            )}

            <DayCells
              daysInMonth={daysInMonth}
              year={year}
              month={month}
              today={today}
              getStatus={(d) => getStatus(s.id, d)}
              onChange={onChange ? (d, st) => onChange(s.id, d, st) : undefined}
              readOnly={readOnly}
            />
          </div>
        )
      })}
    </div>
  )
}
