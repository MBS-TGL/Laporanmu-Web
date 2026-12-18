import { describe, expect, it } from 'vitest'
import { buildReportSnapshot, readSnapshot, resolveOralJuz } from './snapshot'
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

/**
 * Capaian juz dibekukan karena baris "Tahfidz Juz N" tercetak di rapor.
 * Tanpa ini, mengubah capaian juz setelah finalisasi mengubah isi arsip yang
 * sudah ditandatangani.
 */
describe('snapshot oralJuz', () => {
  const withJuz = (oralJuz: Record<string, number[]>) =>
    buildReportSnapshot({
      settings,
      className: 'VII A',
      academicYear: '2026/2027',
      musyrif: null,
      criteriaLabels: {},
      oralJuz,
    })

  it('membekukan capaian juz per santri', () => {
    const snap = withJuz({ s1: [30, 29], s2: [30, 25, 1, 2] })
    expect(snap.oralJuz).toEqual({ s1: [30, 29], s2: [30, 25, 1, 2] })
  })

  it('tidak menambah field kosong bila tidak ada juz', () => {
    const snap = withJuz({})
    expect('oralJuz' in snap).toBe(false)
  })

  it('bertahan setelah bolak-balik JSON (bentuk jsonb)', () => {
    const snap = withJuz({ s1: [30, 29] })
    expect(readSnapshot(JSON.parse(JSON.stringify(snap)))?.oralJuz).toEqual({ s1: [30, 29] })
  })

  it('mengabaikan juz tidak sah, bukan meneruskannya ke rapor', () => {
    const snap = readSnapshot({
      version: 1,
      settings,
      oralJuz: { s1: [30, '29', 0, 31, 1.5], s2: 'bukan array', s3: [] },
    })
    expect(snap?.oralJuz).toEqual({ s1: [30] })
  })

  it('snapshot lama tanpa oralJuz tetap terbaca', () => {
    const snap = readSnapshot({ version: 1, settings, className: 'VII A' })
    expect(snap).not.toBeNull()
    expect(snap?.oralJuz).toBeUndefined()
  })

  it('oralJuz rusak total tidak membatalkan snapshot', () => {
    for (const bad of ['teks', 42, [], null, { s1: null }]) {
      const snap = readSnapshot({ version: 1, settings, oralJuz: bad })
      expect(snap).not.toBeNull()
      expect(snap?.oralJuz).toBeUndefined()
    }
  })
})

/**
 * Inilah penjaga utama: rapor final harus mencetak juz yang dibekukan, bukan
 * capaian terbaru. Tanpa fungsi ini, logika "snapshot menang" tersebar inline
 * dan mudah terbalik tanpa ada test yang gagal.
 */
describe('resolveOralJuz', () => {
  const fromSnapshot = (oralJuz: Record<string, number[]>) =>
    readSnapshot({ version: 1, settings, oralJuz })

  it('rapor BELUM final: pakai capaian live', () => {
    expect(resolveOralJuz(null, 's1', [30, 25])).toEqual([30, 25])
  })

  it('rapor SUDAH final: capaian live diabaikan', () => {
    const snap = fromSnapshot({ s1: [30, 29] })
    expect(resolveOralJuz(snap, 's1', [30, 25, 1, 2])).toEqual([30, 29])
  })

  it('santri tanpa juz di snapshot final tidak meminjam data live', () => {
    const snap = fromSnapshot({ s1: [30] })
    expect(resolveOralJuz(snap, 's2', [30, 29])).toBeUndefined()
  })

  it('snapshot lama tanpa oralJuz tetap memakai data live', () => {
    const snap = readSnapshot({ version: 1, settings })
    expect(resolveOralJuz(snap, 's1', [30, 29])).toEqual([30, 29])
  })

  it('tanpa juz di mana pun menghasilkan undefined (pakai daftar bawaan)', () => {
    expect(resolveOralJuz(null, 's1', undefined)).toBeUndefined()
    expect(resolveOralJuz(fromSnapshot({ s1: [30] }), 's2', undefined)).toBeUndefined()
  })
})

/**
 * Teks Prestasi diturunkan dari Rekap Prestasi, jadi harus ikut dibekukan saat
 * finalisasi agar cetak ulang arsip tidak berubah saat prestasi berubah.
 */
describe('snapshot achievements', () => {
  const withAchievements = (achievements: Record<string, string>) =>
    buildReportSnapshot({
      settings,
      className: 'VII A',
      academicYear: '2026/2027',
      musyrif: null,
      criteriaLabels: {},
      achievements,
    })

  it('membekukan teks prestasi per santri', () => {
    const snap = withAchievements({ s1: 'Juara 1 Lomba', s2: '' })
    expect(snap.achievements).toEqual({ s1: 'Juara 1 Lomba', s2: '' })
  })

  it('tidak menambah field kosong bila tidak ada peta', () => {
    expect('achievements' in withAchievements({})).toBe(false)
  })

  it('bertahan setelah bolak-balik JSON (bentuk jsonb)', () => {
    const snap = withAchievements({ s1: 'Juara 1 Lomba', s2: '' })
    expect(readSnapshot(JSON.parse(JSON.stringify(snap)))?.achievements).toEqual({
      s1: 'Juara 1 Lomba',
      s2: '',
    })
  })

  it('mengabaikan nilai bukan string dan peta rusak', () => {
    for (const bad of ['teks', 42, [], null, { s1: 10 }, { s1: null }]) {
      const snap = readSnapshot({ version: 1, settings, achievements: bad })
      expect(snap).not.toBeNull()
      expect(snap?.achievements).toBeUndefined()
    }
  })

  it('snapshot lama tanpa achievements tetap terbaca', () => {
    const snap = readSnapshot({ version: 1, settings, className: 'VII A' })
    expect(snap).not.toBeNull()
    expect(snap?.achievements).toBeUndefined()
  })
})
