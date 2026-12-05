import type { ReactNode } from 'react'
import { REPORT_BLOCK_META, type BlockConfig } from './template'

interface BlockProps {
  config: BlockConfig
  order: number
  children: ReactNode
}

/**
 * Pembungkus satu blok kertas rapor. Urutan memakai CSS `order` karena JSX-nya
 * ditulis statis; container badan/footer dibuat flex-column agar urutan dari
 * pengaturan bisa menang tanpa membongkar struktur render.
 */
export function Block({ config, order, children }: BlockProps) {
  if (!config.visible) return null
  const zone = REPORT_BLOCK_META.find((meta) => meta.id === config.id)?.zone ?? 'body'
  return (
    <div
      data-block-id={config.id}
      data-block-zone={zone}
      style={{ order, marginTop: config.marginTop }}
    >
      {children}
    </div>
  )
}
