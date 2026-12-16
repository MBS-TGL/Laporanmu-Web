import type { CSSProperties } from 'react'
import type { PrintSettings, PrintStudent } from './adapters'
import {
  getGradePredicate,
  ORAL_GRADE_SCALE,
  ORAL_PRACTICAL_SCALE,
} from './predicates'
import { RAPORT_SERIF, RAPORT_TRADITIONAL_FONT, RAPORT_TYPESETTING_FONT } from './fonts'
import type { PrintCriterion } from './criteria'
import { KopHeader } from './KopHeader'
import { resolveLogoConfig, resolveLogoSource } from './logo'
import { toArabicNum } from './labels'
import { resolvePrintLabels, resolvePrintSettings } from './resolveLabels'
import { SignatureBlock } from './SignatureBlock'
import { titleCaseName } from './text'
import { translitClassToAr, translitToAr } from './translit'

export interface ExamCardProps {
  student: PrintStudent
  criteria: PrintCriterion[]
  scores: Record<string, number | null>
  settings: PrintSettings
  reportType: 'pondok_lisan' | 'pondok_mapel'
  semester: 1 | 2
  academicYear: string
  className: string
  /** Grade efektif (snapshot finalisasi bila ada); dipakai untuk jenjang kop SMP/SMA. */
  grade?: string | null
  musyrif: string | null
  lang: 'id' | 'ar'
  pageSize: 'a4' | 'f4'
  studentIndex: number
  rank?: number | null
  verifyUrl?: string
  signMode: 'basah' | 'qrcode'
}

const BORDER = '1px solid #111827'
const DOTS = '......................'

interface ClassArParts {
  prefix: string
  word: string
}

/** Pecah kelas Arab seperti file Excel: "٩ - أ" + "(التاسع)". */
function parseClassAr(className: string): ClassArParts | null {
  const match = className.match(/(\d{1,2})\s*[-_ ]?\s*([a-e])\b/i)
  const words: Record<number, string> = {
    7: 'السابع',
    8: 'الثامن',
    9: 'التاسع',
    10: 'العاشر',
    11: 'الحادي عشر',
    12: 'الثاني عشر',
  }
  const sections: Record<string, string> = { a: 'أ', b: 'ب', c: 'ج', d: 'د', e: 'ه' }
  if (match) {
    const grade = Number(match[1])
    const word = words[grade]
    const section = sections[match[2].toLowerCase()]
    if (word && section) return { prefix: `${toArabicNum(grade)} - ${section}`, word }
  }
  return null
}

/**
 * Kartu cetak KHUSUS rapor Ujian Lisan & Ujian Tulis.
 *
 * Tata letaknya disalin dari file Excel PAS:
 * - kop letterhead dua logo, baris majelis, nama sekolah, "Program Reguler/Boarding";
 * - judul hasil ujian + semester di tengah;
 * - identitas dua baris (Nama/Kelas, No. Absen/Tahun Pelajaran);
 * - tabel nilai bergaris hitam 12pt, footer Jumlah/Rata-rata (+Ranking tulis);
 * - blok Ujian Praktik + Predikat + Sistem Penilaian;
 * - tanda tangan tanpa footer QR.
 *
 * Rapor bulanan/umum tidak memakai komponen ini.
 */
