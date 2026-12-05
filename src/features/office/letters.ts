import type { LetterGroup, LetterType } from './types'

export type LetterSpec = {
  type: LetterType
  group: LetterGroup
  label: string
  /** Prefix cadangan bila aturan penomoran belum dibuat. */
  prefix: string
  needsStudent: boolean
  description: string
}

/**
 * Satu daftar tipe surat untuk form, filter, dan badge.
 * Mencerminkan `official_letter_specs()` (migrasi 0094); DB tetap menjadi
 * penjaga terakhir lewat constraint.
 */
export const LETTER_SPECS: LetterSpec[] = [
  {
    type: 'panggilan',
    group: 'bk',
    label: 'Surat Panggilan',
    prefix: 'SP-ORTU',
    needsStudent: true,
    description: 'Memanggil wali santri untuk koordinasi dan pembinaan',
  },
  {
    type: 'peringatan',
    group: 'bk',
    label: 'Surat Peringatan (SP)',
    prefix: 'SP-SANTRI',
    needsStudent: true,
    description: 'Peringatan resmi atas pelanggaran tata tertib',
  },
  {
    type: 'pujian',
    group: 'bk',
    label: 'Surat Pujian / Prestasi',
    prefix: 'PIAGAM',
    needsStudent: true,
    description: 'Apresiasi atas prestasi santri',
  },
  {
    type: 'tugas',
    group: 'kedinasan',
    label: 'Surat Tugas',
    prefix: 'ST',
    needsStudent: false,
    description: 'Penugasan guru atau staf untuk kegiatan tertentu',
  },
  {
    type: 'undangan',
    group: 'kedinasan',
    label: 'Surat Undangan',
    prefix: 'UND',
    needsStudent: false,
    description: 'Mengundang pihak luar atau orang tua ke kegiatan sekolah',
  },
  {
    type: 'keterangan',
    group: 'general',
    label: 'Surat Keterangan',
    prefix: 'SKET',
    needsStudent: false,
    description: 'Keterangan resmi: aktif sekolah, domisili, atau keperluan lain',
  },
  {
    type: 'sertifikat',
    group: 'akademik',
    label: 'Sertifikat',
    prefix: 'SERT',
    needsStudent: false,
    description: 'Sertifikat kegiatan, pelatihan, atau kelulusan',
  },
  {
    type: 'rekomendasi',
    group: 'akademik',
    label: 'Surat Rekomendasi',
    prefix: 'REKOM',
    needsStudent: true,
    description: 'Rekomendasi untuk pendaftaran, beasiswa, atau kelanjutan studi',
  },
  {
    type: 'umum',
    group: 'general',
    label: 'Surat Umum',
    prefix: 'SU',
    needsStudent: false,
    description: 'Surat lain yang tidak masuk jenis di atas',
  },
]

export const LETTER_SPEC_BY_TYPE: Record<LetterType, LetterSpec> = LETTER_SPECS.reduce(
  (acc, spec) => {
    acc[spec.type] = spec
    return acc
  },
  {} as Record<LetterType, LetterSpec>,
)

export const LETTER_GROUP_META: Record<LetterGroup, { label: string; description: string }> = {
  bk: {
    label: 'Bimbingan Konseling',
    description: 'Surat yang lahir dari sesi pembinaan santri',
  },
  kedinasan: {
    label: 'Kedinasan',
    description: 'Penugasan dan undangan resmi lembaga',
  },
  akademik: {
    label: 'Akademik',
    description: 'Sertifikat dan dokumen capaian belajar',
  },
  general: {
    label: 'Umum',
    description: 'Keterangan dan surat lain',
  },
}

export const LETTER_GROUP_ORDER: LetterGroup[] = ['bk', 'kedinasan', 'akademik', 'general']

export function specFor(type: LetterType): LetterSpec {
  return LETTER_SPEC_BY_TYPE[type] ?? LETTER_SPEC_BY_TYPE.umum
}
