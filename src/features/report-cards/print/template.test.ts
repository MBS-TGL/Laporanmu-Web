import { describe, expect, it } from 'vitest'
import {
  DEFAULT_BLOCK_ORDER,
  MAX_BLOCK_MARGIN,
  resolveTemplate,
  isBlockApplicable,
} from './template'

const bodyIds = (saved: unknown) => resolveTemplate(saved).body.map((block) => block.id)
const footerIds = (saved: unknown) => resolveTemplate(saved).footer.map((block) => block.id)

describe('resolveTemplate', () => {
  it('tanpa simpanan memakai urutan default lengkap', () => {
    for (const saved of [null, undefined, {}, { blocks: [] }]) {
      expect(bodyIds(saved)).toEqual([
        'kop',
        'title',
        'studentInfo',
        'scores',
        'summary',
        'support',
        'halaqah',
      ])
      expect(footerIds(saved)).toEqual(['signature', 'footer'])
    }
  })

  it('mempertahankan urutan yang disimpan', () => {
    const saved = { blocks: [{ id: 'scores' }, { id: 'kop' }] }
    expect(bodyIds(saved)).toEqual([
      'scores',
      'kop',
      'title',
      'studentInfo',
      'summary',
      'support',
      'halaqah',
    ])
  })

  it('membuang id tak dikenal dan duplikat', () => {
    const saved = {
      blocks: [{ id: 'hacker' }, { id: 'kop' }, { id: 'kop' }, { id: 42 }],
    }
    expect(bodyIds(saved)).toEqual([
      'kop',
      'title',
      'studentInfo',
      'scores',
      'summary',
      'support',
      'halaqah',
    ])
  })

  it('membaca visible dan membatasi marginTop', () => {
    const saved = {
      blocks: [
        { id: 'kop', visible: false, marginTop: 12 },
        { id: 'title', visible: 'ya', marginTop: 999 },
        { id: 'studentInfo', marginTop: -5 },
      ],
    }
    const { body } = resolveTemplate(saved)
    expect(body[0]).toEqual({ id: 'kop', visible: false, marginTop: 12 })
    expect(body[1]).toEqual({ id: 'title', visible: true, marginTop: MAX_BLOCK_MARGIN })
    expect(body[2]).toEqual({ id: 'studentInfo', visible: true, marginTop: undefined })
  })

  it('zona footer dipisah dari badan', () => {
    const saved = { blocks: [{ id: 'footer' }, { id: 'signature' }] }
    expect(footerIds(saved)).toEqual(['footer', 'signature'])
    expect(bodyIds(saved)).toHaveLength(7)
  })

  it('semua blok default selalu muncul sekali', () => {
    const { body, footer } = resolveTemplate({ blocks: [{ id: 'footer' }] })
    const ids = [...body, ...footer].map((block) => block.id).sort()
    expect(ids).toEqual([...DEFAULT_BLOCK_ORDER].sort())
  })

  it('aman terhadap jsonb kotor', () => {
    expect(bodyIds('bukan objek')).toHaveLength(7)
    expect(bodyIds({ blocks: 'bukan array' })).toHaveLength(7)
  })

  /**
   * Blok halaqah tampil otomatis pada rapor ujian lisan. Aman karena
   * `HalaqahBlock` mengembalikan `null` bila santri belum punya penilaian, jadi
   * rapor tanpa data tidak berubah sama sekali. Dulu blok ini dipaksa
   * tersembunyi, akibatnya penilaian yang sudah diisi tidak tercetak dan guru
   * menganggap datanya hilang.
   */
  it('blok halaqah tampil otomatis di rapor ujian lisan', () => {
    const { body } = resolveTemplate(null, 'pondok_lisan')
    expect(body.find((block) => block.id === 'halaqah')?.visible).toBe(true)
  })

  it('blok halaqah mati di luar rapor ujian lisan', () => {
    for (const type of ['bulanan', 'pondok_mapel', 'umum'] as const) {
      const { body } = resolveTemplate(null, type)
      expect(body.find((block) => block.id === 'halaqah')?.visible).toBe(false)
    }
  })
})

