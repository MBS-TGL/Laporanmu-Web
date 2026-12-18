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

import { ActivityCards } from './ActivityCards'
import type { ReportCardStudent } from '../../report-cards/types'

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

describe('ActivityCards', () => {
  it('menampilkan kartu santri dengan delapan kegiatan, bukan tabel', () => {
    render(
      <ActivityCards
        students={[student('1', 'Ahmad')]}
        getMarks={() => ({})}
        onChange={() => {}}
        readOnly={false}
        onOpenStudent={() => {}}
        emptyText="Kosong"
      />,
    )

    expect(screen.getByText('Ahmad')).toBeTruthy()
    expect(screen.getByText('0/8 terisi')).toBeTruthy()
    expect(document.querySelector('table')).toBeNull()
    expect(screen.getByLabelText('Subuh Ahmad: belum diisi')).toBeTruthy()
    expect(screen.getByLabelText('Tahajjud Ahmad: belum diisi')).toBeTruthy()
  })

  it('mengetuk kegiatan mengirim santri dan kegiatan yang dipilih', () => {
    const onChange = vi.fn()
    render(
      <ActivityCards
        students={[student('1', 'Ahmad')]}
        getMarks={() => ({ subuh: 'H' })}
        onChange={onChange}
        readOnly={false}
        onOpenStudent={() => {}}
        emptyText="Kosong"
      />,
    )

    fireEvent.click(screen.getByLabelText('Subuh Ahmad: Terlaksana'))
    expect(onChange).toHaveBeenCalledWith('1', 'subuh')
  })

  it('readOnly menonaktifkan tombol kegiatan', () => {
    render(
      <ActivityCards
        students={[student('1', 'Ahmad')]}
        getMarks={() => ({})}
        onChange={() => {}}
        readOnly
        onOpenStudent={() => {}}
        emptyText="Kosong"
      />,
    )

    const button = screen.getByLabelText('Subuh Ahmad: belum diisi')
    expect(button).toHaveProperty('disabled', true)
  })

  it('memakai teks kosong dari pemanggil', () => {
    render(
      <ActivityCards
        students={[]}
        getMarks={() => ({})}
        onChange={() => {}}
        readOnly
        onOpenStudent={() => {}}
        emptyText="Kelas ini belum punya santri"
      />,
    )

    expect(screen.getByText('Kelas ini belum punya santri')).toBeTruthy()
  })
})
