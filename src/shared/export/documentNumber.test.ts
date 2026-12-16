import { afterEach, describe, expect, it, vi } from 'vitest'

const { rpcMock } = vi.hoisted(() => ({ rpcMock: vi.fn() }))

vi.mock('../../lib/supabase', () => ({ supabase: { rpc: rpcMock } }))

import { issueReportDocumentNumber } from './documentNumber'

afterEach(() => {
  rpcMock.mockReset()
})

describe('issueReportDocumentNumber', () => {
  it('memakai nomor urut dari RPC next_export_number', async () => {
    rpcMock.mockResolvedValue({
      data: { number: 'LAP/DATA-SANTRI/001/XII/2026', seq: 1, period_key: '2026', code: 'DATA-SANTRI' },
      error: null,
    })

    const number = await issueReportDocumentNumber('Data Santri', new Date(2026, 11, 14, 14, 30))

    expect(number).toBe('LAP/DATA-SANTRI/001/XII/2026')
    expect(rpcMock).toHaveBeenCalledWith('next_export_number', {
      p_code: 'DATA-SANTRI',
      p_date: '2026-12-14',
    })
  })

  it('jatuh ke nomor berbasis waktu bila RPC gagal', async () => {
    rpcMock.mockResolvedValue({ data: null, error: { message: 'function not found' } })

    const number = await issueReportDocumentNumber('Data Santri', new Date(2026, 11, 14, 14, 32, 5))

    expect(number).toBe('LAP/DATA-SANTRI/20261214-143205')
  })

  it('jatuh ke nomor berbasis waktu bila RPC tidak mengembalikan nomor', async () => {
    rpcMock.mockResolvedValue({ data: {}, error: null })

    const number = await issueReportDocumentNumber('Data Santri', new Date(2026, 0, 2, 3, 4, 5))

    expect(number).toBe('LAP/DATA-SANTRI/20260102-030405')
  })
})
