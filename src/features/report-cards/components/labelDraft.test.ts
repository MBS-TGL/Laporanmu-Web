import { describe, expect, it } from 'vitest'
import { getDraftLabel, moveBlock, setDraftLabel, setDraftValue } from './labelDraft'
import type { LabelDraft } from './LabelEditor'
import type { BlockConfig } from '../print/template'

const empty = (): LabelDraft => ({ globalLabels: {}, globalIdentity: {}, byType: {}, logo: {} })

describe('setDraftLabel', () => {
  it('menulis label global per bahasa tanpa menghapus bahasa lain', () => {
    let draft = setDraftLabel(empty(), 'global', 'monthly_report', 'id', 'Harian')
    draft = setDraftLabel(draft, 'global', 'monthly_report', 'ar', 'يومي')
    expect(draft.globalLabels.monthly_report).toEqual({ id: 'Harian', ar: 'يومي' })
  })

  it('menulis ke override tipe tanpa mengubah global', () => {
    const draft = setDraftLabel(empty(), 'pondok_lisan', 'monthly_report', 'id', 'Lisan')
    expect(draft.byType.pondok_lisan?.labels?.monthly_report).toEqual({ id: 'Lisan' })
    expect(draft.globalLabels.monthly_report).toBeUndefined()
  })

  it('menangani prefix nomor sebagai string', () => {
    const draft = setDraftLabel(empty(), 'global', 'report_number_prefix', 'id', 'RPTX')
    expect(draft.globalLabels.report_number_prefix).toBe('RPTX')
    expect(getDraftLabel(draft, 'global', 'report_number_prefix')).toBe('RPTX')
  })

  it('membaca nilai dari override tipe', () => {
    const draft = setDraftLabel(empty(), 'umum', 'general_report', 'id', 'Umum')
    expect(getDraftLabel(draft, 'umum', 'general_report')).toBe('Umum')
    expect(getDraftLabel(draft, 'bulanan', 'general_report')).toBe('')
  })
})

describe('setDraftValue untuk identitas', () => {
  it('menulis identitas global', () => {
    const draft = setDraftValue(empty(), 'global', 'identity:school_name_id', 'Sekolah Baru')
    expect(getDraftLabel(draft, 'global', 'identity:school_name_id')).toBe('Sekolah Baru')
  })

  it('menulis identitas ke override tipe', () => {
    const draft = setDraftValue(empty(), 'pondok_lisan', 'identity:headmaster_name_id', 'Kepala Lisan')
    expect(getDraftLabel(draft, 'pondok_lisan', 'identity:headmaster_name_id')).toBe('Kepala Lisan')
    expect(getDraftLabel(draft, 'bulanan', 'identity:headmaster_name_id')).toBe('')
  })

  it('menulis warna', () => {
    const draft = setDraftValue(empty(), 'global', 'identity:report_color_primary', '#123456')
    expect(getDraftLabel(draft, 'global', 'identity:report_color_primary')).toBe('#123456')
  })
})

describe('moveBlock', () => {
  const blocks: BlockConfig[] = [
    { id: 'kop', visible: true },
    { id: 'title', visible: true },
    { id: 'signature', visible: true },
    { id: 'footer', visible: true },
  ]

  it('menukar blok satu zona', () => {
    const next = moveBlock(blocks, 'title', -1)
    expect(next.map((block) => block.id)).toEqual(['title', 'kop', 'signature', 'footer'])
  })

  it('tidak memindah blok lintas zona', () => {
    expect(moveBlock(blocks, 'signature', -1)).toEqual(blocks)
    expect(moveBlock(blocks, 'footer', -1).map((block) => block.id)).toEqual([
      'kop', 'title', 'footer', 'signature',
    ])
  })

  it('tidak mengubah array saat sudah di ujung', () => {
    expect(moveBlock(blocks, 'kop', -1)).toEqual(blocks)
    expect(moveBlock(blocks, 'footer', 1)).toEqual(blocks)
  })
})
