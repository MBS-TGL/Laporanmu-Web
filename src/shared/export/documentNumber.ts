import { supabase } from '../../lib/supabase'
import { localDateOnly } from '../utils/dateOnly'
import { reportCode, reportDocumentNumber } from './download'

export interface ExportNumberResult {
  number: string
  seq: number
  period_key: string
  code: string
}

/**
 * Minta nomor dokumen resmi berikutnya dari penghitung DB (`next_export_number`):
 * urutan per entity + kode laporan + tahun, atomik. Bila RPC gagal (mis. migrasi
 * belum diterapkan), jatuh ke nomor berbasis waktu agar ekspor tetap berjalan.
 */
export async function issueReportDocumentNumber(title: string, date = new Date()): Promise<string> {
  const { data, error } = await supabase.rpc('next_export_number', {
    p_code: reportCode(title),
    p_date: localDateOnly(date),
  })
  if (!error) {
    const result = data as Partial<ExportNumberResult> | null
    if (result?.number) return result.number
  }
  return reportDocumentNumber(title, date)
}
