import { describe, expect, it } from 'vitest'
import {
  MONTHLY_COPY_SUPPORT_KEYS,
  MONTHLY_SUPPORT_TOTAL,
  ORAL_GROUP_LABEL,
  ORAL_TAHFIDZ_JUZ,
  PONDOK_ORAL_CRITERIA_BY_GRADE,
  PONDOK_ORAL_CRITERIA_REGULAR_BY_GRADE,
  calcAverage,
  countMonthlySupport,
  criterionShortLabel,
  daysInMonth,
  getCriteria,
  getCriteriaForStudent,
  getOralCriteriaFor,
  getOralProgram,
  getSubjectCriteria,
  groupCriteria,
  hasCopySuggestion,
  isComplete,
  isPracticalKey,
  isTahfidzKey,
  monthlyCopySuggestion,
  monthlySectionStatus,
  normalizeOralJuz,
  oralGroupOf,
  resolveOralJuz,
} from './constants'
import { buildSemesterPayload, semesterHasContent } from './savePayloads'
import type { SemesterReport } from './types'

const GRADES = [7, 8, 9, 10, 11, 12]

function scoresFor(
  criteria: { key: string }[],
  fill: (key: string) => number | null,
): Record<string, number | null> {
  const scores: Record<string, number | null> = {}
  for (const criterion of criteria) scores[criterion.key] = fill(criterion.key)
  return scores
}

describe('mata pelajaran Ujian Tulis per program', () => {
  it('reguler hanya punya 5 mapel inti', () => {
    expect(getSubjectCriteria('7A Reguler').map((c) => c.key)).toEqual([
      'aqidah',
      'akhlaq',
      'b_arab',
      'fiqih',
      'hadits',
    ])
    expect(getCriteria('pondok_subject', '7', '7A Reguler')).toHaveLength(5)
  })

  it('boarding punya 8 mapel tanpa B. Arab, sesuai sheet cetak', () => {
    expect(getSubjectCriteria('7A Boarding').map((c) => c.key)).toEqual([
      'aqidah',
      'akhlaq',
      'fiqih',
      'u_quran',
      'hadits',
      'nahwu',
      'shorof',
      'tarikh',
    ])
    expect(getCriteria('pondok_subject', '12', '12A Boarding')).toHaveLength(8)
  })

  it('tanpa nama kelas jatuh ke daftar boarding', () => {
    expect(getSubjectCriteria(null)).toEqual(getSubjectCriteria('7A Boarding'))
  })

  it('daftar mapel sama untuk SMP dan SMA (mengikuti program, bukan tingkat)', () => {
    expect(getCriteria('pondok_subject', '7', '7A Boarding')).toEqual(
      getCriteria('pondok_subject', '12', '12A Boarding'),
    )
  })
})

describe('getOralProgram', () => {
  it('mengenali kelas reguler dari nama', () => {
    expect(getOralProgram('VII-A Reguler')).toBe('regular')
    expect(getOralProgram('Regular 8B')).toBe('regular')
    expect(getOralProgram('7A')).toBe('boarding')
    expect(getOralProgram('Boarding IX-C')).toBe('boarding')
    expect(getOralProgram(null)).toBe('boarding')
    expect(getOralProgram(undefined)).toBe('boarding')
  })
})

