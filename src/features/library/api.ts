import { supabase } from '../../lib/supabase'
import { localDateOnly } from '../../shared/utils/dateOnly'
import { computeFine, type Book, type BookFormValues, type BookLoan, type ItemCondition, type LoanFormValues } from './types'

const LOAN_SELECT =
  '*, students(id, name, registration_code, classes!students_class_id_fkey(name)), books(id, title, code)'

// ------------------------------------------------------------
// Buku
// ------------------------------------------------------------

export async function fetchBooks(): Promise<Book[]> {
  const { data, error } = await supabase
    .from('books')
    .select('*')
    .is('deleted_at', null)
    .order('title')
    .limit(1000)
  if (error) throw error
  return (data ?? []) as Book[]
}

export async function createBook(values: BookFormValues): Promise<Book> {
  const { data, error } = await supabase
    .from('books')
    .insert({
      title: values.title.trim(),
      code: values.code?.trim() || null,
      author: values.author?.trim() || null,
      publisher: values.publisher?.trim() || null,
      year: values.year ?? null,
      category: values.category?.trim() || null,
      copies: values.copies ?? 1,
      shelf: values.shelf?.trim() || null,
      description: values.description?.trim() || null,
    })
    .select('*')
    .single()
  if (error) throw error
  return data as Book
}

export async function updateBook(id: string, values: BookFormValues): Promise<Book> {
  const { data, error } = await supabase
    .from('books')
    .update({
      title: values.title.trim(),
      code: values.code?.trim() || null,
      author: values.author?.trim() || null,
      publisher: values.publisher?.trim() || null,
      year: values.year ?? null,
      category: values.category?.trim() || null,
      copies: values.copies ?? 1,
      shelf: values.shelf?.trim() || null,
      description: values.description?.trim() || null,
    })
    .eq('id', id)
    .select('*')
    .single()
  if (error) throw error
  return data as Book
}

export async function softDeleteBook(id: string): Promise<void> {
  const { error } = await supabase
    .from('books')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', id)
  if (error) throw error
}

export async function bookCodeExists(code: string, excludeId?: string): Promise<boolean> {
  let query = supabase
    .from('books')
    .select('id', { count: 'exact', head: true })
    .eq('code', code)
    .is('deleted_at', null)
  if (excludeId) query = query.neq('id', excludeId)
  const { count, error } = await query
  if (error) throw error
  return (count ?? 0) > 0
}

// ------------------------------------------------------------
// Peminjaman
// ------------------------------------------------------------

export async function fetchLoans(academicYearId?: string): Promise<BookLoan[]> {
  // Diambil bertahap sampai habis. Batas 1.000 baris TIDAK cukup untuk satu
  // tahun ajaran: satu santri bisa meminjam beberapa kali, dan daftar inilah
  // yang dipakai menandai keterlambatan serta menghitung denda — baris yang
  // terpotong berarti denda yang terlewat.
  const PAGE = 1000
  const out: BookLoan[] = []
  for (let from = 0; ; from += PAGE) {
    let query = supabase
      .from('book_loans')
      .select(LOAN_SELECT)
      .order('borrowed_at', { ascending: false })
      .range(from, from + PAGE - 1)
    if (academicYearId) query = query.eq('academic_year_id', academicYearId)
    const { data, error } = await query
    if (error) throw error
    const batch = (data ?? []) as unknown as BookLoan[]
    out.push(...batch)
    if (batch.length < PAGE) break
  }
  return out
}

export async function createLoan(values: LoanFormValues): Promise<BookLoan> {
  const { data, error } = await supabase
    .from('book_loans')
    .insert({
      book_id: values.book_id,
      student_id: values.student_id,
      borrowed_at: values.borrowed_at,
      due_date: values.due_date || null,
      notes: values.notes?.trim() || null,
    })
    .select(LOAN_SELECT)
    .single()
  if (error) throw error
  return data as unknown as BookLoan
}

export async function returnLoan(
  id: string,
  options?: { condition?: ItemCondition | null; dueDate?: string | null },
): Promise<void> {
  // Tanggal LOKAL: `toISOString()` bergeser sehari untuk pengembalian pagi
  // (00:00–06:59 WIB), dan denda dihitung dari tanggal itu.
  const returnedAt = localDateOnly()
  const fine = options?.dueDate ? computeFine(options.dueDate, returnedAt) : 0
  const { error } = await supabase
    .from('book_loans')
    .update({
      returned_at: returnedAt,
      condition_on_return: options?.condition ?? null,
      fine_amount: fine,
    })
    .eq('id', id)
  if (error) throw error
}

export async function payLibraryFine(
  loanId: string,
  method: 'savings' | 'cash',
): Promise<{ amount: number; savings_balance: number | null }> {
  const { data, error } = await supabase.rpc('pay_library_fine', {
    p_loan_id: loanId,
    p_method: method,
  })
  if (error) throw error
  return data as { amount: number; savings_balance: number | null }
}

export async function deleteLoan(id: string): Promise<void> {
  const { error } = await supabase.from('book_loans').delete().eq('id', id)
  if (error) throw error
}
