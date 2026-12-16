import {
  buildChartLevels,
  hasChartNodes,
  type ChartLevels,
  type ChartNode,
} from './orgChart'
import {
  buildChartConnectors,
  type ChartCardBox,
  type ChartLevelKey,
} from './orgChartConnectors'
import type { PositionAssignment, StaffPosition } from './types'

const CHART_WIDTH = 1000
const GRID_WIDTH = 960
const COLUMNS = 5
const COL_GAP = 10
const CARD_HEIGHT = 76
const ROOT_COLUMNS = 3
const ROOT_CARD_WIDTH = 320
const ROOT_HEIGHT = 92
const ROOT_GAP = 24
const ROW_GAP = 42
const SECTION_GAP = 64
const MAX_PRINT_CHART_HEIGHT = 640

interface PrintCard {
  node: ChartNode
  level: ChartLevelKey
  box: ChartCardBox
}

function esc(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function num(value: number): string {
  return String(Math.round(value * 100) / 100)
}

function chunk<T>(items: readonly T[], size: number): T[][] {
  const rows: T[][] = []
  for (let index = 0; index < items.length; index += size) {
    rows.push(items.slice(index, index + size))
  }
  return rows
}

function layoutCards(levels: ChartLevels): { cards: PrintCard[]; height: number } {
  const allGroups: { level: ChartLevelKey; nodes: ChartNode[] }[] = [
    { level: 'top', nodes: levels.top },
    { level: 'leadership', nodes: levels.leadership },
    { level: 'staff', nodes: levels.staff },
  ]
  const groups = allGroups.filter((group) => group.nodes.length > 0)

  const cards: PrintCard[] = []
  let y = 0

  groups.forEach((group, groupIndex) => {
    const isRoot = group.level === 'top'
    const columns = isRoot ? ROOT_COLUMNS : COLUMNS
    const rows = chunk(group.nodes, columns)
    const baseWidth = isRoot
      ? ROOT_CARD_WIDTH
      : (GRID_WIDTH - (COLUMNS - 1) * COL_GAP) / COLUMNS
    const gapX = isRoot ? ROOT_GAP : COL_GAP
    const height = isRoot ? ROOT_HEIGHT : CARD_HEIGHT

    rows.forEach((row, rowIndex) => {
      let cardWidth = baseWidth
      if (row.length * cardWidth + Math.max(0, row.length - 1) * gapX > GRID_WIDTH) {
        cardWidth = (GRID_WIDTH - (row.length - 1) * gapX) / row.length
      }
      const total = row.length * cardWidth + Math.max(0, row.length - 1) * gapX
      const startX = (CHART_WIDTH - total) / 2
      row.forEach((node, colIndex) => {
        const left = startX + colIndex * (cardWidth + gapX)
        cards.push({
          node,
          level: group.level,
          box: {
            id: node.position.id,
            level: group.level,
            left,
            top: y,
            right: left + cardWidth,
            bottom: y + height,
          },
        })
      })
      y += height
      if (rowIndex < rows.length - 1) y += ROW_GAP
    })
    if (groupIndex < groups.length - 1) y += SECTION_GAP
  })

  return { cards, height: y }
}

function cardHtml({ node, box }: PrintCard): string {
  const name = node.holderName
    ? `<div class="name">${esc(node.holderName)}</div>`
    : `<div class="empty">${esc(node.fallbackText ?? 'Belum ditetapkan')}</div>`
  const trail = node.top ? `<div class="trail">${esc(node.trail)}</div>` : ''
  return `<div class="card${node.top ? ' top' : ''}" style="left:${num(box.left)}px;top:${num(box.top)}px;width:${num(
    box.right - box.left,
  )}px;height:${num(box.bottom - box.top)}px" title="${esc(node.position.label)}">
  <div class="title">${esc(node.position.label)}</div>
  ${name}
  ${trail}
</div>`
}

export function buildOrgChartHtml(args: {
  positions: readonly StaffPosition[]
  assignments: readonly PositionAssignment[]
  periodLabel?: string
}): string {
  const levels = buildChartLevels(args.positions, args.assignments)
  const subtitle = args.periodLabel
    ? `Tahun ajaran ${args.periodLabel}`
    : 'Struktur organisasi'
  let chart = `<div class="chart-empty">Belum ada jabatan untuk ditampilkan pada bagan.</div>`

  if (hasChartNodes(levels)) {
    const layout = layoutCards(levels)
    const segments = buildChartConnectors(
      layout.cards.map((card) => card.box),
      CHART_WIDTH,
    )
    const lines = segments
      .map(
        (segment) =>
          `<line x1="${num(segment.x1)}" y1="${num(segment.y1)}" x2="${num(segment.x2)}" y2="${num(segment.y2)}"/>`,
      )
      .join('')
    const height = layout.height
    const scale = height > MAX_PRINT_CHART_HEIGHT ? MAX_PRINT_CHART_HEIGHT / height : 1
    const scaledHeight = height * scale
    const scaleStyle =
      scale < 1
        ? `transform:scale(${scale.toFixed(4)});transform-origin:top left;`
        : ''
    chart = `<div class="chart-frame" style="height:${num(scaledHeight)}px">
  <div class="chart" style="width:${CHART_WIDTH}px;height:${num(height)}px;${scaleStyle}">
  <svg class="lines" width="${CHART_WIDTH}" height="${num(height)}" viewBox="0 0 ${CHART_WIDTH} ${num(
    height,
  )}" aria-hidden="true">${lines}</svg>
  ${layout.cards.map(cardHtml).join('\n  ')}
  </div>
</div>`
  }

  return `<!doctype html>
<html lang="id">
<head>
<meta charset="utf-8">
<title>Bagan Struktur Organisasi</title>
<style>
  * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  @page { size: A4 landscape; margin: 10mm; }
  html, body { margin: 0; padding: 0; }
  body { background: #ffffff; color: #0f172a; font: 12px/1.4 "Segoe UI", Arial, sans-serif; padding: 20px; }
  .page { width: ${CHART_WIDTH}px; margin: 0 auto; }
  .head { display: flex; align-items: flex-end; justify-content: space-between; gap: 16px; border-bottom: 1px solid #e2e8f0; padding-bottom: 10px; margin-bottom: 16px; }
  h1 { margin: 0; font-size: 18px; line-height: 1.25; letter-spacing: -0.01em; }
  .head p { margin: 3px 0 0; color: #475569; font-size: 11.5px; }
  .chart-frame { position: relative; width: ${CHART_WIDTH}px; margin: 0 auto; }
  .chart { position: relative; page-break-inside: avoid; break-inside: avoid; }
  .lines { position: absolute; inset: 0; overflow: visible; pointer-events: none; }
  .lines line { stroke: #94a3b8; stroke-width: 1; }
  .card { position: absolute; display: flex; flex-direction: column; justify-content: center; gap: 2px; min-width: 0; padding: 7px 10px; overflow: hidden; border: 1px solid #cbd5e1; border-radius: 8px; background: #ffffff; }
  .card.top { border: 1.5px solid #4f46e5; padding: 9px 12px; }
  .title { display: -webkit-box; overflow: hidden; color: #0f172a; font-size: 11.5px; font-weight: 600; line-height: 1.25; -webkit-box-orient: vertical; -webkit-line-clamp: 2; }
  .card.top .title { font-size: 12px; }
  .name { display: -webkit-box; overflow: hidden; color: #4f46e5; font-size: 11px; font-weight: 500; line-height: 1.25; -webkit-box-orient: vertical; -webkit-line-clamp: 2; }
  .card.top .name { font-size: 11.5px; }
  .empty { display: -webkit-box; overflow: hidden; color: #64748b; font-size: 10.5px; line-height: 1.25; -webkit-box-orient: vertical; -webkit-line-clamp: 2; }
  .trail { overflow: hidden; color: #4f46e5; font-size: 10px; line-height: 1.25; text-overflow: ellipsis; white-space: nowrap; }
  .chart-empty { padding: 28px 0; color: #64748b; font-size: 12px; text-align: center; }
  @media print {
    body { padding: 0; }
    .page { width: ${CHART_WIDTH}px; }
  }
</style>
</head>
<body>
<div class="page">
  <div class="head">
    <div>
      <h1>Bagan Struktur Organisasi</h1>
      <p>${esc(subtitle)}</p>
    </div>
  </div>
  ${chart}
</div>
</body>
</html>`
}

export function printOrgChart(args: {
  positions: readonly StaffPosition[]
  assignments: readonly PositionAssignment[]
  periodLabel?: string
}): void {
  const html = buildOrgChartHtml(args)
  const win = window.open('', '_blank', 'width=1100,height=760')
  if (!win) throw new Error('Popup diblokir browser. Izinkan popup untuk mencetak bagan.')
  win.document.write(html)
  win.document.close()
  win.focus()
  window.setTimeout(() => win.print(), 250)
}
