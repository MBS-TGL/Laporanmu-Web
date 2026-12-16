import { describe, expect, it } from 'vitest'
import {
  buildSignerRows,
  OFFICIAL_DOCUMENTS,
  signerSummary,
} from './documentSigners'
import type {
  DocumentSignerOverride,
  PositionAssignment,
  StaffPosition,
} from './types'

const kepala: StaffPosition = {
  id: 'p-kepala',
  key: 'kepala_sekolah',
  label: 'Kepala Sekolah',
  label_ar: null,
  description: null,
  group_key: 'leadership',
  sort_order: 1,
  is_signing: true,
  deleted_at: null,
}

const pengasuh: StaffPosition = {
  ...kepala,
  id: 'p-pengasuh',
  key: 'pengasuh',
  label: 'Pengasuh',
  sort_order: 2,
}

const waka: StaffPosition = {
  ...kepala,
  id: 'p-waka',
  key: 'waka_kurikulum',
  label: 'Wakil Kepala Bidang Kurikulum',
  is_signing: false,
  sort_order: 3,
}

function assignment(over: Partial<PositionAssignment> = {}): PositionAssignment {
  return {
    id: 'a1',
    position_id: 'p-kepala',
    employee_id: 'e1',
    academic_year_id: 'y1',
    entity_id: null,
    started_at: '2026-07-01',
    ended_at: null,
    is_primary: true,
    decree_no: null,
    note: null,
    signature_url: null,
    deleted_at: null,
    employees: { id: 'e1', name: 'Khoirul Anwar, S.Pd.', photo_url: null },
    ...over,
  }
}

describe('buildSignerRows', () => {
  it('memetakan dokumen bawaan ke jabatan dan pemegang utamanya', () => {
    const rows = buildSignerRows(
      OFFICIAL_DOCUMENTS,
      [kepala, pengasuh, waka],
      [
        assignment({ id: 'a1', decree_no: 'SK/014/2026', signature_url: 'https://x/sig.png' }),
        assignment({
          id: 'a2',
          position_id: 'p-pengasuh',
          employee_id: 'e2',
          decree_no: null,
          employees: { id: 'e2', name: 'Ir. H. M. Ali Maksum', photo_url: null },
        }),
      ],
      [],
    )

    expect(rows).toHaveLength(5)
    expect(rows[0].position?.id).toBe('p-kepala')
    expect(rows[0].holder?.employees?.name).toBe('Khoirul Anwar, S.Pd.')
    expect(rows[0].hasSpecimen).toBe(true)
    expect(rows[0].actionLabel).toBe('Atur TTD / SK')
    expect(rows[1].position?.id).toBe('p-pengasuh')
    expect(rows[1].decreeNo).toBeNull()
    expect(rows[1].actionLabel).toBe('Atur TTD / SK')
    expect(rows[2].position?.id).toBe('p-waka')
    expect(rows[2].holder).toBeNull()
    expect(rows[2].actionLabel).toBe('Atur TTD / SK')
  })

  it('memakai pemetaan override bila jabatannya masih aktif', () => {
    const overrides: DocumentSignerOverride[] = [
      { id: 'ov1', document_key: 'jadwal', position_id: 'p-kepala', entity_id: 'ent' },
      { id: 'ov2', document_key: 'rapor', position_id: 'p-hilang', entity_id: 'ent' },
    ]
    const rows = buildSignerRows(OFFICIAL_DOCUMENTS, [kepala, pengasuh, waka], [], overrides)
    const rapor = rows.find((row) => row.document.key === 'rapor')
    const jadwal = rows.find((row) => row.document.key === 'jadwal')

    // Override menunjuk jabatan yang tidak ada -> jatuh ke bawaan.
    expect(rapor?.position?.id).toBe('p-kepala')
    expect(rapor?.isOverridden).toBe(false)
    expect(jadwal?.position?.id).toBe('p-kepala')
    expect(jadwal?.isOverridden).toBe(true)
  })

  it('label aksi "Unggah TTD" bila SK sudah ada tetapi spesimen belum', () => {
    const rows = buildSignerRows(
      [OFFICIAL_DOCUMENTS[2]],
      [waka],
      [assignment({ position_id: 'p-waka', decree_no: 'SK/1', signature_url: null })],
      [],
    )
    expect(rows[0].actionLabel).toBe('Unggah TTD')
  })

  it('menghitung jabatan unik untuk ringkasan', () => {
    const kesiswaan: StaffPosition = {
      ...waka,
      id: 'p-kesiswaan',
      key: 'waka_kesiswaan',
      label: 'Wakil Kepala Bidang Kesiswaan',
    }
    const rows = buildSignerRows(
      OFFICIAL_DOCUMENTS,
      [kepala, pengasuh, waka, kesiswaan],
      [
        assignment({ id: 'a1', decree_no: null, signature_url: 'https://x/sig.png' }),
        assignment({
          id: 'a2',
          position_id: 'p-pengasuh',
          decree_no: null,
          signature_url: 'https://x/sig2.png',
        }),
        assignment({
          id: 'a3',
          position_id: 'p-waka',
          decree_no: 'SK/2',
          signature_url: null,
          employees: { id: 'e3', name: 'Waka Kurikulum', photo_url: null },
        }),
      ],
      [],
    )
    const summary = signerSummary(rows)
    expect(summary.mapped).toBe(5)
    // kepala dipakai dua dokumen, tetapi spesimen dan SK-nya dihitung sekali.
    expect(summary.specimens).toBe(2)
    expect(summary.missingDecree).toBe(3)
  })
})
