import { getOralProgram } from '../constants'
import type { PrintSettings } from './adapters'
import type { ReportLabels } from './labels'
import { getClassLevel } from './predicates'

const KOP_COLOR = '#44546A'
const KOP_FONT = "'Sakkal Majalla', 'Amiri', 'Times New Roman', serif"
const ADDRESS_FONT = "'Rage Italic', 'Segoe Script', cursive"
const SCHOOL_NAME_AR_SMP = 'المدرسة المتوسطة المحمدية 4 تانجول'
const SCHOOL_NAME_AR_SMA = 'المدرسة العالية المحمدية تانجول'

/** Grade dari nama kelas ("10A" / "X A" / "IX B") saat prop grade tidak tersedia. */
function gradeFromClassName(className: string): string | null {
  const clean = className.trim()
  const numeric = clean.match(/^(\d{1,2})/)
  if (numeric) return numeric[1]
  const roman = clean.match(/^(XII|XI|IX|VIII|VII|X)(?![A-Za-z]{2})/i)
  if (!roman) return null
  const map: Record<string, string> = {
    XII: '12',
    XI: '11',
    X: '10',
    IX: '9',
    VIII: '8',
    VII: '7',
  }
  return map[roman[1].toUpperCase()] ?? null
}

function normalizeGrade(value: string | null | undefined): string | null {
  if (!value) return null
  const clean = value.trim().toUpperCase()
  const roman: Record<string, string> = {
    XII: '12',
    XI: '11',
    X: '10',
    IX: '9',
    VIII: '8',
    VII: '7',
  }
  if (roman[clean]) return roman[clean]
  return clean.match(/^\d{1,2}/)?.[0] ?? null
}

export interface KopHeaderProps {
  settings: PrintSettings
  RL: ReportLabels
  className: string
  grade?: string | null
  unitLogo: string | null
  pondokLogo: string | null
  marginBottom?: string
}

/**
 * Kop letterhead bersama rapor ujian (Tulis/Lisan) dan rapor bulanan.
 * Selalu memakai tampilan Arab yang sama di semua mode bahasa: dua logo,
 * baris majelis Arab, nama sekolah Arab per jenjang SMP/SMA, Program
 * Reguler/Boarding, alamat, dan garis ganda.
 */
export function KopHeader({
  settings,
  RL,
  className,
  grade = null,
  unitLogo,
  pondokLogo,
  marginBottom = '1mm',
}: KopHeaderProps) {
  const programName = getOralProgram(className) === 'regular' ? 'Reguler' : 'Boarding'
  const programLine = `Program ${programName}`
  const majelisLine = settings.school_subtitle_ar?.trim() || RL.majelis_line.ar
  const schoolLevel = getClassLevel({
    name: className,
    grade: normalizeGrade(grade ?? gradeFromClassName(className)),
  })
  const schoolName = schoolLevel === 'SMA' ? SCHOOL_NAME_AR_SMA : SCHOOL_NAME_AR_SMP
  const addressLines = [settings.school_address_line1, settings.school_address_line2].filter(
    (line): line is string => Boolean(line?.trim()),
  )

  return (
    <div data-block-id="kop" style={{ marginBottom }}>
      <table style={{ width: '100%', tableLayout: 'fixed', borderCollapse: 'collapse' }}>
        <tbody>
          <tr>
            <td
              data-logo-slot="unit"
              style={{ width: '24mm', verticalAlign: 'middle', textAlign: 'center' }}
            >
              {unitLogo && (
                <img
                  src={unitLogo}
                  alt="Logo unit"
                  width={90}
                  height={90}
                  style={{ maxWidth: '23mm', maxHeight: '23mm', objectFit: 'contain', display: 'block', margin: '0 auto' }}
                />
              )}
            </td>
            <td style={{ verticalAlign: 'middle', textAlign: 'center', padding: '0 3mm' }}>
              <div
                data-label-key="majelis_line"
                style={{
                  fontSize: '14pt',
                  fontWeight: 700,
                  color: KOP_COLOR,
                  lineHeight: 1.25,
                  direction: 'rtl',
                  fontFamily: KOP_FONT,
                  whiteSpace: 'nowrap',
                }}
              >
                {majelisLine}
              </div>
              <div
                data-label-key="identity:school_name_ar"
                style={{
                  fontSize: '26pt',
                  fontWeight: 800,
                  color: KOP_COLOR,
                  lineHeight: 1.15,
                  direction: 'rtl',
                  fontFamily: KOP_FONT,
                  whiteSpace: 'nowrap',
                }}
              >
                {schoolName}
              </div>
              <div
                style={{
                  fontSize: '28pt',
                  fontWeight: 700,
                  color: KOP_COLOR,
                  lineHeight: 1.05,
                  marginTop: '1mm',
                  letterSpacing: '0.03em',
                  direction: 'ltr',
                  fontFamily: KOP_FONT,
                  whiteSpace: 'nowrap',
                }}
              >
                {programLine}
              </div>
            </td>
            <td
              data-logo-slot="pondok"
              style={{ width: '24mm', verticalAlign: 'middle', textAlign: 'center' }}
            >
              {pondokLogo && (
                <img
                  src={pondokLogo}
                  alt="Logo pondok"
                  width={90}
                  height={90}
                  style={{ maxWidth: '23mm', maxHeight: '23mm', objectFit: 'contain', display: 'block', margin: '0 auto' }}
                />
              )}
            </td>
          </tr>
        </tbody>
      </table>
      {addressLines.length > 0 && (
        <div
          style={{
            fontSize: '10pt',
            fontWeight: 700,
            color: KOP_COLOR,
            lineHeight: 1.25,
            marginTop: '1mm',
            textAlign: 'center',
            fontFamily: ADDRESS_FONT,
            direction: 'ltr',
            whiteSpace: 'nowrap',
          }}
        >
          {addressLines.map((line) => (
            <div key={line}>{line}</div>
          ))}
        </div>
      )}
      <div
        data-label-key="identity:report_color_primary"
        style={{ borderTop: `2px solid ${KOP_COLOR}`, marginTop: '1.5mm' }}
      />
      <div
        data-label-key="identity:report_color_secondary"
        style={{ borderTop: `1px solid ${KOP_COLOR}`, marginTop: '1px' }}
      />
    </div>
  )
}
