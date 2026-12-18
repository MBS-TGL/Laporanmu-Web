import {
  RECHECK_DOCS,
  type Admission,
  type AdmissionTest,
  type AdmissionTestType,
  type RecheckDocKey,
} from './types'

export interface RecheckProgress {
  checked: number
  totalDocs: number
  feePaid: boolean
  complete: boolean
  pct: number
}

export function recheckDocsOf(admission: Pick<Admission, 'recheck_docs'>): Record<string, boolean> {
  return admission.recheck_docs ?? {}
}

export function recheckProgress(admission: Pick<Admission, 'recheck_docs' | 'recheck_fee_paid'>): RecheckProgress {
  const docs = recheckDocsOf(admission)
  const checked = RECHECK_DOCS.filter((doc) => docs[doc.key]).length
  const totalDocs = RECHECK_DOCS.length
  const feePaid = Boolean(admission.recheck_fee_paid)
  const complete = checked === totalDocs && feePaid
  const pct = Math.round(((checked + (feePaid ? 1 : 0)) / (totalDocs + 1)) * 100)
  return { checked, totalDocs, feePaid, complete, pct }
}

export interface RecheckChange {
  docKey?: RecheckDocKey
  checked?: boolean
  feePaid?: boolean
}

/** Patch daftar ulang berikutnya; `recheck_completed_at` diisi/dikosongkan otomatis. */
export function nextRecheckPatch(
  admission: Pick<Admission, 'recheck_docs' | 'recheck_fee_paid' | 'recheck_completed_at'>,
  change: RecheckChange,
): {
  recheck_docs: Record<string, boolean>
  recheck_fee_paid: boolean
  recheck_completed_at: string | null
} {
  const docs = { ...recheckDocsOf(admission) }
  if (change.docKey) docs[change.docKey] = Boolean(change.checked)
  const feePaid = change.feePaid ?? Boolean(admission.recheck_fee_paid)
  const complete = RECHECK_DOCS.every((doc) => docs[doc.key]) && feePaid
  return {
    recheck_docs: docs,
    recheck_fee_paid: feePaid,
    recheck_completed_at: complete ? (admission.recheck_completed_at ?? new Date().toISOString()) : null,
  }
}

export function averageTestScore(tests: AdmissionTest[]): number | null {
  const scores = tests.map((test) => test.score).filter((score): score is number => score != null)
  if (scores.length === 0) return null
  return Math.round((scores.reduce((sum, score) => sum + score, 0) / scores.length) * 100) / 100
}

export interface RankedAdmission {
  admission: Admission
  tests: AdmissionTest[]
  average: number | null
  rank: number | null
}

/** Urutkan santri berdasarkan rata-rata skor tes + wawancara; tanpa skor di bawah. */
export function rankAdmissions(admissions: Admission[], tests: AdmissionTest[]): RankedAdmission[] {
  const byAdmission = new Map<string, AdmissionTest[]>()
  for (const test of tests) {
    const list = byAdmission.get(test.admission_id) ?? []
    list.push(test)
    byAdmission.set(test.admission_id, list)
  }
  const ranked = admissions
    .map((admission) => {
      const rowTests = byAdmission.get(admission.id) ?? []
      return {
        admission,
        tests: rowTests,
        average: averageTestScore(rowTests),
        rank: null as number | null,
      }
    })
    .sort((a, b) => {
      if (a.average === null && b.average === null) {
        return a.admission.registration_number.localeCompare(b.admission.registration_number)
      }
      if (a.average === null) return 1
      if (b.average === null) return -1
      return b.average - a.average || a.admission.registration_number.localeCompare(b.admission.registration_number)
    })

  let currentRank = 0
  ranked.forEach((row, index) => {
    if (row.average === null) return
    // Peringkat seri menempati posisi yang sama.
    if (index > 0 && ranked[index - 1].average === row.average) {
      row.rank = ranked[index - 1].rank
    } else {
      currentRank = index + 1
      row.rank = currentRank
    }
  })
  return ranked
}

export interface BatchSummary {
  batch: string
  total: number
  accepted: Admission[]
  rejected: Admission[]
  selection: Admission[]
  registered: Admission[]
  enrolled: Admission[]
}

export function groupByBatch(admissions: Admission[]): BatchSummary[] {
  const map = new Map<string, BatchSummary>()
  for (const admission of admissions) {
    const batch = admission.batch?.trim() || 'Tanpa gelombang'
    const entry = map.get(batch) ?? {
      batch,
      total: 0,
      accepted: [],
      rejected: [],
      selection: [],
      registered: [],
      enrolled: [],
    }
    entry.total += 1
    entry[admission.stage]?.push(admission)
    map.set(batch, entry)
  }
  return [...map.values()].sort((a, b) => a.batch.localeCompare(b.batch, 'id'))
}

export function testOfType(
  tests: AdmissionTest[],
  type: AdmissionTestType,
): AdmissionTest | undefined {
  return tests.find((test) => test.test_type === type)
}
