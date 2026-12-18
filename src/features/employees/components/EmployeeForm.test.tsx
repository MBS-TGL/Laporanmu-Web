import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { App as AntApp } from 'antd'

Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: (query: string) => ({
    matches: true,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  }),
})

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
globalThis.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver

vi.mock('../hooks', () => ({
  useEmployeeCategories: () => ({ data: undefined }),
}))
vi.mock('../api', () => ({
  nbmExists: vi.fn(async () => false),
}))
vi.mock('./CategoryManagerModal', () => ({
  CategoryManagerModal: () => null,
}))

import { EmployeeForm } from './EmployeeForm'

afterEach(cleanup)

function renderForm() {
  const onSubmit = vi.fn()
  render(
    <AntApp>
      <EmployeeForm
        open
        teacher={null}
        submitting={false}
        onCancel={vi.fn()}
        onSubmit={onSubmit}
      />
    </AntApp>,
  )
  return onSubmit
}

describe('EmployeeForm', () => {
  it('menampilkan data inti dan tiga tab dengan jumlah field terisi', async () => {
    renderForm()

    expect(screen.getByLabelText('Nama Lengkap')).toBeTruthy()
    expect(screen.getByText('Tipe Tugas')).toBeTruthy()
    expect(screen.getByRole('tab', { name: /Identitas & Kontak/ })).toBeTruthy()
    expect(screen.getByRole('tab', { name: /Kepegawaian & Pendidikan/ })).toBeTruthy()
    expect(screen.getByRole('tab', { name: /Presensi & Catatan/ })).toBeTruthy()
    expect(screen.getByText('0% Lengkap')).toBeTruthy()
    expect(await screen.findByText('0/12')).toBeTruthy()
    expect(await screen.findByText('2/9')).toBeTruthy()
    expect(await screen.findByText('1/4')).toBeTruthy()
    expect(screen.getByLabelText('Status Aktif')).toBeTruthy()
    expect((screen.getByRole('radio', { name: 'Laki-laki' }) as HTMLInputElement).checked).toBe(false)
    expect((screen.getByRole('radio', { name: 'Perempuan' }) as HTMLInputElement).checked).toBe(false)
  })

  it('kelengkapan baru mulai dari 0% lalu naik sesuai field terisi', async () => {
    renderForm()
    expect(screen.getByText('0% Lengkap')).toBeTruthy()

    fireEvent.change(screen.getByLabelText('Nama Lengkap'), { target: { value: 'Ustadz Ahmad' } })
    await waitFor(() => expect(screen.getByText('6% Lengkap')).toBeTruthy())
  })

  it('jumlah field per tab ikut berubah saat diisi', async () => {
    renderForm()

    fireEvent.change(screen.getByLabelText('NIK'), { target: { value: '3201010101010001' } })
    await waitFor(() => expect(screen.getByText('1/12')).toBeTruthy())

    fireEvent.click(screen.getByRole('tab', { name: /Kepegawaian & Pendidikan/ }))
    await waitFor(() =>
      expect(screen.getByRole('tab', { name: /Kepegawaian & Pendidikan/ }).getAttribute('aria-selected')).toBe(
        'true',
      ),
    )
    fireEvent.change(screen.getByLabelText('Mata Pelajaran'), { target: { value: 'Matematika' } })
    await waitFor(() => expect(screen.getByText('3/9')).toBeTruthy())
  })

  it('pindah ke tab yang menyimpan error saat submit gagal', async () => {
    renderForm()
    fireEvent.click(screen.getByRole('tab', { name: /Presensi & Catatan/ }))
    expect(screen.getByRole('tab', { name: /Presensi & Catatan/ }).getAttribute('aria-selected')).toBe('true')

    fireEvent.change(screen.getByLabelText('NIK'), { target: { value: 'tidak valid' } })
    fireEvent.click(screen.getByRole('button', { name: 'Simpan' }))

    await waitFor(() =>
      expect(screen.getByRole('tab', { name: /Identitas & Kontak/ }).getAttribute('aria-selected')).toBe(
        'true',
      ),
    )
    expect(await screen.findByText('NIK hanya angka')).toBeTruthy()
  })

  it('tetap mengirim nilai field dari tab yang tidak aktif', async () => {
    const onSubmit = renderForm()

    fireEvent.change(screen.getByLabelText('Nama Lengkap'), { target: { value: 'Ustadz Ahmad' } })
    fireEvent.change(screen.getByLabelText('NIK'), { target: { value: '320101' } })
    fireEvent.click(screen.getByRole('button', { name: 'Simpan' }))

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
    expect(onSubmit.mock.calls[0][0]).toMatchObject({ name: 'Ustadz Ahmad', nik: '320101' })
  })

  it('checkbox alamat menyalin KTP ke domisili, dan memisahkan field saat dilepas', async () => {
    const onSubmit = renderForm()
    const checkbox = screen.getByLabelText('Alamat domisili sama dengan KTP') as HTMLInputElement
    expect(checkbox.checked).toBe(true)
    expect(screen.getByLabelText('Alamat KTP & Domisili')).toBeTruthy()
    expect(screen.queryByLabelText('Alamat Domisili')).toBeNull()

    fireEvent.change(screen.getByLabelText('Nama Lengkap'), { target: { value: 'Ustadz Ahmad' } })
    fireEvent.change(screen.getByLabelText('Alamat KTP & Domisili'), { target: { value: 'Jl. KTP 1' } })
    fireEvent.click(screen.getByRole('button', { name: 'Simpan' }))
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
    expect(onSubmit.mock.calls[0][0]).toMatchObject({ address: 'Jl. KTP 1', ktp_address: 'Jl. KTP 1' })

    cleanup()
    const onSubmitSeparated = renderForm()
    fireEvent.click(screen.getByLabelText('Alamat domisili sama dengan KTP'))
    fireEvent.change(screen.getByLabelText('Nama Lengkap'), { target: { value: 'Ustadz Ahmad' } })
    fireEvent.change(screen.getByLabelText('Alamat KTP'), { target: { value: 'Jl. KTP 1' } })
    fireEvent.change(screen.getByLabelText('Alamat Domisili'), { target: { value: 'Jl. Domisili 2' } })
    fireEvent.click(screen.getByRole('button', { name: 'Simpan' }))
    await waitFor(() => expect(onSubmitSeparated).toHaveBeenCalledTimes(1))
    expect(onSubmitSeparated.mock.calls[0][0]).toMatchObject({
      address: 'Jl. Domisili 2',
      ktp_address: 'Jl. KTP 1',
    })
  })
})