describe('kriteria lisan per program', () => {
  it('boarding punya 12 aspek non-praktik (7 materi + 5 juz) untuk semua tingkat', () => {
    for (const grade of GRADES) {
      const criteria = getCriteria('pondok_oral', String(grade), `${grade}A Boarding`)
      const nonPractical = criteria.filter((c) => !isPracticalKey(c.key))
      expect(nonPractical).toHaveLength(12)
      expect(criteria.map((c) => c.key)).toContain('tuhfatul_athfal')
    }
  })

  it('reguler punya 11 aspek non-praktik (6 materi + 5 juz) untuk semua tingkat', () => {
    for (const grade of GRADES) {
      const criteria = getCriteria('pondok_oral', String(grade), `${grade}A Reguler`)
      const nonPractical = criteria.filter((c) => !isPracticalKey(c.key))
      expect(nonPractical).toHaveLength(11)
      expect(criteria.map((c) => c.key)).not.toContain('tuhfatul_athfal')
    }
  })

  it('5 baris Juz 30-26 selalu ada dan berurutan dari awal', () => {
    for (const grade of GRADES) {
      for (const className of [`${grade}A`, `${grade}A Reguler`]) {
        const juzKeys = getCriteria('pondok_oral', String(grade), className)
          .filter((c) => isTahfidzKey(c.key))
          .map((c) => c.key)
        expect(juzKeys).toEqual(ORAL_TAHFIDZ_JUZ.map((juz) => `tahfidz_juz_${juz}`))
      }
    }
  })

  it('praktik ada di tingkat 7-9 dan tidak ada di 10-12', () => {
    for (const grade of [7, 8, 9]) {
      const practical = getCriteria('pondok_oral', String(grade), `${grade}A`).filter((c) =>
        isPracticalKey(c.key),
      )
      expect(practical).toHaveLength(1)
    }
    for (const grade of [10, 11, 12]) {
      const practical = getCriteria('pondok_oral', String(grade), `${grade}A`).filter((c) =>
        isPracticalKey(c.key),
      )
      expect(practical).toHaveLength(0)
    }
  })

  it('peta statis per program konsisten dengan getCriteria', () => {
    expect(PONDOK_ORAL_CRITERIA_BY_GRADE[7].filter((c) => !isPracticalKey(c.key))).toHaveLength(12)
    expect(PONDOK_ORAL_CRITERIA_REGULAR_BY_GRADE[7].filter((c) => !isPracticalKey(c.key))).toHaveLength(11)
  })
})

describe('capaian juz per santri', () => {
  it('normalizeOralJuz membuang nilai tak sah dan duplikat, urutan dipertahankan', () => {
    // '25' string tetap diterima (jsonb bisa menyimpan angka sebagai string).
    expect(normalizeOralJuz([30, 29, 30, 1, 2, 0, 31, 2.5, '25', 'x'])).toEqual([30, 29, 1, 2, 25])
  })

  it('nilai bukan array atau kosong = null, bukan daftar kosong', () => {
    expect(normalizeOralJuz(null)).toBeNull()
    expect(normalizeOralJuz('bukan array')).toBeNull()
    expect(normalizeOralJuz([])).toBeNull()
    expect(normalizeOralJuz([0, 31, 'x'])).toBeNull()
  })

  it('tanpa oral_juz memakai juz bawaan, arsip lama tidak berubah', () => {
    expect(resolveOralJuz(null)).toEqual(ORAL_TAHFIDZ_JUZ)
    expect(resolveOralJuz({})).toEqual(ORAL_TAHFIDZ_JUZ)
    expect(resolveOralJuz({ oral_juz: [] })).toEqual(ORAL_TAHFIDZ_JUZ)
  })

  it('capaian tersimpan menimpa daftar bawaan', () => {
    expect(resolveOralJuz({ oral_juz: [30] })).toEqual([30])
    expect(resolveOralJuz({ oral_juz: [30, 29, 28, 27, 26, 25, 1, 2, 3, 4, 5] })).toHaveLength(11)
  })

  it('kriteria santri hanya memuat juz miliknya', () => {
    const criteria = getOralCriteriaFor('7', '7A Boarding', [30])
    const juzKeys = criteria.filter((c) => isTahfidzKey(c.key)).map((c) => c.key)
    expect(juzKeys).toEqual(['tahfidz_juz_30'])
  })

  it('kriteria santri mempertahankan urutan rentang pilihan guru', () => {
    const criteria = getCriteriaForStudent(
      'pondok_oral',
      '7',
      '7A Boarding',
      { oral_juz: [30, 29, 1, 2] },
    )
    expect(criteria.filter((c) => isTahfidzKey(c.key)).map((c) => c.key)).toEqual([
      'tahfidz_juz_30',
      'tahfidz_juz_29',
      'tahfidz_juz_1',
      'tahfidz_juz_2',
    ])
  })

  it('materi dan praktik tetap utuh walau juz hanya satu', () => {
    const criteria = getOralCriteriaFor('7', '7A Boarding', [30])
    expect(criteria.some((c) => c.key === 'wafa')).toBe(true)
    expect(criteria.some((c) => c.key === 'tuhfatul_athfal')).toBe(true)
    expect(criteria.some((c) => c.key === 'wudhu_practice')).toBe(true)
  })

  it('tipe non-lisan tidak terpengaruh capaian juz', () => {
    const withJuz = getCriteriaForStudent('pondok_subject', '7', '7A', { oral_juz: [1] })
    const without = getCriteriaForStudent('pondok_subject', '7', '7A', null)
    expect(withJuz).toEqual(without)
  })
})

