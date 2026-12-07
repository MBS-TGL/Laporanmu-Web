import { describe, it, expect } from 'vitest'
import {
  HAFALAN_PREDICATE_META,
  assessmentCompleteness,
  buildTahfizhNarration,
  buildTajwidNarration,
  completenessPercent,
  hafalanPercent,
  hafalanPredicate,
  tajwidPercent,
  tajwidPredicate,
} from './assessmentPredicate'

describe('hafalanPercent', () => {
  it('menghitung (ayat - salah) / ayat x 100', () => {
    expect(hafalanPercent(24, 3)).toBe(87.5)
    expect(hafalanPercent(22, 3)).toBe(86.4)
    expect(hafalanPercent(29, 0)).toBe(100)
    expect(hafalanPercent(17, 1)).toBe(94.1)
  })

  it('tanpa ayat salah = 100', () => {
    expect(hafalanPercent(7, 0)).toBe(100)
  })

  it('total 0 tidak menghasilkan NaN maupun Infinity', () => {
    expect(hafalanPercent(0, 0)).toBe(0)
    expect(hafalanPercent(-1, 0)).toBe(0)
  })

  it('ayat salah dijepit ke rentang 0..total', () => {
    expect(hafalanPercent(10, 99)).toBe(0)
    expect(hafalanPercent(10, -5)).toBe(100)
  })
})

describe('hafalanPredicate (ambang 92/84/75/61)', () => {
  it('mengikuti batas persis di setiap ambang', () => {
    expect(hafalanPredicate(100)).toBe('mumtaz')
    expect(hafalanPredicate(92)).toBe('mumtaz')
    expect(hafalanPredicate(91.9)).toBe('jayyid_jiddan')
    expect(hafalanPredicate(84)).toBe('jayyid_jiddan')
    expect(hafalanPredicate(83.9)).toBe('jayyid')
    expect(hafalanPredicate(75)).toBe('jayyid')
    expect(hafalanPredicate(74.9)).toBe('maqbul')
    expect(hafalanPredicate(61)).toBe('maqbul')
    expect(hafalanPredicate(60.9)).toBe('dhaif')
    expect(hafalanPredicate(0)).toBe('dhaif')
  })

  it('nilai kosong menghasilkan null, bukan predikat', () => {
    expect(hafalanPredicate(null)).toBeNull()
    expect(hafalanPredicate(undefined)).toBeNull()
    expect(hafalanPredicate(Number.NaN)).toBeNull()
  })

  it('ambang tersusun menurun tanpa lubang', () => {
    const mins = Object.values(HAFALAN_PREDICATE_META).map((m) => m.min)
    const sorted = [...mins].sort((a, b) => b - a)
    expect(mins).toEqual(sorted)
    expect(sorted[sorted.length - 1]).toBe(0)
  })
})

describe('tajwidPercent & predicate', () => {
  it('skor = benar / total x 100 dibulatkan', () => {
    expect(tajwidPercent(5, 3)).toBe(60)
    expect(tajwidPercent(10, 10)).toBe(100)
  })

  it('total kosong atau nol tidak bisa dinilai', () => {
    expect(tajwidPercent(null, 3)).toBeNull()
    expect(tajwidPercent(5, null)).toBeNull()
    expect(tajwidPercent(0, 0)).toBeNull()
  })

  it('benar melebihi total dijepit, bukan melebihi 100', () => {
    expect(tajwidPercent(5, 99)).toBe(100)
  })

  it('band tajwid mengikuti 81/41/11', () => {
    expect(tajwidPredicate(100)).toBe('very_good')
    expect(tajwidPredicate(81)).toBe('very_good')
    expect(tajwidPredicate(80)).toBe('good')
    expect(tajwidPredicate(41)).toBe('good')
    expect(tajwidPredicate(40)).toBe('fair')
    expect(tajwidPredicate(11)).toBe('fair')
    expect(tajwidPredicate(10)).toBe('needs_guidance')
    expect(tajwidPredicate(0)).toBe('needs_guidance')
    expect(tajwidPredicate(null)).toBeNull()
  })
})

describe('assessmentCompleteness', () => {
  const item = (makharijul: 'very_good' | 'good' | 'fair' | null, tajwid: 'very_good' | 'good' | 'fair' | null) => ({
    makharijul,
    tajwid_grade: tajwid,
  })

  it('tanpa surat, poin hafalan dan mutu belum lengkap', () => {
    const checks = assessmentCompleteness({ items: [] })
    expect(checks.map((c) => c.done)).toEqual([false, false, false, false, false])
    expect(completenessPercent(checks)).toBe(0)
  })

  it('satu surat tanpa mutu tetap membuat makharijul & tajwid belum lengkap', () => {
    const checks = assessmentCompleteness({ items: [item(null, null)] })
    const byKey = Object.fromEntries(checks.map((c) => [c.key, c.done]))
    expect(byKey.hafalan).toBe(true)
    expect(byKey.makharijul).toBe(false)
    expect(byKey.tajwid).toBe(false)
  })

  it('semua terisi + dua catatan = 100%', () => {
    const checks = assessmentCompleteness({
      items: [item('very_good', 'good')],
      tafhizh_comment: 'Baik',
      tajwid_comment: 'Lancar',
    })
    expect(completenessPercent(checks)).toBe(100)
  })

  it('catatan berisi spasi saja tidak dihitung terisi', () => {
    const checks = assessmentCompleteness({
      items: [item('very_good', 'good')],
      tafhizh_comment: '   ',
    })
    expect(checks.find((c) => c.key === 'catatan_tahfizh')?.done).toBe(false)
  })
})

describe('draf narasi', () => {
  it('tahfizh memakai predikat yang dipilih', () => {
    const text = buildTahfizhNarration({ predicate: 'mumtaz' })
    expect(text).toContain('hafalan yang sangat baik')
    expect(text).toContain('Barakallahu fik')
  })

  it('tahfizh menyebut arahan guru bila belum mumtaz', () => {
    expect(buildTahfizhNarration({ predicate: 'jayyid' })).toContain('sesuai arahan guru')
    expect(buildTahfizhNarration({ predicate: 'mumtaz' })).not.toContain('sesuai arahan guru')
  })

  it('adab kosong tidak menciptakan pujian adab', () => {
    const text = buildTahfizhNarration({ predicate: null })
    expect(text.startsWith('Alhamdulillah.')).toBe(true)
    expect(text).not.toContain('adab')
  })

  it('tajwid tanpa materi tidak mengarang topik', () => {
    const text = buildTajwidNarration({})
    expect(text).toContain('mengikuti halaqah tajwid')
    expect(text).not.toContain('telah mempelajari')
  })

  it('tajwid memakai materi yang dicatat', () => {
    const text = buildTajwidNarration({ material: "makharijul huruf sampai sifat huruf" })
    expect(text).toContain('telah mempelajari makharijul huruf sampai sifat huruf')
  })

  it('kalimat tidak menyisakan koma ganda', () => {
    const text = buildTahfizhNarration({ adabComment: 'memiliki adab baik', predicate: 'maqbul' })
    expect(text).not.toContain(',  ,')
    expect(text).not.toContain(', ,')
  })
})
