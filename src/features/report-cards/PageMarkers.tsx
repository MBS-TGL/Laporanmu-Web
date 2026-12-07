interface PageMarkersProps {
  /** Tinggi satu halaman dalam ukuran asli (px), belum diskalakan. */
  pageHeight: number
  /** Skala pratinjau saat ini. */
  zoom: number
  /** Batas halaman yang digambar; halaman pertama tidak perlu garis. */
  pages: number
}

/**
 * Garis putus di setiap batas halaman pada pratinjau.
 *
 * Tujuannya jujur soal hasil cetak: rapor yang lebih panjang dari satu kertas
 * akan terpotong di garis ini. Sebelumnya pratinjau memotong isi diam-diam
 * dengan `overflow: hidden`, sehingga baris yang hilang saat dicetak tidak
 * terlihat di layar.
 */
export function PageMarkers({ pageHeight, zoom, pages }: PageMarkersProps) {
  return (
    <>
      {Array.from({ length: Math.max(0, pages - 1) }, (_, index) => {
        const top = pageHeight * (index + 1) * zoom
        return (
          <div
            key={index}
            data-page-marker
            aria-hidden
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              top,
              borderTop: '2px dashed rgba(239, 68, 68, 0.55)',
              pointerEvents: 'none',
            }}
          >
            <span
              style={{
                position: 'absolute',
                right: 6,
                top: 2,
                fontSize: 10,
                fontWeight: 600,
                color: 'rgba(239, 68, 68, 0.85)',
                background: '#fff',
                padding: '0 4px',
                borderRadius: 3,
              }}
            >
              Batas halaman {index + 1}
            </span>
          </div>
        )
      })}
    </>
  )
}
