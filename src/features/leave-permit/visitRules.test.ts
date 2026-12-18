import { describe, expect, it } from 'vitest'
import { canValidatePickup, hasRegisteredPicker } from './visitRules'

describe('validasi penjemput', () => {
  it('menolak penjemput tanpa identitas lengkap', () => {
    expect(hasRegisteredPicker({ picker_name: 'Budi', picker_relation: '', picker_id_number: '3201' })).toBe(false)
    expect(hasRegisteredPicker({ picker_name: '  ', picker_relation: 'Ayah', picker_id_number: '3201' })).toBe(false)
    expect(hasRegisteredPicker({ picker_name: 'Budi', picker_relation: 'Ayah', picker_id_number: '  ' })).toBe(false)
  })

  it('menerima penjemput lengkap yang masih menunggu validasi', () => {
    const row = { picker_name: 'Budi', picker_relation: 'Ayah', picker_id_number: '3201', status: 'pending' }
    expect(hasRegisteredPicker(row)).toBe(true)
    expect(canValidatePickup(row)).toBe(true)
  })

  it('tidak bisa memvalidasi ulang penjemputan yang sudah tervalidasi', () => {
    const row = { picker_name: 'Budi', picker_relation: 'Ayah', picker_id_number: '3201', status: 'validated' }
    expect(canValidatePickup(row)).toBe(false)
  })
})