describe('isComplete dengan capaian juz', () => {
  it('juz terpilih yang belum dinilai = belum lengkap', () => {
    const criteria = getOralCriteriaFor('7', '7A Boarding', [30, 29])
    const filled = (key: string) => (isPracticalKey(key) ? 80 : 80)
    const scores = scoresFor(criteria, filled)
    scores['tahfidz_juz_29'] = null
    expect(
      isComplete('pondok_oral', scores, '7', '7A Boarding', undefined, { oral_juz: [30, 29] }),
    ).toBe(false)
  })

  it('semua juz terpilih terisi = lengkap, walau hanya 2 juz', () => {
    const criteria = getOralCriteriaFor('7', '7A Boarding', [30, 29])
    const scores = scoresFor(criteria, () => 80)
    expect(
      isComplete('pondok_oral', scores, '7', '7A Boarding', undefined, { oral_juz: [30, 29] }),
    ).toBe(true)
  })

  it('tanpa capaian tersimpan, aturan celah lama tetap berlaku', () => {
    const criteria = getCriteria('pondok_oral', '7', '7A Boarding')
    const scores = scoresFor(criteria, (key) => {
      if (key === 'tahfidz_juz_30' || key === 'tahfidz_juz_29') return 80
      if (isTahfidzKey(key)) return null
      return 85
    })
    expect(isComplete('pondok_oral', scores, '7', '7A Boarding', undefined, null)).toBe(true)
  })
})

describe('calcAverage dengan capaian juz', () => {
  it('hanya membagi juz yang dicetak', () => {
    const criteria = getOralCriteriaFor('7', '7A Boarding', [30])
    const scores = scoresFor(criteria, (key) => (key === 'tahfidz_juz_30' ? 100 : 80))
    // 7 materi @80 + 1 juz @100 = 660 / 8 = 82.5 (praktik dikecualikan)
    expect(
      calcAverage('pondok_oral', scores, '7', '7A Boarding', undefined, { oral_juz: [30] }),
    ).toBe(82.5)
  })
})

describe('capaian juz tersimpan di extras', () => {
  it('payload menyimpan oral_juz yang dipilih', () => {
    const payload = buildSemesterPayload({
      studentId: 's1',
      draft: { scores: {}, oral_juz: [30, 29] },
      saved: undefined,
      reportType: 'pondok_oral',
      semester: 1,
      academicYearId: 'y1',
      musyrifName: null,
      updatedBy: null,
    })
    expect(payload?.extras.oral_juz).toEqual([30, 29])
  })

  it('draf kosong tidak menghapus capaian yang sudah tersimpan', () => {
    const saved = {
      id: 'r1',
      student_id: 's1',
      report_type: 'pondok_oral',
      semester: 1,
      academic_year_id: 'y1',
      scores: { tahfidz_juz_30: 80 },
      extras: { oral_juz: [30, 29] },
      musyrif_name: null,
    } as unknown as SemesterReport
    const payload = buildSemesterPayload({
      studentId: 's1',
      draft: { scores: {} },
      saved,
      reportType: 'pondok_oral',
      semester: 1,
      academicYearId: 'y1',
      musyrifName: null,
      updatedBy: null,
    })
    expect(payload?.extras.oral_juz).toEqual([30, 29])
  })

  it('oral_juz saja sudah dianggap berisi, tidak dilewati', () => {
    expect(semesterHasContent({}, { oral_juz: [30] })).toBe(true)
    expect(buildSemesterPayload({
      studentId: 's1',
      draft: { scores: {}, oral_juz: [30] },
      saved: undefined,
      reportType: 'pondok_oral',
      semester: 1,
      academicYearId: 'y1',
      musyrifName: null,
      updatedBy: null,
    })).not.toBeNull()
  })
})

