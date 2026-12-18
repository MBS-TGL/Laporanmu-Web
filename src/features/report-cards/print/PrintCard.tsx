import { QRCodeSVG } from 'qrcode.react'
import type { CSSProperties } from 'react'
import {
  BULAN,
  LIST_KAMAR,
  toArabicNum,
} from './labels'
import { resolvePrintLabels, resolvePrintSettings } from './resolveLabels'
import { DEFAULT_LAYOUT_CONFIG, type LayoutConfig } from './layout'
import {
  getGradePredicate,
  ORAL_GRADE_SCALE,
  ORAL_PRACTICAL_SCALE,
  type V1ReportType,
} from './predicates'
import { RAPORT_AR_FONT, RAPORT_SANS, RAPORT_SERIF } from './fonts'
import {
  formatPrintDate,
  getYearDisplay,
  type PrintExtra,
  type PrintSettings,
  type PrintStudent,
} from './adapters'
import type { PrintCriterion, PrintFlags } from './criteria'
import type { PrintHalaqahPayload } from './halaqah'
import { HalaqahBlock } from './HalaqahBlock'
import { ExamCard } from './ExamCard'
import { Block } from './Block'
import { isBlockApplicable, resolveTemplate, type BlockConfig, type ReportBlockId } from './template'
import { resolveLogoConfig, resolveLogoSource } from './logo'
import { SignatureBlock } from './SignatureBlock'
import { titleCaseName } from './text'
import { translitClassToAr, translitToAr } from './translit'
import type { RaporCocurricularRow } from '../../documents/raporCocurricular'
import type { EkskulRow } from '../types'

interface PrintCardProps {
  student: PrintStudent
  criteria: PrintCriterion[]
  scores: Record<string, number | null>
  extra: PrintExtra
  /** Penilaian halaqah santri ini; null = tidak dicetak walau bloknya aktif. */
  halaqah?: PrintHalaqahPayload | null
  /** Ringkasan kokurikuler santri; hanya dicetak pada rapor Umum. */
  cocurricular?: RaporCocurricularRow[]
  /** Baris ekstrakurikuler (nama, nilai, keterangan); hanya dicetak pada rapor Umum. */
  ekskul?: EkskulRow[]
  settings: PrintSettings
  reportType: V1ReportType
  flags: PrintFlags
  bulan: number
  year: number
  semester: 1 | 2
  academicYear: string
  className: string
  /** Grade efektif untuk jenjang kop rapor ujian (SMP/SMA). */
  grade?: string | null
  musyrif: string | null
  lang: 'id' | 'ar'
  pageSize: 'a4' | 'f4'
  studentIndex: number
  /** Peringkat kelas untuk rapor Ujian Tulis; null = belum ada rata-rata. */
  rank?: number | null
  reportNo: string
  verifyUrl: string
  signMode: 'basah' | 'qrcode'
  layoutConfig: LayoutConfig
}

const border = '1px solid #999'

