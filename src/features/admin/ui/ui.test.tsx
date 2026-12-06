import type { ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { Badge, MetricTile, Panel, SectionTitle } from '.'

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
globalThis.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver

// antd Grid/theme membaca matchMedia saat mount.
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

afterEach(cleanup)

function Wrap({ children }: { children: ReactNode }) {
  return <>{children}</>
}

describe('Panel', () => {
  it('merender judul, deskripsi, extra, dan footer', () => {
    render(
      <Wrap>
        <Panel title="Hitungan Tabel" description="12 tabel" extra={<span>aksi</span>} footer={<span>kaki</span>}>
          isi
        </Panel>
      </Wrap>,
    )
    expect(screen.getByRole('heading', { name: 'Hitungan Tabel' })).toBeTruthy()
    expect(screen.getByText('12 tabel')).toBeTruthy()
    expect(screen.getByText('aksi')).toBeTruthy()
    expect(screen.getByText('kaki')).toBeTruthy()
    expect(screen.getByText('isi')).toBeTruthy()
  })

  it('tanpa judul tidak merender header', () => {
    const { container } = render(
      <Wrap>
        <Panel>isi saja</Panel>
      </Wrap>,
    )
    expect(container.querySelector('header')).toBeNull()
  })

  it('flush menghapus padding isi', () => {
    const { container } = render(
      <Wrap>
        <Panel title="Tabel" flush>
          isi
        </Panel>
      </Wrap>,
    )
    const body = container.querySelector('header')?.nextElementSibling as HTMLElement
    expect(body.style.padding).toBe('0px')
  })
})

describe('MetricTile', () => {
  it('tanpa onClick adalah elemen statis, bukan tombol', () => {
    render(
      <Wrap>
        <MetricTile label="Total Baris" value="1.400" hint="12 tabel" />
      </Wrap>,
    )
    expect(screen.queryByRole('button')).toBeNull()
    expect(screen.getByText('1.400')).toBeTruthy()
    expect(screen.getByText('12 tabel')).toBeTruthy()
  })

  it('dengan onClick menjadi tombol yang bisa ditekan', () => {
    const onClick = vi.fn()
    render(
      <Wrap>
        <MetricTile label="Santri Aktif" value={254} onClick={onClick} />
      </Wrap>,
    )
    fireEvent.click(screen.getByRole('button'))
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('loading menampilkan placeholder, bukan nilai', () => {
    render(
      <Wrap>
        <MetricTile label="Total" value="99" loading />
      </Wrap>,
    )
    expect(screen.queryByText('99')).toBeNull()
  })

  // "–" tanpa penanda bisa dibaca sebagai nol, padahal datanya tidak diketahui.
  it('error menampilkan penanda gagal, bukan nilai maupun "–"', () => {
    render(
      <Wrap>
        <MetricTile label="Santri Aktif" value="–" error errorText="Server tidak merespons" />
      </Wrap>,
    )
    expect(screen.getByText('Gagal dimuat')).toBeTruthy()
    expect(screen.queryByText('–')).toBeNull()
    expect(screen.getByRole('status').getAttribute('aria-label')).toBe(
      'Santri Aktif: gagal dimuat',
    )
  })

  it('error menyembunyikan hint agar tidak terbaca sebagai konteks sah', () => {
    render(
      <Wrap>
        <MetricTile label="Total" value="99" hint="12 tabel" error />
      </Wrap>,
    )
    expect(screen.queryByText('12 tabel')).toBeNull()
  })

  it('loading menang atas error (belum ada keputusan untuk ditampilkan)', () => {
    render(
      <Wrap>
        <MetricTile label="Total" value="99" loading error />
      </Wrap>,
    )
    expect(screen.queryByText('Gagal dimuat')).toBeNull()
  })
})

describe('Badge', () => {
  it('merender teks apa adanya untuk tiap tone', () => {
    const { rerender } = render(<Badge tone="success">Aman</Badge>)
    expect(screen.getByText('Aman')).toBeTruthy()
    rerender(<Badge tone="error">Gagal</Badge>)
    expect(screen.getByText('Gagal')).toBeTruthy()
  })
})

describe('SectionTitle', () => {
  it('merender judul level 2 dan deskripsi', () => {
    render(<SectionTitle title="Kesehatan Sistem" description="Ringkas" />)
    expect(screen.getByRole('heading', { level: 2, name: 'Kesehatan Sistem' })).toBeTruthy()
    expect(screen.getByText('Ringkas')).toBeTruthy()
  })
})
