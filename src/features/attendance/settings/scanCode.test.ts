import { describe, expect, it } from 'vitest'
import { sanitizeScanCode } from '../../../shared/utils/scanCode'

describe('sanitizeScanCode', () => {
  it('mempertahankan kode registrasi dan NIS yang sah', () => {
    expect(sanitizeScanCode('REG-007')).toBe('REG-007')
    expect(sanitizeScanCode('  20240012  ')).toBe('20240012')
  })

  it('membuang karakter yang merusak sintaks filter PostgREST', () => {
    expect(sanitizeScanCode('REG-007,nis.eq.1')).toBe('REG-007niseq1')
    expect(sanitizeScanCode('REG-007)or(id.neq.0')).toBe('REG-007oridneq0')
    expect(sanitizeScanCode('REG-007%')).toBe('REG-007')
  })

  it('mengembalikan string kosong bila tidak ada karakter sah', () => {
    expect(sanitizeScanCode('   ')).toBe('')
    expect(sanitizeScanCode('(),.')).toBe('')
  })
})
