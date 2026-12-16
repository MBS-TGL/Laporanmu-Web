export type ChartLevelKey = 'top' | 'leadership' | 'staff'

export interface ChartCardBox {
  id: string
  level: ChartLevelKey
  left: number
  top: number
  right: number
  bottom: number
}

export interface ConnectorSegment {
  key: string
  x1: number
  y1: number
  x2: number
  y2: number
}

const LEVEL_ORDER: ChartLevelKey[] = ['top', 'leadership', 'staff']
const STEM = 14
const ROW_TOLERANCE = 8
const GUTTER = 14

function midX(card: ChartCardBox): number {
  return (card.left + card.right) / 2
}

function groupRows(cards: readonly ChartCardBox[]): ChartCardBox[][] {
  const sorted = [...cards].sort((a, b) => a.top - b.top || a.left - b.left)
  const rows: ChartCardBox[][] = []
  for (const card of sorted) {
    const current = rows[rows.length - 1]
    if (current && Math.abs(card.top - current[0].top) <= ROW_TOLERANCE) current.push(card)
    else rows.push([card])
  }
  for (const row of rows) row.sort((a, b) => a.left - b.left)
  return rows
}

function horizontal(
  key: string,
  y: number,
  x1: number,
  x2: number,
): ConnectorSegment | null {
  const left = Math.min(x1, x2)
  const right = Math.max(x1, x2)
  if (right - left < 0.5) return null
  return { key, x1: left, y1: y, x2: right, y2: y }
}

function vertical(
  key: string,
  x: number,
  y1: number,
  y2: number,
): ConnectorSegment | null {
  const top = Math.min(y1, y2)
  const bottom = Math.max(y1, y2)
  if (bottom - top < 0.5) return null
  return { key, x1: x, y1: top, x2: x, y2: bottom }
}

/**
 * Bangun segmen garis hierarki dari posisi kartu yang sudah diukur.
 * Level teratas tidak punya garis masuk; tiap level punya bus di atas kartu
 * dan bus keluar di bawah baris terakhir. Bila level punya beberapa baris
 * (karena layar sempit), baris-barisnya disatukan lewat riser di sisi kiri.
 */
export function buildChartConnectors(
  cards: readonly ChartCardBox[],
  containerWidth: number,
): ConnectorSegment[] {
  if (containerWidth <= 0 || cards.length === 0) return []

  const active = LEVEL_ORDER.map((level) => ({
    level,
    cards: cards.filter((card) => card.level === level),
  })).filter((group) => group.cards.length > 0)
  if (active.length === 0) return []

  const trunkX = containerWidth / 2
  const segments: ConnectorSegment[] = []
  let previousBottomBusY: number | null = null

  active.forEach((group, groupIndex) => {
    const rows = groupRows(group.cards)
    const multiRow = rows.length > 1
    const gutterX = Math.max(2, Math.min(...group.cards.map((card) => card.left)) - GUTTER)

    if (groupIndex > 0) {
      const busYs: number[] = []
      rows.forEach((row, rowIndex) => {
        const centers = row.map(midX)
        const busY = Math.min(...row.map((card) => card.top)) - STEM
        busYs.push(busY)

        let start = Math.min(...centers)
        let end = Math.max(...centers)
        if (multiRow) start = Math.min(start, gutterX)
        if (rowIndex === 0) {
          start = Math.min(start, trunkX)
          end = Math.max(end, trunkX)
        }

        const bus = horizontal(`${group.level}-bus-${rowIndex}`, busY, start, end)
        if (bus) segments.push(bus)
        row.forEach((card) => {
          const stem = vertical(`${card.id}-top-stem`, midX(card), busY, card.top)
          if (stem) segments.push(stem)
        })
      })

      if (multiRow) {
        const riser = vertical(
          `${group.level}-riser`,
          gutterX,
          Math.min(...busYs),
          Math.max(...busYs),
        )
        if (riser) segments.push(riser)
      }
      if (previousBottomBusY !== null) {
        const trunk = vertical(
          `${group.level}-trunk`,
          trunkX,
          previousBottomBusY,
          busYs[0],
        )
        if (trunk) segments.push(trunk)
      }
    }

    if (groupIndex < active.length - 1) {
      const lastRow = rows[rows.length - 1]
      const bottomY = Math.max(...lastRow.map((card) => card.bottom)) + STEM
      const centers = lastRow.map(midX)
      const bus = horizontal(
        `${group.level}-out-bus`,
        bottomY,
        Math.min(...centers, trunkX),
        Math.max(...centers, trunkX),
      )
      if (bus) segments.push(bus)
      lastRow.forEach((card) => {
        const stem = vertical(
          `${card.id}-bottom-stem`,
          midX(card),
          card.bottom,
          bottomY,
        )
        if (stem) segments.push(stem)
      })
      previousBottomBusY = bottomY
    } else {
      previousBottomBusY = null
    }
  })

  return segments
}
