import type { CocurricularDim, CocurricularScoreRow } from './api'

export interface RaporCocurricularRow {
  code: string
  name: string
  predicate: string
  description: string
}

/**
 * Baris kokurikuler untuk rapor semester.
 *
 * Nilai semester menang. Bila sebuah dimensi belum punya ringkasan semester
 * (mode per pertemuan), dipakai capaian pertemuan terakhir untuk dimensi itu.
 * Nama dimensi diambil dari master dan diurutkan alfabetis.
 */
export function buildRaporCocurricularRows(
  dims: CocurricularDim[],
  semesterScores: CocurricularScoreRow[],
  meetingScores: CocurricularScoreRow[],
): RaporCocurricularRow[] {
  const dimById = new Map(dims.map((dim) => [dim.id, dim]))
  const semesterByDim = new Map(semesterScores.map((row) => [row.dim_id, row]))

  const latestMeeting = new Map<string, CocurricularScoreRow>()
  for (const row of meetingScores) {
    const previous = latestMeeting.get(row.dim_id)
    if (!previous || (row.meeting_date ?? '') > (previous.meeting_date ?? '')) {
      latestMeeting.set(row.dim_id, row)
    }
  }

  const dimIds = new Set([...semesterByDim.keys(), ...latestMeeting.keys()])

  return [...dimIds]
    .flatMap((dimId) => {
      const dim = dimById.get(dimId)
      const score = semesterByDim.get(dimId) ?? latestMeeting.get(dimId)
      if (!dim || !score) return []
      return [
        {
          code: dim.code,
          name: dim.name,
          predicate: score.predicate,
          description: score.description ?? '',
        },
      ]
    })
    .sort((a, b) => a.name.localeCompare(b.name))
}
