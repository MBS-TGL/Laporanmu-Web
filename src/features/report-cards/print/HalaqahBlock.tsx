import type { CSSProperties } from 'react'
import type { PrintHalaqahPayload } from './halaqah'
import { RAPORT_AR_FONT } from './fonts'

interface HalaqahBlockProps {
  halaqah: PrintHalaqahPayload | null
  lang: 'id' | 'ar'
  isA4: boolean
}

const border = '1px solid #999'

/**
 * Tabel penilaian halaqah di kertas rapor.
 *
 * Sengaja memakai border, padding, dan ukuran huruf yang sama dengan tabel
 * nilai rapor (`PrintCard`), supaya tidak ada sistem gaya kedua di satu lembar
 * dokumen resmi. Tanpa data, komponen ini tidak merender apa pun: blok yang
 * aktif tapi kosong tidak boleh menyisakan ruang.
 */
export function HalaqahBlock({ halaqah, lang, isA4 }: HalaqahBlockProps) {
  if (!halaqah || halaqah.rows.length === 0) return null
  const isAr = lang === 'ar'
  const cellPadding = isA4 ? 2 : 3

  const head: CSSProperties = {
    border,
    background: '#f0f4f8',
    fontWeight: 800,
    textAlign: 'center',
    padding: `${cellPadding} 5px`,
    fontSize: isAr ? '15pt' : '9.5pt',
    textTransform: isAr ? undefined : 'uppercase',
    lineHeight: 1.15,
  }
  const cell: CSSProperties = {
    border,
    verticalAlign: 'middle',
    padding: `${cellPadding} 5px`,
    fontSize: isAr ? '13pt' : '10pt',
    lineHeight: 1.25,
  }
  const numberCell: CSSProperties = {
    ...cell,
    textAlign: 'center',
    fontVariantNumeric: 'tabular-nums',
  }
  const arCell: CSSProperties = {
    ...cell,
    fontFamily: RAPORT_AR_FONT,
    textAlign: 'center',
  }
  const sectionTitle: CSSProperties = {
    fontSize: isAr ? '14.5pt' : '9pt',
    fontWeight: 800,
    textAlign: 'center',
    background: '#f0f4f8',
    border,
    borderBottom: 'none',
    padding: '3px 0',
    fontFamily: isAr ? RAPORT_AR_FONT : 'inherit',
    textTransform: isAr ? undefined : 'uppercase',
    letterSpacing: isAr ? undefined : '0.02em',
    marginTop: isA4 ? 6 : 8,
  }
  const noteLabel: CSSProperties = {
    ...cell,
    fontWeight: 700,
    width: '28%',
    background: '#fafafa',
  }
  const noteBody: CSSProperties = {
    ...cell,
    whiteSpace: 'pre-wrap',
  }

  const hasNotes = Boolean(halaqah.tafhizhComment?.trim() || halaqah.tajwidComment?.trim())

  return (
    <div>
      <div style={sectionTitle}>
        {isAr ? 'تقييم الحلقة القرآنية' : 'Penilaian Halaqah Al-Qur\'an'}
      </div>
      {/*
       * Tabel boleh mengalir ke halaman berikutnya. Aturan global di
       * `printBaseCss` sudah menahan pemenggalan di tengah baris dan mengulang
       * `<thead>` di halaman lanjutan. Dulu seluruh blok diberi
       * `pageBreakInside: avoid`, sehingga blok yang tidak muat dilempar utuh
       * ke halaman 2 dan menyisakan ruang kosong besar di halaman 1.
       */}
      <table
        style={{ width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed', direction: isAr ? 'rtl' : 'ltr' }}
      >
        <colgroup>
          <col style={{ width: '6%' }} />
          <col style={{ width: isAr ? '18%' : '24%' }} />
          {!isAr && <col style={{ width: '10%' }} />}
          <col />
          <col />
          <col style={{ width: isAr ? '16%' : '13%' }} />
        </colgroup>
        <thead>
          <tr>
            <th style={head}>{isAr ? 'رقم' : 'No'}</th>
            <th style={head}>{isAr ? 'السورة' : 'Nama Surat'}</th>
            {!isAr && <th style={head}>Ayat</th>}
            <th style={head}>{isAr ? 'مخارج الحروف' : 'Makharijul Huruf'}</th>
            <th style={head}>{isAr ? 'التجويد' : 'Tajwid'}</th>
            <th style={head}>{isAr ? 'الحفظ' : 'Hafalan'}</th>
          </tr>
        </thead>
        <tbody>
          {halaqah.rows.map((row) => (
            <tr key={row.no}>
              <td style={numberCell}>{row.no}</td>
              <td style={arCell}>
                {isAr ? row.surahArabic || row.surah : row.surah}
                {row.repeated ? <span style={{ fontSize: '0.75em', opacity: 0.75 }}> (ulang)</span> : null}
              </td>
              {!isAr && <td style={numberCell}>{row.ayat}</td>}
              <td style={cell}>{row.makharijul}</td>
              <td style={cell}>{row.tajwid}</td>
              <td style={arCell}>
                {isAr ? (
                  row.hafalanArabic
                ) : (
                  <span style={{ direction: 'ltr', unicodeBidi: 'isolate' }}>{row.hafalan}</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {hasNotes && (
        <table style={{ width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed', marginTop: -1 }}>
          <tbody>
            {halaqah.tafhizhComment?.trim() ? (
              <tr>
                <td style={noteLabel}>{isAr ? 'ملاحظات التحفيظ' : 'Catatan Halaqah Tahfizh'}</td>
                <td style={noteBody}>{halaqah.tafhizhComment.trim()}</td>
              </tr>
            ) : null}
            {halaqah.tajwidComment?.trim() ? (
              <tr>
                <td style={noteLabel}>{isAr ? 'ملاحظات التجويد' : 'Catatan Halaqah Tajwid'}</td>
                <td style={noteBody}>{halaqah.tajwidComment.trim()}</td>
              </tr>
            ) : null}
          </tbody>
        </table>
      )}
    </div>
  )
}
