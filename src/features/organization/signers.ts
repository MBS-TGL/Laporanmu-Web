import type { Signer } from './types'

/**
 * Petakan hasil resolve_signer ke kolom identitas rapor.
 *
 * Aturan yang sengaja dipilih: field tanpa pemegang TIDAK ditulis.
 * Mengosongkan `headmaster_title_ar` karena jabatan Arabnya kosong akan
 * menghapus teks yang sudah disesuaikan sekolah, dan itu bukan tugas tombol
 * "Ambil dari struktur". Yang tidak ditetapkan dibiarkan apa adanya.
 */
export function signerFields(signer: Signer): Record<string, string> {
  if (!signer.found) return {}

  const fields: Record<string, string> = {
    headmaster_name_id: signer.name,
    headmaster_title_id: signer.title_id,
  }
  if (signer.title_ar) fields.headmaster_title_ar = signer.title_ar
  return fields
}

/** Field untuk pengasuh; nama Arabnya tidak ada di teachers, jadi hanya nama ID. */
export function pengasuhFields(signer: Signer): Record<string, string> {
  return signer.found ? { pengasuh_name_id: signer.name } : {}
}