describe('isComplete lisan', () => {
  const criteria = getCriteria('pondok_oral', '7', '7A Boarding')
  const allFilled = (key: string) => (isTahfidzKey(key) || isPracticalKey(key) ? 80 : 85)

  it('materi + praktik + juz penuh = Lengkap', () => {
    expect(isComplete('pondok_oral', scoresFor(criteria, allFilled), '7', '7A Boarding')).toBe(true)
  })

  it('berhenti di celah pertama (baru Juz 30-29) tetap Lengkap', () => {
    const scores = scoresFor(criteria, (key) => {
      if (key === 'tahfidz_juz_30' || key === 'tahfidz_juz_29') return 80
      if (isTahfidzKey(key)) return null
      return allFilled(key)
    })
    expect(isComplete('pondok_oral', scores, '7', '7A Boarding')).toBe(true)
  })

  it('bolong (isi setelah celah) belum Lengkap', () => {
    const scores = scoresFor(criteria, (key) => {
      if (key === 'tahfidz_juz_30') return 80
      if (key === 'tahfidz_juz_28' || key === 'tahfidz_juz_27' || key === 'tahfidz_juz_26') return 80
      if (isTahfidzKey(key)) return null
      return allFilled(key)
    })
    expect(isComplete('pondok_oral', scores, '7', '7A Boarding')).toBe(false)
  })

  it('praktik wajib untuk status Lengkap', () => {
    const scores = scoresFor(criteria, allFilled)
    scores['wudhu_practice'] = null
    expect(isComplete('pondok_oral', scores, '7', '7A Boarding')).toBe(false)
  })

  it('materi wajib untuk status Lengkap', () => {
    const scores = scoresFor(criteria, allFilled)
    scores['wafa'] = null
    expect(isComplete('pondok_oral', scores, '7', '7A Boarding')).toBe(false)
  })

  it('membaca nilai legacy (key lama) tanpa dianggap kosong', () => {
    const scores = scoresFor(criteria, allFilled)
    delete scores['daily_prayers']
    scores['doa'] = 85
    expect(isComplete('pondok_oral', scores, '7', '7A Boarding')).toBe(true)
  })
})

describe('calcAverage', () => {
  it('mengecualikan materi praktik', () => {
    const criteria = getCriteria('pondok_oral', '7', '7A Boarding')
    const scores = scoresFor(criteria, (key) => (isPracticalKey(key) ? 100 : 80))
    expect(calcAverage('pondok_oral', scores, '7', '7A Boarding')).toBe(80)
  })

  it('membaca key legacy dan membulatkan 2 desimal', () => {
    const criteria = getCriteria('pondok_oral', '7', '7A Boarding')
    const scores = scoresFor(criteria, (key) => (isTahfidzKey(key) || isPracticalKey(key) ? 80 : 85))
    delete scores['daily_prayers']
    scores['doa'] = 85
    // 7 materi @85 + 5 juz @80 = 995 / 12 = 82.9166...
    expect(calcAverage('pondok_oral', scores, '7', '7A Boarding')).toBe(82.92)
  })

  it('reguler menghitung 11 aspek non-praktik (tanpa Tuhfatul)', () => {
    const criteria = getCriteria('pondok_oral', '7', '7A Reguler')
    expect(criteria.filter((c) => !isPracticalKey(c.key))).toHaveLength(11)
    const scores = scoresFor(criteria, () => 90)
    expect(calcAverage('pondok_oral', scores, '7', '7A Reguler')).toBe(90)
  })
})

