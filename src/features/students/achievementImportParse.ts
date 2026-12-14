import type { ImportRowStatus } from '../../shared/import/ImportWizard'
import {
  ACHIEVEMENT_CATEGORY_META,
  ACHIEVEMENT_LEVEL_LABEL,
  ACHIEVEMENT_TYPE_OPTIONS,
} from './achievementMeta'
import type { AchievementUpsert } from '../extras/api'

export interface AchievementRosterEntry {
  id: string
  name: string
  registration_code: string
  nis: string | null
  class_name: string | null
}

export interface AchievementImportOptions {
  roster: AchievementRosterEntry[]
  /** Kunci `student_id|judul|tanggal` yang sudah ada di DB. */
  existingKeys: Set<string>
  /** Tanggal hari ini (YYYY-MM-DD) untuk baris tanpa tanggal. */
  today: string
}

export interface AchievementImportRow {
  studentId: string | null
  studentName: string | null
  className: string | null
  identifier: string
  matchBy: 'nis' | 'kode' | null
  title: string
  category: string
  categoryLabel: string
  achievementType: string | null
  level: string | null
  levelLabel: string
  rank: string | null
  achievedAt: string
  semester: string | null
  organizer: string | null
  note: string | null
  duplicate: boolean
  errors: string[]
  warnings: string[]
}

export const ACHIEVEMENT_IMPORT_HEADERS = [
  'NIS',
  'Kode Registrasi',
  'Nama Prestasi',
  'Kategori',
  'Jenis',
  'Tingkat',
  'Peringkat',
  'Tanggal',
  'Semester',
  'Penyelenggara',
  'Catatan',
]

export const ACHIEVEMENT_IMPORT_COLUMNS = [
  { key: 'identifier', header: 'NIS / Kode', width: 120 },
  { key: 'student', header: 'Santri', width: 150 },
  { key: 'title', header: 'Prestasi', width: 170 },
  { key: 'category', header: 'Kategori', width: 100 },
  { key: 'level', header: 'Tingkat', width: 110 },
  { key: 'rank', header: 'Peringkat', width: 100 },
  { key: 'date', header: 'Tanggal', width: 100 },
]

const norm = (value: string) => value.trim().toLowerCase().replace(/\s+/g, ' ')
const normKey = (value: string) => value.trim().toLowerCase().replace(/[^a-z0-9]+/g, '')

function makeLookup(entries: [string, string][]) {
  const map = new Map<string, string>()
  for (const [key, value] of entries) {
    if (key) map.set(normKey(key), value)
  }
  return map
}

const CATEGORY_BY_KEY = makeLookup([
  ...Object.entries(ACHIEVEMENT_CATEGORY_META).flatMap(([value, meta]) => [
    [value, value] as [string, string],
    [meta.label, value] as [string, string],
  ]),
  ['organisasi', 'organik'],
])

const TYPE_BY_KEY = makeLookup(
  ACHIEVEMENT_TYPE_OPTIONS.flatMap((option) => [
    [option.value, option.value] as [string, string],
    [option.label, option.value] as [string, string],
  ]),
)

const LEVEL_BY_KEY = makeLookup([
  ...Object.entries(ACHIEVEMENT_LEVEL_LABEL).flatMap(([value, label]) => [
    [value, value] as [string, string],
    [label, value] as [string, string],
  ]),
  ['kabupaten', 'kabupaten'],
  ['kota', 'kabupaten'],
])

const SEMESTER_BY_KEY = makeLookup([
  ['odd', 'Odd'],
  ['ganjil', 'Odd'],
  ['even', 'Even'],
  ['genap', 'Even'],
])

