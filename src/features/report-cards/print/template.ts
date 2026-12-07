import type { IdentityOverride } from './labelMeta'
import type { ReportLabels } from './labels'
import type { LogoConfigOverride } from './logo'
import type { V1ReportType } from './predicates'

export interface TypeLabelOverride {
  labels?: Partial<ReportLabels>
  identity?: IdentityOverride
  logo?: LogoConfigOverride
}

export type ReportBlockId =
  | 'kop'
  | 'title'
  | 'studentInfo'
  | 'scores'
  | 'summary'
  | 'support'
  | 'halaqah'
  | 'signature'
  | 'footer'

/** Zona menentukan container: badan rapor di-scroll mengikuti isi, footer menempel di bawah kertas. */
export type ReportBlockZone = 'body' | 'footer'

export interface BlockConfig {
  id: ReportBlockId
  visible: boolean
  /** Jarak atas ekstra dalam px (0 = ikut default). Hanya penataan, bukan posisi bebas. */
  marginTop?: number
}

export interface ReportTemplate {
  /** Template dasar / legacy yang berlaku untuk semua tipe. */
  blocks: BlockConfig[]
  /** Override per tipe rapor. Jika tipe tidak ada di sini, gunakan blocks di atas. */
  byType?: Partial<Record<V1ReportType, BlockConfig[]>>
  /** Override teks/label per tipe; field yang kosong mewarisi report_labels global. */
  labelByType?: Partial<Record<V1ReportType, TypeLabelOverride>>
  /** Logo kop rapor (unit/kiri dan pondok/kanan), global. */
  logo?: LogoConfigOverride
}

export interface ReportBlockMeta {
  id: ReportBlockId
  zone: ReportBlockZone
  label: string
}

export const REPORT_BLOCK_META: ReportBlockMeta[] = [
  { id: 'kop', zone: 'body', label: 'Kop sekolah' },
  { id: 'title', zone: 'body', label: 'Judul rapor' },
  { id: 'studentInfo', zone: 'body', label: 'Info santri' },
  { id: 'scores', zone: 'body', label: 'Tabel nilai' },
  { id: 'summary', zone: 'body', label: 'Skala & jumlah' },
  { id: 'support', zone: 'body', label: 'Data pendukung' },
  { id: 'halaqah', zone: 'body', label: 'Tabel penilaian halaqah' },
  { id: 'signature', zone: 'footer', label: 'Tanda tangan' },
  { id: 'footer', zone: 'footer', label: 'Info verifikasi' },
]

const BLOCK_IDS = REPORT_BLOCK_META.map((meta) => meta.id)

export const DEFAULT_BLOCK_ORDER: ReportBlockId[] = BLOCK_IDS

export const MAX_BLOCK_MARGIN = 48

/** Menentukan apakah suatu blok relevan untuk tipe rapor tertentu. */
export function isBlockApplicable(id: ReportBlockId, reportType: V1ReportType): boolean {
  const isLisan = reportType === 'pondok_lisan'
  const isSemesterExam = isLisan || reportType === 'pondok_mapel'

  if (id === 'halaqah') {
    // Penilaian halaqah bersifat PER SEMESTER, jadi hanya masuk rapor ujian
    // lisan. Rapor bulanan dulu ikut menampilkannya, akibatnya tabel semester
    // yang sama tercetak ulang di setiap rapor bulan dengan angka yang tidak
    // berubah — terlihat seperti nilai bulan itu padahal bukan.
    return isLisan
  }
  if (id === 'support') {
    // Data pendukung (fisik, ketertiban, absensi) muncul di bulanan & umum,
    // tetapi tidak di ujian lisan/mapel (showBlocks = ... && !isSemesterExam).
    return reportType === 'bulanan' || reportType === 'umum'
  }
  if (id === 'summary') {
    // Skala nilai lisan atau total ujian tulis
    return isSemesterExam
  }
  return true
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function readBlock(raw: unknown): BlockConfig | null {
  if (!isRecord(raw)) return null
  const id = raw.id
  if (typeof id !== 'string' || !BLOCK_IDS.includes(id as ReportBlockId)) return null
  const marginTop =
    typeof raw.marginTop === 'number' && Number.isFinite(raw.marginTop) && raw.marginTop > 0
      ? Math.min(Math.round(raw.marginTop), MAX_BLOCK_MARGIN)
      : undefined
  return {
    id: id as ReportBlockId,
    visible: typeof raw.visible === 'boolean' ? raw.visible : true,
    marginTop,
  }
}

/**
 * Gabungkan template tersimpan dengan default: urutan mengikuti penyimpanan,
 * blok yang belum pernah disimpan di-append sesuai urutan default, dan id lama
 * yang tidak dikenal dibuang. Aman terhadap jsonb kotor/null.
 */
export function resolveTemplate(saved: unknown, reportType?: V1ReportType): {
  body: BlockConfig[]
  footer: BlockConfig[]
} {
  const root = isRecord(saved) ? saved : {}
  const byType = isRecord(root.byType) ? root.byType : {}
  
  let rawBlocks: unknown[] = []
  if (reportType && Array.isArray(byType[reportType])) {
    rawBlocks = byType[reportType] as unknown[]
  } else if (Array.isArray(root.blocks)) {
    rawBlocks = root.blocks
  }

  const ordered: BlockConfig[] = []
  const seen = new Set<ReportBlockId>()
  for (const raw of rawBlocks) {
    const block = readBlock(raw)
    if (!block || seen.has(block.id)) continue
    seen.add(block.id)
    ordered.push(block)
  }
  for (const id of DEFAULT_BLOCK_ORDER) {
    if (seen.has(id)) continue
    seen.add(id)
    // Blok baru otomatis tampil jika relevan untuk tipenya.
    //
    // Blok halaqah dulu dipaksa tersembunyi agar rapor lama "tidak berubah
    // diam-diam". Alasan itu tidak berlaku lagi: `HalaqahBlock` mengembalikan
    // `null` saat santri belum punya penilaian, sehingga menyalakannya tidak
    // mengubah satu huruf pun pada rapor tanpa data halaqah. Menyembunyikannya
    // justru membuat guru mengira penilaian yang sudah diisi tidak tercetak.
    const visible = reportType ? isBlockApplicable(id, reportType) : true
    ordered.push({ id, visible })
  }
  const inZone = (zone: ReportBlockZone) =>
    ordered.filter((block) => REPORT_BLOCK_META.find((meta) => meta.id === block.id)!.zone === zone)
  return { body: inZone('body'), footer: inZone('footer') }
}