describe('header kelompok lisan', () => {
  it('setiap kriteria non-tahfidz punya label pendek; kriteria praktik tetap pakai label penuh', () => {
    const criteria = getCriteria('pondok_oral', '7', '7A Boarding')
    for (const criterion of criteria) {
      if (isPracticalKey(criterion.key)) {
        expect(criterion.shortLabel).toBeUndefined()
        expect(criterionShortLabel(criterion)).toBe(criterion.label)
        continue
      }
      expect(criterion.shortLabel).toBeTruthy()
      expect(criterionShortLabel(criterion)).toBe(criterion.shortLabel)
    }
  })

  it('baris juz memakai label pendek "Juz 30..26" dan masuk kelompok tahfidz', () => {
    const criteria = getCriteria('pondok_oral', '7', '7A Boarding')
    const juz = criteria.filter((c) => isTahfidzKey(c.key))
    expect(juz.map((c) => criterionShortLabel(c))).toEqual(ORAL_TAHFIDZ_JUZ.map((n) => `Juz ${n}`))
    expect(juz.every((c) => oralGroupOf('pondok_oral', c) === 'tahfidz')).toBe(true)
  })

  it('label resmi panjang tidak berubah (dipakai kertas raport)', () => {
    const criteria = getCriteria('pondok_oral', '7', '7A Boarding')
    const juz30 = criteria.find((c) => c.key === 'tahfidz_juz_30')
    expect(juz30?.label).toBe("Tahfidz Al-Qur'an Juz 30")
    expect(criteria.find((c) => c.key === 'wafa')?.label).toBe('Wafa')
    expect(criteria.find((c) => c.key === 'wudhu_practice')?.label).toBe('Praktek Wudhu')
  })

  it('tiga kelompok muncul berurutan tanpa bolong untuk boarding maupun reguler', () => {
    for (const className of ['7A Boarding', '7A Reguler']) {
      const groups = getCriteria('pondok_oral', '7', className)
        .map((c) => oralGroupOf('pondok_oral', c))
        .filter((g, index, list) => g !== null && (index === 0 || g !== list[index - 1]))
      expect(groups).toEqual(['materi', 'tahfidz', 'praktik'])
    }
  })

  it('tingkat 10-12 tidak punya kelompok praktik, bukan kelompok kosong', () => {
    const criteria = getCriteria('pondok_oral', '10', '10A Boarding')
    expect(criteria.some((c) => oralGroupOf('pondok_oral', c) === 'praktik')).toBe(false)
    expect(ORAL_GROUP_LABEL.tahfidz).toBe("Tahfidz Al-Qur'an")
  })

  it('tipe raport non-lisan tetap datar (tanpa kelompok)', () => {
    for (const type of ['monthly', 'pondok_subject', 'general'] as const) {
      const criteria = getCriteria(type, '7', '7A')
      expect(criteria.every((c) => oralGroupOf(type, c) === null)).toBe(true)
      expect(groupCriteria(criteria, type)).toEqual([])
    }
  })

  it('colSpan kelompok menutup semua kolom tepat sekali (header rapi)', () => {
    for (const className of ['7A Boarding', '7A Reguler', '10A Boarding']) {
      const criteria = getCriteria('pondok_oral', '10', className)
      const groups = groupCriteria(criteria, 'pondok_oral')
      // Jumlah sel data = jumlah kolom kriteria, tanpa tumpang tindih.
      expect(groups.reduce((sum, g) => sum + g.size, 0)).toBe(criteria.length)
      // Setiap kelompok mulai tepat setelah kelompok sebelumnya.
      let cursor = 0
      for (const group of groups) {
        expect(group.start).toBe(cursor)
        expect(group.items).toHaveLength(group.size)
        cursor += group.size
      }
      expect(cursor).toBe(criteria.length)
    }
  })
})

