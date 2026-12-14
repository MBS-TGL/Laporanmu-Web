import { describe, expect, it } from 'vitest'
import {
  ACHIEVEMENT_IMPORT_HEADERS,
  achievementDuplicateKey,
  getAchievementRowStatus,
  getAchievementRowMessage,
  parseAchievementDate,
  parseAchievementTable,
  toAchievementUpsert,
  type AchievementRosterEntry,
} from './achievementImportParse'

const TODAY = '2026-12-14'

const ROSTER: AchievementRosterEntry[] = [
  {
    id: 's1',
    name: 'Ahmad Fulan',
    registration_code: 'REG-0001',
    nis: '1001',
    class_name: '7A',
  },
  {
    id: 's2',
    name: 'Siti Aminah',
    registration_code: 'REG-0002',
    nis: null,
    class_name: '8B',
  },
]

const HEADER = ACHIEVEMENT_IMPORT_HEADERS

function parse(rows: string[][], existingKeys = new Set<string>()) {
  return parseAchievementTable([HEADER, ...rows], {
    roster: ROSTER,
    existingKeys,
    today: TODAY,
  })
}

describe('parseAchievementDate', () => {
  it('menerima ISO dan DMY, kosong berarti hari ini', () => {
    expect(parseAchievementDate('2026-05-12', TODAY)).toEqual({ date: '2026-05-12' })
    expect(parseAchievementDate('12/05/2026', TODAY)).toEqual({ date: '2026-05-12' })
    expect(parseAchievementDate('12-05-2026', TODAY)).toEqual({ date: '2026-05-12' })
    expect(parseAchievementDate('', TODAY)).toEqual({ date: TODAY })
  })

  it('menolak tanggal yang tidak ada', () => {
    expect(parseAchievementDate('31/02/2026', TODAY)).toHaveProperty('error')
  })
})

describe('parseAchievementTable', () => {
  it('mencocokkan NIS dan menormalkan kategori, jenis, tingkat, semester', () => {
    const [row] = parse([
      [
        '1001',
        '',
        'Juara 1 Olimpiade Matematika',
        'Lomba',
        'Akademik',
        'Kabupaten/Kota',
        'Juara 1',
        '2026-05-12',
        'Ganjil',
        'MGMP Matematika',
        'Catatan',
      ],
    ])

    expect(row.studentId).toBe('s1')
    expect(row.matchBy).toBe('nis')
    expect(row.studentName).toBe('Ahmad Fulan')
    expect(row.category).toBe('lomba')
    expect(row.achievementType).toBe('akademik')
    expect(row.level).toBe('kabupaten')
    expect(row.semester).toBe('Odd')
    expect(row.achievedAt).toBe('2026-05-12')
    expect(row.errors).toEqual([])
    expect(getAchievementRowStatus(row)).toBe('siap')
    expect(toAchievementUpsert(row)).toMatchObject({
      student_id: 's1',
      academic_year_id: null,
      semester: 'Odd',
      title: 'Juara 1 Olimpiade Matematika',
      category: 'lomba',
      level: 'kabupaten',
      achieved_at: '2026-05-12',
    })
  })

  it('mencocokkan kode registrasi bila NIS kosong', () => {
    const [row] = parse([
      [
        '',
        'REG-0002',
        'Juara 2 Futsal Beregu',
        'Lomba',
        'Non-Akademik',
        'Provinsi',
        'Juara 2',
        '20/05/2026',
        'Genap',
        '',
        '',
      ],
    ])

    expect(row.studentId).toBe('s2')
    expect(row.matchBy).toBe('kode')
    expect(row.achievementType).toBe('non_akademik')
    expect(row.level).toBe('provinsi')
    expect(row.semester).toBe('Even')
    expect(row.achievedAt).toBe('2026-05-20')
    expect(getAchievementRowStatus(row)).toBe('siap')
  })

  it('menandai santri tidak dikenal dan judul kosong sebagai error', () => {
    const [unknown] = parse([
      ['9999', '', 'Juara', 'Lomba', '', '', '', '2026-05-12', '', '', ''],
    ])
    expect(getAchievementRowStatus(unknown)).toBe('error')
    expect(getAchievementRowMessage(unknown)).toContain('tidak ditemukan')
    expect(toAchievementUpsert(unknown)).toBeNull()

    const [noTitle] = parse([
      ['1001', '', '', 'Lomba', '', '', '', '2026-05-12', '', '', ''],
    ])
    expect(getAchievementRowStatus(noTitle)).toBe('error')
    expect(getAchievementRowMessage(noTitle)).toContain('Nama prestasi wajib diisi')
  })

  it('menolak tanggal tidak valid', () => {
    const [row] = parse([
      ['1001', '', 'Juara', 'Lomba', '', '', '', '31/02/2026', '', '', ''],
    ])
    expect(getAchievementRowStatus(row)).toBe('error')
    expect(getAchievementRowMessage(row)).toContain('Tanggal tidak valid')
  })

  it('menandai duplikat dari DB dan duplikat di dalam file', () => {
    const key = achievementDuplicateKey('s1', 'Juara 1 Olimpiade', '2026-05-12')
    const [fromDb] = parse(
      [['1001', '', 'Juara 1 Olimpiade', 'Lomba', '', '', '', '2026-05-12', '', '', '']],
      new Set([key]),
    )
    expect(fromDb.duplicate).toBe(true)
    expect(getAchievementRowStatus(fromDb)).toBe('duplikat')

    const rows = parse([
      ['1001', '', 'Juara 1 Olimpiade', 'Lomba', '', '', '', '2026-05-12', '', '', ''],
      ['1001', '', 'Juara 1 Olimpiade', 'Lomba', '', '', '', '2026-05-12', '', '', ''],
    ])
    expect(rows[0].duplicate).toBe(false)
    expect(rows[1].duplicate).toBe(true)
  })

  it('memberi peringatan saat kategori kosong atau istilah tidak dikenal', () => {
    const [empty] = parse([
      ['1001', '', 'Juara', '', '', '', '', '', '', '', ''],
    ])
    expect(empty.category).toBe('lomba')
    expect(empty.achievedAt).toBe(TODAY)
    expect(getAchievementRowMessage(empty)).toContain('Kategori kosong')

    const [unknown] = parse([
      ['1001', '', 'Juara', 'Kategorianeh', 'Jenisaneh', 'Tingkataneh', '', '', '', '', ''],
    ])
    expect(unknown.category).toBe('lainnya')
    expect(unknown.achievementType).toBeNull()
    expect(unknown.level).toBeNull()
    expect(getAchievementRowMessage(unknown)).toContain('tidak dikenal')
  })
})
