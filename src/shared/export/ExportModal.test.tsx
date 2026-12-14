import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { App } from 'antd'

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
globalThis.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver

Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: (query: string) => ({
    matches: query.includes('min-width'),
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }),
})

import { ExportModal, type ExportColumn, type ExportFormat, type ExportScope } from './ExportModal'

afterEach(cleanup)

interface Row {
  id: string
  name: string
  nis: string
}

const ROWS: Row[] = [
  { id: '1', name: 'A. MUAZZAM AL ROZI', nis: '511' },
  { id: '2', name: 'ABHISTA APSARI RUCIR', nis: '554' },
]

const COLUMNS: ExportColumn<Row>[] = [
  { header: 'Nama', value: (row) => row.name },
  { header: 'NIS', value: (row) => row.nis },
]

const SCOPES: ExportScope<Row>[] = [
  {
    key: 'filtered',
    label: 'Hasil filter (2)',
    description: 'Semua baris yang cocok dengan filter aktif.',
    count: 2,
    getRows: async () => ROWS,
  },
  {
    key: 'selected',
    label: 'Terpilih (0)',
    count: 0,
    disabled: true,
    getRows: async () => [],
  },
]

interface ModalOverrides {
  columns?: ExportColumn<Row>[]
  scopes?: ExportScope<Row>[]
  formats?: ExportFormat[]
}

function renderModal(props: ModalOverrides = {}) {
  const onExport = vi.fn().mockResolvedValue(undefined)
  const onClose = vi.fn()
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <App>
        <ExportModal<Row>
          open
          onClose={onClose}
          title="Ekspor Data"
          filename="Data"
          columns={COLUMNS}
          scopes={SCOPES}
          onExport={onExport}
          {...props}
        />
      </App>
    </QueryClientProvider>,
  )
  return { onExport, onClose }
}

function okButton(name: RegExp) {
  return screen.getByRole('button', { name }) as HTMLButtonElement
}

describe('ExportModal', () => {
  it('memakai lebar modal yang sama di semua halaman (xl)', () => {
    renderModal()

    const dialog = document.querySelector<HTMLElement>('.ant-modal')
    expect(dialog?.style.width).toBe('800px')
  })

  it('menampilkan jumlah baris cakupan sebagai badge, bukan diulang di label', () => {
    renderModal()

    expect(screen.getByText('Hasil filter')).toBeTruthy()
    expect(screen.queryByText('Hasil filter (2)')).toBeNull()
    expect(screen.getByText('2')).toBeTruthy()
  })

  it('pratinjau selalu punya kolom nomor urut', async () => {
    renderModal()

    await waitFor(() => expect(screen.getByRole('columnheader', { name: 'No' })).toBeTruthy())
  })

  it('cakupan tanpa baris tidak bisa dipilih', () => {
    renderModal()

    const selected = screen.getByRole('radio', { name: /Terpilih/ }) as HTMLInputElement
    expect(selected.disabled).toBe(true)
  })

  it('label tombol utama mengikuti format yang dipilih', () => {
    renderModal()

    expect(okButton(/Ekspor Excel/)).toBeTruthy()
    fireEvent.click(screen.getByRole('radio', { name: /PDF/ }))
    expect(okButton(/Ekspor PDF/)).toBeTruthy()
    expect(screen.getByText('Siap cetak')).toBeTruthy()
  })

  it('hanya menawarkan format yang didukung pemanggil', () => {
    renderModal({ formats: ['xlsx', 'csv'] })

    expect(screen.getByRole('radio', { name: /Excel/ })).toBeTruthy()
    expect(screen.getByRole('radio', { name: /CSV/ })).toBeTruthy()
    expect(screen.queryByRole('radio', { name: /PDF/ })).toBeNull()
  })

  it('mengekspor baris dengan format yang dipilih', async () => {
    const { onExport, onClose } = renderModal()

    await waitFor(() => expect(screen.getByText(/2 baris · 2 kolom/)).toBeTruthy())
    fireEvent.click(screen.getByRole('radio', { name: /CSV/ }))
    fireEvent.click(okButton(/Ekspor CSV/))

    await waitFor(() => expect(onExport).toHaveBeenCalledTimes(1))
    expect(onExport.mock.calls[0][0]).toMatchObject({ format: 'csv', scopeKey: 'filtered' })
    expect(onExport.mock.calls[0][0].rows).toHaveLength(2)
    await waitFor(() => expect(onClose).toHaveBeenCalled())
  })

  it('ekspor kustom tanpa kolom tetap bisa dijalankan', async () => {
    const { onExport } = renderModal({ columns: [] })

    await waitFor(() => expect(screen.getByText(/2 baris siap diekspor/)).toBeTruthy())
    expect(okButton(/Ekspor Excel/).disabled).toBe(false)

    fireEvent.click(okButton(/Ekspor Excel/))
    await waitFor(() => expect(onExport).toHaveBeenCalledTimes(1))
  })

  it('tombol utama mati saat semua kolom dilepas', async () => {
    renderModal()

    await waitFor(() => expect(screen.getByText(/2 baris · 2 kolom/)).toBeTruthy())
    fireEvent.click(screen.getByRole('button', { name: 'Reset' }))

    expect(okButton(/Ekspor Excel/).disabled).toBe(true)
    expect(screen.getByText('Pilih minimal satu kolom untuk melanjutkan.')).toBeTruthy()
  })
})