describe('indikator data pendukung bulanan', () => {
  it('kosong berarti 0 dari 6', () => {
    expect(MONTHLY_SUPPORT_TOTAL).toBe(6)
    expect(countMonthlySupport(undefined)).toBe(0)
    expect(countMonthlySupport({})).toBe(0)
  })

  it('kehadiran dihitung sekali walau empat kolom terisi', () => {
    expect(
      countMonthlySupport({ sick_days: 1, excused_days: 2, absent_days: 0, early_leave_days: 3 }),
    ).toBe(1)
  })

  it('angka 0 yang belum disentuh tidak dianggap terisi', () => {
    expect(countMonthlySupport({ sick_days: 0 })).toBe(0)
    expect(countMonthlySupport({ sick_days: null })).toBe(0)
  })

  it('fisik dihitung sekali untuk berat atau tinggi', () => {
    expect(countMonthlySupport({ weight_kg: 45 })).toBe(1)
    expect(countMonthlySupport({ height_cm: 150 })).toBe(1)
    expect(countMonthlySupport({ weight_kg: 45, height_cm: 150 })).toBe(1)
  })

  it('teks kosong/spasi tidak dihitung, teks berisi dihitung', () => {
    expect(countMonthlySupport({ ziyadah: '   ' })).toBe(0)
    expect(countMonthlySupport({ ziyadah: '1 Halaman' })).toBe(1)
    expect(
      countMonthlySupport({
        ziyadah: '1 Halaman',
        murojaah: '2 Juz',
        sholat: 'Berjamaah',
        notes: 'Baik',
      }),
    ).toBe(4)
  })

  it('semua terisi bernilai penuh 6', () => {
    expect(
      countMonthlySupport({
        sick_days: 1,
        weight_kg: 45,
        ziyadah: '1 Halaman',
        murojaah: '2 Juz',
        sholat: 'Berjamaah',
        notes: 'Baik',
      }),
    ).toBe(MONTHLY_SUPPORT_TOTAL)
  })

  it('daftar salin bulan lalu tidak memuat kehadiran maupun nilai sikap', () => {
    expect(MONTHLY_COPY_SUPPORT_KEYS).toEqual(['ziyadah', 'murojaah', 'total_hafalan', 'sholat'])
  })
})

describe('titik status per bagian drawer', () => {
  it('kosong semua: lima bagian berstatus empty', () => {
    const sections = monthlySectionStatus({})
    expect(sections.map((s) => s.key)).toEqual(['fisik', 'kehadiran', 'sholat', 'hafalan', 'catatan'])
    expect(sections.every((s) => s.status === 'empty')).toBe(true)
    expect(sections.reduce((sum, s) => sum + s.filled, 0)).toBe(0)
  })

  it('kehadiran terisi hanya menandai bagian kehadiran, bukan fisik', () => {
    const sections = monthlySectionStatus({ absent_days: 2 })
    expect(sections.find((s) => s.key === 'kehadiran')?.status).toBe('complete')
    expect(sections.find((s) => s.key === 'fisik')?.status).toBe('empty')
  })

  it('fisik lengkap saat berat atau tinggi terisi', () => {
    const sections = monthlySectionStatus({ weight_kg: 45 })
    expect(sections.find((s) => s.key === 'fisik')?.status).toBe('complete')
  })

  it('hafalan sebagian saat baru ziyadah yang terisi', () => {
    const sections = monthlySectionStatus({ ziyadah: '1 Juz' })
    expect(sections.find((s) => s.key === 'hafalan')).toMatchObject({
      filled: 1,
      total: 2,
      status: 'partial',
    })
  })

  it('jumlah bagian selalu sama dengan countMonthlySupport (definisi tidak terpecah)', () => {
    const samples: Record<string, unknown>[] = [
      {},
      { weight_kg: 42 },
      { sick_days: 1, ziyadah: '1 Halaman' },
      { sick_days: 1, weight_kg: 42, ziyadah: '1 Juz', murojaah: '2 Juz', sholat: 'Berjamaah', notes: 'Baik' },
    ]
    for (const sample of samples) {
      const sum = monthlySectionStatus(sample).reduce((acc, s) => acc + s.filled, 0)
      expect(sum).toBe(countMonthlySupport(sample))
    }
  })

  it('field di luar 6 bucket tidak mengubah status', () => {
    // total_hafalan, violations, achievements, dan kehadiran bernilai 0 bukan bukti terisi
    expect(
      monthlySectionStatus({ total_hafalan: '3 Juz', violations: 'x', achievements: 'y', sick_days: 0 }),
    ).toEqual(monthlySectionStatus({}))
  })
})