/** Terima YYYY-MM-DD, DD/MM/YYYY, DD-MM-YYYY, DD.MM.YYYY. Kosong = hari ini. */
export function parseAchievementDate(
  raw: string,
  today: string,
): { date: string } | { error: string } {
  const value = raw.trim()
  if (!value) return { date: today }

  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(value)
  const dmy = /^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{4})$/.exec(value)

  let year: number
  let month: number
  let day: number
  if (iso) {
    year = Number(iso[1])
    month = Number(iso[2])
    day = Number(iso[3])
  } else if (dmy) {
    day = Number(dmy[1])
    month = Number(dmy[2])
    year = Number(dmy[3])
  } else {
    return { error: `Format tanggal tidak dikenal: "${raw}"` }
  }

  const parsed = new Date(Date.UTC(year, month - 1, day))
  if (
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() !== month - 1 ||
    parsed.getUTCDate() !== day
  ) {
    return { error: `Tanggal tidak valid: "${raw}"` }
  }

  return {
    date: `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
  }
}

export function achievementDuplicateKey(studentId: string, title: string, achievedAt: string): string {
  return `${studentId}|${title.trim().toLowerCase()}|${achievedAt}`
}

/**
 * Parser murni tabel impor prestasi. Satu baris = satu santri, sesuai model
 * `student_achievements`. Tahun ajaran tidak diisi di sini: trigger
 * `guard_year` menurunkannya dari `achieved_at`.
 */
export function parseAchievementTable(
  table: string[][],
  options: AchievementImportOptions,
): AchievementImportRow[] {
  if (table.length === 0) return []

  const headers = table[0].map(norm)
  const col = (...aliases: string[]) => headers.findIndex((header) => aliases.includes(header))

  const iNis = col('nis', 'nomor induk santri')
  const iCode = col('kode registrasi', 'kode reg', 'kode', 'registrasi', 'registration code')
  const iTitle = col('nama prestasi', 'prestasi', 'judul', 'title')
  const iCategory = col('kategori', 'category')
  const iType = col('jenis', 'jenis prestasi', 'type')
  const iLevel = col('tingkat', 'level')
  const iRank = col('peringkat', 'rank', 'juara')
  const iDate = col('tanggal', 'tgl', 'date')
  const iSemester = col('semester', 'sem')
  const iOrganizer = col('penyelenggara', 'organizer', 'lembaga')
  const iNote = col('catatan', 'keterangan', 'note')

  if (iNis === -1 && iCode === -1) {
    throw new Error('Kolom "NIS" atau "Kode Registrasi" tidak ditemukan di baris pertama file')
  }
  if (iTitle === -1) {
    throw new Error('Kolom "Nama Prestasi" tidak ditemukan di baris pertama file')
  }

  const nisMap = new Map<string, AchievementRosterEntry>()
  const codeMap = new Map<string, AchievementRosterEntry>()
  for (const student of options.roster) {
    if (student.nis) nisMap.set(norm(student.nis), student)
    if (student.registration_code) codeMap.set(norm(student.registration_code), student)
  }

  const seen = new Set<string>()
  const cell = (raw: string[], index: number) =>
    index >= 0 ? String(raw[index] ?? '').trim() : ''

  return table
    .slice(1)
    // Baris kosong di ujung sheet tidak perlu masuk pratinjau.
    .filter((row) => row.some((value) => String(value ?? '').trim() !== ''))
    .map((raw) => {
      const nis = cell(raw, iNis)
      const code = cell(raw, iCode)
      const identifier = nis || code || '(kosong)'
      const title = cell(raw, iTitle)
      const errors: string[] = []
      const warnings: string[] = []

      let student = nis ? nisMap.get(norm(nis)) ?? null : null
      let matchBy: 'nis' | 'kode' | null = student ? 'nis' : null
      if (!student && code) {
        student = codeMap.get(norm(code)) ?? null
        if (student) matchBy = 'kode'
      }
      if (!student) {
        errors.push(
          nis || code
            ? 'NIS/Kode registrasi tidak ditemukan di data santri'
            : 'NIS atau Kode Registrasi wajib diisi',
        )
      }

      if (!title) errors.push('Nama prestasi wajib diisi')

      const dateResult = parseAchievementDate(cell(raw, iDate), options.today)
      const achievedAt = 'date' in dateResult ? dateResult.date : ''
      if ('error' in dateResult) errors.push(dateResult.error)

      const rawCategory = cell(raw, iCategory)
      let category = 'lomba'
      if (rawCategory) {
        const matched = CATEGORY_BY_KEY.get(normKey(rawCategory))
        if (matched) category = matched
        else {
          category = 'lainnya'
          warnings.push(`Kategori "${rawCategory}" tidak dikenal, dipakai Lainnya`)
        }
      } else {
        warnings.push('Kategori kosong, dipakai Lomba')
      }

      const rawType = cell(raw, iType)
      const achievementType = rawType ? TYPE_BY_KEY.get(normKey(rawType)) ?? null : null
      if (rawType && !achievementType) {
        warnings.push(`Jenis "${rawType}" tidak dikenal, dikosongkan`)
      }

      const rawLevel = cell(raw, iLevel)
      const level = rawLevel ? LEVEL_BY_KEY.get(normKey(rawLevel)) ?? null : null
      if (rawLevel && !level) {
        warnings.push(`Tingkat "${rawLevel}" tidak dikenal, dikosongkan`)
      }

      const rawSemester = cell(raw, iSemester)
      const semester = rawSemester ? SEMESTER_BY_KEY.get(normKey(rawSemester)) ?? null : null
      if (rawSemester && !semester) {
        warnings.push(`Semester "${rawSemester}" tidak dikenal, dikosongkan`)
      }

      const duplicateKey =
        student && title && achievedAt
          ? achievementDuplicateKey(student.id, title, achievedAt)
          : ''
      const duplicate = duplicateKey ? options.existingKeys.has(duplicateKey) || seen.has(duplicateKey) : false
      if (duplicateKey) seen.add(duplicateKey)

      return {
        studentId: student?.id ?? null,
        studentName: student?.name ?? null,
        className: student?.class_name ?? null,
        identifier,
        matchBy,
        title,
        category,
        categoryLabel: ACHIEVEMENT_CATEGORY_META[category]?.label ?? category,
        achievementType,
        level,
        levelLabel: level ? ACHIEVEMENT_LEVEL_LABEL[level] ?? level : '',
        rank: cell(raw, iRank) || null,
        achievedAt,
        semester,
        organizer: cell(raw, iOrganizer) || null,
        note: cell(raw, iNote) || null,
        duplicate,
        errors,
        warnings,
      }
    })
}

export function getAchievementRowStatus(row: AchievementImportRow): ImportRowStatus {
  if (row.errors.length > 0) return 'error'
  if (row.duplicate) return 'duplikat'
  return 'siap'
}

export function getAchievementRowMessage(row: AchievementImportRow): string | undefined {
  const messages = [
    ...row.errors,
    ...row.warnings,
    ...(row.duplicate ? ['Prestasi yang sama untuk santri dan tanggal ini sudah ada'] : []),
  ]
  return messages.length > 0 ? messages.join(' · ') : undefined
}

export function achievementPreviewCells(row: AchievementImportRow): string[] {
  return [
    row.identifier,
    row.studentName ?? '-',
    row.title || '-',
    row.categoryLabel,
    row.levelLabel || '-',
    row.rank ?? '-',
    row.achievedAt || '-',
  ]
}

export function toAchievementUpsert(row: AchievementImportRow): AchievementUpsert | null {
  if (!row.studentId || row.errors.length > 0 || row.duplicate) return null
  return {
    student_id: row.studentId,
    academic_year_id: null,
    semester: row.semester,
    achievement_type: row.achievementType,
    title: row.title,
    category: row.category,
    level: row.level,
    rank: row.rank,
    achieved_at: row.achievedAt,
    organizer: row.organizer,
    attachment_url: null,
    note: row.note,
  }
}
