import dayjs from 'dayjs'
import type { PayrollItem, PayrollRun } from './types'

const rupiah = (value: number) =>
  new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(value)

function esc(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

const net = (row: PayrollItem) =>
  Number(row.base_amount ?? 0) + Number(row.allowances ?? 0) - Number(row.deductions ?? 0)

function periodLabel(run: PayrollRun): string {
  return run.period_end
    ? `${dayjs(run.period_start).format('D MMMM YYYY')} – ${dayjs(run.period_end).format('D MMMM YYYY')}`
    : dayjs(run.period_start).format('MMMM YYYY')
}

function slipHtml(row: PayrollItem, run: PayrollRun): string {
  return `
  <section class="slip">
    <header>
      <div>
        <h1>SLIP GAJI</h1>
        <p>${esc(periodLabel(run))}</p>
      </div>
      <div class="muted">${esc(row.employee?.name ?? '—')}</div>
    </header>
    <table>
      <tbody>
        <tr><td>Gaji pokok</td><td class="num">${rupiah(Number(row.base_amount ?? 0))}</td></tr>
        <tr><td>Tunjangan</td><td class="num">${rupiah(Number(row.allowances ?? 0))}</td></tr>
        <tr><td>Potongan</td><td class="num">(${rupiah(Number(row.deductions ?? 0))})</td></tr>
        <tr class="total"><td>Diterima</td><td class="num">${rupiah(net(row))}</td></tr>
      </tbody>
    </table>
    ${row.note ? `<p class="note">Catatan: ${esc(row.note)}</p>` : ''}
    <div class="sign">
      <div><span>Bendahara</span><b>&nbsp;</b></div>
      <div><span>Penerima</span><b>&nbsp;</b></div>
    </div>
  </section>`
}

/**
 * Cetak slip gaji. Satu halaman per pegawai; `items` biasanya isi satu periode.
 * Popup diblokir browser akan melempar error supaya UI bisa memberi pesan.
 */
export function printPayslips(items: PayrollItem[], run: PayrollRun): void {
  if (items.length === 0) throw new Error('Belum ada komponen gaji untuk dicetak')

  const html = `<!doctype html>
<html lang="id">
<head>
<meta charset="utf-8">
<title>Slip Gaji ${esc(periodLabel(run))}</title>
<style>
  * { box-sizing: border-box; }
  body { margin: 0; padding: 24px; font: 13px/1.5 -apple-system, "Segoe UI", Roboto, sans-serif; color: #111827; }
  .slip { max-width: 640px; margin: 0 auto 32px; border: 1px solid #e5e7eb; border-radius: 12px; padding: 24px; }
  .slip + .slip { page-break-before: always; }
  header { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; margin-bottom: 16px; }
  h1 { font-size: 16px; letter-spacing: .08em; margin: 0 0 4px; }
  header p { margin: 0; color: #6b7280; font-size: 12px; }
  .muted { color: #374151; font-weight: 600; text-align: right; }
  table { width: 100%; border-collapse: collapse; }
  td { padding: 8px 0; border-bottom: 1px solid #f3f4f6; }
  .num { text-align: right; font-variant-numeric: tabular-nums; }
  tr.total td { border-bottom: 0; border-top: 2px solid #111827; font-weight: 700; padding-top: 12px; }
  .note { margin: 12px 0 0; font-size: 12px; color: #4b5563; }
  .sign { display: flex; justify-content: space-between; gap: 32px; margin-top: 40px; }
  .sign div { flex: 1; text-align: center; font-size: 12px; color: #4b5563; }
  .sign b { display: block; margin-top: 48px; border-top: 1px solid #9ca3af; }
  @media print { body { padding: 0; } .slip { border: 0; border-radius: 0; margin-bottom: 0; } }
</style>
</head>
<body>
${items.map((row) => slipHtml(row, run)).join('')}
</body>
</html>`

  const win = window.open('', '_blank', 'width=820,height=900')
  if (!win) throw new Error('Popup diblokir browser — izinkan popup untuk mencetak')
  win.document.write(html)
  win.document.close()
  win.focus()
  window.setTimeout(() => win.print(), 250)
}
