import { supabase } from '../../lib/supabase'
import { softDelete } from '../../shared/api/crud'
import { localDateOnly } from '../../shared/utils/dateOnly'
import { sendSppObligationPush } from './push'
import {
  computeDiscounts,
  computeObligationDiscount,
  type DiscountObligation,
  type DiscountScholarship,
} from './scholarshipDiscount'
import type {
  ComponentFormValues,
  PaymentFormValues,
  SppComponent,
  SppObligation,
  SppPayment,
} from './types'

// Embed classes dari students WAJIB hint FK (students punya 3 FK ke classes)
const OBLIGATION_SELECT = `*,
  student:students(id, name, registration_code, class:classes!students_class_id_fkey(id, name)),
  component:spp_components(id, name, frequency, category)`
const OBLIGATION_SELECT_LEGACY = `*,
  student:students(id, name, registration_code, class:classes!students_class_id_fkey(id, name)),
  component:spp_components(id, name, frequency)`
const PAYMENT_EMBED = `obligation:spp_obligations(id, period, amount, academic_year_id, deleted_at,
    component:spp_components(name),
    student:students(id, name, registration_code, class:classes!students_class_id_fkey(name))),
  creator:profiles(name)`
const PAYMENT_SELECT = `*, ${PAYMENT_EMBED}`
// `!inner` membuat filter pada kolom induk (academic_year_id) menyaring baris
// pembayaran itu sendiri, bukan hanya objek embed-nya.
const PAYMENT_SELECT_YEAR = `*, obligation:spp_obligations!inner(id, period, amount, academic_year_id, deleted_at,
    component:spp_components(name),
    student:students(id, name, registration_code, class:classes!students_class_id_fkey(name))),
  creator:profiles(name)`

/** Kolom baru mungkin belum ada bila migrasi belum diterapkan. */
function isMissingColumn(error: { code?: string; message?: string }, column: string): boolean {
  const message = error.message ?? ''
  if (!message.includes(column)) return false
  return (
    error.code === '42703' ||
    error.code === 'PGRST204' ||
    /does not exist|schema cache/i.test(message)
  )
}

// ------------------------------------------------------------
// Komponen biaya
// ------------------------------------------------------------
export async function fetchSppComponents(academicYearId?: string): Promise<SppComponent[]> {
  let query = supabase
    .from('spp_components')
    .select('*, academic_year:academic_years(id, name)')
    .is('deleted_at', null)
    .order('name')
    .limit(500)
  if (academicYearId) query = query.eq('academic_year_id', academicYearId)
  const { data, error } = await query
  if (error) throw error
  return (data ?? []) as unknown as SppComponent[]
}

export async function createSppComponent(values: ComponentFormValues, academicYearId: string): Promise<SppComponent> {
  const { data, error } = await supabase
    .from('spp_components')
    .insert({
      academic_year_id: academicYearId,
      name: values.name.trim(),
      amount: values.amount,
      frequency: values.frequency,
      category: values.category ?? 'other',
      grade: values.grade ?? null,
    })
    .select('*')
    .single()
  if (error) throw error
  return data as SppComponent
}

export async function updateSppComponent(id: string, values: ComponentFormValues): Promise<void> {
  const { error } = await supabase
    .from('spp_components')
    .update({
      name: values.name.trim(),
      amount: values.amount,
      frequency: values.frequency,
      category: values.category ?? 'other',
      grade: values.grade ?? null,
    })
    .eq('id', id)
  if (error) throw error
}

export async function deleteSppComponent(id: string): Promise<void> {
  return softDelete('spp_components', id)
}

// ------------------------------------------------------------
// Kewajiban
// ------------------------------------------------------------
export async function fetchSppObligations(academicYearId?: string): Promise<SppObligation[]> {
  // Bertahap sampai habis: 207 santri x 12 bulan = 2.484 kewajiban per tahun,
  // sedangkan satu request dibatasi db-max-rows.
  const PAGE = 1000
  const out: SppObligation[] = []
  const run = (select: string, from: number) => {
    let query = supabase
      .from('spp_obligations')
      .select(select)
      .is('deleted_at', null)
      .order('created_at', { ascending: false })
      .order('id')
      .range(from, from + PAGE - 1)
    if (academicYearId) query = query.eq('academic_year_id', academicYearId)
    return query
  }
  for (let from = 0; ; from += PAGE) {
    let res = await run(OBLIGATION_SELECT, from)
    if (res.error && isMissingColumn(res.error, 'category')) {
      res = await run(OBLIGATION_SELECT_LEGACY, from)
    }
    if (res.error) throw res.error
    const batch = (res.data ?? []) as unknown as SppObligation[]
    out.push(...batch)
    if (batch.length < PAGE) break
  }
  return out.map((row) => ({
    ...row,
    gross_amount: row.gross_amount ?? row.amount,
    discount_amount: row.discount_amount ?? 0,
  }))
}

