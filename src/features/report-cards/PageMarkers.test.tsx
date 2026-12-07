import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { PageMarkers } from './PageMarkers'

afterEach(cleanup)

describe('PageMarkers', () => {
  it('menggambar batas halaman mulai dari halaman 1, bukan 0', () => {
    render(<PageMarkers pageHeight={1000} zoom={1} pages={3} />)
    expect(screen.getByText('Batas halaman 1')).toBeTruthy()
    expect(screen.getByText('Batas halaman 2')).toBeTruthy()
    expect(screen.queryByText('Batas halaman 3')).toBeNull()
  })

  it('tidak menggambar garis untuk dokumen satu halaman', () => {
    render(<PageMarkers pageHeight={1000} zoom={1} pages={1} />)
    expect(screen.queryByText(/Batas halaman/)).toBeNull()
  })

  it('posisi garis ikut zoom agar sejajar dengan kertas yang diskalakan', () => {
    const { container } = render(<PageMarkers pageHeight={1000} zoom={0.5} pages={3} />)
    const marks = container.querySelectorAll<HTMLElement>('[data-page-marker]')
    expect(marks).toHaveLength(2)
    // Batas halaman 1 pada 1000 * 0.5 = 500px, halaman 2 pada 1000px.
    expect(marks[0].style.top).toBe('500px')
    expect(marks[1].style.top).toBe('1000px')
  })

  it('tidak menangkap klik, supaya tetap bisa memilih teks di bawahnya', () => {
    const { container } = render(<PageMarkers pageHeight={1000} zoom={1} pages={2} />)
    const mark = container.querySelector<HTMLElement>('[data-page-marker]')
    expect(mark?.style.pointerEvents).toBe('none')
  })
})
