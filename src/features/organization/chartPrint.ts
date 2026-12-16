import { buildChartLevels, type ChartLevels } from './orgChart'
import type { PositionAssignment, StaffPosition } from './types'

function esc(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function cardHtml(node: ChartLevels['top'][number]): string {
  const name = node.holderName
    ? `<div class="name">${esc(node.holderName)}</div>`
    : `<div class="empty">${esc(node.fallbackText ?? 'Belum ditetapkan')}</div>`
  const trail = node.top ? `<div class="trail">${esc(node.trail)}</div>` : ''
  return `<div class="card${node.top ? ' top' : ''}">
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
  const section = (nodes: ChartLevels['top']) =>
    nodes.length === 0 ? '' : `<div class="row">${nodes.map(cardHtml).join('')}</div>`
  const subtitle = args.periodLabel ? `Tahun ajaran ${args.periodLabel}` : 'Struktur organisasi'

  return `<!doctype html>
<html lang="id">
<head>
<meta charset="utf-8">
<title>Bagan Struktur Organisasi</title>
<style>
  * { box-sizing: border-box; }
  @page { size: A4 landscape; margin: 12mm; }
  body { margin: 0; padding: 24px; font: 12px/1.45 -apple-system, "Segoe UI", Roboto, sans-serif; color: #0f172a; }
  h1 { font-size: 17px; margin: 0 0 4px; }
  p { margin: 0 0 18px; color: #475569; font-size: 11.5px; }
  .row { display: flex; flex-wrap: wrap; gap: 10px; margin-bottom: 14px; }
  .row.top { justify-content: center; padding-bottom: 14px; border-bottom: 1px solid #cbd5e1; }
  .card { flex: 1 1 190px; min-width: 0; padding: 10px 12px; border: 1px solid #cbd5e1; border-radius: 10px; break-inside: avoid; }
  .row.top .card { flex-basis: 260px; max-width: 360px; border-color: #4f46e5; }
  .title { font-weight: 600; font-size: 12px; }
  .name { color: #4f46e5; font-weight: 500; margin-top: 2px; }
  .empty { color: #64748b; margin-top: 2px; }
  .trail { color: #4f46e5; font-size: 10px; margin-top: 2px; }
  @media print { body { padding: 0; } }
</style>
</head>
<body>
<h1>Bagan Struktur Organisasi</h1>
<p>${esc(subtitle)}</p>
${section(levels.top)}
${section(levels.leadership)}
${section(levels.staff)}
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
