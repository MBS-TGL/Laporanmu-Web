import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { StatChip } from './StatChip'

afterEach(cleanup)

describe('StatChip: nilai gagal', () => {
  it('menulis "Gagal" alih-alih angka yang bisa dibaca nol', () => {
    render(<StatChip icon={<span />} label="Total Santri" value={0} error />)
    expect(screen.getByText('Gagal')).toBeTruthy()
    expect(screen.queryByText('0')).toBeNull()
  })

  it('chip nol yang gagal tidak disembunyikan oleh hideIfZero', () => {
    render(<StatChip icon={<span />} label="Berisiko" value={0} error hideIfZero />)
    expect(screen.getByText('Gagal')).toBeTruthy()
  })
})
