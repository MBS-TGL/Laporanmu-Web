import { describe, expect, it } from 'vitest'
import {
  KAIH_HABITS,
  cleanKaihEntries,
  groupKaihItems,
  kaihScore,
} from './kaih'

describe('kaihScore', () => {
  const items = [
    { id: 'a', points: 1 },
    { id: 'b', points: 2 },
  ]

  it('menghitung poin penuh untuk nilai 3', () => {
    expect(kaihScore({ a: 3, b: 3 }, items)).toEqual({ total: 3, filled: 2 })
  })

  it('membagi poin sesuai nilai', () => {
    expect(kaihScore({ a: 1, b: 2 }, items)).toEqual({ total: 1.67, filled: 2 })
  })

  it('mengabaikan nilai nol dan item tak dikenal memakai bobot 1', () => {
    expect(kaihScore({ a: 0, x: 3, b: 3 }, items)).toEqual({ total: 3, filled: 2 })
  })

  it('kosong menghasilkan nol', () => {
    expect(kaihScore({}, items)).toEqual({ total: 0, filled: 0 })
  })
})

describe('cleanKaihEntries', () => {
  it('membuang nilai nol dan negatif', () => {
    expect(cleanKaihEntries({ a: 0, b: 2, c: -1, d: 3 })).toEqual({ b: 2, d: 3 })
  })
})

describe('groupKaihItems', () => {
  it('mengelompokkan per kebiasaan aktif dan mengurutkan butir', () => {
    const groups = groupKaihItems([
      { id: '1', habit_key: 'beribadah', sort_order: 2 },
      { id: '2', habit_key: 'bangun_pagi', sort_order: 1 },
      { id: '3', habit_key: 'beribadah', sort_order: 1 },
    ])
    expect(groups[0].habit.key).toBe('bangun_pagi')
    expect(groups[1].items.map((i) => i.id)).toEqual(['3', '1'])
  })

  it('menyediakan 7 kebiasaan resmi', () => {
    expect(KAIH_HABITS.map((h) => h.key)).toEqual([
      'bangun_pagi',
      'beribadah',
      'berolahraga',
      'makan_sehat',
      'gemar_belajar',
      'bermasyarakat',
      'tidur_cepat',
    ])
  })
})
