import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
globalThis.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver

Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }),
})

import { AttendanceCards } from './AttendanceCards'
import type { ReportCardStudent } from '../../report-cards/types'
import type { AttendanceStatus } from '../types'

afterEach(cleanup)

const student = (id: string, name: string): ReportCardStudent => ({
  id,
  name,
  registration_code: `STU-${id}`,
  gender: 'L',
  dorm_id: null,
  guardian_name: null,
  dorms: null,
})

describe('AttendanceCards', () => {
  it('mengganti tabel di ponsel: satu kartu per santri, bukan baris tabel', () => {
    render(
      <AttendanceCards
        students={[student('1', 'Ahmad'), student('2', 'Budi')]}
        daysInMonth={31}
        year={2026}
        month={1}
        getStatus={() => ''}
        readOnly
        emptyText="Kosong"
        onOpenStudent={() => {}}
      />,
    )

    expect(screen.getByText('Ahmad')).toBeTruthy()
    expect(screen.getByText('Budi')).toBeTruthy()
    // Tabel tidak boleh ikut ter-render.
    expect(document.querySelector('table')).toBeNull()
  })

  it('menampilkan hitungan rekap per status, bukan kolom tersembunyi', () => {
    const days: Record<number, AttendanceStatus> = { 1: 'H', 2: 'H', 3: 'A' }
    const { container } = render(
      <AttendanceCards
        students={[student('1', 'Ahmad')]}
        daysInMonth={31}
        year={2026}
        month={1}
        getStatus={(_, d) => days[d] ?? ''}
        readOnly
        emptyText="Kosong"
        onOpenStudent={() => {}}
      />,
    )

    // "3/31 terisi" dipecah jadi beberapa text node oleh React, jadi cocokkan
    // lewat textContent, bukan getByText pada satu string.
    const meta = container.querySelector('span[style*="tabular-nums"]')
    expect(meta?.textContent).toBe('3/31 terisi')

    const hadir = screen.getByText('Hadir').parentElement
    expect(hadir?.textContent).toContain('2')
    const alpa = screen.getByText('Alpa').parentElement
    expect(alpa?.textContent).toContain('1')
  })

  it('kotak tanggal bersiklus seperti desktop, bukan toggle dua status', () => {
    const onChange = vi.fn()
    render(
      <AttendanceCards
        students={[student('1', 'Ahmad')]}
        daysInMonth={31}
        year={2026}
        month={1}
        getStatus={() => ''}
        onChange={onChange}
        readOnly={false}
        emptyText="Kosong"
        onOpenStudent={() => {}}
      />,
    )

    // Hari 1 kosong: ketukan pertama harus mengisi H.
    fireEvent.click(screen.getByLabelText('Hari 1, belum diisi'))
    expect(onChange).toHaveBeenCalledWith('1', 1, 'H')
  })

  it('status terisi lanjut ke status berikutnya saat diketuk', () => {
    const onChange = vi.fn()
    render(
      <AttendanceCards
        students={[student('1', 'Ahmad')]}
        daysInMonth={31}
        year={2026}
        month={1}
        getStatus={(_, d) => (d === 5 ? 'H' : '')}
        onChange={onChange}
        readOnly={false}
        emptyText="Kosong"
        onOpenStudent={() => {}}
      />,
    )

    fireEvent.click(screen.getByLabelText('Hari 5, Hadir'))
    expect(onChange).toHaveBeenCalledWith('1', 5, 'S')
  })

  it('readOnly tidak mengirim perubahan', () => {
    const onChange = vi.fn()
    render(
      <AttendanceCards
        students={[student('1', 'Ahmad')]}
        daysInMonth={31}
        year={2026}
        month={1}
        getStatus={() => ''}
        onChange={onChange}
        readOnly
        emptyText="Kosong"
        onOpenStudent={() => {}}
      />,
    )

    const cell = screen.getByLabelText('Hari 1, belum diisi')
    expect(cell).toHaveProperty('disabled', true)
    fireEvent.click(cell)
    expect(onChange).not.toHaveBeenCalled()
  })

  it('memakai teks kosong dari pemanggil, bukan "No data"', () => {
    render(
      <AttendanceCards
        students={[]}
        daysInMonth={31}
        year={2026}
        month={1}
        getStatus={() => ''}
        readOnly
        emptyText="Kelas ini belum punya siswa"
        onOpenStudent={() => {}}
      />,
    )

    expect(screen.getByText('Kelas ini belum punya siswa')).toBeTruthy()
  })
})