describe('chip salin dari bulan lalu', () => {
  it('menawarkan nilai bulan lalu saat field sekarang kosong', () => {
    expect(monthlyCopySuggestion({ ziyadah: '1 Juz' }, {})).toEqual({ ziyadah: '1 Juz' })
  })

  it('tidak menawarkan bila nilainya sama', () => {
    expect(monthlyCopySuggestion({ ziyadah: '1 Juz' }, { ziyadah: '1 Juz' })).toEqual({})
  })

  it('menawarkan bila nilai sekarang berbeda', () => {
    expect(monthlyCopySuggestion({ ziyadah: '1 Juz' }, { ziyadah: '2 Juz' })).toEqual({
      ziyadah: '1 Juz',
    })
  })

  it('hanya tiga field hafalan, tidak termasuk kehadiran atau sholat', () => {
    const suggestion = monthlyCopySuggestion(
      { ziyadah: 'a', murojaah: 'b', total_hafalan: 'c', sholat: 'd', sick_days: 2 },
      {},
    )
    expect(Object.keys(suggestion).sort()).toEqual(['murojaah', 'total_hafalan', 'ziyadah'])
  })

  it('bulan lalu kosong atau tidak ada berarti tanpa saran', () => {
    expect(monthlyCopySuggestion(null, {})).toEqual({})
    expect(monthlyCopySuggestion({ ziyadah: '   ' }, {})).toEqual({})
    expect(hasCopySuggestion(monthlyCopySuggestion(null, {}))).toBe(false)
    expect(hasCopySuggestion(monthlyCopySuggestion({ ziyadah: '1 Juz' }, {}))).toBe(true)
  })
})

describe('peredaran peringatan lunak', () => {
  it('jumlah hari mengikuti bulan dan tahun kabisat', () => {
    expect(daysInMonth(2026, 2)).toBe(28)
    expect(daysInMonth(2024, 2)).toBe(29)
    expect(daysInMonth(2026, 11)).toBe(30)
    expect(daysInMonth(2026, 12)).toBe(31)
  })
})

describe('hafalan_note', () => {
  const saved: SemesterReport = {
    id: 'r1',
    student_id: 's1',
    report_type: 'pondok_oral',
    semester: 1,
    academic_year_id: 'ay1',
    scores: { wafa: 80 },
    extras: {},
    musyrif_name: null,
  }

  it('tersimpan ke extras dan terbaca semesterHasContent', () => {
    const payload = buildSemesterPayload({
      studentId: 's1',
      draft: { scores: {}, hafalan_note: 'Juz 30–25, 1–5' },
      saved,
      reportType: 'pondok_oral',
      semester: 1,
      academicYearId: 'ay1',
      musyrifName: null,
      updatedBy: null,
    })
    expect(payload?.extras.hafalan_note).toBe('Juz 30–25, 1–5')
    expect(semesterHasContent({}, { hafalan_note: 'Juz 30' })).toBe(true)
    expect(semesterHasContent({}, {})).toBe(false)
  })

  it('draf mengalahkan nilai tersimpan, dan nilai tersimpan bertahan saat draf kosong', () => {
    const withSaved = buildSemesterPayload({
      studentId: 's1',
      draft: { scores: {} },
      saved: { ...saved, extras: { hafalan_note: 'Juz 30–26' } },
      reportType: 'pondok_oral',
      semester: 1,
      academicYearId: 'ay1',
      musyrifName: null,
      updatedBy: null,
    })
    expect(withSaved?.extras.hafalan_note).toBe('Juz 30–26')

    const cleared = buildSemesterPayload({
      studentId: 's1',
      draft: { scores: {}, hafalan_note: '' },
      saved: { ...saved, extras: { hafalan_note: 'Juz 30–26' } },
      reportType: 'pondok_oral',
      semester: 1,
      academicYearId: 'ay1',
      musyrifName: null,
      updatedBy: null,
    })
    expect(cleared?.extras.hafalan_note).toBe('')
  })
})
