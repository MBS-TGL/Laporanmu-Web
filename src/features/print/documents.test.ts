import { describe, expect, it } from 'vitest'
import { buildAttendanceSheet, buildExamCards, buildNameLabels } from './documents'
import type { PrintExam, PrintStudent } from './api'
import type { SchoolSettings } from '../report-cards/types'

const school = {
  school_name: 'MBS Tanggul',
  school_address: 'Jl. Ahmad Dahlan 12',
  logo_url: null,
} as SchoolSettings

const students: PrintStudent[] = [
  {
    id: 's1',
    name: 'Ahmad <Fauzi>',
    registration_code: 'REG-001',
    nisn: '1234567890',
    gender: 'L',
    class_id: 'c1',
    photo_url: null,
  },
  {
    id: 's2',
    name: 'Budi',
    registration_code: 'REG-002',
    nisn: null,
    gender: 'L',
    class_id: 'c1',
    photo_url: null,
  },
]

const exam: PrintExam = {
  id: 'e1',
  title: 'PAS Matematika',
  duration_minutes: 90,
  exam_type: 'pas',
  class_subject_id: 'cs1',
  class_subject: {
    classes: { id: 'c1', name: '7A' },
    subjects: { name: 'Matematika' },
    teacher: { name: 'Ust. Ali' },
  },
}

describe('buildAttendanceSheet', () => {
  const html = buildAttendanceSheet({
    className: '7A',
    students,
    school,
    homeroomName: 'Ust. Hasan',
    date: new Date(2026, 2, 10),
    paper: 'a4',
  })

  it('memuat identitas sekolah dan konteks kelas', () => {
    expect(html).toContain('MBS Tanggul')
    expect(html).toContain('Jl. Ahmad Dahlan 12')
    expect(html).toContain('Daftar Hadir')
    expect(html).toContain('7A')
    expect(html).toContain('Ust. Hasan')
  })

  it('menampilkan semua santri berurutan bernomor', () => {
    expect(html).toContain('Ahmad &lt;Fauzi&gt;')
    expect(html).toContain('REG-001')
    expect(html).toContain('Budi')
    expect(html).toContain('1234567890')
    expect(html).toContain('>-</td>')
  })

  it('meng-escape nama agar tidak merusak HTML cetak', () => {
    expect(html).not.toContain('<Fauzi>')
  })

  it('menyediakan dua kolom tanda tangan pihak', () => {
    expect(html).toContain('Wali Kelas')
    expect(html).toContain('Kepala Sekolah')
  })

  it('memakai satu kolom tanda tangan lebar saat meetingColumns = 0', () => {
    expect(html).toContain('Tanda Tangan')
    expect(html).not.toContain('>1</th>')
  })

  it('memakai kolom pertemuan saat diminta', () => {
    const withMeetings = buildAttendanceSheet({
      className: '7A',
      students,
      school,
      date: new Date(2026, 2, 10),
      meetingColumns: 4,
      paper: 'a4',
    })
    expect(withMeetings).toContain('>4</th>')
    expect(withMeetings).not.toContain('Tanda Tangan')
  })

  it('menampilkan keadaan kosong, bukan tabel tanpa isi', () => {
    const empty = buildAttendanceSheet({
      className: '7A',
      students: [],
      school,
      date: new Date(2026, 2, 10),
      paper: 'a4',
    })
    expect(empty).toContain('Belum ada santri')
  })

  it('memakai nama kegiatan bila diberikan', () => {
    const activity = buildAttendanceSheet({
      className: '7A',
      students,
      school,
      date: new Date(2026, 2, 10),
      activity: 'Rapat Wali Santri',
      paper: 'a4',
    })
    expect(activity).toContain('Rapat Wali Santri')
  })
})

describe('buildExamCards', () => {
  const html = buildExamCards({
    exam,
    students,
    school,
    className: '7A',
    examDate: '10/03/2026',
    room: 'R-01',
    session: '07.30 - 09.00',
    paper: 'a4',
  })

  it('memuat data ujian pada setiap kartu', () => {
    expect(html).toContain('Kartu Ujian')
    expect(html).toContain('Matematika')
    expect(html).toContain('Ust. Ali')
    expect(html).toContain('R-01')
    expect(html).toContain('90 menit')
  })

  it('membuat satu kartu per santri', () => {
    expect(html.match(/Kartu Ujian/g)?.length).toBeGreaterThanOrEqual(2)
    expect(html).toContain('Ahmad &lt;Fauzi&gt;')
    expect(html).toContain('Budi')
  })

  it('TIDAK pernah mencetak token ujian', () => {
    expect(html).not.toMatch(/token\s*:\s*[A-Z0-9]/i)
    expect(html).toContain('Token ujian diberikan pengawas')
  })

  it('memakai 3 kolom saat perRow = 3', () => {
    const three = buildExamCards({
      exam,
      students,
      school,
      className: '7A',
      paper: 'a4',
      perRow: 3,
    })
    expect(three).toContain('repeat(3, 1fr)')
  })
})

describe('buildNameLabels', () => {
  it('mengisi label sesuai daftar santri dan menyisakan slot kosong', () => {
    const html = buildNameLabels({
      students,
      school,
      className: '7A',
      columns: 2,
      rows: 4,
    })
    expect(html).toContain('Ahmad &lt;Fauzi&gt;')
    expect(html).toContain('Budi')
    // 8 slot - 2 santri = 6 slot kosong
    expect(html.match(/kosong/g)?.length).toBe(6)
    expect(html).toContain('repeat(2, 1fr)')
  })

  it('memakai kode registrasi dan kelas pada label', () => {
    const html = buildNameLabels({ students, school, className: '7A', columns: 2, rows: 1 })
    expect(html).toContain('REG-001')
    expect(html).toContain('7A')
  })
})
