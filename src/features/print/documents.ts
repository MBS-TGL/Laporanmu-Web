import {
  docHeader,
  docIdentity,
  docPage,
  docSignatureRow,
  escapeHtml,
  formatDocDate,
  type DocPageSize,
} from '../../shared/print/docPrint'
import type { SchoolSettings } from '../report-cards/types'
import type { PrintExam, PrintStudent } from './api'

const GRID_CELL = 'border:1px solid #000;padding:3px 5px;font-size:10px;'

export interface AttendanceSheetArgs {
  className: string
  students: PrintStudent[]
  school: SchoolSettings | undefined
  /** Baris tanda tangan (a.l. wali kelas). */
  homeroomName?: string | null
  date: Date
  /** Kegiatan menggantikan konteks kelas, mis. "Rapat Wali Santri". */
  activity?: string
  /** Jumlah kolom tanda tangan pertemuan; 0 = satu kolom kosong lebar. */
  meetingColumns?: number
  paper: DocPageSize
}

/**
 * Daftar hadir. Sengaja KOSONG di kolom tanda tangan: dokumen ini dicetak
 * untuk diisi tangan, bukan rekap kehadiran yang sudah tercatat di sistem.
 * Rekap absensi tetap di `/attendance`.
 */
export function buildAttendanceSheet(args: AttendanceSheetArgs): string {
  const identity = docIdentity(args.school)
  const columns = Math.max(0, args.meetingColumns ?? 0)

  const headCells =
    columns > 0
      ? Array.from({ length: columns }, (_, i) => `<th style="${GRID_CELL}background:#f1f5f9;width:28px;">${i + 1}</th>`).join('')
      : `<th style="${GRID_CELL}background:#f1f5f9;width:180px;">Tanda Tangan</th>`

  const rows = args.students
    .map((student, index) => {
      const blankCells =
        columns > 0
          ? Array.from({ length: columns }, () => `<td style="${GRID_CELL}height:20px;">&nbsp;</td>`).join('')
          : `<td style="${GRID_CELL}height:20px;">&nbsp;</td>`
      return `
        <tr>
          <td style="${GRID_CELL}text-align:center;width:26px;">${index + 1}</td>
          <td style="${GRID_CELL}">${escapeHtml(student.name)}</td>
          <td style="${GRID_CELL}width:110px;">${escapeHtml(student.registration_code)}</td>
          <td style="${GRID_CELL}width:90px;">${escapeHtml(student.nisn ?? '-')}</td>
          <td style="${GRID_CELL}width:44px;text-align:center;">${student.gender ?? '-'}</td>
          ${blankCells}
        </tr>`
    })
    .join('')

  const body = `
    ${docHeader(identity, 'Daftar Hadir', args.activity ?? args.className)}
    <table style="width:100%;border-collapse:collapse;margin-bottom:8px;font-size:10px;">
      <tr>
        <td style="width:110px;">Hari / Tanggal</td><td>: ${formatDocDate(args.date)}</td>
        <td style="width:80px;">Kelas</td><td>: ${escapeHtml(args.className)}</td>
      </tr>
      <tr>
        <td>Jumlah Santri</td><td>: ${args.students.length}</td>
        <td>Wali Kelas</td><td>: ${escapeHtml(args.homeroomName ?? '-')}</td>
      </tr>
    </table>
    <table style="width:100%;border-collapse:collapse;">
      <thead>
        <tr>
          <th style="${GRID_CELL}background:#f1f5f9;width:26px;">No</th>
          <th style="${GRID_CELL}background:#f1f5f9;">Nama Santri</th>
          <th style="${GRID_CELL}background:#f1f5f9;width:110px;">Kode</th>
          <th style="${GRID_CELL}background:#f1f5f9;width:90px;">NISN</th>
          <th style="${GRID_CELL}background:#f1f5f9;width:44px;">L/P</th>
          ${headCells}
        </tr>
      </thead>
      <tbody>${rows || emptyRow(6 + Math.max(columns, 1))}</tbody>
    </table>
    ${docSignatureRow(['Wali Kelas', 'Kepala Sekolah'])}
    <div style="position:absolute;bottom:8mm;left:14mm;right:14mm;font-size:8.5px;color:#475569;display:flex;justify-content:space-between;">
      <span>Dicetak ${formatDocDate(args.date)}</span>
      <span>Dokumen ini diisi manual saat kegiatan.</span>
    </div>
  `

  return docPage(args.paper, body, 'class="doc-sheet"')
}

function emptyRow(cells: number): string {
  return `<tr><td colspan="${cells}" style="${GRID_CELL}text-align:center;font-style:italic;color:#64748b;">Belum ada santri pada kelas ini</td></tr>`
}

export interface ExamCardArgs {
  exam: PrintExam
  students: PrintStudent[]
  school: SchoolSettings | undefined
  className: string
  /** Tanggal dan sesi ujian; diisi pengguna karena jadwal ruang belum dimodelkan. */
  examDate?: string | null
  room?: string | null
  session?: string | null
  paper: DocPageSize
  /** Kartu per baris pada satu lembar (2 atau 3). */
  perRow?: number
}

