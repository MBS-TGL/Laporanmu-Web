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

import { TeacherListMobile } from './TeacherListMobile'
import type { Teacher } from '../types'

afterEach(cleanup)

const teacher = (over: Partial<Teacher> = {}): Teacher =>
  ({
    id: 't1',
    name: 'Khoirul Anwar',
    email: 'khoirul@sekolah.id',
    nbm: '12345',
    phone: '08123456789',
    subject: 'Fiqih',
    status: 'active',
    type: 'guru',
    join_date: '2020-07-01',
    is_pinned: false,
    photo_url: null,
    ...over,
  }) as Teacher

const base = {
  loading: false,
  emptyText: 'Kosong',
  privacy: false,
  canWrite: true,
  canDelete: true,
  page: 1,
  pageSize: 15,
  onPageChange: () => {},
  onDetail: () => {},
  onEdit: () => {},
  onTogglePin: () => {},
  onDelete: () => {},
  onStatusChange: () => {},
  selectedIds: [],
  onToggleSelect: () => {},
}

describe('TeacherListMobile', () => {
  it('menampilkan satu kartu per guru, bukan tabel', () => {
    render(<TeacherListMobile {...base} rows={[teacher(), teacher({ id: 't2', name: 'Siti Aminah' })]} />)

    expect(screen.getByText('Khoirul Anwar')).toBeTruthy()
    expect(screen.getByText('Siti Aminah')).toBeTruthy()
    expect(document.querySelector('table')).toBeNull()
  })

  it('mode privasi menyamarkan email dan nomor', () => {
    render(<TeacherListMobile {...base} privacy rows={[teacher()]} />)

    expect(screen.queryByText('khoirul@sekolah.id')).toBeNull()
    expect(screen.queryByText('08123456789')).toBeNull()
    expect(screen.getAllByText(/••••••/).length).toBeGreaterThan(0)
  })

  it('WA nonaktif tanpa nomor, dan tidak membuka jendela', () => {
    const open = vi.spyOn(window, 'open').mockImplementation(() => null)
    render(<TeacherListMobile {...base} rows={[teacher({ phone: null })]} />)

    const wa = screen.getByRole('button', { name: /WA/ })
    expect(wa).toHaveProperty('disabled', true)
    expect(open).not.toHaveBeenCalled()
    open.mockRestore()
  })

  it('tanpa izin hapus, tombol hapus tidak muncul', () => {
    render(<TeacherListMobile {...base} canDelete={false} rows={[teacher()]} />)

    expect(screen.queryByLabelText(/Hapus Khoirul/)).toBeNull()
    expect(screen.getByLabelText(/Aksi lain untuk Khoirul/)).toBeTruthy()
  })

  it('guru tersemat diberi penanda', () => {
    const { container } = render(
      <TeacherListMobile {...base} rows={[teacher({ is_pinned: true })]} />,
    )

    // Baris tersemat memakai latar warning, bukan putih biasa.
    const card = container.querySelector('div[style*="border-radius: 10px"]')
    expect(card?.getAttribute('style') ?? '').toContain('rgb(255, 251, 230)')
  })

  it('menyediakan checkbox seleksi untuk aksi massal', () => {
    const onToggleSelect = vi.fn()
    render(
      <TeacherListMobile
        {...base}
        rows={[teacher()]}
        selectedIds={[]}
        onToggleSelect={onToggleSelect}
      />,
    )

    fireEvent.click(screen.getByLabelText('Pilih Khoirul Anwar'))
    expect(onToggleSelect).toHaveBeenCalledWith('t1', true)
  })

  it('baris terpilih menampilkan checkbox tercentang', () => {
    render(<TeacherListMobile {...base} rows={[teacher()]} selectedIds={['t1']} />)

    const box = screen.getByLabelText('Pilih Khoirul Anwar') as HTMLInputElement
    expect(box.checked).toBe(true)
  })

  it('memakai teks kosong dari pemanggil', () => {
    render(<TeacherListMobile {...base} rows={[]} emptyText="Tidak ada guru yang cocok" />)

    expect(screen.getByText('Tidak ada guru yang cocok')).toBeTruthy()
  })
})