export function ExamCard({
  student,
  criteria,
  scores,
  settings: rawSettings,
  reportType,
  semester,
  academicYear,
  className,
  grade = null,
  musyrif,
  lang,
  pageSize,
  studentIndex,
  rank = null,
  verifyUrl = '',
  signMode,
}: ExamCardProps) {
  const isAr = lang === 'ar'
  const isLisan = reportType === 'pondok_lisan'
  const settings = resolvePrintSettings(rawSettings, reportType)
  const RL = resolvePrintLabels(rawSettings, reportType)
  const isA4 = pageSize === 'a4'
  const pageW = pageSize === 'f4' ? '215mm' : '210mm'
  const pageH = pageSize === 'f4' ? '330mm' : '297mm'
  const padding = isA4 ? '8mm 9mm 10mm 18mm' : '10mm 9mm 10mm 18mm'

  const displayName = isAr
    ? student.nameAr || titleCaseName(student.name)
    : titleCaseName(student.name)
  const classParts = isAr ? parseClassAr(className) : null
  const displayClassName = isAr
    ? classParts
      ? `${classParts.prefix} (${classParts.word})`
      : translitClassToAr(className)
    : className
  const displayMusyrif = isAr && musyrif ? translitToAr(musyrif) : musyrif || ''
  const displayHeadmaster = (isAr ? settings.headmaster_name_ar : settings.headmaster_name_id) || ''
  // Nama tahun ajaran di DB kadang memuat "Ganjil/Genap/Semester";
  // rapor cukup menampilkan rentang tahunnya saja.
  const yearText = (academicYear || '')
    .replace(/\b(?:semester|ganjil|genap)\b/gi, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim()
    .replace(/\s*[-\u2013/]\s*/g, ' - ')
    .replace(/^ - | - $/g, '')
  const displayYear = isAr ? toArabicNum(yearText) : yearText

  const logoConfig = resolveLogoConfig(settings.report_template, reportType, settings.logo_url)
  const unitLogo = resolveLogoSource('unit', logoConfig.unit, className)
  const pondokLogo = resolveLogoSource('pondok', logoConfig.pondok, className)

  const valueCriteria = isLisan ? criteria.filter((criterion) => !criterion.practical) : criteria
  const practicalCriteria = isLisan ? criteria.filter((criterion) => criterion.practical) : []

  const numericValues = valueCriteria
    .map((criterion) => scores[criterion.key])
    .filter((value): value is number => typeof value === 'number' && !Number.isNaN(value))
  const total = numericValues.reduce((sum, value) => sum + value, 0)
  const average = numericValues.length ? Math.round(total / numericValues.length) : null

  const numberText = (value: number | string) =>
    isAr ? toArabicNum(String(value)) : String(value)
  // Rentang angka mengikuti urutan tampilan Excel: angka besar di kiri
  // (100 - 90, 95 - 90; "< 79" tampil "79 <"), lalu dikunci LTR agar angka
  // Arab tidak dibalik lagi oleh algoritma bidi.
  const ltr = (text: string) => (
    <span style={{ direction: 'ltr', unicodeBidi: 'bidi-override', display: 'inline-block' }}>
      {text}
    </span>
  )
  const displayRange = (range: string) => {
    if (!isAr) return range
    const between = range.match(/^(\d+)\s*-\s*(\d+)$/)
    if (between) return `${between[2]} - ${between[1]}`
    const lessThan = range.match(/^<\s*(\d+)$/)
    if (lessThan) return `${lessThan[1]} <`
    return range
  }
  const scoreText = (value: number | null) => (value === null ? '-' : numberText(value))
  const gradeText = (value: number | null, key: string) => {
    if (value === null) return '-'
    const info = getGradePredicate(value, reportType, key)
    return isAr ? info.label : info.id
  }

  const resultTitle = isAr
    ? isLisan
      ? RL.oral_exam_result.ar
      : RL.written_exam_result.ar
    : isLisan
      ? RL.oral_exam_result.id
      : RL.written_exam_result.id
  // Teks periode ujian mengikuti sheet Excel masing-masing jenis:
  // tulis = "لآخر السنة للفصل الدراسى ...", lisan = "للفصل الدراسي ...".
  const periodPrefix = isAr
    ? isLisan
      ? 'للفصل الدراسي'
      : 'لآخر السنة للفصل الدراسى'
    : isLisan
      ? RL.period_prefix_lisan.id
      : RL.period_prefix_pondok.id
  // Semester ditulis sebagai kata urutan, bukan angka 1/2.
  const semesterWord = isAr
    ? semester === 2
      ? 'الثاني'
      : isLisan
        ? 'الأول'
        : 'الأوّل'
    : semester === 2
      ? 'Kedua'
      : 'Pertama'
  const periodTitle = `${periodPrefix} ${semesterWord}`

  const sectionTitle = isAr
    ? isLisan
      ? RL.oral_exam_title.ar
      : RL.written_exam_title.ar
    : isLisan
      ? RL.oral_exam_title.id
      : RL.written_exam_title.id

  const footerRows = [
    {
      key: 'total',
      label: RL.total_label[lang],
      value: numericValues.length ? numberText(total) : '-',
    },
    {
      key: 'avg',
      label: RL.avg_label[lang],
      value: average === null ? '-' : numberText(average),
    },
    ...(isLisan
      ? []
      : [
          {
            key: 'rank',
            label: RL.ranking_label[lang],
            value: rank === null ? '-' : numberText(rank),
          },
        ]),
  ]

  const cell: CSSProperties = {
    border: BORDER,
    padding: '1.6px 6px',
    fontFamily: isAr ? RAPORT_TYPESETTING_FONT : RAPORT_SERIF,
    fontSize: isAr ? '14pt' : '12pt',
    lineHeight: 1.22,
    verticalAlign: 'middle',
    color: '#000',
  }
  const head: CSSProperties = {
    ...cell,
    fontWeight: 700,
    textAlign: 'center',
  }
  const subjectCell: CSSProperties = {
    ...cell,
    textAlign: isAr ? 'right' : 'left',
  }
  const footLabel: CSSProperties = {
    ...cell,
    fontWeight: 700,
    textAlign: 'center',
    padding: '2px 8px',
  }
  const footValue: CSSProperties = {
    ...cell,
    fontWeight: 700,
    textAlign: 'center',
  }
  const miniHead: CSSProperties = {
    ...head,
    padding: '2px 4px',
  }
  const miniCell: CSSProperties = {
    ...cell,
    padding: '2px 5px',
    textAlign: 'center',
  }
  const miniLabel: CSSProperties = {
    ...miniCell,
    textAlign: isAr ? 'right' : 'left',
  }
  const identityLabel: CSSProperties = {
    fontFamily: isAr ? RAPORT_TYPESETTING_FONT : RAPORT_SERIF,
    fontSize: isAr ? '14pt' : '12pt',
    verticalAlign: 'middle',
    whiteSpace: 'nowrap',
  }
  const identityValue: CSSProperties = {
    fontSize: isAr ? '14pt' : '12pt',
    // Arabic Typesetting tidak punya bold asli; 700 pada Arab hanya bold sintetis.
    fontWeight: isAr ? 400 : 700,
    verticalAlign: 'middle',
    fontFamily: isAr ? RAPORT_TYPESETTING_FONT : RAPORT_SERIF,
  }

  const signatureQr = (role: string) => `${verifyUrl}&sig=${role}`
  const signatures = [
    {
      key: 'guardian',
      labelKey: 'guardianLisan',
      label: RL.guardianLisan[lang],
      nama: DOTS,
      mode: 'basah' as const,
      qrValue: undefined as string | undefined,
    },
    {
      key: 'wali_kelas',
      labelKey: 'role_wali_kelas_ujian',
      label: RL.role_wali_kelas_ujian[lang],
      nama: displayMusyrif || DOTS,
      mode: signMode,
      qrValue: signatureQr('wali_kelas'),
    },
    {
      key: 'kepala_sekolah',
      labelKey: 'role_kepala_sekolah',
      label: RL.role_kepala_sekolah[lang],
      nama: displayHeadmaster || DOTS,
      mode: signMode,
      qrValue: signatureQr('kepala_sekolah'),
    },
  ]

  return (
    <div
      className="raport-card raport-card-exam"
      data-student-id={student.id}
      data-lang={lang}
      style={{
        fontFamily: isAr ? RAPORT_TYPESETTING_FONT : RAPORT_SERIF,
        width: pageW,
        minWidth: pageW,
        minHeight: pageH,
        background: '#fff',
        color: '#000',
        padding,
        boxSizing: 'border-box',
        fontSize: isAr ? '14pt' : '12pt',
        lineHeight: 1.3,
        pageBreakAfter: 'always',
        margin: '0 auto',
        position: 'relative',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <div
        className="raport-card-body"
        style={{ flex: '1 1 auto', minHeight: 0, display: 'flex', flexDirection: 'column' }}
      >
        {/* KOP LETTERHEAD */}
        <KopHeader
          settings={settings}
          RL={RL}
          className={className}
          grade={grade}
          unitLogo={unitLogo}
          pondokLogo={pondokLogo}
        />

        {/* JUDUL */}
        <div data-block-id="title" style={{ textAlign: 'center', margin: '3mm 0 6mm' }}>
          <div
            data-label-key={isLisan ? 'oral_exam_result' : 'written_exam_result'}
            style={{
              fontSize: isAr ? '24pt' : '20pt',
              fontWeight: 700,
              lineHeight: 1.2,
              direction: isAr ? 'rtl' : 'ltr',
              fontFamily: isAr ? RAPORT_TRADITIONAL_FONT : RAPORT_SERIF,
            }}
          >
            {resultTitle}
          </div>
          <div
            data-label-key={isLisan ? 'period_prefix_lisan' : 'period_prefix_pondok'}
            style={{
              fontSize: isAr ? '19pt' : '18pt',
              fontWeight: 700,
              lineHeight: 1.2,
              marginTop: '1mm',
              direction: isAr ? 'rtl' : 'ltr',
              fontFamily: isAr ? RAPORT_TRADITIONAL_FONT : RAPORT_SERIF,
            }}
          >
            {periodTitle}
          </div>
        </div>

        {/* IDENTITAS */}
        <table
          data-block-id="studentInfo"
          style={{
            width: '100%',
            borderCollapse: 'collapse',
            tableLayout: 'fixed',
            direction: isAr ? 'rtl' : 'ltr',
            marginBottom: '3mm',
          }}
        >
          <colgroup>
            <col style={{ width: '15%' }} />
            <col style={{ width: '2%' }} />
            <col style={{ width: '33%' }} />
            <col style={{ width: '15%' }} />
            <col style={{ width: '2%' }} />
            <col style={{ width: '33%' }} />
          </colgroup>
          <tbody>
            <tr>
              <td data-label-key="studentName" style={identityLabel}>{RL.studentName[lang]}</td>
              <td style={identityLabel}>:</td>
              <td style={identityValue}>{displayName}</td>
              <td data-label-key="class" style={identityLabel}>{RL.class[lang]}</td>
              <td style={identityLabel}>:</td>
              <td style={identityValue}>
                {classParts ? (
                  <>
                    <span>{classParts.prefix}</span>{' '}
                    <span
                      style={{
                        direction: 'ltr',
                        unicodeBidi: 'isolate',
                        display: 'inline-block',
                      }}
                    >
                      ({classParts.word})
                    </span>
                  </>
                ) : (
                  displayClassName
                )}
              </td>
            </tr>
            <tr>
              <td data-label-key="absen_number_label" style={identityLabel}>{RL.absen_number_label[lang]}</td>
              <td style={identityLabel}>:</td>
              <td style={identityValue}>{numberText(studentIndex)}</td>
              <td data-label-key="year" style={identityLabel}>{RL.year[lang]}</td>
              <td style={identityLabel}>:</td>
              <td style={identityValue}>{displayYear}</td>
            </tr>
          </tbody>
        </table>

        {/* TABEL NILAI */}
        <div
          data-block-id="scores"
          data-label-key={isLisan ? 'oral_exam_title' : 'written_exam_title'}
          style={{
            fontSize: isAr ? '14pt' : '12pt',
            fontWeight: 700,
            textAlign: isAr ? 'right' : 'left',
            marginBottom: '1px',
            fontFamily: isAr ? RAPORT_TYPESETTING_FONT : RAPORT_SERIF,
          }}
        >
          {sectionTitle}
        </div>
        <table
          style={{
            width: '100%',
            borderCollapse: 'collapse',
            tableLayout: 'fixed',
            direction: isAr ? 'rtl' : 'ltr',
          }}
        >
          <colgroup>
            <col style={{ width: '10%' }} />
            <col />
            <col style={{ width: '17%' }} />
            <col style={{ width: '30%' }} />
          </colgroup>
          <thead>
            <tr>
              <th data-label-key="num" style={head}>{RL.num[lang]}</th>
              <th data-label-key="subjectExam" style={head}>{RL.subjectExam[lang]}</th>
              <th data-label-key="score" style={head}>{RL.score[lang]}</th>
              <th data-label-key="grade" style={head}>{RL.grade[lang]}</th>
            </tr>
          </thead>
          <tbody>
            {valueCriteria.map((criterion, index) => {
              const value = scores[criterion.key] ?? null
              return (
                <tr key={criterion.key}>
                  <td style={{ ...cell, textAlign: 'center' }}>{numberText(index + 1)}</td>
                  <td style={subjectCell}>{isAr ? (criterion.ar ?? criterion.id) : criterion.id}</td>
                  <td style={{ ...cell, textAlign: 'center' }}>{scoreText(value)}</td>
                  <td style={{ ...cell, textAlign: 'center' }}>{gradeText(value, criterion.key)}</td>
                </tr>
              )
            })}
          </tbody>
        </table>

        {/* Baris total dipisah dari tabel nilai supaya tidak terlihat menyatu. */}
        <table
          data-block-id="totals"
          style={{
            width: '100%',
            borderCollapse: 'collapse',
            tableLayout: 'fixed',
            direction: isAr ? 'rtl' : 'ltr',
            marginTop: '3.5mm',
            breakInside: 'avoid',
          }}
        >
          <colgroup>
            <col style={{ width: '10%' }} />
            <col />
            <col style={{ width: '17%' }} />
            <col style={{ width: '30%' }} />
          </colgroup>
          <tbody>
            {footerRows.map((row) => (
              <tr key={row.key}>
                <td
                  data-label-key={row.key === 'total' ? 'total_label' : row.key === 'avg' ? 'avg_label' : 'ranking_label'}
                  colSpan={2}
                  style={footLabel}
                >
                  {row.label}
                </td>
                <td style={footValue}>{row.value}</td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* UJIAN PRAKTIK + PREDIKAT + SISTEM PENILAIAN */}
        <div
          data-block-id="summary"
          style={{
            display: 'flex',
            flexDirection: 'row',
            direction: isAr ? 'rtl' : 'ltr',
            alignItems: 'flex-start',
            gap: '4%',
            marginTop: '5mm',
          }}
        >
          <div style={{ width: '44%', minWidth: 0 }}>
            {isLisan && (
              <>
                <div
                  data-label-key="practicalTitle"
                  style={{
                    fontSize: isAr ? '14pt' : '12pt',
                    fontWeight: 700,
                    textAlign: isAr ? 'right' : 'left',
                    marginBottom: '1px',
                    fontFamily: isAr ? RAPORT_TYPESETTING_FONT : RAPORT_SERIF,
                  }}
                >
                  {RL.practicalTitle[lang]}
                </div>
                <table
                  style={{
                    width: '100%',
                    borderCollapse: 'collapse',
                    tableLayout: 'fixed',
                    direction: isAr ? 'rtl' : 'ltr',
                    marginBottom: '3mm',
                  }}
                >
                  <colgroup>
                    <col style={{ width: '13%' }} />
                    <col />
                    <col style={{ width: '27%' }} />
                  </colgroup>
                  <thead>
                    <tr>
                      <th style={miniHead}>{RL.num[lang]}</th>
                      <th style={miniHead}>{RL.practicalSubject[lang]}</th>
                      <th style={miniHead}>{isAr ? RL.grade[lang] : RL.score[lang]}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {practicalCriteria.length > 0 ? (
                      practicalCriteria.map((criterion, index) => {
                        const value = scores[criterion.key] ?? null
                        return (
                          <tr key={criterion.key}>
                            <td style={miniCell}>{numberText(index + 1)}</td>
                            <td style={miniLabel}>{isAr ? (criterion.ar ?? criterion.id) : criterion.id}</td>
                            <td style={miniCell}>{scoreText(value)}</td>
                          </tr>
                        )
                      })
                    ) : (
                      <tr>
                        <td style={miniCell}>{numberText(1)}</td>
                        <td style={miniLabel}>-</td>
                        <td style={miniCell}>-</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </>
            )}
            <table
              style={{
                width: '100%',
                borderCollapse: 'collapse',
                tableLayout: 'fixed',
                direction: isAr ? 'rtl' : 'ltr',
              }}
            >
              <colgroup>
                <col style={{ width: '30%' }} />
                <col />
              </colgroup>
              <thead>
                <tr>
                  <th
                    data-label-key={isLisan ? 'practicalPredicate' : 'grade'}
                    colSpan={2}
                    style={miniHead}
                  >
                    {isLisan ? RL.practicalPredicate[lang] : RL.grade[lang]}
                  </th>
                </tr>
              </thead>
              <tbody>
                {ORAL_PRACTICAL_SCALE.map((row) => (
                  <tr key={row.id}>
                    <td style={{ ...miniCell, fontWeight: 700 }}>{isAr ? row.ar : row.id}</td>
                    <td
                      style={{
                        ...miniCell,
                        fontFamily: isAr ? RAPORT_TRADITIONAL_FONT : RAPORT_SERIF,
                      }}
                    >
                      {ltr(numberText(displayRange(row.range)))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div style={{ width: '52%', minWidth: 0, paddingTop: isLisan ? '5.2mm' : 0 }}>
            <table
              style={{
                width: '100%',
                borderCollapse: 'collapse',
                tableLayout: 'fixed',
                direction: isAr ? 'rtl' : 'ltr',
              }}
            >
              <colgroup>
                <col style={{ width: '50%' }} />
                <col />
              </colgroup>
              <thead>
                <tr>
                  <th data-label-key="gradeSystem" colSpan={2} style={miniHead}>
                    {RL.gradeSystem[lang]}
                  </th>
                </tr>
              </thead>
              <tbody>
                {ORAL_GRADE_SCALE.map((row) => (
                  <tr key={row.min}>
                    <td style={{ ...miniCell, fontWeight: 700 }}>{isAr ? row.ar : row.id}</td>
                    <td style={miniCell}>
                      {ltr(numberText(displayRange(`${row.min} - ${row.max}`)))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Tanda tangan menempel di footer bawah; bila isi panjang, spacer
            mengecil dan blok tanda tangan tetap mengalir. */}
        <div className="exam-spacer" style={{ flex: '1 1 0', minHeight: '4mm' }} />

        {/* TANDA TANGAN */}
        <div data-block-id="signature" className="raport-card-footer">
          <div
            className="raport-signature-row exam-signatures"
            style={{
              display: 'flex',
              flexDirection: 'row',
              justifyContent: 'space-between',
              // Urutan kolom tanda tangan selalu kiri→kanan:
              // Wali Santri | Wali Kelas | Kepala Sekolah, juga di halaman Arab.
              direction: 'ltr',
              gap: 12,
              marginTop: isLisan ? '5mm' : '7mm',
            }}
          >
            {signatures.map((signature) => (
              <SignatureBlock
                key={signature.key}
                label={signature.label}
                labelKey={signature.labelKey}
                nama={signature.nama}
                mode={signature.mode}
                qrValue={signature.qrValue}
                isAr={isAr}
                compact
                labelSize={isAr ? '14pt' : '12pt'}
                nameSize={isAr ? '14pt' : '12pt'}
                fontWeight={isAr ? 400 : 700}
                fontFamily={isAr ? RAPORT_TYPESETTING_FONT : undefined}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
