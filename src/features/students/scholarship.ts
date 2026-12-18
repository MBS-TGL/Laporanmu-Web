import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../../lib/supabase'
import { logAudit } from '../../shared/utils/auditLogger'
import { recalculateStudentDiscounts } from '../finance/api'
import type { BenefitKind, DiscountTarget } from './scholarshipMeta'

export interface Scholarship {
  id: string
  student_id: string
  name: string
  type: 'internal' | 'eksternal'
  amount: number
  benefit_kind: BenefitKind
  discount_target: DiscountTarget
  period_start: string
  period_end: string | null
  status: 'active' | 'ended'
  note: string | null
  student?: { id: string; name: string; classes?: { name: string } | null } | null
}

export interface ScholarshipUpsert {
  student_id: string
  name: string
  type: Scholarship['type']
  amount: number
  benefit_kind: BenefitKind
  discount_target: DiscountTarget
  period_start: string
  period_end?: string
  note?: string
}

const KEY = ['students', 'scholarships']

// `students` punya TIGA FK ke `classes`, jadi embed `classes(name)` polos
// ditolak PostgREST (PGRST201) dan seluruh tab gagal dimuat. Nama FK wajib.
const BASE_SELECT =
  'id, student_id, name, type, amount, period_start, period_end, status, note, student:students(id, name, classes!students_class_id_fkey(name))'

/**
 * Kolom bentuk bantuan baru. Bila migrasi 0157 belum diterapkan, pembacaan
 * jatuh ke bentuk lama (nominal, semua biaya) supaya tab tidak rusak.
 */
function isMissingBenefitColumn(error: { code?: string; message?: string }): boolean {
  const message = error.message ?? ''
  if (!/benefit_kind|discount_target/.test(message)) return false
  return (
    error.code === '42703' ||
    error.code === 'PGRST204' ||
    /does not exist|schema cache/i.test(message)
  )
}

async function runSelect(withBenefit: boolean) {
  return supabase
    .from('scholarships')
    .select(withBenefit ? `${BASE_SELECT}, benefit_kind, discount_target` : BASE_SELECT)
    .is('deleted_at', null)
    .order('period_start', { ascending: false })
    .limit(500)
}

export async function fetchScholarships(): Promise<Scholarship[]> {
  let res = await runSelect(true)
  if (res.error && isMissingBenefitColumn(res.error)) res = await runSelect(false)
  if (res.error) throw res.error
  return ((res.data ?? []) as unknown as Array<
    Omit<Scholarship, 'benefit_kind' | 'discount_target'> & {
      benefit_kind?: BenefitKind | null
      discount_target?: DiscountTarget | null
    }
  >).map((row) => ({
    ...row,
    benefit_kind: row.benefit_kind ?? 'nominal',
    discount_target: row.discount_target ?? 'all',
  }))
}

export function useScholarships() {
  return useQuery({ queryKey: KEY, queryFn: fetchScholarships })
}

/**
 * Beasiswa berubah berarti potongan tagihan ikut berubah. Hitung ulang di
 * belakang layar; kegagalan tidak membatalkan beasiswa yang sudah tersimpan
 * karena tombol "Terapkan beasiswa" di Keuangan tersedia sebagai jaring aman.
 */
function refreshDiscounts(qc: ReturnType<typeof useQueryClient>, studentId: string) {
  void qc.invalidateQueries({ queryKey: ['spp-obligations'] })
  void recalculateStudentDiscounts(studentId)
    .then(() => qc.invalidateQueries({ queryKey: ['spp-obligations'] }))
    .catch(() => {})
}

/**
 * Tulis beasiswa (tambah/ubah) dengan fallback kolom bentuk bantuan. Bentuk
 * lama hanya bisa menampung nominal untuk semua biaya; jangan simpan diam-diam
 * bila pengguna memilih bentuk lain.
 */