describe('resolveTemplate dengan tipe rapor', () => {
  const allIds = (saved: unknown, type: Parameters<typeof resolveTemplate>[1]) => {
    const { body, footer } = resolveTemplate(saved, type)
    return [...body, ...footer].map((block) => block.id)
  }

  it('tipe tanpa override jatuh ke template dasar (kompatibel)', () => {
    const saved = { blocks: [{ id: 'scores' }, { id: 'kop' }] }
    expect(allIds(saved, 'bulanan')).toEqual(allIds(saved, undefined))
    expect(allIds(saved, 'pondok_lisan')).toEqual(allIds(saved, undefined))
  })

  it('byType meng override urutan per tipe', () => {
    const saved = {
      blocks: [{ id: 'kop' }],
      byType: { pondok_lisan: [{ id: 'scores' }, { id: 'title' }] },
    }
    expect(allIds(saved, 'pondok_lisan').slice(0, 2)).toEqual(['scores', 'title'])
    expect(allIds(saved, 'bulanan').slice(0, 1)).toEqual(['kop'])
  })

  it('byType rusak jatuh ke template dasar', () => {
    const saved = { blocks: [{ id: 'scores' }], byType: 'bukan objek' }
    expect(allIds(saved, 'bulanan').slice(0, 1)).toEqual(['scores'])
  })

  it('blok baru otomatis mengikuti applicability tipe', () => {
    const saved = { blocks: [] }
    const find = (type: Parameters<typeof resolveTemplate>[1], id: string) => {
      const { body, footer } = resolveTemplate(saved, type)
      return [...body, ...footer].find((block) => block.id === id)
    }

    expect(find('bulanan', 'support')?.visible).toBe(true)
    expect(find('pondok_lisan', 'support')?.visible).toBe(false)
    expect(find('pondok_mapel', 'summary')?.visible).toBe(true)
    expect(find('bulanan', 'summary')?.visible).toBe(false)
  })
})

describe('isBlockApplicable', () => {
  it('support untuk bulanan dan umum, bukan ujian', () => {
    expect(isBlockApplicable('support', 'bulanan')).toBe(true)
    expect(isBlockApplicable('support', 'umum')).toBe(true)
    expect(isBlockApplicable('support', 'pondok_lisan')).toBe(false)
    expect(isBlockApplicable('support', 'pondok_mapel')).toBe(false)
  })

  it('summary hanya untuk ujian', () => {
    expect(isBlockApplicable('summary', 'pondok_lisan')).toBe(true)
    expect(isBlockApplicable('summary', 'pondok_mapel')).toBe(true)
    expect(isBlockApplicable('summary', 'bulanan')).toBe(false)
  })

  it('blok inti berlaku di semua tipe', () => {
    for (const id of ['kop', 'title', 'studentInfo', 'scores'] as const) {
      expect(isBlockApplicable(id, 'bulanan')).toBe(true)
      expect(isBlockApplicable(id, 'umum')).toBe(true)
    }
  })

  it('halaqah HANYA untuk rapor ujian lisan', () => {
    // Penilaian halaqah per semester. Rapor bulanan sempat menampilkannya juga,
    // akibatnya tabel semester yang sama tercetak ulang tiap bulan dengan angka
    // yang tidak berubah — terbaca seolah itu nilai bulan tersebut.
    expect(isBlockApplicable('halaqah', 'pondok_lisan')).toBe(true)
    expect(isBlockApplicable('halaqah', 'bulanan')).toBe(false)
    expect(isBlockApplicable('halaqah', 'pondok_mapel')).toBe(false)
    expect(isBlockApplicable('halaqah', 'umum')).toBe(false)
  })
})