/** Beasiswa aktif untuk santri target. Kosong bila migrasi 0157 belum jalan. */
async function fetchDiscountScholarships(studentIds: string[]): Promise<DiscountScholarship[]> {
  const ids = [...new Set(studentIds)]
  if (ids.length === 0) return []
  const out: DiscountScholarship[] = []
  const CHUNK = 200
  for (let i = 0; i < ids.length; i += CHUNK) {
    const { data, error } = await supabase
      .from('scholarships')
      .select(
        'id, student_id, name, benefit_kind, discount_target, amount, period_start, period_end, status',
      )
      .in('student_id', ids.slice(i, i + CHUNK))
      .is('deleted_at', null)
      .eq('status', 'active')
      .limit(1000)
    if (error) {
      if (isMissingColumn(error, 'benefit_kind')) return []
      throw error
    }
    out.push(...((data ?? []) as unknown as DiscountScholarship[]))
  }
  return out
}

async function fetchComponentInfo(
  componentId: string,
): Promise<{ name: string; category: string | null }> {
  const full = await supabase
    .from('spp_components')
    .select('name, category')
    .eq('id', componentId)
    .maybeSingle()
  if (!full.error) {
    const row = full.data as { name?: string; category?: string | null } | null
    return { name: row?.name ?? 'SPP', category: row?.category ?? null }
  }
  if (!isMissingColumn(full.error, 'category')) throw full.error
  const legacy = await supabase
    .from('spp_components')
    .select('name')
    .eq('id', componentId)
    .maybeSingle()
  if (legacy.error) throw legacy.error
  return {
    name: (legacy.data as { name?: string } | null)?.name ?? 'SPP',
    category: null,
  }
}

