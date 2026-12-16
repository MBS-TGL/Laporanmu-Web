import { POSITION_GROUP_META } from './types'
import type { PositionGroup, PositionAssignment, StaffPosition } from './types'

export interface ChartNode {
  position: StaffPosition
  lead: PositionAssignment | null
  holderName: string | null
  /** Deskripsi jabatan saat belum ada pemegang; dipakai sebagai pengganti nama. */
  fallbackText: string | null
  /** Jalur koordinasi atau kelompok jabatan, mis. "Jalur Kepesantrenan". */
  trail: string
  signing: boolean
  top: boolean
}

export interface ChartLevels {
  top: ChartNode[]
  leadership: ChartNode[]
  staff: ChartNode[]
}

const TRAIL_BY_KEY: Record<string, string> = {
  pengasuh: 'Jalur Kepesantrenan',
  kepala_sekolah: 'Jalur Pendidikan',
}

function groupLabel(group: PositionGroup): string {
  return POSITION_GROUP_META[group]?.label ?? group
}

export function buildChartLevels(
  positions: readonly StaffPosition[],
  assignments: readonly PositionAssignment[],
): ChartLevels {
  const leadsByPosition = new Map<string, PositionAssignment>()
  for (const row of assignments) {
    const current = leadsByPosition.get(row.position_id)
    if (!current) {
      leadsByPosition.set(row.position_id, row)
      continue
    }
    const currentPrimary = current.is_primary
    if (row.is_primary && !currentPrimary) {
      leadsByPosition.set(row.position_id, row)
    } else if (row.is_primary === currentPrimary) {
      const currentCreated = current.created_at ?? ''
      const rowCreated = row.created_at ?? ''
      if (rowCreated && (!currentCreated || rowCreated < currentCreated)) {
        leadsByPosition.set(row.position_id, row)
      }
    }
  }

  const sorted = [...positions].sort(
    (a, b) => a.sort_order - b.sort_order || a.label.localeCompare(b.label, 'id'),
  )

  const toNode = (position: StaffPosition, top: boolean): ChartNode => {
    const lead = leadsByPosition.get(position.id) ?? null
    const trailBase = TRAIL_BY_KEY[position.key] ?? groupLabel(position.group_key)
    return {
      position,
      lead,
      holderName: lead?.employees?.name?.trim() || null,
      fallbackText: position.description?.trim() || null,
      trail: position.is_signing ? `${trailBase} · Penanda tangan` : trailBase,
      signing: position.is_signing,
      top,
    }
  }

  return {
    top: sorted
      .filter((position) => position.group_key === 'leadership' && position.is_signing)
      .map((position) => toNode(position, true)),
    leadership: sorted
      .filter((position) => position.group_key === 'leadership' && !position.is_signing)
      .map((position) => toNode(position, false)),
    staff: sorted
      .filter((position) => position.group_key !== 'leadership')
      .map((position) => toNode(position, false)),
  }
}

export function hasChartNodes(levels: ChartLevels): boolean {
  return levels.top.length + levels.leadership.length + levels.staff.length > 0
}