async function writeScholarship(values: ScholarshipUpsert, id?: string) {
  const base = {
    student_id: values.student_id,
    name: values.name.trim(),
    type: values.type,
    amount: values.amount,
    period_start: values.period_start,
    period_end: values.period_end || null,
    note: values.note?.trim() || null,
  }
  const write = (payload: Record<string, unknown>) =>
    id
      ? supabase.from('scholarships').update(payload).eq('id', id)
      : supabase.from('scholarships').insert(payload)

  let res = await write({
    ...base,
    benefit_kind: values.benefit_kind,
    discount_target: values.discount_target,
  })
  if (res.error && isMissingBenefitColumn(res.error)) {
    if (values.benefit_kind !== 'nominal' || values.discount_target !== 'all') {
      throw new Error(
        'Bentuk bantuan belum tersedia di database. Jalankan migrasi 0157 lalu coba lagi.',
      )
    }
    res = await write(base)
  }
  if (res.error) throw res.error
}

export function useCreateScholarship() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (values: ScholarshipUpsert) => writeScholarship(values),
    onSuccess: (_void, values) => {
      void qc.invalidateQueries({ queryKey: KEY })
      void refreshDiscounts(qc, values.student_id)
      void logAudit({
        action: 'INSERT',
        source: 'MASTER',
        tableName: 'scholarships',
        recordId: values.student_id,
        newData: {
          name: values.name,
          amount: values.amount,
          benefit_kind: values.benefit_kind,
          discount_target: values.discount_target,
        },
      })
    },
  })
}

export function useUpdateScholarship() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, values }: { id: string; values: ScholarshipUpsert }) =>
      writeScholarship(values, id),
    onSuccess: (_void, { id, values }) => {
      void qc.invalidateQueries({ queryKey: KEY })
      void refreshDiscounts(qc, values.student_id)
      void logAudit({
        action: 'UPDATE',
        source: 'MASTER',
        tableName: 'scholarships',
        recordId: id,
        newData: {
          name: values.name,
          amount: values.amount,
          benefit_kind: values.benefit_kind,
          discount_target: values.discount_target,
        },
      })
    },
  })
}

/**
 * Arsipkan banyak beasiswa sekaligus (soft delete). Mengembalikan id santri
 * terdampak agar potongan tagihannya ikut dihitung ulang.
 */
export async function archiveScholarships(ids: string[]): Promise<string[]> {
  if (ids.length === 0) return []
  const { data, error: findError } = await supabase
    .from('scholarships')
    .select('student_id')
    .in('id', ids)
  if (findError) throw findError
  const { error } = await supabase
    .from('scholarships')
    .update({ deleted_at: new Date().toISOString() })
    .in('id', ids)
  if (error) throw error
  return [
    ...new Set((data ?? []).map((row) => (row as { student_id: string }).student_id)),
  ]
}

export function useArchiveScholarships() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (ids: string[]) => archiveScholarships(ids),
    onSuccess: (studentIds, ids) => {
      void qc.invalidateQueries({ queryKey: KEY })
      for (const studentId of studentIds) refreshDiscounts(qc, studentId)
      void logAudit({
        action: 'DELETE',
        source: 'MASTER',
        tableName: 'scholarships',
        recordId: null,
        newData: { bulk: true, count: ids.length },
      })
    },
  })
}

export function useDeleteScholarship() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      // student_id dibutuhkan untuk menghitung ulang tagihan setelah beasiswa
      // hilang; ambil sebelum soft delete.
      const { data, error: findError } = await supabase
        .from('scholarships')
        .select('student_id')
        .eq('id', id)
        .single()
      if (findError) throw findError
      const { error } = await supabase
        .from('scholarships')
        .update({ deleted_at: new Date().toISOString() })
        .eq('id', id)
      if (error) throw error
      return data.student_id as string
    },
    onSuccess: (studentId, id) => {
      void qc.invalidateQueries({ queryKey: KEY })
      void refreshDiscounts(qc, studentId)
      void logAudit({ action: 'DELETE', source: 'MASTER', tableName: 'scholarships', recordId: id })
    },
  })
}
