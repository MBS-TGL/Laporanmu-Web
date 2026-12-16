import { describe, expect, it } from 'vitest'
import {
  ASSIGNMENT_VIEW_KEYS,
  normalizeView,
  STRUCTURE_VIEW_KEYS,
} from './organizationView'

describe('normalizeView', () => {
  it('memakai nilai yang dikenal', () => {
    expect(normalizeView('chart', STRUCTURE_VIEW_KEYS, 'cards')).toBe('chart')
    expect(normalizeView('history', ASSIGNMENT_VIEW_KEYS, 'active')).toBe('history')
  })

  it('jatuh ke bawaan untuk nilai kosong atau tidak dikenal', () => {
    expect(normalizeView(null, STRUCTURE_VIEW_KEYS, 'cards')).toBe('cards')
    expect(normalizeView('aneh', STRUCTURE_VIEW_KEYS, 'cards')).toBe('cards')
    expect(normalizeView('cards', ASSIGNMENT_VIEW_KEYS, 'active')).toBe('active')
  })
})
