import type {
  DocumentSignerOverride,
  PositionAssignment,
  StaffPosition,
} from './types'

export interface OfficialDocument {
  key: string
  label: string
  context: string
  defaultPositionKey: string
}

export const OFFICIAL_DOCUMENTS: OfficialDocument[] = [
  {
    key: 'rapor',
    label: 'Rapor Semester & Ujian Tulis',
    context: 'Cetak rapor semester dan ujian',
    defaultPositionKey: 'kepala_sekolah',
  },
  {
    key: 'surat-keterangan',
    label: 'Surat Keterangan & Izin Pondok',
    context: 'Persuratan dan izin keluar',
    defaultPositionKey: 'pengasuh',
  },
  {
    key: 'jadwal',
    label: 'Jadwal Pelajaran & Kurikulum',
    context: 'Distribusi jam mengajar',
    defaultPositionKey: 'waka_kurikulum',
  },
  {
    key: 'peringatan',
    label: 'Surat Peringatan & Pembinaan',
    context: 'Poin disiplin dan konseling',
    defaultPositionKey: 'waka_kesiswaan',
  },
  {
    key: 'kartu',
    label: 'Kartu Santri & SKBB',
    context: 'Kartu identitas dan bukti belajar',
    defaultPositionKey: 'kepala_sekolah',
  },
]

export interface SignerRow {
  document: OfficialDocument
  /** Jabatan yang dipakai menandatangani (override atau bawaan). */
  position: StaffPosition | null
  defaultPosition: StaffPosition | null
  /** Pemegang utama jabatan pada tahun ajaran terpilih. */
  holder: PositionAssignment | null
  isOverridden: boolean
  decreeNo: string | null
  signatureUrl: string | null
  hasSpecimen: boolean
  actionLabel: string
}

export interface SignerSummary {
  /** Dokumen resmi yang berhasil dipetakan ke jabatan yang ada. */
  mapped: number
  /** Jabatan penanda tangan berbeda yang sudah punya spesimen TTD. */
  specimens: number
  /** Jabatan penanda tangan berbeda yang belum memiliki Nomor SK. */
  missingDecree: number
}

export function buildSignerRows(
  documents: readonly OfficialDocument[],
  positions: readonly StaffPosition[],
  assignments: readonly PositionAssignment[],
  overrides: readonly DocumentSignerOverride[],
): SignerRow[] {
  const positionById = new Map(positions.map((position) => [position.id, position]))
  const positionByKey = new Map(positions.map((position) => [position.key, position]))
  const overrideByDocument = new Map(overrides.map((row) => [row.document_key, row]))

  const primaryByPosition = new Map<string, PositionAssignment>()
  for (const row of assignments) {
    if (!row.is_primary) continue
    if (!primaryByPosition.has(row.position_id)) primaryByPosition.set(row.position_id, row)
  }

  return documents.map((document) => {
    const override = overrideByDocument.get(document.key)
    const defaultPosition = positionByKey.get(document.defaultPositionKey) ?? null
    const overridePosition = override ? positionById.get(override.position_id) ?? null : null
    const isOverridden = Boolean(overridePosition && overridePosition.id !== defaultPosition?.id)
    const position = overridePosition ?? defaultPosition
    const holder = position ? primaryByPosition.get(position.id) ?? null : null
    const decreeNo = holder?.decree_no?.trim() || null
    const signatureUrl = holder?.signature_url?.trim() || null
    const hasSpecimen = Boolean(signatureUrl)
    const actionLabel = decreeNo && !hasSpecimen ? 'Unggah TTD' : 'Atur TTD / SK'

    return {
      document,
      position,
      defaultPosition,
      holder,
      isOverridden,
      decreeNo,
      signatureUrl,
      hasSpecimen,
      actionLabel,
    }
  })
}

export function signerSummary(rows: readonly SignerRow[]): SignerSummary {
  const mappedPositions = new Set<string>()
  const specimenPositions = new Set<string>()
  const missingDecreePositions = new Set<string>()

  for (const row of rows) {
    if (!row.position) continue
    mappedPositions.add(row.position.id)
    if (row.hasSpecimen) specimenPositions.add(row.position.id)
    if (!row.decreeNo) missingDecreePositions.add(row.position.id)
  }

  return {
    mapped: rows.filter((row) => row.position !== null).length,
    specimens: specimenPositions.size,
    missingDecree: missingDecreePositions.size,
  }
}

export function primaryAssignmentFor(
  assignments: readonly PositionAssignment[],
  positionId: string | null | undefined,
): PositionAssignment | null {
  if (!positionId) return null
  return (
    assignments.find((row) => row.position_id === positionId && row.is_primary) ?? null
  )
}