/**
 * Kartu ujian, banyak kartu per lembar A4.
 *
 * TIDAK memuat token ujian: token disimpan sebagai hash dan hanya ada sekali
 * di memori saat diterbitkan. Mencetaknya massal berarti menyimpan token
 * mentah, yang membatalkan desain keamanan CBT.
 */
export function buildExamCards(args: ExamCardArgs): string {
  const identity = docIdentity(args.school)
  const perRow = args.perRow === 3 ? 3 : 2
  const subject = args.exam.class_subject?.subjects?.name ?? args.exam.title
  const teacher = args.exam.class_subject?.teacher?.name ?? '-'

  const cards = args.students
    .map(
      (student) => `
      <div class="doc-grid" style="border:1px solid #000;border-radius:4px;padding:7px 9px;font-size:9.5px;">
        <div style="display:flex;gap:8px;align-items:flex-start;border-bottom:1px solid #000;padding-bottom:5px;margin-bottom:5px;">
          ${
            student.photo_url
              ? `<img src="${student.photo_url}" alt="" width="38" height="48" style="object-fit:cover;border:1px solid #cbd5e1;flex-shrink:0;" />`
              : '<div style="width:38px;height:48px;border:1px solid #cbd5e1;flex-shrink:0;"></div>'
          }
          <div style="min-width:0;">
            <div style="font-size:8px;text-transform:uppercase;letter-spacing:0.04em;">Kartu Ujian</div>
            <div style="font-weight:700;font-size:11px;line-height:1.2;">${escapeHtml(student.name)}</div>
            <div>${escapeHtml(student.registration_code)}${student.nisn ? ` · ${escapeHtml(student.nisn)}` : ''}</div>
          </div>
        </div>
        <table style="width:100%;border-collapse:collapse;font-size:9px;">
          <tr><td style="width:52px;">Kelas</td><td>: ${escapeHtml(args.className)}</td></tr>
          <tr><td>Mapel</td><td>: ${escapeHtml(subject)}</td></tr>
          <tr><td>Guru</td><td>: ${escapeHtml(teacher)}</td></tr>
          <tr><td>Tanggal</td><td>: ${escapeHtml(args.examDate ?? '-')}</td></tr>
          <tr><td>Ruang</td><td>: ${escapeHtml(args.room ?? '-')}</td></tr>
          <tr><td>Sesi</td><td>: ${escapeHtml(args.session ?? '-')}</td></tr>
          <tr><td>Durasi</td><td>: ${args.exam.duration_minutes} menit</td></tr>
        </table>
        <div style="margin-top:5px;font-size:8px;color:#334155;">Token ujian diberikan pengawas, tidak tercetak di kartu.</div>
      </div>`,
    )
    .join('')

  const body = `
    ${docHeader(identity, 'Kartu Ujian', `${subject} · ${args.className}`)}
    <div style="display:grid;grid-template-columns:repeat(${perRow}, 1fr);gap:8px;">
      ${cards || '<div style="font-size:10px;font-style:italic;color:#64748b;">Belum ada santri pada kelas ini</div>'}
    </div>
  `

  return docPage(args.paper, body, 'class="doc-sheet"')
}

export interface LabelArgs {
  students: PrintStudent[]
  school: SchoolSettings | undefined
  className: string
  /** Jumlah label per baris dan per kolom pada lembar (A4). */
  columns: number
  rows: number
}

/**
 * Label nama (meja ujian / sampul rapor). Dicetak memenuhi lembar: label
 * kosong tetap dicetak sebagai potongan siap tulis tangan.
 */
export function buildNameLabels(args: LabelArgs): string {
  const identity = docIdentity(args.school)
  const total = args.columns * args.rows

  const cells = Array.from({ length: total }, (_, index) => {
    const student = args.students[index]
    if (!student) {
      return `<div class="doc-grid" style="border:1px dashed #94a3b8;height:22mm;display:flex;align-items:center;justify-content:center;font-size:8px;color:#94a3b8;">kosong</div>`
    }
    return `
      <div class="doc-grid" style="border:1px solid #000;height:22mm;padding:6px 8px;display:flex;flex-direction:column;justify-content:center;">
        <div style="font-size:9px;font-weight:700;text-transform:uppercase;line-height:1.2;">${escapeHtml(identity.name)}</div>
        <div style="font-size:13px;font-weight:800;line-height:1.25;margin-top:3px;">${escapeHtml(student.name)}</div>
        <div style="font-size:9px;">${escapeHtml(args.className)} · ${escapeHtml(student.registration_code)}</div>
      </div>`
  }).join('')

  const body = `
    <div style="display:grid;grid-template-columns:repeat(${args.columns}, 1fr);gap:3px;">${cells}</div>
  `

  return docPage('a4', body, 'class="doc-sheet"')
}
