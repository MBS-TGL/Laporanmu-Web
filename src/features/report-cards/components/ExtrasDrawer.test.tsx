import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { ConfigProvider } from 'antd'
import { ExtrasDrawer } from './ExtrasDrawer'
import type { ReportCardType, ReportCardStudent } from '../types'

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

afterEach(cleanup)

vi.mock('../../extracurricular/hooks', () => ({
  useActivityByStudent: () => ({ data: [], isPending: false }),
}))

const student: ReportCardStudent = {
  id: 's1',
  name: 'SHAFIYA RAMADHANI',
  registration_code: '10A-01',
  gender: 'P',
  dorm_id: null,
  guardian_name: null,
  dorms: null,
}

function renderDrawer(type: ReportCardType) {
  render(
    <ConfigProvider>
      <ExtrasDrawer
        open
        student={student}
        type={type}
        semesterInitial={{ scores: {}, oral_juz: [30, 29] }}
        onClose={() => {}}
        onSaveMonthly={() => {}}
        onSaveSemester={() => {}}
      />
    </ConfigProvider>,
  )
}

// Drawer antd butuh ~2,5 detik untuk mount di mesin ini; batas 5 detik bawaan
// gagal saat suite penuh berjalan paralel. Batas dinaikkan agar tidak rapuh,
// bukan untuk menutupi test yang lambat selamanya.
const TIMEOUT = 20000

describe('ExtrasDrawer — pemilih capaian juz', () => {
  it('rapor lisan menampilkan bagian Capaian Juz', () => {
    renderDrawer('pondok_oral')
    expect(screen.getByText('Capaian Juz (Rapor Lisan)')).toBeTruthy()
    expect(screen.getByLabelText('Capaian juz rapor lisan')).toBeTruthy()
  }, TIMEOUT)

  it('juz yang sudah tersimpan tampil sebagai pilihan', () => {
    renderDrawer('pondok_oral')
    expect(screen.getByText('Juz 30')).toBeTruthy()
    expect(screen.getByText('Juz 29')).toBeTruthy()
  }, TIMEOUT)

  it('rapor non-lisan tidak menampilkan bagian Capaian Juz', () => {
    renderDrawer('pondok_subject')
    expect(screen.queryByText('Capaian Juz (Rapor Lisan)')).toBeNull()
  })

  it('rapor lisan & tulis tidak menampilkan Fisik, Kehadiran, Sholat, atau Ekskul', () => {
    for (const type of ['pondok_oral', 'pondok_subject'] as const) {
      renderDrawer(type)
      for (const label of ['Fisik', 'Kehadiran (hari)', 'Sholat', 'Ekstrakurikuler']) {
        expect(screen.queryByText(label)).toBeNull()
      }
      cleanup()
    }
  }, TIMEOUT)

  it('rapor bulanan tetap menampilkan Fisik, Kehadiran, dan Sholat', () => {
    renderDrawer('monthly')
    expect(screen.getByText('Fisik')).toBeTruthy()
    expect(screen.getByText('Kehadiran (hari)')).toBeTruthy()
    expect(screen.getByText('Sholat')).toBeTruthy()
  }, TIMEOUT)
})
