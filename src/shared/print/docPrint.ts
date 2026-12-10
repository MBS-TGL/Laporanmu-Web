import type { SchoolSettings } from '../../features/report-cards/types'

/** Huruf yang dipakai dokumen cetak Laporanmu (sama dengan rapor). */
const SERIF = '"Times New Roman", Times, serif'
const SANS = '"Plus Jakarta Sans", -apple-system, Segoe UI, Roboto, sans-serif'

export const DOC_PAGE = {
  a4: { width: '210mm', height: '297mm', margin: '12mm 14mm' },
  f4: { width: '215mm', height: '330mm', margin: '12mm 14mm' },
} as const

export type DocPageSize = keyof typeof DOC_PAGE

export interface DocIdentity {
  name: string
  address: string | null
  logoUrl: string | null
}

/** Identitas kop dari `school_settings`; fallback jujur, bukan nama sekolah karangan. */
export function docIdentity(school: SchoolSettings | undefined): DocIdentity {
  return {
    name: school?.school_name ?? 'LEMBAGA',
    address: school?.school_address ?? null,
    logoUrl: school?.logo_url ?? null,
  }
}

/**
 * Kop dokumen. Tanpa logo inventif: hanya logo yang benar-benar diunggah
 * sekolah (R-23). Bila belum ada, kop tetap terbaca sebagai teks.
 */
export function docHeader(identity: DocIdentity, title: string, subtitle?: string): string {
  // `logoUrl` berasal dari school_settings (teks bebas). Tanpa escape, satu
  // karakter kutip di dalamnya menutup atribut `src` dan sisa teksnya menjadi
  // atribut baru pada dokumen cetak. escapeHtml menangani & < > dan kutip ganda.
  const logo = identity.logoUrl
    ? `<img src="${escapeHtml(identity.logoUrl)}" alt="" width="52" height="52" style="object-fit:contain" />`
    : ''

  return `
    <div style="display:flex;align-items:center;justify-content:center;gap:14px;border-bottom:3px double #000;padding-bottom:8px;margin-bottom:10px;">
      ${logo}
      <div style="text-align:center;">
        <div style="font-family:${SANS};font-size:15px;font-weight:800;text-transform:uppercase;line-height:1.25;">
          ${escapeHtml(identity.name)}
        </div>
        ${identity.address ? `<div style="font-size:9.5px;line-height:1.3;">${escapeHtml(identity.address)}</div>` : ''}
      </div>
    </div>
    <div style="text-align:center;margin-bottom:10px;">
      <div style="font-family:${SANS};font-size:13px;font-weight:800;text-transform:uppercase;letter-spacing:0.04em;">
        ${escapeHtml(title)}
      </div>
      ${subtitle ? `<div style="font-size:10.5px;">${escapeHtml(subtitle)}</div>` : ''}
    </div>
  `
}

/** Kolom tanda tangan dua pihak; dipakai daftar hadir dan kartu. */
export function docSignatureRow(labels: [string, string]): string {
  return `
    <div style="display:flex;justify-content:space-between;gap:60px;margin-top:18px;font-size:10.5px;text-align:center;">
      ${labels
        .map(
          (label) => `
        <div style="flex:1;">
          <div>${escapeHtml(label)}</div>
          <div style="height:46px;"></div>
          <div style="border-top:1px solid #000;padding-top:3px;">&nbsp;</div>
        </div>
      `,
        )
        .join('')}
    </div>
  `
}

/** Halaman dokumen dengan ukuran kertas tetap supaya hasil cetak tidak meluber. */
export function docPage(
  size: DocPageSize,
  bodyHtml: string,
  attrs = '',
): string {
  const page = DOC_PAGE[size]
  return `<div ${attrs} style="width:${page.width};min-height:${page.height};padding:${page.margin};box-sizing:border-box;background:#fff;color:#000;font-family:${SERIF};font-size:11px;line-height:1.45;page-break-after:always;break-after:page;position:relative;">${bodyHtml}</div>`
}

export function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

/** Format tanggal Indonesia tanpa em dash dan tanpa zona waktu. */
export function formatDocDate(value: string | Date | null | undefined): string {
  if (!value) return '-'
  const date = typeof value === 'string' ? new Date(value) : value
  if (Number.isNaN(date.getTime())) return String(value)
  return date.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })
}

export function formatDocTime(date: Date): string {
  return date.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
}
