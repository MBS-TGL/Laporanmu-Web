import { describe, expect, it } from 'vitest'
import { buildReportSnapshot, readSnapshot } from './snapshot'
import type { PrintSettings } from './print/adapters'

const settings = {
  school_name_id: 'Pondok Uji',
  school_name_ar: '',
  report_labels: {},
  report_template: null,
} as unknown as PrintSettings

describe('buildReportSnapshot', () => {
  it('membekukan settings, identitas periode, dan label', () => {
    const snap = buildReportSnapshot({
      settings,
      className: 'VII A',
      academicYear: '2026/2027',
      musyrif: 'Ust. B',
      criteriaLabels: { character_score: { id: 'Akhlak' } },
    })
    expect(snap.version).toBe(1)
    expect(snap.settings.school_name_id).toBe('Pondok Uji')
    expect(snap.className).toBe('VII A')
    expect(snap.academicYear).toBe('2026/2027')
    expect(snap.criteriaLabels.character_score?.id).toBe('Akhlak')
  })

  /**
   * Grade dibekukan karena tabel halaqah membatasi predikat santri yang
   * "Mengulang" berdasarkan SMP/SMA. Tanpa dibekukan, rapor lama berubah
   * predikatnya hanya karena santri sudah naik kelas.
   */
  it('membekukan grade kelas bila diberikan', () => {
    const snap = buildReportSnapshot({
      settings,
      className: 'VII A',
      grade: '7',
      academicYear: '2026/2027',
      musyrif: null,
      criteriaLabels: {},
    })
    expect(snap.grade).toBe('7')
  })

  it('snapshot tanpa grade tetap sah (snapshot lama)', () => {
    const snap = buildReportSnapshot({
      settings,
      className: 'VII A',
      academicYear: '2026/2027',
      musyrif: null,
      criteriaLabels: {},
    })
    expect(snap.grade).toBeNull()
    expect(readSnapshot(snap)?.grade).toBeNull()
  })
})

describe('readSnapshot', () => {
  it('mengembalikan snapshot versi 1 yang valid', () => {
    const snap = buildReportSnapshot({
      settings,
      className: 'VII A',
      academicYear: '2026/2027',
      musyrif: null,
      criteriaLabels: {},
    })
    expect(readSnapshot(JSON.parse(JSON.stringify(snap)))).toEqual(snap)
  })

  it('menolak null, versi lain, dan bentuk rusak', () => {
    expect(readSnapshot(null)).toBeNull()
    expect(readSnapshot('x')).toBeNull()
    expect(readSnapshot({ version: 2, settings })).toBeNull()
    expect(readSnapshot({ version: 1, settings: null })).toBeNull()
  })
})
