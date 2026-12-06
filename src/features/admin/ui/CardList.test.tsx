import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'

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

import { CardList } from './CardList'

afterEach(cleanup)

interface Row {
  id: string
  name: string
}

const rows = (n: number): Row[] => Array.from({ length: n }, (_, i) => ({ id: `r${i}`, name: `Baris ${i}` }))

function List({ items, pageSize }: { items: Row[]; pageSize?: number }) {
  return (
    <CardList<Row>
      items={items}
      getKey={(r) => r.id}
      pagination={pageSize ? { pageSize } : false}
      emptyText="Tidak ada data"
      renderRow={(r) => <span>{r.name}</span>}
    />
  )
}

describe('CardList', () => {
  it('membawa paginasi sendiri: hanya satu halaman yang dirender', () => {
    render(<List items={rows(25)} pageSize={10} />)
    expect(screen.getByText('Baris 0')).toBeTruthy()
    expect(screen.getByText('Baris 9')).toBeTruthy()
    // 47 baris yang dulu hanya 10 terjangkau: baris halaman 2 tidak ikut.
    expect(screen.queryByText('Baris 10')).toBeNull()
  })

  it('pindah halaman menampilkan baris berikutnya', () => {
    render(<List items={rows(25)} pageSize={10} />)
    fireEvent.click(screen.getByRole('button', { name: /next|berikut|kanan/i }))
    expect(screen.getByText('Baris 10')).toBeTruthy()
    expect(screen.queryByText('Baris 0')).toBeNull()
  })

  it('tanpa pagination merender semua baris', () => {
    render(<List items={rows(25)} />)
    expect(screen.getByText('Baris 24')).toBeTruthy()
  })

  it('kosong memakai teks yang diberikan, bukan "No data"', () => {
    render(<List items={[]} />)
    expect(screen.getByText('Tidak ada data')).toBeTruthy()
  })

  it('memuat menampilkan skeleton, bukan daftar kosong', () => {
    const { container } = render(
      <CardList<Row> items={[]} getKey={(r) => r.id} loading renderRow={(r) => <span>{r.name}</span>} />,
    )
    expect(screen.queryByText('Tidak ada data')).toBeNull()
    expect(container.querySelectorAll('.ant-skeleton').length).toBeGreaterThan(0)
  })
})

/**
 * Regresi: daftar yang tersaring harus kembali ke halaman 1. Tanpa itu,
 * pengguna memfilter saat di halaman 3 dan melihat daftar kosong.
 */
describe('CardList — reset halaman saat daftar berubah', () => {
  function Wrapper() {
    const [items, setItems] = useState(rows(30))
    return (
      <>
        <button type="button" onClick={() => setItems(rows(5))}>
          sempitkan
        </button>
        <List items={items} pageSize={10} />
      </>
    )
  }

  it('kembali ke halaman pertama setelah filter menyusutkan daftar', () => {
    render(<Wrapper />)
    fireEvent.click(screen.getByRole('button', { name: /next|berikut|kanan/i }))
    expect(screen.getByText('Baris 10')).toBeTruthy()
    fireEvent.click(screen.getByText('sempitkan'))
    expect(screen.getByText('Baris 0')).toBeTruthy()
  })
})
