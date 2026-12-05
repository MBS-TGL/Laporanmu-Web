import { describe, expect, it } from 'vitest'
import { DEFAULT_REPORT_LABELS, getReportLabels, mergeLabelLayers, normalizeLabelText } from './labels'
import { toPrintSettings } from './adapters'
import { readLabelOverride, resolvePrintLabels } from './resolveLabels'

describe('getReportLabels', () => {
  it('mempertahankan default saat jsonb kosong/null', () => {
    expect(getReportLabels({ report_labels: null })).toEqual(DEFAULT_REPORT_LABELS)
    expect(getReportLabels({ report_labels: {} })).toEqual(DEFAULT_REPORT_LABELS)
  })

  it('merge per bahasa, tidak menghilangkan sisi yang tidak disimpan', () => {
    const result = getReportLabels({
      report_labels: { monthly_report: { id: 'Rapor Harian' } as never },
    })
    expect(result.monthly_report.id).toBe('Rapor Harian')
    expect(result.monthly_report.ar).toBe(DEFAULT_REPORT_LABELS.monthly_report.ar)
  })

  it('abaikan null dan tipe salah pada pasangan label', () => {
    const result = getReportLabels({
      report_labels: {
        monthly_report: null as never,
        section_hafalan: { id: 42 } as never,
      },
    })
    expect(result.monthly_report).toEqual(DEFAULT_REPORT_LABELS.monthly_report)
    expect(result.section_hafalan).toEqual(DEFAULT_REPORT_LABELS.section_hafalan)
  })

  it('gabung criteria_labels per kunci', () => {
    const result = getReportLabels({
      report_labels: {
        criteria_labels: { nilai_akhlak: { id: 'Akhlak' }, nilai_ibadah: { ar: 'العبادة' } },
      },
    })
    expect(result.criteria_labels.nilai_akhlak.id).toBe('Akhlak')
    expect(result.criteria_labels.nilai_ibadah.ar).toBe('العبادة')
  })
})

describe('mergeLabelLayers', () => {
  it('lapis kemudian menang, tapi tidak menimpa field yang kosong', () => {
    const result = mergeLabelLayers([
      { monthly_report: { id: 'Global', ar: 'عالمي' } },
      { monthly_report: { id: 'Lisan' } as never },
    ])
    expect(result.monthly_report.id).toBe('Lisan')
    expect(result.monthly_report.ar).toBe('عالمي')
  })

  it('criteria_labels dari dua lapis saling melengkapi', () => {
    const result = mergeLabelLayers([
      { criteria_labels: { a: { id: 'A' } } },
      { criteria_labels: { a: { ar: 'أ', id: '' }, b: { id: 'B' } } },
    ])
    expect(result.criteria_labels.a).toEqual({ id: 'A', ar: 'أ' })
    expect(result.criteria_labels.b.id).toBe('B')
  })
})

describe('resolvePrintLabels', () => {
  it('tanpa override sama dengan label global', () => {
    const globalLabels = { monthly_report: { id: 'Global', ar: 'عالمي' } } as never
    expect(resolvePrintLabels({ report_labels: globalLabels }, 'bulanan').monthly_report.id).toBe('Global')
  })

  it('override tipe mengalahkan global untuk field yang diisi saja', () => {
    const source = {
      report_labels: { monthly_report: { id: 'Global', ar: 'عالمي' } } as never,
      report_template: {
        labelByType: {
          pondok_lisan: { labels: { monthly_report: { id: 'Lisan' } as never } },
        },
      },
    }
    const lisan = resolvePrintLabels(source, 'pondok_lisan')
    expect(lisan.monthly_report.id).toBe('Lisan')
    expect(lisan.monthly_report.ar).toBe('عالمي')
    expect(resolvePrintLabels(source, 'bulanan').monthly_report.id).toBe('Global')
  })

  it('labelByType kotor jatuh ke global', () => {
    const source = {
      report_labels: { monthly_report: { id: 'Global' } as never },
      report_template: { labelByType: 'bukan objek' },
    }
    expect(resolvePrintLabels(source, 'bulanan').monthly_report.id).toBe('Global')
  })
})

describe('normalizeLabelText', () => {
  it('mengubah \\n literal menjadi baris baru', () => {
    expect(normalizeLabelText('Pengasuh\\nMuhammadiyah Boarding School Tanggul'))
      .toBe('Pengasuh\nMuhammadiyah Boarding School Tanggul')
  })

  it('tidak mengubah teks tanpa \\n literal', () => {
    expect(normalizeLabelText('Pengasuh')).toBe('Pengasuh')
  })

  it('diterapkan pada label tersimpan', () => {
    const result = getReportLabels({
      report_labels: { section_perilaku: { id: 'KETERTIBAN\\nUMUM' } } as never,
    })
    expect(result.section_perilaku.id).toBe('KETERTIBAN\nUMUM')
  })

  it('diterapkan pada identitas sekolah', () => {
    const settings = toPrintSettings({
      school_name: 'Sekolah',
      school_address: null,
      headmaster_name: 'Kepala',
      caretaker_name: null,
      color_primary: '#4f46e5',
      color_secondary: '#c8a400',
      headmaster_title_id: 'Pengasuh\\nYayasan',
    })
    expect(settings.headmaster_title_id).toBe('Pengasuh\nYayasan')
  })
})

describe('readLabelOverride', () => {
  it('membaca identity override', () => {
    const result = readLabelOverride(
      { labelByType: { umum: { identity: { school_name_id: 'Sekolah Umum' } } } },
      'umum',
    )
    expect(result.identity?.school_name_id).toBe('Sekolah Umum')
    expect(readLabelOverride({ labelByType: {} }, 'bulanan')).toEqual({})
  })
})
