import { useEffect, useRef, useState } from 'react'
import { Typography, theme } from 'antd'
import type { DocPaper } from '../../../shared/print/printDoc'

const PAPER_WIDTH: Record<DocPaper, number> = {
  a4: 794, // 210mm pada 96dpi
  f4: 813,
}

/**
 * Pratinjau dokumen cetak. HTML dokumen yang sama dipakai untuk pratinjau dan
 * hasil cetak, hanya diskalakan agar muat di panel. Sengaja tidak dirender
 * ulang dengan komponen React: itu akan membuat pratinjau dan hasil cetak
 * bisa berbeda.
 */
export function DocPreview({ html, paper }: { html: string; paper: DocPaper }) {
  const { token } = theme.useToken()
  const hostRef = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(0.55)
  const [height, setHeight] = useState(0)

  const width = PAPER_WIDTH[paper]

  useEffect(() => {
    const host = hostRef.current
    if (!host) return

    const measure = () => {
      const available = host.clientWidth
      // Skala maksimum 1 supaya dokumen tidak diperbesar melebihi ukuran asli.
      setScale(Math.min(1, available / width))
      const sheet = host.querySelector('.doc-sheet') as HTMLElement | null
      setHeight(sheet ? sheet.offsetHeight * Math.min(1, available / width) : 0)
    }

    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(host)
    return () => observer.disconnect()
  }, [width, html])

  return (
    <div
      ref={hostRef}
      style={{
        overflow: 'auto',
        background: token.colorFillTertiary,
        borderRadius: 10,
        padding: 12,
        maxHeight: 560,
      }}
    >
      <div style={{ width: width * scale, height: height || undefined, overflow: 'hidden' }}>
        <div
          style={{
            width,
            transform: `scale(${scale})`,
            transformOrigin: 'top left',
            background: '#fff',
            boxShadow: token.boxShadowTertiary,
          }}
          dangerouslySetInnerHTML={{ __html: html }}
        />
      </div>
      {height === 0 && (
        <Typography.Text type="secondary" style={{ fontSize: 12 }}>
          Menyiapkan pratinjau…
        </Typography.Text>
      )}
    </div>
  )
}
