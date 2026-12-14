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

import { App } from 'antd'
import { AchievementModal } from './AchievementModal'

afterEach(cleanup)

function renderModal(onSubmit = vi.fn()) {
  render(
    <App>
      <AchievementModal
        saving={false}
        onClose={() => {}}
        onSubmit={onSubmit}
        studentSlot={<div data-testid="student-slot">Pilih satu santri</div>}
        groupSlot={<div data-testid="group-slot">Pilih banyak santri</div>}
        groupCount={3}
        validateSelection={() => null}
      />
    </App>,
  )
  return onSubmit
}

describe('AchievementModal', () => {
  it('mulai dari mode individu dan menampilkan pemilih satu santri', () => {
    renderModal()
    expect(screen.getByTestId('student-slot')).toBeTruthy()
    expect(screen.queryByTestId('group-slot')).toBeNull()
  })

  it('mode kelompok menampilkan pemilih banyak santri dan jumlah penerima', () => {
    renderModal()
    fireEvent.click(screen.getByText('Kelompok'))

    expect(screen.getByTestId('group-slot')).toBeTruthy()
    expect(screen.getByText('Prestasi ini dicatat untuk 3 santri.')).toBeTruthy()
  })

  it('menyimpan dengan mode kelompok meneruskan mode ke pemanggil', async () => {
    const onSubmit = renderModal()
    fireEvent.change(screen.getByLabelText('Nama prestasi'), {
      target: { value: 'Juara 1 Futsal Beregu' },
    })
    fireEvent.click(screen.getByText('Kelompok'))
    fireEvent.click(screen.getByRole('button', { name: 'Simpan' }))

    await waitFor(() => expect(onSubmit).toHaveBeenCalled())
    expect(onSubmit.mock.calls[0][1]).toBe('group')
  })
})
