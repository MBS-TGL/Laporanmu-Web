import { describe, expect, it } from 'vitest'
import { latestWafaLevel } from './wafaLevel'
import { type WafaLevel } from './types'

describe('latestWafaLevel', () => {
  it('mengembalikan null untuk daftar kosong', () => {
    expect(latestWafaLevel([])).toBeNull()
  })

  it('mengambil satu-satunya baris yang ada', () => {
    const rows = [{ level: 'wafa_1' as WafaLevel, created_at: '2026-11-01T10:00:00Z' }]
    expect(latestWafaLevel(rows)).toEqual({
      level: 'wafa_1',
      at: '2026-11-01T10:00:00Z',
    })
  })

  it('memilih tingkat tertinggi meskipun tanggalnya lebih lama (kasus remedial)', () => {
    const rows = [
      { level: 'wafa_5' as WafaLevel, created_at: '2026-11-01T10:00:00Z' },
      { level: 'wafa_4' as WafaLevel, created_at: '2026-11-20T10:00:00Z' }, // remedial setelah lulus wafa 5
    ]
    expect(latestWafaLevel(rows)).toEqual({
      level: 'wafa_5',
      at: '2026-11-01T10:00:00Z',
    })
  })

  it('mengambil created_at terbaru jika ada dua baris di tingkat tertinggi yang sama', () => {
    const rows = [
      { level: 'wafa_3' as WafaLevel, created_at: '2026-11-01T10:00:00Z' },
      { level: 'wafa_3' as WafaLevel, created_at: '2026-11-05T10:00:00Z' }, // entri ulang atau ujian ulang
    ]
    expect(latestWafaLevel(rows)).toEqual({
      level: 'wafa_3',
      at: '2026-11-05T10:00:00Z',
    })
  })

  it('mengabaikan level yang tidak dikenal dalam daftar order', () => {
    const rows = [
      { level: 'invalid' as WafaLevel, created_at: '2026-11-01T10:00:00Z' },
      { level: 'wafa_1' as WafaLevel, created_at: '2026-11-02T10:00:00Z' },
    ]
    expect(latestWafaLevel(rows)).toEqual({
      level: 'wafa_1',
      at: '2026-11-02T10:00:00Z',
    })
  })
})
