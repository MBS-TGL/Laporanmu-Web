import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { WaliCards } from './WaliCards'

afterEach(cleanup)

// jsdom tidak menyediakan matchMedia; paginasi AntD membaca breakpoint.
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  }),
})

const family = (index: number) => ({
  key: `hp:${index}`,
  name: `Wali ${index}`,
  relations: ['father'],
  phone: '08123456789',
  occupation: null,
  address: null,
  issues: [],
  students: [{ id: `s${index}`, name: `Anak ${index}`, class_name: '7A' }],
})

const rows = Array.from({ length: 12 }, (_, index) => family(index + 1))

function renderCards(page: number) {
  return render(
    <WaliCards
      rows={rows}
      loading={false}
      page={page}
      pageSize={10}
      onPageChange={vi.fn()}
      emptyText="Tidak ada wali"
      selectedKeys={[]}
      onToggleSelect={vi.fn()}
      onDetail={vi.fn()}
      onCopyPhone={vi.fn()}
    />,
  )
}

describe('WaliCards: paginasi kartu', () => {
  it('merender satu halaman dan halaman kedua tetap bisa dijangkau', () => {
    const { unmount } = renderCards(1)
    expect(screen.getByText('Wali 1')).toBeTruthy()
    expect(screen.getByText('Wali 10')).toBeTruthy()
    expect(screen.queryByText('Wali 11')).toBeNull()
    unmount()

    renderCards(2)
    expect(screen.getByText('Wali 11')).toBeTruthy()
    expect(screen.getByText('Wali 12')).toBeTruthy()
    expect(screen.queryByText('Wali 1')).toBeNull()
  })

  it('menampilkan teks kosong saat tidak ada keluarga', () => {
    render(
      <WaliCards
        rows={[]}
        loading={false}
        page={1}
        pageSize={10}
        onPageChange={vi.fn()}
        emptyText="Tidak ada wali"
        selectedKeys={[]}
        onToggleSelect={vi.fn()}
        onDetail={vi.fn()}
        onCopyPhone={vi.fn()}
      />,
    )
    expect(screen.getByText('Tidak ada wali')).toBeTruthy()
  })

  it('checkbox kartu memilih keluarga tanpa membuka detail anak', () => {
    const onToggleSelect = vi.fn()
    const onDetail = vi.fn()
    render(
      <WaliCards
        rows={rows.slice(0, 1)}
        loading={false}
        page={1}
        pageSize={10}
        onPageChange={vi.fn()}
        emptyText="Tidak ada wali"
        selectedKeys={[]}
        onToggleSelect={onToggleSelect}
        onDetail={onDetail}
        onCopyPhone={vi.fn()}
      />,
    )
    fireEvent.click(screen.getByLabelText('Pilih Wali 1'))
    expect(onToggleSelect).toHaveBeenCalledWith('hp:1')
    expect(onDetail).not.toHaveBeenCalled()
  })
})
