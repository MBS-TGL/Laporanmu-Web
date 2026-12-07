import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { ConfigProvider } from 'antd'
import { EntryGrid } from './EntryGrid'
import type { Criterion } from '../constants'
import type { ReportCardStudent, ReportCardType } from '../types'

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

const student: ReportCardStudent = {
  id: 's1',
  name: 'SHAFIYA RAMADHANI',
  registration_code: '10A-01',
  gender: 'P',
  dorm_id: null,
  guardian_name: null,
  dorms: null,
}

const criteria: Criterion[] = [
  { key: 'wafa', label: 'Wafa' },
  { key: 'tahfidz_juz_30', label: "Tahfidz Al-Qur'an Juz 30" },
]

function renderGrid(type: ReportCardType) {
  const onOpenExtras = vi.fn()
  render(
    <ConfigProvider>
      <EntryGrid
        students={[student]}
        criteria={criteria}
        type={type}
        maxScore={100}
        showBehavior={false}
        canWrite
        canDelete={false}
        behaviorByStudent={new Map()}
        dirtyIds={new Set()}
        focusRequest={null}
        hasClassStudents
        getScore={() => null}
        isRowComplete={() => false}
        hafalanById={new Map()}
        supportById={new Map()}
        onCommitScore={() => {}}
        onOpenExtras={onOpenExtras}
        onResetRow={() => {}}
        onClearFilters={() => {}}
        onUndo={() => {}}
        onRedo={() => {}}
        onPasteScores={() => {}}
      />
    </ConfigProvider>,
  )
  return { onOpenExtras }
}

describe('EntryGrid — akses drawer rapor lisan', () => {
  it('rapor lisan menyediakan tombol data pendukung (pintu capaian juz)', () => {
    const { onOpenExtras } = renderGrid('pondok_oral')
    const button = screen.getByLabelText(`Data pendukung ${student.name}`)
    fireEvent.click(button)
    expect(onOpenExtras).toHaveBeenCalledWith(student)
  })

  it('hanya ada satu pintu: tombol hafalan terpisah sudah dihapus', () => {
    renderGrid('pondok_oral')
    expect(screen.queryByLabelText(`Hafalan ${student.name}`)).toBeNull()
  })

  it('rapor non-lisan tetap memakai tombol data pendukung yang sama', () => {
    const { onOpenExtras } = renderGrid('pondok_subject')
    const button = screen.getByLabelText(`Data pendukung ${student.name}`)
    fireEvent.click(button)
    expect(onOpenExtras).toHaveBeenCalledWith(student)
  })
})
