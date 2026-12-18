import { describe, expect, it } from 'vitest'
import {
  achievementReportRange,
  achievementTextByStudent,
  formatReportAchievement,
  groupReportAchievements,
  resolveReportAchievementText,
  type ReportAchievementRow,
} from './reportAchievements'

const row = (
  overrides: Partial<ReportAchievementRow> = {},
): ReportAchievementRow => ({
  id: 'a1',
  student_id: 's1',
  title: 'Lomba Karya Ilmiah',
  category: 'lomba',
  level: 'kabupaten',
  rank: 'Juara 1',
  achieved_at: '2026-11-13',
  organizer: null,
  ...overrides,
})

describe('achievementReportRange', () => {
  it('mencakup bulan terpilih dan bulan sebelumnya', () => {
    expect(achievementReportRange(2026, 12)).toEqual({
      from: '2026-11-01',
      to: '2026-12-31',
    })
  })

  it('melewati batas tahun saat Januari mengambil Desember tahun lalu', () => {
    expect(achievementReportRange(2026, 1)).toEqual({
      from: '2025-12-01',
      to: '2026-01-31',
    })
  })

  it('menangani Februari kabisat', () => {
    expect(achievementReportRange(2024, 2)).toEqual({
      from: '2024-01-01',
      to: '2024-02-29',
    })
  })
})

describe('formatReportAchievement', () => {
  it('menyusun peringkat, judul, tingkat, dan tanggal', () => {
    expect(formatReportAchievement(row())).toBe(
      'Juara 1 Lomba Karya Ilmiah (Kabupaten/Kota, 13 November 2026)',
    )
  })

  it('tanpa peringkat dan tingkat tetap rapi', () => {
    expect(
      formatReportAchievement(row({ rank: null, level: null, title: 'Peserta Debat' })),
    ).toBe('Peserta Debat (13 November 2026)')
  })

  it('tanggal kosong/rusak tidak menghasilkan tanda kurung aneh', () => {
    expect(
      formatReportAchievement(row({ rank: null, level: null, achieved_at: '' })),
    ).toBe('Lomba Karya Ilmiah')
  })
})

describe('groupReportAchievements', () => {
  it('mengelompokkan per santri dan membuang duplikat per judul+tanggal', () => {
    const grouped = groupReportAchievements([
      row({ id: 'a1', achieved_at: '2026-11-10' }),
      row({ id: 'a2', achieved_at: '2026-11-10' }),
      row({ id: 'a3', title: 'Pidato', rank: 'Juara 2', achieved_at: '2026-11-20' }),
      row({ id: 'b1', student_id: 's2', title: 'Olimpiade', achieved_at: '2026-11-05' }),
    ])
    expect(grouped.get('s1')).toHaveLength(2)
    expect(grouped.get('s1')?.map((item) => item.title)).toEqual([
      'Pidato',
      'Lomba Karya Ilmiah',
    ])
    expect(grouped.get('s2')).toHaveLength(1)
  })
})

describe('achievementTextByStudent', () => {
  it('menggabungkan baris satu santri dengan pemisah titik koma', () => {
    const texts = achievementTextByStudent([
      row({ id: 'a1', achieved_at: '2026-11-10' }),
      row({ id: 'a2', title: 'Pidato', rank: 'Juara 2', achieved_at: '2026-11-20' }),
      row({ id: 'b1', student_id: 's2', title: 'Olimpiade', achieved_at: '2026-11-05' }),
    ])
    expect(texts.get('s1')).toBe(
      'Juara 2 Pidato (Kabupaten/Kota, 20 November 2026); Juara 1 Lomba Karya Ilmiah (Kabupaten/Kota, 10 November 2026)',
    )
    expect(texts.get('s2')).toBe(
      'Juara 1 Olimpiade (Kabupaten/Kota, 5 November 2026)',
    )
  })
})

describe('resolveReportAchievementText', () => {
  const base = {
    studentId: 's1',
    liveDerived: 'Juara 1 Lomba',
    legacyStored: 'Teks lama',
  }

  it('rapor belum final memakai prestasi terstruktur terbaru', () => {
    expect(
      resolveReportAchievementText({ ...base, hasSnapshot: false }),
    ).toBe('Juara 1 Lomba')
  })

  it('rapor belum final tanpa prestasi terstruktur jatuh ke teks manual lama', () => {
    expect(
      resolveReportAchievementText({ ...base, hasSnapshot: false, liveDerived: null }),
    ).toBe('Teks lama')
  })

  it('rapor final dengan peta prestasi memakai snapshot, bukan data live', () => {
    expect(
      resolveReportAchievementText({
        ...base,
        hasSnapshot: true,
        snapshotAchievements: { s1: 'Prestasi saat final' },
      }),
    ).toBe('Prestasi saat final')
  })

  it('rapor final tanpa entri siswa di peta berarti tidak ada prestasi', () => {
    expect(
      resolveReportAchievementText({
        ...base,
        hasSnapshot: true,
        snapshotAchievements: { s2: 'Prestasi santri lain' },
      }),
    ).toBeNull()
  })

  it('snapshot lama tanpa peta mempertahankan teks manual tersimpan', () => {
    expect(
      resolveReportAchievementText({ ...base, hasSnapshot: true }),
    ).toBe('Teks lama')
  })

  it('tidak ada data sama sekali menghasilkan null', () => {
    expect(
      resolveReportAchievementText({
        studentId: 's1',
        hasSnapshot: false,
        liveDerived: null,
        legacyStored: null,
      }),
    ).toBeNull()
  })
})