/** Generate kewajiban massal: semua santri aktif pada kelas (atau tingkat) target. */
export async function generateSppObligations(params: {
  componentId: string
  academicYearId: string
  amount: number
  grade: '7' | '8' | '9' | null
  classId?: string
  periods: string[]
  dueDate: string | null
}): Promise<number> {
  // Target santri: kelas spesifik, atau semua kelas pada tingkat tertentu.
  //
  // JANGAN memakai `.eq('classes.grade', …)`. `classes` bukan embed di select
  // ini, dan filter pada relasi tanpa `!inner` tidak menyaring baris induk —
  // PostgREST hanya menyaring sisi embed-nya. Akibatnya tingkat yang dipilih
  // diabaikan dan kewajiban dibuat untuk SEMUA santri aktif, termasuk kelas
  // lain. Kelas yang cocok dicari dulu, lalu disaring lewat `class_id`.
  let studentQuery = supabase
    .from('students')
    .select('id, class_id')
    .eq('status', 'active')
    .is('deleted_at', null)
    .limit(2000)
  if (params.classId) {
    studentQuery = studentQuery.eq('class_id', params.classId)
  } else if (params.grade) {
    const { data: classRows, error: cErr } = await supabase
      .from('classes')
      .select('id')
      .eq('grade', params.grade)
      .is('deleted_at', null)
    if (cErr) throw cErr
    const classIds = (classRows ?? []).map((c) => c.id as string)
    if (classIds.length === 0) return 0
    studentQuery = studentQuery.in('class_id', classIds)
  }
  const { data: students, error: sErr } = await studentQuery
  if (sErr) throw sErr
  const targets = (students ?? []) as { id: string; class_id: string | null }[]
  if (targets.length === 0) return 0

  const [componentInfo, scholarships] = await Promise.all([
    fetchComponentInfo(params.componentId),
    fetchDiscountScholarships(targets.map((t) => t.id)),
  ])
  const today = localDateOnly()

  const rows = targets.flatMap((s) =>
    params.periods.map((period) => {
      const result = computeObligationDiscount(
        {
          id: '',
          student_id: s.id,
          amount: params.amount,
          period: period || '',
          due_date: params.dueDate,
          component: { category: componentInfo.category },
        },
        scholarships,
        today,
      )
      return {
        student_id: s.id,
        component_id: params.componentId,
        academic_year_id: params.academicYearId,
        gross_amount: result.gross,
        discount_amount: result.discount,
        amount: result.amount,
        period: period || '',
        due_date: params.dueDate,
      }
    }),
  )

  // upsert: baris yang sudah ada (duplikat unique) dilewati
  let res = await supabase
    .from('spp_obligations')
    .upsert(rows, {
      onConflict: 'student_id,component_id,period',
      ignoreDuplicates: true,
    })
  if (
    res.error &&
    (isMissingColumn(res.error, 'gross_amount') || isMissingColumn(res.error, 'discount_amount'))
  ) {
    // Migrasi 0158 belum jalan: tagihan tetap dibuat, tanpa potongan.
    const legacyRows = rows.map((row) => ({
      student_id: row.student_id,
      component_id: row.component_id,
      academic_year_id: row.academic_year_id,
      amount: row.amount,
      period: row.period,
      due_date: row.due_date,
    }))
    res = await supabase
      .from('spp_obligations')
      .upsert(legacyRows, {
        onConflict: 'student_id,component_id,period',
        ignoreDuplicates: true,
      })
  }
  if (res.error) throw res.error

  // Notifikasi web push otomatis (fire-and-forget). Dikelompokkan per periode
  // dan nominal net supaya angka yang dikirim sama dengan tagihan tercatat.
  void (async () => {
    try {
      const byPeriod = new Map<string, Map<number, Set<string>>>()
      for (const row of rows) {
        const byAmount = byPeriod.get(row.period) ?? new Map<number, Set<string>>()
        const ids = byAmount.get(row.amount) ?? new Set<string>()
        ids.add(row.student_id)
        byAmount.set(row.amount, ids)
        byPeriod.set(row.period, byAmount)
      }
      for (const [period, byAmount] of byPeriod) {
        for (const [amount, ids] of byAmount) {
          await sendSppObligationPush({
            studentIds: [...ids],
            componentName: componentInfo.name,
            period,
            amount,
          })
        }
      }
    } catch {
      // diam jika background push gagal
    }
  })()

  return rows.length
}

export async function deleteSppObligation(id: string): Promise<void> {
  return softDelete('spp_obligations', id)
}

// ------------------------------------------------------------
// Potongan beasiswa: hitung ulang tagihan yang sudah ada
// ------------------------------------------------------------
interface RecalcObligation extends DiscountObligation {
  academic_year_id: string
}

const RECALC_SELECT = `id, student_id, academic_year_id, amount, gross_amount, discount_amount, period, due_date,
  component:spp_components(id, name, category)`

async function fetchObligationsForRecalc(filter: {
  studentId?: string
  academicYearId?: string
}): Promise<RecalcObligation[]> {
  const PAGE = 1000
  const out: RecalcObligation[] = []
  for (let from = 0; ; from += PAGE) {
    let query = supabase
      .from('spp_obligations')
      .select(RECALC_SELECT)
      .is('deleted_at', null)
      .order('id')
      .range(from, from + PAGE - 1)
    if (filter.studentId) query = query.eq('student_id', filter.studentId)
    if (filter.academicYearId) query = query.eq('academic_year_id', filter.academicYearId)
    const { data, error } = await query
    if (error) {
      if (isMissingColumn(error, 'gross_amount') || isMissingColumn(error, 'category')) {
        throw new Error(
          'Migrasi 0158 belum dijalankan. Jalankan 0158_scholarship_discounts.sql lalu coba lagi.',
        )
      }
      throw error
    }
    const batch = (data ?? []) as unknown as RecalcObligation[]
    out.push(...batch)
    if (batch.length < PAGE) break
  }
  return out
}

