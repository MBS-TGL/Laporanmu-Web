import { describe, expect, it } from 'vitest'
import {
  averageTestScore,
  groupByBatch,
  nextRecheckPatch,
  rankAdmissions,
  recheckProgress,
  type RankedAdmission,
} from './admissionPipeline'
import type { Admission, AdmissionTest } from './types'

const admission = (overrides: Partial<Admission> = {}): Admission => ({
  id: 'a1',
  registration_number: 'PPDB-001',
  full_name: 'Ahmad',
  gender: 'L',
  birth_place: null,
  birth_date: null,
  origin_school: null,
  target_grade: null,
  parent_name: null,
  parent_phone: null,
  address: null,
  stage: 'registered',
  notes: null,
  batch: null,
  recheck_docs: {},
  recheck_fee_paid: false,
  recheck_completed_at: null,
  converted_student_id: null,
  deleted_at: null,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
  ...overrides,
})

const test = (overrides: Partial<AdmissionTest> = {}): AdmissionTest => ({
  id: 't1',
  admission_id: 'a1',
  test_type: 'tes',
  scheduled_date: '2026-01-10',
  status: 'pending',
  score: null,
  note: null,
  ...overrides,
})

describe('recheckProgress & nextRecheckPatch', () => {
  it('menghitung progres dokumen + biaya administrasi', () => {
    const row = admission({ recheck_docs: { kk: true, akta: true }, recheck_fee_paid: true })
    const progress = recheckProgress(row)
    expect(progress.checked).toBe(2)
    expect(progress.totalDocs).toBe(4)
    expect(progress.pct).toBe(Math.round((3 / 5) * 100))
    expect(progress.complete).toBe(false)
  })

  it('mengisi recheck_completed_at saat lengkap dan mengosongkannya saat dibatalkan', () => {
    const row = admission({
      recheck_docs: { kk: true, akta: true, ijazah: true, foto: true },
      recheck_fee_paid: true,
      recheck_completed_at: null,
    })
    const done = nextRecheckPatch(row, { feePaid: true })
    expect(done.recheck_completed_at).not.toBeNull()
    const undone = nextRecheckPatch({ ...row, recheck_completed_at: done.recheck_completed_at }, { docKey: 'kk', checked: false })
    expect(undone.recheck_completed_at).toBeNull()
  })
})

describe('ranking seleksi', () => {
  it('menghitung rata-rata tes dan wawancara lalu memberi peringkat seri', () => {
    const rows = [admission({ id: 'a1', registration_number: 'PPDB-001' }), admission({ id: 'a2', registration_number: 'PPDB-002' })]
    const tests = [
      test({ id: 't1', admission_id: 'a1', test_type: 'tes', score: 80 }),
      test({ id: 't2', admission_id: 'a1', test_type: 'wawancara', score: 90 }),
      test({ id: 't3', admission_id: 'a2', test_type: 'tes', score: 85 }),
    ]
    const ranked = rankAdmissions(rows, tests)
    expect(averageTestScore(tests.filter((t) => t.admission_id === 'a1'))).toBe(85)
    expect(ranked[0].rank).toBe(1)
    expect(ranked[0].average).toBe(85)
    expect(ranked[1].rank).toBe(1)
  })

  it('menaruh pendaftar tanpa skor di bawah', () => {
    const rows = [admission({ id: 'a1' }), admission({ id: 'a2' })]
    const tests = [test({ admission_id: 'a1', score: 70 })]
    const ranked: RankedAdmission[] = rankAdmissions(rows, tests)
    expect(ranked[0].admission.id).toBe('a1')
    expect(ranked[1].rank).toBeNull()
  })
})

describe('groupByBatch', () => {
  it('mengelompokkan status per gelombang', () => {
    const groups = groupByBatch([
      admission({ id: 'a1', batch: 'Gelombang 1', stage: 'accepted' }),
      admission({ id: 'a2', batch: 'Gelombang 1', stage: 'enrolled' }),
      admission({ id: 'a3', batch: null, stage: 'rejected' }),
    ])
    expect(groups[0]).toMatchObject({ batch: 'Gelombang 1', total: 2 })
    expect(groups[0].accepted).toHaveLength(1)
    expect(groups[0].enrolled).toHaveLength(1)
    expect(groups[1].batch).toBe('Tanpa gelombang')
  })
})
