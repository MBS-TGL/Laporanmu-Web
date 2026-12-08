import type { CbtQuestion } from './types'

/**
 * Ringkasan kunci jawaban per tipe soal.
 * Dipakai tabel Bank Soal dan kartu ponselnya, jadi tinggal di satu modul:
 * kalau disalin, ringkasan kunci bisa berbeda antara dua tampilan.
 */
export function answerKeyLabel(question: CbtQuestion): string {
  if (question.type === 'pg_multi' && Array.isArray(question.answer)) {
    return (question.answer as string[]).sort().join('')
  }
  if (question.type === 'true_false') return question.answer === 'B' ? 'Benar' : 'Salah'
  if (question.type === 'matching') {
    return `${Object.keys(question.pairs?.correct ?? {}).length} pasang`
  }
  if (question.type === 'essay') return 'Manual'
  return question.answer_key
}
