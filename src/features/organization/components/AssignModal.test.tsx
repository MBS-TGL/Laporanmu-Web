import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'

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

vi.mock('../../employees/hooks', () => ({
  useEmployeesBrief: () => ({
    data: [{ id: 't1', name: 'Khoirul Anwar' }],
    isPending: false,
  }),
}))

vi.mock('../../../shared/hooks/useActiveYear', () => ({
  useAcademicYearOptions: () => ({
    data: [{ id: 'y1', name: '2026/2027 Genap', is_locked: false }],
    isPending: false,
  }),
}))

import { AssignModal } from './AssignModal'

afterEach(cleanup)

const POSITIONS = [
  {
    id: 'p1',
    key: 'kepala_sekolah',
    label: 'Kepala Sekolah',
    label_ar: null,
    group_key: 'leadership' as const,
    sort_order: 1,
    is_signing: true,
    description: null,
    created_at: '',
    deleted_at: null,
  },
]

function renderModal(onSubmit = vi.fn()) {
  render(
    <AssignModal
      open
      assignment={null}
      presetPositionId="p1"
      // Jabatan belum punya pemegang utama: pemegang baru otomatis utama.
      presetPrimary
      positions={POSITIONS}
      defaultAcademicYearId="y1"
      submitting={false}
      onCancel={() => {}}
      onSubmit={onSubmit}
    />,
  )
  return onSubmit
}

/**
 * Regresi: "sudah ditetapkan tapi tombol Tetapkan masih muncul".
 *
 * Nilai form dulu diisi lewat `useEffect` saat `open` berubah, sementara modal
 * memakai `destroyOnHidden`. Effect mengisi form pada instance yang dirender,
 * lalu instance itu dihancurkan dan diganti instance baru yang render-nya
 * terjadi sebelum effect jalan lagi. Kotak "Pemegang utama" tampil kosong dan
 * yang tersimpan `is_primary: false`, sehingga jabatan tetap terbaca
 * "Belum ditetapkan".
 *
 * Test ini mengunci dua hal: kotak centang sudah tercentang saat modal
 * dibuka, dan nilai itu ikut terkirim tanpa disentuh pengguna.
 */
describe('AssignModal — pemegang utama tidak boleh hilang', () => {
  it('kotak "Pemegang utama" tercentang sejak modal dibuka', async () => {
    renderModal()
    const checkbox = (await screen.findByRole('checkbox', {
      name: /Pemegang utama jabatan/i,
    })) as HTMLInputElement
    expect(checkbox.checked).toBe(true)
  })

  it('nilai is_primary true ikut terkirim tanpa disentuh', async () => {
    const onSubmit = renderModal()

    // AntD Select tidak menerima `change` seperti input biasa: buka daftar
    // lalu pilih opsinya.
    const combos = screen.getAllByRole('combobox')
    fireEvent.mouseDown(combos[1])
    const option = await screen.findByText('Khoirul Anwar')
    fireEvent.click(option)

    // Kotak centang tetap tercentang setelah interaksi lain.
    const checkbox = screen.getByRole('checkbox', { name: /Pemegang utama jabatan/i }) as HTMLInputElement
    expect(checkbox.checked).toBe(true)

    fireEvent.click(screen.getByRole('button', { name: 'Simpan' }))

    await waitFor(() => expect(onSubmit).toHaveBeenCalled())
    expect(onSubmit.mock.calls[0][0].is_primary).toBe(true)
  })
})
