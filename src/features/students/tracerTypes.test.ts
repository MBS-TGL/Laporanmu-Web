import { describe, expect, it } from 'vitest'
import {
  ALUMNI_STATUS_META,
  ALUMNI_STATUS_OPTIONS,
  alumniStatusOptions,
  DEFAULT_TRACER_QUESTIONS,
  tracerQuestionsForLevel,
} from './tracerTypes'
import { tracerErrorMessage } from './tracerApi'

describe('tracerTypes', () => {
  it('status "unknown" tidak ditawarkan sebagai pilihan input', () => {
    const keys = ALUMNI_STATUS_OPTIONS.map((o) => o.value)
    expect(keys).not.toContain('unknown')
    expect(keys).toEqual(['studying', 'schooling', 'working', 'entrepreneur', 'job_seeking'])
  })

  it('setiap status punya label dan warna', () => {
    for (const value of Object.values(ALUMNI_STATUS_META)) {
      expect(value.label.length).toBeGreaterThan(0)
      expect(value.color.length).toBeGreaterThan(0)
    }
  })

  it('opsi kegiatan mengikuti jenjang', () => {
    const smp = alumniStatusOptions('SMP').map((o) => o.value)
    const sma = alumniStatusOptions('SMA').map((o) => o.value)
    expect(smp).toContain('schooling')
    expect(smp).not.toContain('studying')
    expect(sma).toContain('studying')
    expect(sma).not.toContain('schooling')
    expect(alumniStatusOptions(undefined).map((o) => o.value)).toContain('schooling')
  })
})

describe('DEFAULT_TRACER_QUESTIONS', () => {
  it('memuat current_status sebagai pertanyaan pilihan pertama', () => {
    const first = DEFAULT_TRACER_QUESTIONS[0]
    expect(first.id).toBe('current_status')
    expect(first.type).toBe('pilihan')
  })

  it('setiap opsi current_status valid menurut ALUMNI_STATUS_OPTIONS', () => {
    const allowed = new Set<string>(ALUMNI_STATUS_OPTIONS.map((o) => o.value))
    const statusQuestion = DEFAULT_TRACER_QUESTIONS.find((q) => q.id === 'current_status')
    expect(statusQuestion?.options?.length).toBeGreaterThan(0)
    for (const option of statusQuestion?.options ?? []) {
      expect(allowed.has(option.key)).toBe(true)
    }
  })

  it('id pertanyaan unik — duplikat akan saling menimpa jawaban', () => {
    const ids = DEFAULT_TRACER_QUESTIONS.map((q) => q.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('pertanyaan SMP menawarkan lanjut sekolah, SMA tidak', () => {
    const smpKeys = tracerQuestionsForLevel('SMP')
      .find((q) => q.id === 'current_status')
      ?.options?.map((o) => o.key)
    const smaKeys = tracerQuestionsForLevel('SMA')
      .find((q) => q.id === 'current_status')
      ?.options?.map((o) => o.key)
    expect(smpKeys).toContain('schooling')
    expect(smpKeys).not.toContain('studying')
    expect(smaKeys).toContain('studying')
    expect(smaKeys).not.toContain('schooling')
  })
})

describe('tracerErrorMessage', () => {
  it('menerjemahkan bentrok kampanye menjadi kalimat yang bisa dibaca', () => {
    expect(tracerErrorMessage({ code: '23505' })).toContain('sudah punya kampanye')
    expect(tracerErrorMessage({ message: 'duplicate key value violates constraint' })).toContain(
      'sudah punya kampanye',
    )
  })

  it('meneruskan pesan lain apa adanya', () => {
    expect(tracerErrorMessage({ message: 'Token tracer tidak valid' })).toBe(
      'Token tracer tidak valid',
    )
  })

  it('tidak pernah mengembalikan string kosong', () => {
    expect(tracerErrorMessage(null).length).toBeGreaterThan(0)
    expect(tracerErrorMessage({}).length).toBeGreaterThan(0)
  })
})
