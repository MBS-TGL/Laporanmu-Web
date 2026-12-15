import { describe, expect, it } from 'vitest'
import type { ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { actionMenuLabel } from './ActionMenu'

describe('actionMenuLabel', () => {
  it('deskripsi mengikuti warna induk agar tetap terbaca saat hover', () => {
    const html = renderToStaticMarkup(
      actionMenuLabel('Reset Poin', 'Bersihkan semua poin untuk semester baru') as ReactElement,
    )

    expect(html).toContain('opacity:0.85')
    expect(html).not.toContain('#64748b')
  })
})
