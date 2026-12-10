import { describe, expect, it } from 'vitest'
import { signerFields } from './signers'
import type { Signer } from './types'

const kepala: Signer = {
  found: true,
  employee_id: 't1',
  name: 'H. Ahmad Fauzi, S.Pd.',
  nbm: '1122334',
  title_id: 'Kepala Sekolah',
  title_ar: 'رئيس المدرسة',
  decree_no: 'SK-001',
  started_at: '2026-07-01',
  academic_year_id: 'y1',
}

describe('signerFields', () => {
  it('memetakan nama dan jabatan kepala ke kolom identitas rapor', () => {
    expect(signerFields(kepala)).toEqual({
      headmaster_name_id: 'H. Ahmad Fauzi, S.Pd.',
      headmaster_title_id: 'Kepala Sekolah',
      headmaster_title_ar: 'رئيس المدرسة',
    })
  })

  it('melewati jabatan Arab bila kosong, tidak mengosongkan pengaturan lama', () => {
    const result = signerFields({ ...kepala, title_ar: null } as Signer)
    expect(result).not.toHaveProperty('headmaster_title_ar')
    expect(result.headmaster_title_id).toBe('Kepala Sekolah')
  })

  it('mengembalikan objek kosong saat jabatan belum ditetapkan', () => {
    expect(signerFields({ found: false, reason: 'belum ada' })).toEqual({})
  })
})
