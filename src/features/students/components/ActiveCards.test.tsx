import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { ActiveCards } from './ActiveCards'

afterEach(cleanup)

const actions = { onDetail: vi.fn(), onCard: vi.fn(), onEdit: vi.fn(), onDelete: vi.fn() }

function renderCards(error: boolean) {
  return render(
    <ActiveCards
      rows={[]}
      loading={false}
      error={error}
      privacy={false}
      selectedIds={[]}
      setSelectedIds={vi.fn()}
      canWrite
      canDelete={false}
      actions={actions}
    />,
  )
}

describe('ActiveCards: keadaan kosong', () => {
  it('menulis "gagal dimuat" saat query error, bukan "belum ada"', () => {
    renderCards(true)
    expect(screen.getByText('Data santri gagal dimuat')).toBeTruthy()
    expect(screen.queryByText('Belum ada santri yang cocok')).toBeNull()
  })

  it('tetap menulis "belum ada" saat daftar memang kosong', () => {
    renderCards(false)
    expect(screen.getByText('Belum ada santri yang cocok')).toBeTruthy()
  })
})
