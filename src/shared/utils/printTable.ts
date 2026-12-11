export interface PrintColumn {
  label: string
  align?: 'left' | 'right'
}

function esc(value: string | number): string {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

/**
 * Cetak tabel ringkas ke jendela baru. Dipakai tab operasional yang belum
 * punya laporan cetak sendiri (Pengadaan, Perawatan, Reservasi, Jadwal Ujian).
 */
export function printTable(
  title: string,
  subtitle: string,
  columns: PrintColumn[],
  rows: (string | number)[][],
): void {
  const head = columns
    .map((column) => `<th class="${column.align === 'right' ? 'right' : ''}">${esc(column.label)}</th>`)
    .join('')
  const body = rows
    .map(
      (row) =>
        `<tr>${row
          .map(
            (cell, index) =>
              `<td class="${columns[index]?.align === 'right' ? 'right' : ''}">${esc(cell)}</td>`,
          )
          .join('')}</tr>`,
    )
    .join('')

  const html = `<!doctype html>
<html lang="id">
<head>
<meta charset="utf-8">
<title>${esc(title)}</title>
<style>
  * { box-sizing: border-box; }
  body { margin: 0; padding: 28px; font: 12.5px/1.5 -apple-system, "Segoe UI", Roboto, sans-serif; color: #111827; }
  h1 { font-size: 17px; margin: 0 0 4px; }
  p { margin: 0 0 18px; color: #6b7280; font-size: 12px; }
  table { width: 100%; border-collapse: collapse; }
  th, td { text-align: left; padding: 7px 8px; border-bottom: 1px solid #e5e7eb; vertical-align: top; }
  th { font-size: 11.5px; text-transform: uppercase; letter-spacing: .04em; color: #4b5563; background: #f9fafb; }
  tbody tr:nth-child(even) { background: #fcfcfd; }
  .right { text-align: right; font-variant-numeric: tabular-nums; }
  @media print { body { padding: 0; } thead { display: table-header-group; } tr { break-inside: avoid; } }
</style>
</head>
<body>
<h1>${esc(title)}</h1>
<p>${esc(subtitle)} · dicetak ${esc(new Date().toLocaleString('id-ID'))}</p>
<table>
<thead><tr>${head}</tr></thead>
<tbody>${body}</tbody>
</table>
</body>
</html>`

  const win = window.open('', '_blank', 'width=980,height=720')
  if (!win) throw new Error('Popup diblokir browser — izinkan popup untuk mencetak')
  win.document.write(html)
  win.document.close()
  win.focus()
  window.setTimeout(() => win.print(), 250)
}