async function fetchPaymentsForRecalc(obligationIds: string[]): Promise<Map<string, number>> {
  const sums = new Map<string, number>()
  if (obligationIds.length === 0) return sums
  const CHUNK = 200
  for (let i = 0; i < obligationIds.length; i += CHUNK) {
    const chunk = obligationIds.slice(i, i + CHUNK)
    for (let from = 0; ; from += 1000) {
      const { data, error } = await supabase
        .from('spp_payments')
        .select('id, obligation_id, amount')
        .in('obligation_id', chunk)
        .order('id')
        .range(from, from + 999)
      if (error) throw error
      const batch = (data ?? []) as Array<{ obligation_id: string; amount: number }>
      for (const payment of batch) {
        sums.set(
          payment.obligation_id,
          (sums.get(payment.obligation_id) ?? 0) + Number(payment.amount),
        )
      }
      if (batch.length < 1000) break
    }
  }
  return sums
}

async function applyRecalculation(obligations: RecalcObligation[]): Promise<number> {
  if (obligations.length === 0) return 0
  const paid = await fetchPaymentsForRecalc(obligations.map((o) => o.id))
  const scholarships = await fetchDiscountScholarships(obligations.map((o) => o.student_id))
  const today = localDateOnly()

  const results = computeDiscounts(
    obligations.map((o) => ({ ...o, paid: paid.get(o.id) ?? 0 })),
    scholarships,
    today,
  )
  const updates = obligations
    .map((o) => ({ o, result: results.get(o.id)! }))
    .filter(
      ({ o, result }) =>
        (o.gross_amount ?? o.amount) !== result.gross ||
        (o.discount_amount ?? 0) !== result.discount ||
        o.amount !== result.amount,
    )

  const CONCURRENCY = 8
  for (let i = 0; i < updates.length; i += CONCURRENCY) {
    await Promise.all(
      updates.slice(i, i + CONCURRENCY).map(async ({ o, result }) => {
        const { error } = await supabase
          .from('spp_obligations')
          .update({
            gross_amount: result.gross,
            discount_amount: result.discount,
            amount: result.amount,
          })
          .eq('id', o.id)
        if (error) throw error
      }),
    )
  }
  return updates.length
}

/** Hitung ulang potongan satu santri, dipanggil saat beasiswa berubah. */
export async function recalculateStudentDiscounts(studentId: string): Promise<number> {
  return applyRecalculation(await fetchObligationsForRecalc({ studentId }))
}

/** Hitung ulang potongan seluruh kewajiban pada satu tahun ajaran. */
export async function recalculateYearDiscounts(academicYearId: string): Promise<number> {
  return applyRecalculation(await fetchObligationsForRecalc({ academicYearId }))
}

// ------------------------------------------------------------
// Pembayaran
// ------------------------------------------------------------
export async function fetchSppPayments(academicYearId?: string): Promise<SppPayment[]> {
  // Diambil bertahap sampai habis. Sebelumnya dibatasi 2.000 baris, dan itu
  // TIDAK cukup: 207 santri × 12 bulan = 2.484 pembayaran per tahun, sehingga
  // daftar dan totalnya terpotong diam-diam. Filter tahun dijalankan di SQL
  // lewat embed `!inner` pada `obligation` (lihat PAYMENT_SELECT_YEAR).
  const PAGE = 1000
  const out: SppPayment[] = []
  for (let from = 0; ; from += PAGE) {
    let query = supabase
      .from('spp_payments')
      .select(academicYearId ? PAYMENT_SELECT_YEAR : PAYMENT_SELECT)
      .order('paid_at', { ascending: false })
      .range(from, from + PAGE - 1)
    if (academicYearId) query = query.eq('obligation.academic_year_id', academicYearId)
    const { data, error } = await query
    if (error) throw error
    const batch = (data ?? []) as unknown as SppPayment[]
    out.push(...batch)
    if (batch.length < PAGE) break
  }
  return out
}

export async function createSppPayment(values: PaymentFormValues, createdBy: string | null): Promise<SppPayment> {
  const { data, error } = await supabase
    .from('spp_payments')
    .insert({
      obligation_id: values.obligation_id,
      amount: values.amount,
      method: values.method,
      paid_at: values.paid_at,
      note: values.note?.trim() || null,
      created_by: createdBy,
    })
    .select(PAYMENT_SELECT)
    .single()
  if (error) throw error
  return data as unknown as SppPayment
}

export async function deleteSppPayment(id: string): Promise<void> {
  // Ledger: hapus fisik hanya dev/admin (RLS is_staff_deleter) — pembatalan salah catat
  const { error } = await supabase.from('spp_payments').delete().eq('id', id)
  if (error) throw error
}
