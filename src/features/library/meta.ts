import dayjs from 'dayjs'
import type { Book, BookLoan } from './types'

/** Status turunan peminjaman: kembali, terlambat, atau sedang dipinjam. */
export function loanStatus(loan: BookLoan): 'active' | 'overdue' | 'returned' {
  if (loan.returned_at) return 'returned'
  if (loan.due_date && loan.due_date < dayjs().format('YYYY-MM-DD')) return 'overdue'
  return 'active'
}

export const LOAN_STATUS_META = {
  active: { label: 'Dipinjam', color: 'blue' as const },
  overdue: { label: 'Terlambat', color: 'red' as const },
  returned: { label: 'Kembali', color: 'green' as const },
}

/**
 * Salinan tersedia = total salinan dikurangi pinjaman yang belum kembali.
 * Diterima sebagai peta agar tidak menghitung ulang per baris/kartu.
 */
export function availableOf(book: Book, activeCountByBook: Map<string, number>): number {
  return book.copies - (activeCountByBook.get(book.id) ?? 0)
}

/** Warna angka ketersediaan: habis, sebagian dipinjam, atau semua tersedia. */
export function availabilityColor(
  available: number,
  copies: number,
): { color: string; tone: 'empty' | 'partial' | 'full' } {
  if (available <= 0) return { color: '#f43f5e', tone: 'empty' }
  if (available < copies) return { color: '#f59e0b', tone: 'partial' }
  return { color: '#10b981', tone: 'full' }
}

export function formatRupiah(value: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
  }).format(value)
}
