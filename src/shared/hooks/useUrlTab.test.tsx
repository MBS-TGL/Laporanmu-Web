import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { useUrlTab, type UseUrlTabOptions } from './useUrlTab'

afterEach(cleanup)

function Probe({ defaultTab, options }: { defaultTab: string; options?: UseUrlTabOptions }) {
  const { tab } = useUrlTab(defaultTab, options)
  const location = useLocation()
  return (
    <>
      <div data-testid="tab">{tab}</div>
      <div data-testid="search">{location.search}</div>
    </>
  )
}

function renderAt(entry: string, defaultTab = 'report-cards', options?: UseUrlTabOptions) {
  return render(
    <MemoryRouter initialEntries={[entry]}>
      <Probe defaultTab={defaultTab} options={options} />
    </MemoryRouter>,
  )
}

describe('useUrlTab', () => {
  it('membaca tab dari ?tab= tanpa menulis default ke URL', () => {
    const { getByTestId } = renderAt('/report-cards')
    expect(getByTestId('tab').textContent).toBe('report-cards')
    expect(getByTestId('search').textContent).toBe('')
  })

  it('memetakan legacy ?tab= dan menulis ulang URL', async () => {
    const { getByTestId } = renderAt('/students?tab=arsip', 'active', {
      keys: ['active', 'archive'],
      legacy: { arsip: 'archive' },
    })
    expect(getByTestId('tab').textContent).toBe('archive')
    await waitFor(() => expect(getByTestId('search').textContent).toBe('?tab=archive'))
  })

  it('memetakan legacy ?section=template ke tab template dan menghapus section', async () => {
    const { getByTestId } = renderAt('/report-cards?section=template', 'report-cards', {
      legacy: { raport: 'report-cards', arsip: 'archive' },
      settings: 'template',
    })
    expect(getByTestId('tab').textContent).toBe('template')
    await waitFor(() => expect(getByTestId('search').textContent).toBe('?tab=template'))
  })

  it('memberi prioritas ?tab= dibanding ?section=', async () => {
    const { getByTestId } = renderAt('/report-cards?section=template&tab=archive', 'report-cards', {
      legacy: { raport: 'report-cards', arsip: 'archive' },
      settings: 'template',
    })
    expect(getByTestId('tab').textContent).toBe('archive')
    await waitFor(() => expect(getByTestId('search').textContent).toBe('?tab=archive'))
  })

  it('jatuh ke default untuk key yang tidak dikenal', () => {
    renderAt('/students?tab=ngawur', 'active', { keys: ['active', 'archive'] })
    expect(screen.getByTestId('tab').textContent).toBe('active')
  })
})