export function PrintCard({
  student,
  criteria,
  scores,
  extra,
  halaqah = null,
  cocurricular = [],
  ekskul = [],
  settings: rawSettings,
  reportType,
  flags,
  bulan,
  year,
  semester,
  academicYear,
  className,
  grade = null,
  musyrif,
  lang,
  pageSize,
  studentIndex,
  rank = null,
  reportNo,
  verifyUrl,
  signMode,
  layoutConfig,
}: PrintCardProps) {
  const isAr = lang === 'ar'
  const settings = resolvePrintSettings(rawSettings, reportType)
  const RL = resolvePrintLabels(rawSettings, reportType)
  // Label statis tetap dibaca per bahasa dari hasil resolver, supaya bisa di-edit.
  const L = {
    studentName: RL.studentName[lang], room: RL.room[lang], class: RL.class[lang],
    year: RL.year[lang], subject: RL.subject[lang], subjectExam: RL.subjectExam[lang],
    score: RL.score[lang],
    grade: RL.grade[lang], num: RL.num[lang], weight: RL.weight[lang],
    height: RL.height[lang], ziyadah: RL.ziyadah[lang], murojaah: RL.murojaah[lang],
    totalHafalan: RL.totalHafalan[lang], sick: RL.sick[lang], home: RL.home[lang],
    izin: RL.izin[lang], alpa: RL.alpa[lang], gradeScale: RL.gradeScale[lang],
    musyrif: RL.musyrif[lang], guardian: RL.guardian[lang], month: RL.month[lang],
    subjectLisan: RL.subjectLisan[lang], totalLisan: RL.totalLisan[lang],
    avgLisan: RL.avgLisan[lang], guardianLisan: RL.guardianLisan[lang],
    practicalTitle: RL.practicalTitle[lang], practicalSubject: RL.practicalSubject[lang],
    practicalPredicate: RL.practicalPredicate[lang], gradeSystem: RL.gradeSystem[lang],
    hafalanLisan: RL.hafalanLisan[lang], classNameLabel: RL.class_name_label[lang],
    ranking: RL.ranking_label[lang],
  } as const
  // Template khusus tipe rapor ini; jika belum ada, pakai template dasar.
  const template = resolveTemplate(settings.report_template, reportType)
  /**
   * `order` dipakai sebagai CSS `order` di dalam satu kontainer. Nilai dari
   * template dihitung per zona (body 0..n, footer 0..1). Karena footer kini
   * berada di kontainer yang SAMA dengan body, nilai footer harus digeser ke
   * belakang; kalau tidak, tanda tangan mendapat `order: 0` dan naik ke urutan
   * paling atas (tampil tepat di bawah kop).
   */
  const bodyCount = template.body.length
  const blockConfig = (id: ReportBlockId): { config: BlockConfig; order: number } => {
    const bodyIndex = template.body.findIndex((block) => block.id === id)
    if (bodyIndex >= 0) {
      const config = isBlockApplicable(id, reportType)
        ? template.body[bodyIndex]
        : { ...template.body[bodyIndex], visible: false }
      return { config, order: bodyIndex }
    }
    const footerIndex = template.footer.findIndex((block) => block.id === id)
    if (footerIndex >= 0) {
      const config = isBlockApplicable(id, reportType)
        ? template.footer[footerIndex]
        : { ...template.footer[footerIndex], visible: false }
      return { config, order: bodyCount + footerIndex }
    }
    return { config: { id, visible: isBlockApplicable(id, reportType) }, order: bodyCount }
  }
  const lc = { ...DEFAULT_LAYOUT_CONFIG, ...layoutConfig }
  const isA4 = pageSize === 'a4'
  const pageW = pageSize === 'f4' ? '215mm' : '210mm'
  const pageH = pageSize === 'f4' ? '330mm' : '297mm'
  const isLisan = reportType === 'pondok_lisan'
  const isMapelPondok = reportType === 'pondok_mapel'
  const isSemesterExam = isLisan || isMapelPondok
  // Kolom label identitas dilebarkan pada rapor ujian agar "Tahun Ajaran"
  // tidak terpotong menjadi dua baris.
  const infoLabelW = isSemesterExam ? '16%' : '14%'
  const infoValueW = isSemesterExam ? '36%' : '38%'
  const infoLabel2W = isSemesterExam ? '16%' : '14%'
  const infoValue2W = isSemesterExam ? '32%' : '34%'
  const kkmScore = 50
  const monthObj = BULAN[bulan - 1] ?? BULAN[0]

  const gradeOf = (value: number | null | undefined, criterionKey = '') =>
    getGradePredicate(value, reportType, criterionKey)
  const gradeLabel = (value: number | null | undefined, criterionKey = '') =>
    isAr ? gradeOf(value, criterionKey).label : gradeOf(value, criterionKey).id

  // Ujian Lisan: materi praktik dicetak di bagian sendiri dan tidak ikut jumlah/rata-rata
  const lisanCriteria = isLisan ? criteria.filter((criterion) => !criterion.practical) : criteria
  const practicalCriteria = isLisan ? criteria.filter((criterion) => criterion.practical) : []
  const subjectHeaderKey = isSemesterExam ? 'subjectExam' : isLisan ? 'subjectLisan' : 'subject'
  const subjectHeader = L[subjectHeaderKey]

  const displayName = isAr
    ? student.nameAr || titleCaseName(student.name)
    : titleCaseName(student.name)
  const displayClassName = isAr ? translitClassToAr(className) : className
  const displayRoom = isAr
    ? (LIST_KAMAR.find((room) => room.id.toLowerCase() === student.room.toLowerCase())?.ar ??
      student.room)
    : student.room
  const displayMusyrif = isAr && musyrif ? translitToAr(musyrif) : musyrif
  // Nama wali santri tidak dicetak: kolom tanda tangan dibiarkan kosong
  // untuk diisi manual saat raport dibagikan.
  const displayGuardian = '......................'
  const displayHeadmaster = isAr ? settings.headmaster_name_ar : settings.headmaster_name_id
  const displayPengasuh = isAr ? settings.pengasuh_name_ar : settings.pengasuh_name_id
  const yearDisplay = getYearDisplay(bulan, year, lang, academicYear)

  const filledScores = lisanCriteria
    .map((criterion) => scores[criterion.key])
    .filter((value): value is number => typeof value === 'number')
  const ekskulRows = ekskul
    .map((row) => ({
      name: row?.name?.trim() ?? '',
      predicate: row?.predicate?.trim() ?? '',
      note: row?.note ?? '',
    }))
    .filter((row) => row.name)
  const total = filledScores.reduce((sum, value) => sum + value, 0)
  // Rata-rata mengikuti Excel (AVERAGE, 2 desimal) — praktik dikecualikan.
  const average = filledScores.length
    ? Math.round((total / filledScores.length) * 100) / 100
    : null
  const averageText = average === null ? '—' : average.toFixed(2)

  const rowPadding = isAr
    ? isA4
      ? isLisan
        ? '1.5px 0'
        : '2.5px 0'
      : '4px 0'
    : isA4
      ? '4px 0'
      : '7px 0'
  const secPadding = isAr ? (isA4 ? '3px 7px' : '6px 7px') : isA4 ? '5px 7px' : '9.5px 7px'
  const absPadding = isAr ? (isA4 ? '1.5px 7px' : '3px 7px') : isA4 ? '3.5px 7px' : '6.5px 7px'
  // Padding baris tabel nilai (v1 `rp`): lebih rapat dari baris info santri.
  const cellPadding = isA4 ? (isLisan ? '1px' : '1.5px') : '2px'
  // Ujian Lisan memuat banyak bagian (12 baris + praktik + skala); di A4 kop dan judul dikecilkan sedikit
  const compactLisan = isLisan && isA4
  /**
   * Ruang tanda tangan dipadatkan untuk rapor lisan di SEMUA kertas, bukan hanya
   * A4. Rapor lisan adalah yang paling panjang; tanpa ini blok footer (QR +
   * nomor rapor) terdorong ke halaman 2 walau di F4.
   */
  const compactSignature = isA4 || isLisan
  const logoPt = compactLisan ? '58pt' : '68pt'

  const displayVal = (value: PrintExtra[string], zeroAsDash = false): string | number => {
    if (
      value === '' ||
      value === null ||
      value === undefined ||
      (value === 0 && zeroAsDash) ||
      (value === '0' && zeroAsDash)
    ) {
      return '—'
    }
    if (isAr) {
      return toArabicNum(
        String(value)
          .replace(/Halaman/gi, 'صفحة')
          .replace(/Juz/gi, 'جزء')
          .replace(/hari/gi, 'يوم'),
      )
    }
    return value
  }

  const reportTitleKey = reportType === 'bulanan'
    ? 'monthly_report'
    : isLisan
      ? 'oral_exam_result'
      : isMapelPondok
        ? 'written_exam_result'
        : 'general_report'
  const periodTitleKey = reportType === 'bulanan'
    ? 'month'
    : isLisan
      ? 'period_prefix_lisan'
      : isMapelPondok
        ? 'period_prefix_pondok'
        : 'period_prefix_general'

  const reportTitle =
    reportType === 'bulanan'
      ? isAr
        ? RL.monthly_report.ar
        : RL.monthly_report.id
      : isLisan
        ? isAr
          ? RL.oral_exam_result.ar
          : RL.oral_exam_result.id
        : isMapelPondok
          ? isAr
            ? RL.written_exam_result.ar
            : RL.written_exam_result.id
          : isAr
            ? RL.general_report.ar
            : RL.general_report.id

  const semesterPair = semester === 2 ? RL.semester_genap : RL.semester_ganjil
  const periodTitle =
    reportType === 'bulanan'
      ? `${L.month} ${isAr ? monthObj.ar : monthObj.id_str}`
      : (() => {
          const prefix = isLisan
            ? RL.period_prefix_lisan
            : isMapelPondok
              ? RL.period_prefix_pondok
              : RL.period_prefix_general
          return isAr ? `${prefix.ar} ${semesterPair.ar}` : `${prefix.id} ${semesterPair.id}`
        })()

  const logoConfig = resolveLogoConfig(settings.report_template, reportType, settings.logo_url)
  const unitLogo = resolveLogoSource('unit', logoConfig.unit, className)
  const pondokLogo = resolveLogoSource('pondok', logoConfig.pondok, className)
  const logoPx = compactLisan ? 77 : 90

  const headerCell: CSSProperties = {
    border,
    verticalAlign: 'middle',
    textAlign: 'center',
    fontWeight: 800,
    color: '#000',
    background: '#f0f4f8',
    padding: `${cellPadding} 6px`,
    fontSize: isAr ? '16pt' : '10.5pt',
    textTransform: isAr ? undefined : 'uppercase',
    lineHeight: 1.1,
  }
  const bodyCell: CSSProperties = {
    border,
    verticalAlign: 'middle',
    color: '#000',
    fontSize: isAr ? '13.5pt' : '10.5pt',
    lineHeight: 1.2,
  }
  // Baris Jumlah/Rata-rata disamakan tingginya dengan baris isi tabel utama
  // (baris utama dipicu teks mapel Arab berukuran arMainFontSize).
  const footCell: CSSProperties = {
    ...bodyCell,
    lineHeight: (lc.arMainFontSize * 1.2) / (isAr ? 13.5 : 10.5),
  }

  const displayText = (value: PrintExtra[string]): string | number =>
    isAr && typeof value === 'string' && value.trim() ? translitToAr(value) : displayVal(value)

  const hafalanTotal = (() => {
    if (extra.total_hafalan) return extra.total_hafalan
    const ziyadah = Number(extra.ziyadah)
    const murojaah = Number(extra.murojaah)
    if (Number.isNaN(ziyadah) || Number.isNaN(murojaah)) return ''
    return String(ziyadah + murojaah)
  })()

  const showBlocks = (flags.hasFisik || flags.hasHafalan || flags.hasAttendance) && !isSemesterExam
  const sectionTitleStyle: CSSProperties = {
    fontSize: isAr ? '14.5pt' : '9pt',
    fontWeight: 800,
    textAlign: 'center',
    background: '#f0f4f8',
    border,
    borderBottom: 'none',
    padding: '3px 0',
    fontFamily: isAr ? RAPORT_AR_FONT : 'inherit',
    lineHeight: isAr ? 1.15 : 'normal',
    textTransform: isAr ? undefined : 'uppercase',
    letterSpacing: isAr ? undefined : '0.02em',
  }
  const sectionLabel: CSSProperties = {
    border,
    padding: secPadding,
    fontSize: isAr ? `${lc.arSecFontSize}pt` : '9.5pt',
    fontFamily: isAr ? RAPORT_AR_FONT : 'inherit',
  }
  const sectionValue: CSSProperties = {
    ...sectionLabel,
    textAlign: 'center',
    fontWeight: 700,
  }

  const signatureQr = (role: string) => `${verifyUrl}&sig=${role}`

  const signatures = isAr
    ? [
        {
          key: 'pengasuh',
          labelKey: isSemesterExam ? 'role_kepala_sekolah' : 'role_pengasuh',
          label: isSemesterExam ? RL.role_kepala_sekolah.ar : settings.headmaster_title_ar || RL.role_pengasuh.ar,
          nama: isSemesterExam ? displayHeadmaster : displayPengasuh,
          topLabel: undefined as string | undefined,
          mode: signMode,
          qrValue: signatureQr('pengasuh'),
        },
        {
          key: 'kepala_sekolah',
          labelKey: 'role_kepala_sekolah',
          label: RL.role_kepala_sekolah.ar,
          nama: displayHeadmaster,
          topLabel: RL.top_label_mengetahui.ar || undefined,
          mode: signMode,
          qrValue: signatureQr('kepala_sekolah'),
        },
        {
          key: 'wali_santri',
          labelKey: isLisan ? 'guardianLisan' : 'guardian',
          label: isLisan ? L.guardianLisan : L.guardian,
          nama: displayGuardian,
          topLabel: undefined as string | undefined,
          mode: 'basah' as const,
          qrValue: undefined as string | undefined,
        },
      ]
    : [
        {
          key: 'wali_santri',
          labelKey: isLisan ? 'guardianLisan' : 'guardian',
          label: isLisan ? L.guardianLisan : L.guardian,
          nama: displayGuardian,
          topLabel: undefined as string | undefined,
          mode: 'basah' as const,
          qrValue: undefined as string | undefined,
        },
        {
          key: isSemesterExam ? 'wali_kelas' : 'kepala_sekolah',
          labelKey: isSemesterExam ? 'role_wali_kelas_ujian' : 'role_kepala_sekolah',
          label: isSemesterExam ? RL.role_wali_kelas_ujian.id : RL.role_kepala_sekolah.id,
          nama: isSemesterExam ? displayMusyrif || '' : displayHeadmaster,
          topLabel: isSemesterExam ? undefined : RL.top_label_mengetahui.id,
          mode: signMode,
          qrValue: signatureQr(isSemesterExam ? 'wali_kelas' : 'kepala_sekolah'),
        },
        {
          key: 'pengasuh',
          labelKey: isSemesterExam ? 'role_kepala_sekolah' : 'role_pengasuh',
          label: isSemesterExam ? RL.role_kepala_sekolah.id : settings.headmaster_title_id,
          nama: isSemesterExam ? displayHeadmaster : displayPengasuh,
          topLabel: undefined as string | undefined,
          mode: signMode,
          qrValue: signatureQr('pengasuh'),
        },
      ]

  // Ringkasan Ujian seperti di Excel:
  // Ujian Lisan → Ujian Praktik + Predikat Praktik (kiri) | Sistem Penilaian (kanan)
  // Ujian Tulis → Predikat A/B/C (kiri) | Sistem Penilaian (kanan)
  const examSummary = isSemesterExam
    ? (() => {
        const numFmt = (value: number | string) => (isAr ? toArabicNum(value) : String(value))
        // Samakan ukuran sel dengan tabel nilai: header pakai headerCell (sama),
        // isi pakai line-height agar tinggi baris = tinggi baris isi tabel utama
        // (baris utama dipicu teks mapel Arab berukuran arMainFontSize).
        const miniFontSize = isAr ? 13.5 : 10.5
        const mainBodyLineHeight = (lc.arMainFontSize * 1.2) / miniFontSize
        const miniHead: CSSProperties = { ...headerCell }
        const miniCell: CSSProperties = {
          ...bodyCell,
          padding: `${cellPadding} 6px`,
          lineHeight: mainBodyLineHeight,
          textAlign: 'center',
        }
        const miniLabel: CSSProperties = {
          ...miniCell,
          textAlign: isAr ? 'right' : 'left',
          padding: `${cellPadding} 10px`,
          fontWeight: 700,
        }
        const miniTable: CSSProperties = {
          width: '100%',
          borderCollapse: 'collapse',
          tableLayout: 'fixed',
          marginBottom: isA4 ? 6 : 8,
        }
        // Rentang angka selalu dibaca kiri-ke-kanan, juga di halaman RTL
        const ltr = (text: string) => (
          <span style={{ direction: 'ltr', unicodeBidi: 'isolate', display: 'inline-block' }}>
            {numFmt(text)}
          </span>
        )
        const hasPractical = isLisan && practicalCriteria.length > 0
        const blockBox = (flex: string): CSSProperties => ({
          flex,
          minWidth: 0,
          display: 'flex',
          flexDirection: 'column',
        })
        const letterTitle = isLisan ? L.practicalPredicate : L.grade
        const letterTitleKey = isLisan ? 'practicalPredicate' : 'grade'

        return (
          <div
            style={{
              display: 'flex',
              flexDirection: 'row',
              direction: isAr ? 'rtl' : 'ltr',
              alignItems: 'flex-start',
              gap: 8,
              marginBottom: isA4 ? 4 : 6,
            }}
          >
            <div style={blockBox(hasPractical ? '1.3 1 0' : '1 1 0')}>
              {hasPractical && (
                <>
                  <div
                    data-label-key="practicalTitle"
                    style={{ ...miniHead, borderBottom: border, padding: '2px 0', marginBottom: -1 }}
                  >
                    {L.practicalTitle}
                  </div>
                  <table style={miniTable}>
                    <colgroup>
                      <col style={{ width: '12%' }} />
                      <col />
                      <col style={{ width: '24%' }} />
                    </colgroup>
                    <thead>
                      <tr>
                        <th data-label-key="num" style={miniHead}>{L.num}</th>
                        <th data-label-key="practicalSubject" style={miniHead}>{L.practicalSubject}</th>
                        <th data-label-key="score" style={miniHead}>{L.score}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {practicalCriteria.map((criterion, index) => {
                        const value = scores[criterion.key] ?? null
                        return (
                          <tr key={criterion.key}>
                            <td style={miniCell}>{numFmt(index + 1)}</td>
                            <td style={miniLabel}>
                              {isAr ? criterion.ar ?? criterion.id : criterion.id}
                            </td>
                            <td style={{ ...miniCell, fontWeight: 700 }}>{displayVal(value)}</td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </>
              )}

              <table style={{ ...miniTable, marginBottom: 0 }}>
                <colgroup>
                  <col style={{ width: '50%' }} />
                  <col style={{ width: '50%' }} />
                </colgroup>
                <thead>
                  <tr>
                    <th data-label-key={letterTitleKey} colSpan={2} style={miniHead}>{letterTitle}</th>
                  </tr>
                </thead>
                <tbody>
                  {ORAL_PRACTICAL_SCALE.map((row) => (
                    <tr key={row.id}>
                      <td style={{ ...miniCell, fontWeight: 700 }}>{isAr ? row.ar : row.id}</td>
                      <td style={miniCell}>{ltr(row.range)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div style={blockBox(hasPractical ? '1 1 0' : '1 1 0')}>
              <table style={{ ...miniTable, marginBottom: 0 }}>
                <colgroup>
                  <col style={{ width: '50%' }} />
                  <col style={{ width: '50%' }} />
                </colgroup>
                <thead>
                  <tr>
                    <th data-label-key="gradeSystem" colSpan={2} style={miniHead}>{L.gradeSystem}</th>
                  </tr>
                </thead>
                <tbody>
                  {ORAL_GRADE_SCALE.map((row) => (
                    <tr key={row.min}>
                      <td style={{ ...miniCell, fontWeight: 700 }}>{isAr ? row.ar : row.id}</td>
                      <td style={miniCell}>{ltr(`${row.min} - ${row.max}`)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )
      })()
    : null

  /**
   * Tabel nilai ujian: satu kolom "Mata Pelajaran" saja (nama Indonesia atau
   * Arab sesuai bahasa kartu), tanpa KKM, persis seperti sheet Raport Reguler /
   * Boarding. Jumlah, rata-rata, dan ranking menjadi footer tabel yang sama.
   */
  const examTable = isSemesterExam
    ? (() => {
        const summaryRows = [
          { key: 'total', label: RL.total_label, keyName: 'total_label', value: filledScores.length ? total : '—' },
          {
            key: 'avg',
            label: RL.avg_label,
            keyName: 'avg_label',
            value: averageText,
          },
          ...(isMapelPondok
            ? [{ key: 'rank', label: RL.ranking_label, keyName: 'ranking_label', value: rank ?? '—' }]
            : []),
        ]
        const formatValue = (value: number | string) =>
          value === '—' ? '—' : isAr ? toArabicNum(value) : String(value)
        const subjectCell: CSSProperties = {
          ...bodyCell,
          textAlign: isAr ? 'right' : 'left',
          padding: `${cellPadding} 10px`,
          fontFamily: isAr ? RAPORT_AR_FONT : 'inherit',
          fontSize: isAr ? `${lc.arMainFontSize}pt` : '10.5pt',
        }
        const examTitle = isAr
          ? isLisan
            ? RL.oral_exam_title.ar
            : RL.written_exam_title.ar
          : isLisan
            ? RL.oral_exam_title.id
            : RL.written_exam_title.id

        return (
          <>
            <div
              data-label-key={isLisan ? 'oral_exam_title' : 'written_exam_title'}
              style={{
                ...sectionTitleStyle,
                borderBottom: border,
                marginBottom: -1,
                padding: '2px 10px',
                textAlign: isAr ? 'right' : 'left',
                textTransform: 'none',
                letterSpacing: 'normal',
                fontSize: isAr ? '13.5pt' : '10pt',
              }}
            >
              {examTitle}
            </div>
            <table
              style={{
                width: '100%',
                borderCollapse: 'collapse',
                tableLayout: 'fixed',
                fontSize: '10.5pt',
                marginBottom: compactSignature ? 6 : 12,
              }}
            >
              <thead>
                <tr>
                  {isAr ? (
                    <>
                      <th data-label-key="grade" style={{ ...headerCell, width: '20%' }}>{L.grade}</th>
                      <th data-label-key="score" style={{ ...headerCell, width: '14%' }}>{L.score}</th>
                      <th data-label-key={subjectHeaderKey} style={headerCell}>{subjectHeader}</th>
                      <th data-label-key="num" style={{ ...headerCell, width: '7%' }}>{L.num}</th>
                    </>
                  ) : (
                    <>
                      <th data-label-key="num" style={{ ...headerCell, width: '7%' }}>{L.num}</th>
                      <th data-label-key={subjectHeaderKey} style={headerCell}>{subjectHeader}</th>
                      <th data-label-key="score" style={{ ...headerCell, width: '14%' }}>{L.score}</th>
                      <th data-label-key="grade" style={{ ...headerCell, width: '20%' }}>{L.grade}</th>
                    </>
                  )}
                </tr>
              </thead>
              <tbody>
                {lisanCriteria.map((criterion, index) => {
                  const value = scores[criterion.key] ?? null
                  const subject = isAr ? (criterion.ar ?? criterion.id) : criterion.id
                  return (
                    <tr key={criterion.key}>
                      {isAr ? (
                        <>
                          <td style={{ ...bodyCell, textAlign: 'center', padding: `${cellPadding} 8px`, fontWeight: 700 }}>
                            {gradeLabel(value, criterion.key)}
                          </td>
                          <td style={{ ...bodyCell, textAlign: 'center', padding: `${cellPadding} 6px`, fontWeight: 700 }}>
                            {displayVal(value)}
                          </td>
                          <td style={subjectCell}>{subject}</td>
                          <td style={{ ...bodyCell, textAlign: 'center', padding: `${cellPadding} 6px`, fontFamily: RAPORT_AR_FONT, fontSize: `${lc.arValueFontSize}pt` }}>
                            {toArabicNum(index + 1)}
                          </td>
                        </>
                      ) : (
                        <>
                          <td style={{ ...bodyCell, textAlign: 'center', padding: `${cellPadding} 6px` }}>{index + 1}</td>
                          <td style={subjectCell}>{subject}</td>
                          <td style={{ ...bodyCell, textAlign: 'center', padding: `${cellPadding} 6px`, fontWeight: 700 }}>
                            {displayVal(value)}
                          </td>
                          <td style={{ ...bodyCell, textAlign: 'center', padding: `${cellPadding} 8px`, fontWeight: 700 }}>
                            {gradeLabel(value, criterion.key)}
                          </td>
                        </>
                      )}
                    </tr>
                  )
                })}
              </tbody>
              <tfoot>
                {summaryRows.map((row) => (
                  <tr key={row.key}>
                    {isAr ? (
                      <>
                        <td style={footCell} />
                        <td style={{ ...footCell, padding: `${cellPadding} 6px`, textAlign: 'center', fontWeight: 700 }}>
                          {formatValue(row.value)}
                        </td>
                        <td
                          colSpan={2}
                          style={{ ...footCell, padding: `${cellPadding} 10px`, textAlign: 'right', fontWeight: 700, background: '#f0f4f8', fontFamily: RAPORT_AR_FONT }}
                        >
                          <span data-label-key={row.keyName}>{row.label.ar}</span>
                        </td>
                      </>
                    ) : (
                      <>
                        <td
                          colSpan={2}
                          style={{ ...footCell, padding: `${cellPadding} 10px`, textAlign: 'left', fontWeight: 700, background: '#f0f4f8' }}
                        >
                          <span data-label-key={row.keyName}>{row.label.id}</span>
                        </td>
                        <td style={{ ...footCell, padding: `${cellPadding} 6px`, textAlign: 'center', fontWeight: 700 }}>
                          {formatValue(row.value)}
                        </td>
                        <td style={footCell} />
                      </>
                    )}
                  </tr>
                ))}
              </tfoot>
            </table>
          </>
        )
      })()
    : null

  // Rapor Ujian Lisan & Ujian Tulis memakai kartu tersendiri yang mengikuti
  // layout file Excel PAS. Rapor bulanan/umum tetap memakai jalur lama di bawah.
  if (reportType === 'pondok_lisan' || reportType === 'pondok_mapel') {
    return (
      <ExamCard
        student={student}
        criteria={criteria}
        scores={scores}
        settings={rawSettings}
        reportType={reportType}
        semester={semester}
        academicYear={academicYear}
        className={className}
        grade={grade}
        musyrif={musyrif}
        lang={lang}
        pageSize={pageSize}
        studentIndex={studentIndex}
        rank={rank}
        verifyUrl={verifyUrl}
        signMode={signMode}
      />
    )
  }
  return (
    <div
      className="raport-card"
      data-student-id={student.id}
      style={{
        fontFamily: RAPORT_SERIF,
        width: pageW,
        minWidth: pageW,
        // Tanpa `height` tetap: rapor dengan banyak baris juz harus mengalir ke
        // halaman berikutnya, bukan meluber keluar kertas.
        minHeight: pageH,
        background: '#fff',
        color: '#000',
        padding: isA4 ? '4mm 10mm 6mm 20mm' : '8mm 10mm 8mm 20mm',
        boxSizing: 'border-box',
        fontSize: '11pt',
        lineHeight: 1.4,
        pageBreakAfter: 'always',
        margin: '0 auto',
        position: 'relative',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <style>{`
        .raport-signature-row { display: flex !important; flex-direction: row !important; justify-content: space-between !important; gap: 10px !important; }
        .raport-card-body { flex: 1 1 auto; min-height: 0; display: flex !important; flex-direction: column !important; }
        /*
         * Footer mengalir setelah isi, TANPA margin-top:auto. Alasannya: dengan
         * auto, footer selalu menempel di dasar kertas sehingga rapor yang isinya
         * lewat sedikit mendorong SELURUH blok tanda tangan ke halaman 2 dan
         * meninggalkan halaman kosong bertanda tangan saja.
         * break-inside sengaja tidak 'avoid' agar blok ini boleh mengalir, bukan
         * melompat utuh.
         */
        .raport-card-footer { flex-shrink: 0; display: flex !important; flex-direction: column !important; }
        .raport-card-body table tr { page-break-inside: avoid; break-inside: avoid; }
        .raport-card-body thead { display: table-header-group; }
      `}</style>

      <div className="raport-card-body">
        <Block {...blockConfig('kop')}>
        {/* Kop sekolah — ujian memakai kop ringkas agar judul & kelas langsung terlihat */}
        <div style={{ marginBottom: compactLisan ? 3 : isA4 ? 6 : 12 }}>
          <table style={{ width: '100%', tableLayout: 'fixed', borderCollapse: 'collapse', border: 'none', margin: '0 0 10px 0' }}>
            <tbody>
              <tr>
                <td
                  data-logo-slot="unit"
                  style={{ width: isSemesterExam ? '50pt' : logoPt, verticalAlign: 'middle', textAlign: 'center' }}
                >
                  {unitLogo && (
                    <img
                      src={unitLogo}
                      alt="Logo unit"
                      width={isSemesterExam ? 64 : logoPx}
                      height={isSemesterExam ? 64 : logoPx}
                      style={{ maxWidth: isSemesterExam ? '50pt' : logoPt, maxHeight: isSemesterExam ? '50pt' : logoPt, objectFit: 'contain', display: 'block', margin: '0 auto' }}
                    />
                  )}
                </td>
                <td style={{ padding: '0 10px', verticalAlign: 'middle', textAlign: 'center' }}>
                  {settings.school_subtitle_ar && (
                    <div data-label-key="identity:school_subtitle_ar" style={{ fontSize: isSemesterExam ? '9pt' : '12.5pt', color: '#444', direction: 'rtl', marginBottom: 2, fontFamily: RAPORT_AR_FONT, fontWeight: 700, lineHeight: 1.3 }}>
                      {settings.school_subtitle_ar}
                    </div>
                  )}
                  <div data-label-key="identity:school_name_ar" style={{ fontSize: isSemesterExam ? '19pt' : '30pt', fontWeight: 900, color: settings.report_color_primary, direction: 'rtl', fontFamily: RAPORT_AR_FONT, lineHeight: 1.05, marginBottom: isSemesterExam ? 2 : 4 }}>
                    {settings.school_name_ar}
                  </div>
                  <div data-label-key="identity:school_name_id" style={{ fontSize: isSemesterExam ? '10.5pt' : '15pt', fontWeight: 800, letterSpacing: 0.8, color: '#111', marginTop: 2 }}>
                    {settings.school_name_id}
                  </div>
                  <div style={{ fontSize: isSemesterExam ? '7.5pt' : '8.5pt', color: '#666', marginTop: isSemesterExam ? 2 : 4, lineHeight: 1.3, fontWeight: 400, fontFamily: RAPORT_SANS }}>
                    <div data-label-key="identity:school_address_line1">{settings.school_address_line1}</div>
                    <div data-label-key="identity:school_address_line2">{settings.school_address_line2}</div>
                  </div>
                </td>
                <td
                  data-logo-slot="pondok"
                  style={{ width: isSemesterExam ? '50pt' : logoPt, verticalAlign: 'middle', textAlign: 'center' }}
                >
                  {pondokLogo && (
                    <img
                      src={pondokLogo}
                      alt="Logo pondok"
                      width={isSemesterExam ? 64 : logoPx}
                      height={isSemesterExam ? 64 : logoPx}
                      style={{ maxWidth: isSemesterExam ? '50pt' : logoPt, maxHeight: isSemesterExam ? '50pt' : logoPt, objectFit: 'contain', display: 'block', margin: '0 auto' }}
                    />
                  )}
                </td>
              </tr>
            </tbody>
          </table>
          {isSemesterExam ? (
            <>
              <div data-label-key="identity:report_color_primary" style={{ borderBottom: `2px solid ${settings.report_color_primary}` }} />
              <div data-label-key="identity:report_color_secondary" style={{ borderBottom: `1px solid ${settings.report_color_primary}`, marginTop: 1 }} />
            </>
          ) : (
            <>
              <div data-label-key="identity:report_color_primary" style={{ height: 3, background: `linear-gradient(90deg, ${settings.report_color_primary}, ${settings.report_color_secondary}, ${settings.report_color_primary})` }} />
              <div data-label-key="identity:report_color_secondary" style={{ borderBottom: `3px double ${settings.report_color_primary}`, marginTop: 3 }} />
            </>
          )}
        </div>
        </Block>

        <Block {...blockConfig('title')}>
        {isSemesterExam ? (
          /* Judul ujian ala Excel: kelas di kiri, judul di tengah, no. absen di kanan */
          <table style={{ width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed', margin: isA4 ? '4px 0 6px' : '6px 0 8px' }}>
            <tbody>
              <tr>
                <td
                  style={{
                    width: '24%',
                    verticalAlign: 'middle',
                    textAlign: isAr ? 'right' : 'left',
                    fontFamily: isAr ? RAPORT_AR_FONT : 'inherit',
                    paddingRight: 8,
                  }}
                >
                  <div
                    data-label-key="class_name_label"
                    style={{ fontSize: '7.5pt', fontWeight: 700, color: '#555', letterSpacing: '0.04em', textTransform: 'uppercase', lineHeight: 1.2 }}
                  >
                    {L.classNameLabel}
                  </div>
                  <div style={{ fontSize: isAr ? '15pt' : '13pt', fontWeight: 900, lineHeight: 1.2 }}>
                    {displayClassName}
                  </div>
                </td>
                <td style={{ verticalAlign: 'middle', textAlign: 'center', fontFamily: isAr ? RAPORT_AR_FONT : 'inherit' }}>
                  <div
                    style={{
                      fontSize: isAr ? '20pt' : '17pt',
                      fontWeight: 900,
                      direction: isAr ? 'rtl' : 'ltr',
                      lineHeight: 1.12,
                      textTransform: isAr ? undefined : 'uppercase',
                    }}
                  >
                    <span data-label-key={reportTitleKey}>{reportTitle}</span>
                  </div>
                  <div
                    style={{
                      fontSize: isAr ? '15pt' : '11.5pt',
                      fontWeight: 700,
                      direction: isAr ? 'rtl' : 'ltr',
                      marginTop: isAr ? 2 : 3,
                      lineHeight: 1.2,
                    }}
                  >
                    <span data-label-key={periodTitleKey}>{periodTitle}</span>
                  </div>
                </td>
                <td
                  style={{
                    width: '18%',
                    verticalAlign: 'middle',
                    textAlign: isAr ? 'left' : 'right',
                    paddingLeft: 8,
                  }}
                >
                  <div
                    data-label-key="absen_number_label"
                    style={{ fontSize: '7.5pt', fontWeight: 700, color: '#555', letterSpacing: '0.04em', textTransform: 'uppercase', lineHeight: 1.2 }}
                  >
                    {isAr ? RL.absen_number_label.ar : RL.absen_number_label.id}
                  </div>
                  <div
                    style={{
                      fontSize: '15pt',
                      fontWeight: 900,
                      fontFamily: isAr ? RAPORT_AR_FONT : 'inherit',
                      lineHeight: 1.2,
                    }}
                  >
                    {isAr ? toArabicNum(studentIndex) : studentIndex}
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        ) : (
        /* Judul laporan */
        <div style={{ textAlign: 'center', margin: compactLisan ? '3px 0 5px' : isA4 ? '6px 0 8px' : '12px 0 16px', fontFamily: isAr ? RAPORT_AR_FONT : 'inherit' }}>
          <div style={{ fontSize: isAr ? (compactLisan ? '24pt' : '28pt') : '18pt', fontWeight: 900, direction: isAr ? 'rtl' : 'ltr', lineHeight: isAr ? 1.15 : 1.3, textTransform: isAr ? undefined : 'uppercase' }}>
            <span data-label-key={reportTitleKey}>{reportTitle}</span>
          </div>
          <div style={{ fontSize: isAr ? (compactLisan ? '19pt' : '22pt') : '14pt', fontWeight: 700, direction: isAr ? 'rtl' : 'ltr', marginTop: isAr ? 4 : 10, lineHeight: isAr ? 1.15 : 1.3, textTransform: isLisan && !isAr ? '' : undefined }}>
            <span data-label-key={periodTitleKey}>{periodTitle}</span>
          </div>
        </div>
        )}
        </Block>

        <Block {...blockConfig('studentInfo')}>
        {/* Info santri */}
        <table style={{ width: '100%', marginBottom: isA4 ? 6 : 10, fontSize: isAr ? '10.5pt' : '11.5pt', borderCollapse: 'collapse', tableLayout: 'fixed', direction: isAr ? 'rtl' : 'ltr' }}>
          <tbody>
            <tr style={{ borderBottom: '1px solid #ccc' }}>
              <td style={{ width: infoLabelW, verticalAlign: 'middle', padding: rowPadding }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', paddingRight: isAr ? 0 : '10px' }}>
                  <span data-label-key="studentName">{L.studentName}</span>
                  <span>:</span>
                </div>
              </td>
              <td style={{ width: infoValueW, verticalAlign: 'middle', fontWeight: 700, padding: rowPadding, paddingRight: isAr ? 0 : '18px', textAlign: isAr ? 'right' : 'left', fontFamily: isAr ? RAPORT_AR_FONT : 'inherit', fontSize: isAr ? '16pt' : '12pt', lineHeight: 1.25 }}>
                {displayName}
              </td>
              <td style={{ width: infoLabelW, verticalAlign: 'middle', padding: rowPadding }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', paddingRight: isAr ? 0 : '10px' }}>
                  <span data-label-key={isSemesterExam ? 'class' : 'room'}>{isSemesterExam ? L.class : L.room}</span>
                  <span>:</span>
                </div>
              </td>
              <td style={{ width: infoValue2W, verticalAlign: 'middle', fontWeight: 700, padding: rowPadding, textAlign: isAr ? 'right' : 'left', fontFamily: isAr ? RAPORT_AR_FONT : 'inherit', fontSize: isAr ? '16pt' : '12pt' }}>
                {isSemesterExam ? displayClassName : displayRoom || '—'}
              </td>
            </tr>
            <tr style={{ borderBottom: '1px solid #ccc' }}>
              <td style={{ width: infoLabel2W, verticalAlign: 'middle', padding: rowPadding }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', paddingRight: isAr ? 0 : '10px' }}>
                  <span data-label-key={isSemesterExam ? 'absen_number_label' : 'class'}>{isSemesterExam ? (isAr ? RL.absen_number_label.ar : RL.absen_number_label.id) : L.class}</span>
                  <span>:</span>
                </div>
              </td>
              <td style={{ width: infoValueW, verticalAlign: 'middle', fontWeight: 700, padding: rowPadding, paddingRight: isAr ? 0 : '18px', textAlign: isAr ? 'right' : 'left', fontFamily: isAr ? RAPORT_AR_FONT : 'inherit', fontSize: isAr ? '16pt' : '12pt' }}>
                {isSemesterExam ? (isAr ? toArabicNum(studentIndex) : studentIndex) : displayClassName}
              </td>
              <td style={{ width: infoLabel2W, verticalAlign: 'middle', padding: rowPadding }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', paddingRight: isAr ? 0 : '10px' }}>
                  <span data-label-key="year">{L.year}</span>
                  <span>:</span>
                </div>
              </td>
              <td style={{ width: infoValue2W, verticalAlign: 'middle', fontWeight: 700, padding: rowPadding, textAlign: isAr ? 'right' : 'left', fontFamily: isAr ? RAPORT_AR_FONT : 'inherit', fontSize: isAr ? '16pt' : '12pt' }}>
                {yearDisplay}
              </td>
            </tr>
          </tbody>
        </table>
        </Block>

        <Block {...blockConfig('scores')}>
        {/* Tabel nilai — ujian memakai tabel baru (4 kolom + footer), tipe lain tetap */}
        {isSemesterExam ? examTable : (
        <table style={{ width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed', fontSize: '10.5pt', marginBottom: compactSignature ? 6 : 12 }}>
          <thead>
            <tr>
              {isAr ? (
                isMapelPondok ? (
                  <>
                    <th data-label-key="grade" style={{ ...headerCell, width: `${lc.gradeColWidth}%` }}>{L.grade}</th>
                    <th data-label-key="score" style={{ ...headerCell, width: `${lc.scoreColWidth}%` }}>{L.score}</th>
                    <th data-label-key="kkm_label" style={{ ...headerCell, width: '8%' }}>{RL.kkm_label.ar}</th>
                    <th data-label-key={subjectHeaderKey} style={headerCell} colSpan={2}>{subjectHeader}</th>
                    <th data-label-key="num" style={{ ...headerCell, width: `${lc.numColWidth}%` }}>{L.num}</th>
                  </>
                ) : (
                  <>
                    <th data-label-key="grade" style={{ ...headerCell, width: `${lc.gradeColWidth}%` }}>{L.grade}</th>
                    <th data-label-key="score" style={{ ...headerCell, width: `${lc.scoreColWidth}%` }}>{L.score}</th>
                    <th data-label-key={subjectHeaderKey} style={headerCell} colSpan={2}>{subjectHeader}</th>
                    <th data-label-key="num" style={{ ...headerCell, width: `${lc.numColWidth}%` }}>{L.num}</th>
                  </>
                )
              ) : isMapelPondok ? (
                <>
                  <th data-label-key="num" style={{ ...headerCell, width: `${lc.numColWidth}%` }}>{L.num}</th>
                  <th data-label-key={subjectHeaderKey} style={headerCell} colSpan={2}>{subjectHeader}</th>
                  <th data-label-key="kkm_label" style={{ ...headerCell, width: '8%' }}>{RL.kkm_label.id}</th>
                  <th data-label-key="score" style={{ ...headerCell, width: `${lc.scoreColWidth}%` }}>{L.score}</th>
                  <th data-label-key="grade" style={{ ...headerCell, width: `${lc.gradeColWidth}%` }}>{L.grade}</th>
                </>
              ) : (
                <>
                  <th data-label-key="num" style={{ ...headerCell, width: `${lc.numColWidth}%` }}>{L.num}</th>
                  <th data-label-key={subjectHeaderKey} style={headerCell} colSpan={2}>{subjectHeader}</th>
                  <th data-label-key="score" style={{ ...headerCell, width: `${lc.scoreColWidth}%` }}>{L.score}</th>
                  <th data-label-key="grade" style={{ ...headerCell, width: `${lc.gradeColWidth}%` }}>{L.grade}</th>
                </>
              )}
            </tr>
          </thead>
          <tbody>
            {lisanCriteria.map((criterion, index) => {
              const value = scores[criterion.key] ?? null
              const subjectAr = criterion.ar
              return (
                <tr key={criterion.key}>
                  {isAr ? (
                    <>
                      <td style={{ ...bodyCell, textAlign: 'center', padding: `${cellPadding} 8px`, fontWeight: 700 }}>{gradeLabel(value, criterion.key)}</td>
                      <td style={{ ...bodyCell, textAlign: 'center', padding: `${cellPadding} 6px`, fontWeight: 700 }}>{displayVal(value)}</td>
                      {isMapelPondok && (
                        <td style={{ ...bodyCell, textAlign: 'center', padding: `${cellPadding} 6px`, fontWeight: 700 }}>{displayVal(kkmScore)}</td>
                      )}
                      {subjectAr ? (
                        <td colSpan={2} style={{ ...bodyCell, textAlign: 'right', padding: `${cellPadding} 10px`, fontFamily: RAPORT_AR_FONT, fontSize: `${lc.arMainFontSize}pt` }}>
                          {subjectAr}
                        </td>
                      ) : (
                        <td colSpan={2} style={{ ...bodyCell, textAlign: 'right', padding: `${cellPadding} 10px`, color: '#444', fontSize: '10.5pt' }}>{criterion.id}</td>
                      )}
                      <td style={{ ...bodyCell, textAlign: 'center', padding: `${cellPadding} 6px`, fontFamily: RAPORT_AR_FONT, fontSize: `${lc.arValueFontSize}pt` }}>{toArabicNum(index + 1)}</td>
                    </>
                  ) : (
                    <>
                      <td style={{ ...bodyCell, textAlign: 'center', padding: `${cellPadding} 6px`, width: `${lc.numColWidth}%` }}>{index + 1}</td>
                      {subjectAr ? (
                        <>
                          <td style={{ ...bodyCell, textAlign: 'left', padding: `${cellPadding} 10px`, color: '#444', width: `${lc.subjectIdWidth}%` }}>{criterion.id}</td>
                          <td style={{ ...bodyCell, textAlign: 'right', direction: 'rtl', padding: `${cellPadding} 10px`, fontFamily: RAPORT_AR_FONT, fontSize: `${lc.arMainFontSize}pt`, width: `${lc.subjectArWidth}%` }}>{subjectAr}</td>
                        </>
                      ) : (
                        <td colSpan={2} style={{ ...bodyCell, textAlign: 'left', padding: `${cellPadding} 10px`, color: '#444' }}>{criterion.id}</td>
                      )}
                      {isMapelPondok && (
                        <td style={{ ...bodyCell, textAlign: 'center', padding: `${cellPadding} 6px`, fontWeight: 700 }}>{kkmScore}</td>
                      )}
                      <td style={{ ...bodyCell, textAlign: 'center', padding: `${cellPadding} 6px`, fontWeight: 700 }}>{displayVal(value)}</td>
                      <td style={{ ...bodyCell, textAlign: 'center', padding: `${cellPadding} 8px`, fontWeight: 700 }}>{gradeLabel(value, criterion.key)}</td>
                    </>
                  )}
                </tr>
              )
            })}
          </tbody>
          {isLisan && (
            <tfoot>
              <tr>
                {isAr ? (
                  <>
                    <td style={footCell} />
                    <td style={{ ...footCell, padding: `${cellPadding} 6px`, textAlign: 'center', fontWeight: 700 }}>
                      {filledScores.length ? toArabicNum(total) : '—'}
                    </td>
                    <td colSpan={3} style={{ ...footCell, padding: `${cellPadding} 10px`, textAlign: 'right', fontWeight: 700, background: '#f0f4f8', fontFamily: RAPORT_AR_FONT }}>
                      <span data-label-key="total_label">{RL.total_label.ar}</span>
                    </td>
                  </>
                ) : (
                  <>
                    <td colSpan={3} style={{ ...footCell, padding: `${cellPadding} 10px`, textAlign: 'left', fontWeight: 700, background: '#f0f4f8' }}>
                      <span data-label-key="total_label">{RL.total_label.id}</span>
                    </td>
                    <td style={{ ...footCell, padding: `${cellPadding} 6px`, textAlign: 'center', fontWeight: 700 }}>{filledScores.length ? total : '—'}</td>
                    <td style={footCell} />
                  </>
                )}
              </tr>
              <tr>
                {isAr ? (
                  <>
                    <td style={footCell} />
                    <td style={{ ...footCell, padding: `${cellPadding} 6px`, textAlign: 'center', fontWeight: 700, fontFamily: RAPORT_AR_FONT }}>
                      {averageText === '—' ? '—' : toArabicNum(averageText)}
                    </td>
                    <td colSpan={3} style={{ ...footCell, padding: `${cellPadding} 10px`, textAlign: 'right', fontWeight: 700, background: '#f0f4f8', fontFamily: RAPORT_AR_FONT }}>
                      <span data-label-key="avg_label">{RL.avg_label.ar}</span>
                    </td>
                  </>
                ) : (
                  <>
                    <td colSpan={3} style={{ ...footCell, padding: `${cellPadding} 10px`, textAlign: 'left', fontWeight: 700, background: '#f0f4f8' }}>
                      <span data-label-key="avg_label">{RL.avg_label.id}</span>
                    </td>
                    <td style={{ ...footCell, padding: `${cellPadding} 6px`, textAlign: 'center', fontWeight: 700 }}>{averageText}</td>
                    <td style={footCell} />
                  </>
                )}
              </tr>
            </tfoot>
          )}
        </table>
        )}

        {reportType === 'umum' && cocurricular.length > 0 && (
          <div style={{ marginTop: 6 }}>
            <div style={{ fontWeight: 700, fontSize: '11pt', margin: '0 0 4px' }}>
              {isAr ? 'كوكوريكولير (ملف الخريج)' : 'Kokurikuler (Profil Lulusan)'}
            </div>
            <table
              style={{
                width: '100%',
                borderCollapse: 'collapse',
                tableLayout: 'fixed',
                fontSize: '10pt',
              }}
            >
              <thead>
                <tr>
                  <th style={{ ...headerCell, width: '7%' }}>{isAr ? 'رقم' : 'No'}</th>
                  <th style={{ ...headerCell, width: '27%' }}>
                    {isAr ? 'البعد' : 'Dimensi'}
                  </th>
                  <th style={{ ...headerCell, width: '16%' }}>
                    {isAr ? 'التقدير' : 'Predikat'}
                  </th>
                  <th style={headerCell}>{isAr ? 'الوصف' : 'Deskripsi'}</th>
                </tr>
              </thead>
              <tbody>
                {cocurricular.map((row, index) => (
                  <tr key={row.code}>
                    <td style={{ ...bodyCell, textAlign: 'center' }}>{index + 1}</td>
                    <td style={bodyCell}>{row.name}</td>
                    <td style={bodyCell}>{row.predicate}</td>
                    <td style={bodyCell}>{row.description || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {reportType === 'umum' && ekskulRows.length > 0 && (
          <div style={{ marginTop: 6 }}>
            <div style={{ fontWeight: 700, fontSize: '11pt', margin: '0 0 4px' }}>
              {isAr ? 'الأنشطة اللاصفية' : 'Ekstrakurikuler'}
            </div>
            <table
              style={{
                width: '100%',
                borderCollapse: 'collapse',
                tableLayout: 'fixed',
                fontSize: '10pt',
              }}
            >
              <thead>
                <tr>
                  <th style={{ ...headerCell, width: '7%' }}>{isAr ? 'رقم' : 'No'}</th>
                  <th style={{ ...headerCell, width: '28%' }}>
                    {isAr ? 'النشاط' : 'Ekstrakurikuler'}
                  </th>
                  <th style={{ ...headerCell, width: '12%' }}>
                    {isAr ? 'التقدير' : 'Predikat'}
                  </th>
                  <th style={headerCell}>{isAr ? 'الوصف' : 'Deskripsi'}</th>
                </tr>
              </thead>
              <tbody>
                {ekskulRows.map((row, index) => (
                  <tr key={`${row.name}-${index}`}>
                    <td style={{ ...bodyCell, textAlign: 'center' }}>{index + 1}</td>
                    <td style={bodyCell}>{row.name}</td>
                    <td style={{ ...bodyCell, textAlign: 'center' }}>
                      {row.predicate || '—'}
                    </td>
                    <td style={bodyCell}>{row.note || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        </Block>

        <Block {...blockConfig('summary')}>
        {isLisan && extra.hafalan_note ? (
          <table
            style={{
              width: '100%',
              borderCollapse: 'collapse',
              tableLayout: 'fixed',
              fontSize: '10.5pt',
              marginBottom: isA4 ? 6 : 8,
              direction: isAr ? 'rtl' : 'ltr',
            }}
          >
            <tbody>
              <tr>
                <td
                  style={{
                    ...bodyCell,
                    padding: `${cellPadding} 6px`,
                    fontWeight: 700,
                    background: '#f0f4f8',
                    width: '18%',
                    textAlign: isAr ? 'right' : 'left',
                    fontFamily: isAr ? RAPORT_AR_FONT : 'inherit',
                  }}
                >
                  <span data-label-key="hafalanLisan">{L.hafalanLisan}</span>
                </td>
                <td
                  style={{
                    ...bodyCell,
                    padding: `${cellPadding} 6px`,
                    textAlign: isAr ? 'right' : 'left',
                    fontFamily: isAr ? RAPORT_AR_FONT : 'inherit',
                  }}
                >
                  {displayVal(extra.hafalan_note)}
                </td>
              </tr>
            </tbody>
          </table>
        ) : null}

        {examSummary}
        </Block>

        <Block {...blockConfig('halaqah')}>
          <HalaqahBlock halaqah={halaqah} lang={lang} isA4={isA4} />
        </Block>

        <Block {...blockConfig('support')}>
        {showBlocks && (
          <>
            <div style={{ display: 'flex', gap: 0, marginBottom: isA4 ? 8 : 14, flexDirection: isAr ? 'row-reverse' : 'row', alignItems: 'stretch' }}>
              <div style={{ width: '40%', flexShrink: 0, display: 'flex', flexDirection: 'column', paddingRight: 7 }}>
                <div data-label-key="section_perilaku" style={sectionTitleStyle}>{isAr ? RL.section_perilaku.ar : RL.section_perilaku.id}</div>
                <table style={{ width: '100%', height: '100%', borderCollapse: 'collapse', flex: 1 }}>
                  <tbody>
                    {[
                      { key: 'pelanggaran', label: RL.pelanggaran_label, labelKey: 'pelanggaran_label' },
                      { key: 'prestasi', label: RL.prestasi_label, labelKey: 'prestasi_label' },
                      { key: 'sholat', label: RL.sholat_label, labelKey: 'sholat_label' },
                    ].map((item) => (
                      <tr key={item.key} style={{ height: '33.33%' }}>
                        {isAr ? (
                          <>
                            <td style={{ ...sectionValue, width: '70%' }}>{displayText(extra[item.key])}</td>
                            <td data-label-key={item.labelKey} style={{ ...sectionLabel, width: '30%', textAlign: 'right' }}>{item.label.ar}</td>
                          </>
                        ) : (
                          <>
                            <td data-label-key={item.labelKey} style={{ ...sectionLabel, width: '30%' }}>{item.label.id}</td>
                            <td style={{ ...sectionValue, width: '70%' }}>{displayText(extra[item.key])}</td>
                          </>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {flags.hasHafalan && (
                <div style={{ width: '40%', flexShrink: 0, display: 'flex', flexDirection: 'column', paddingRight: 7 }}>
                  <div data-label-key="section_hafalan" style={sectionTitleStyle}>{isAr ? RL.section_hafalan.ar : RL.section_hafalan.id}</div>
                  <table style={{ width: '100%', height: '100%', borderCollapse: 'collapse', flex: 1 }}>
                    <tbody>
                      <tr style={{ height: lc.showCapaianHafalan ? '33.33%' : '50%' }}>
                        {isAr ? (
                          <>
                            <td style={{ ...sectionValue, width: '70%' }}>{displayVal(extra.ziyadah, true)}</td>
                            <td style={{ ...sectionLabel, width: '30%', textAlign: 'right' }}><span data-label-key="ziyadah">{L.ziyadah}</span></td>
                          </>
                        ) : (
                          <>
                            <td style={{ ...sectionLabel, width: '30%' }}><span data-label-key="ziyadah">{L.ziyadah}</span></td>
                            <td style={{ ...sectionValue, width: '70%' }}>{displayVal(extra.ziyadah, true)}</td>
                          </>
                        )}
                      </tr>
                      <tr style={{ height: lc.showCapaianHafalan ? '33.33%' : '50%' }}>
                        {isAr ? (
                          <>
                            <td style={{ ...sectionValue, width: '70%' }}>{displayVal(extra.murojaah, true)}</td>
                            <td style={{ ...sectionLabel, width: '30%', textAlign: 'right' }}><span data-label-key="murojaah">{L.murojaah}</span></td>
                          </>
                        ) : (
                          <>
                            <td style={{ ...sectionLabel, width: '30%' }}><span data-label-key="murojaah">{L.murojaah}</span></td>
                            <td style={{ ...sectionValue, width: '70%' }}>{displayVal(extra.murojaah, true)}</td>
                          </>
                        )}
                      </tr>
                      {lc.showCapaianHafalan && (
                        <tr style={{ height: '33.33%' }}>
                          {isAr ? (
                            <>
                              <td style={{ ...sectionValue, width: '70%' }}>{displayVal(hafalanTotal, true)}</td>
                              <td style={{ ...sectionLabel, width: '30%', textAlign: 'right' }}><span data-label-key="totalHafalan">{L.totalHafalan}</span></td>
                            </>
                          ) : (
                            <>
                              <td style={{ ...sectionLabel, width: '30%' }}><span data-label-key="totalHafalan">{L.totalHafalan}</span></td>
                              <td style={{ ...sectionValue, width: '70%' }}>{displayVal(hafalanTotal, true)}</td>
                            </>
                          )}
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              )}

              {flags.hasAttendance && (
                <div style={{ width: flags.hasHafalan ? '20%' : '60%', flexShrink: 0, display: 'flex', flexDirection: 'column' }}>
                  <div data-label-key="section_attendance" style={sectionTitleStyle}>{isAr ? RL.section_attendance.ar : RL.section_attendance.id}</div>
                  <table style={{ width: '100%', height: '100%', borderCollapse: 'collapse', flex: 1 }}>
                    <tbody>
                      {[
                        { key: 'hari_sakit', label: L.sick, labelKey: 'sick' },
                        { key: 'hari_izin', label: L.izin, labelKey: 'izin' },
                        { key: 'hari_alpa', label: L.alpa, labelKey: 'alpa' },
                        { key: 'hari_pulang', label: L.home, labelKey: 'home' },
                      ].map((item) => (
                        <tr key={item.key}>
                          {isAr ? (
                            <>
                              <td data-label-key="day_suffix" style={{ ...sectionValue, width: '50%', padding: absPadding }}>
                                {displayVal(extra[item.key], true) === '—' ? '—' : `${displayVal(extra[item.key], true)} ${RL.day_suffix.ar}`}
                              </td>
                              <td data-label-key={item.labelKey} style={{ ...sectionLabel, width: '50%', textAlign: 'right', padding: absPadding }}>{item.label}</td>
                            </>
                          ) : (
                            <>
                              <td data-label-key={item.labelKey} style={{ ...sectionLabel, width: '50%', padding: absPadding }}>{item.label}</td>
                              <td data-label-key="day_suffix" style={{ ...sectionValue, width: '50%', padding: absPadding }}>
                                {displayVal(extra[item.key], true) === '—' ? '—' : `${displayVal(extra[item.key], true)} ${RL.day_suffix.id}`}
                              </td>
                            </>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div style={{ display: 'flex', gap: 0, marginBottom: isA4 ? 8 : 14, flexDirection: isAr ? 'row-reverse' : 'row', alignItems: 'stretch' }}>
              {flags.hasFisik && (
                <div style={{ width: '25%', flexShrink: 0, display: 'flex', flexDirection: 'column', paddingRight: 7 }}>
                  <div data-label-key="section_physical" style={sectionTitleStyle}>{isAr ? RL.section_physical.ar : RL.section_physical.id}</div>
                  <table style={{ width: '100%', height: '100%', borderCollapse: 'collapse', flex: 1 }}>
                    <tbody>
                      <tr style={{ height: '50%' }}>
                        {isAr ? (
                          <>
                            <td style={{ ...sectionValue, width: '35%' }}>{extra.berat_badan ? `${extra.berat_badan} kg` : '—'}</td>
                            <td style={{ ...sectionLabel, textAlign: 'right' }}><span data-label-key="weight">{L.weight}</span></td>
                          </>
                        ) : (
                          <>
                            <td style={sectionLabel}><span data-label-key="weight">{L.weight}</span></td>
                            <td style={{ ...sectionValue, width: '35%' }}>{extra.berat_badan ? `${extra.berat_badan} kg` : '—'}</td>
                          </>
                        )}
                      </tr>
                      <tr style={{ height: '50%' }}>
                        {isAr ? (
                          <>
                            <td style={{ ...sectionValue, width: '35%' }}>{extra.tinggi_badan ? `${extra.tinggi_badan} cm` : '—'}</td>
                            <td style={{ ...sectionLabel, textAlign: 'right' }}><span data-label-key="height">{L.height}</span></td>
                          </>
                        ) : (
                          <>
                            <td style={sectionLabel}><span data-label-key="height">{L.height}</span></td>
                            <td style={{ ...sectionValue, width: '35%' }}>{extra.tinggi_badan ? `${extra.tinggi_badan} cm` : '—'}</td>
                          </>
                        )}
                      </tr>
                    </tbody>
                  </table>
                </div>
              )}

              {flags.hasCatatan && (
                <div style={{ flex: '1 1 0', minWidth: 0, alignSelf: 'stretch', border: '1px solid #ccc', borderRadius: 4, padding: isA4 ? '6px 10px' : '8px 12px', display: 'flex', flexDirection: 'column' }}>
                  <div data-label-key="catatan_label" style={{ fontWeight: 700, fontSize: isAr ? '12pt' : '9pt', color: '#555', marginBottom: 4, direction: isAr ? 'rtl' : 'ltr', fontFamily: isAr ? RAPORT_AR_FONT : 'inherit', textAlign: isAr ? 'right' : 'left' }}>
                    {isAr ? RL.catatan_label.ar : RL.catatan_label.id}
                  </div>
                  <div style={{ fontSize: isAr ? '12pt' : '9.5pt', direction: isAr ? 'rtl' : 'ltr', fontFamily: isAr ? RAPORT_AR_FONT : 'inherit', textAlign: isAr ? 'right' : 'left', lineHeight: isA4 ? 1.4 : 1.6, color: extra.catatan ? '#000' : '#999', fontStyle: extra.catatan ? 'normal' : 'italic', flex: 1 }}>
                    {displayText(extra.catatan)}
                  </div>
                </div>
              )}

              <div style={{ width: '25%', flexShrink: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 4 }}>
                <div style={{ width: '100%', height: '40px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: isAr ? '13pt' : '10.5pt', fontWeight: 700, fontFamily: isAr ? RAPORT_AR_FONT : 'inherit', textAlign: 'center' }}>
                  <span data-label-key="role_wali_kelas">{isAr ? RL.role_wali_kelas.ar : RL.role_wali_kelas.id}</span>
                </div>
                <div style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                  <div style={{ height: compactSignature ? '56px' : '80px' }} />
                  <div style={{ width: isAr ? '148px' : '128px', borderTop: '1px solid rgb(156, 163, 175)' }} />
                  <div style={{ width: '100%', fontWeight: 700, fontSize: isAr ? '14pt' : '11.5pt', fontFamily: isAr ? RAPORT_AR_FONT : 'inherit', marginTop: '8px', textAlign: 'center' }}>
                    {displayMusyrif || '......................'}
                  </div>
                </div>
              </div>
            </div>
          </>
        )}
        </Block>

        {/*
         * Footer berada DI DALAM alur isi (bukan elemen terpisah dengan
         * `margin-top: auto`). Dengan cara lama, isi yang meluber sedikit
         * mendorong SELURUH tanda tangan ke halaman 2.
         *
         * `order` WAJIB diberikan di pembungkus ini: tanpa itu nilainya 0, sama
         * dengan kop, sehingga flex menaruhnya tepat di bawah kop. `order` pada
         * `Block` di dalamnya tidak menolong karena ia bukan anak langsung
         * kontainer body.
         */}
        <div
          aria-hidden
          style={{
            flex: '1 1 0',
            minHeight: 0,
            order: bodyCount + Math.max(0, template.footer.length - 1),
          }}
        />
        <div
          className="raport-card-footer"
          style={{ order: bodyCount + template.footer.length }}
        >
        <Block {...blockConfig('signature')}>
        <div className="raport-signature-row" style={{ display: 'flex', flexDirection: 'row', justifyContent: 'space-between', direction: isAr ? 'rtl' : 'ltr', gap: 10, marginTop: isA4 ? '6mm' : '8mm' }}>
          {signatures.map((signature) => (
            <SignatureBlock
              key={signature.key}
              label={signature.label}
              labelKey={signature.labelKey}
              topLabel={signature.topLabel}
              nama={signature.nama}
              mode={signature.mode}
              qrValue={signature.qrValue}
              isAr={isAr}
              compact={compactSignature}
            />
          ))}
        </div>
        </Block>

        <Block {...blockConfig('footer')}>
        <div style={{ marginTop: compactSignature ? '4mm' : '8mm', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '7.5pt', color: '#888', borderTop: '1px solid #eee', paddingTop: '6px', direction: isAr ? 'rtl' : 'ltr' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            {signMode === 'qrcode' ? null : verifyUrl ? (
              <QRCodeSVG value={verifyUrl} size={42} level="M" bgColor="#ffffff" fgColor="#111827" style={{ display: 'block', padding: 2, border: '1px solid #eee', borderRadius: 4 }} />
            ) : (
              <div style={{ width: 42, height: 42 }} />
            )}
            <div style={{ display: 'flex', flexDirection: 'column', textAlign: isAr ? 'right' : 'left', lineHeight: 1.2 }}>
              <span data-label-key="footer_portal" style={{ fontWeight: 700, color: '#555' }}>{isAr ? RL.footer_portal.ar : RL.footer_portal.id}</span>
              <span data-label-key={signMode === 'qrcode' ? 'footer_qr_signature' : 'footer_qr_manual'} style={{ fontSize: '6.5pt', color: '#999', fontStyle: 'italic' }}>
                {signMode === 'qrcode'
                  ? isAr
                    ? RL.footer_qr_signature.ar
                    : RL.footer_qr_signature.id
                  : isAr
                    ? RL.footer_qr_manual.ar
                    : RL.footer_qr_manual.id}
              </span>
            </div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', textAlign: isAr ? 'left' : 'right', lineHeight: 1.3 }}>
            <span data-label-key="report_no_label" style={{ fontWeight: 600, color: '#aaa' }}>
              {isAr ? (
                <>
                  <span data-label-key="report_no_label">{RL.report_no_label.ar}</span>
                  <span dir="ltr" style={{ unicodeBidi: 'isolate' }}>{reportNo}</span>
                </>
              ) : (
                `${RL.report_no_label.id}${reportNo}`
              )}
            </span>
            <span data-label-key="print_time_label">{isAr ? `${RL.print_time_label.ar}${formatPrintDate('ar')}` : `${RL.print_time_label.id}${formatPrintDate('id')}`}</span>
          </div>
        </div>
        </Block>
        </div>
      </div>
    </div>
  )
}
