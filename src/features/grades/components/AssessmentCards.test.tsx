import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'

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

import { AssessmentCards, SummaryCards } from './AssessmentCards'
import type { AssessmentStudent } from '../types'

afterEach(cleanup)

const student = (id: string, name: string): AssessmentStudent =>
  ({ id, name, registration_code: `STU-${id}` }) as AssessmentStudent

const assessments = [
  { id: 'a1', title: 'Ulangan 1', max_score: 100, assessment_date: '2026-01-10' },
  { id: 'a2', title: 'Ulangan 2', max_score: 50, assessment_date: null },
]

describe('AssessmentCards', () => {
  it('menumpuk ulangan vertikal, tidak sebagai kolom tabel', () => {
    render(
      <AssessmentCards
        students={[student('1', 'Ahmad')]}
        assessments={assessments}
        canWrite
        getScore={() => null}
        isDraft={() => false}
        onChange={() => {}}
        averageOf={() => null}
        averageLabel="Formatif"
        loading={false}
        emptyText="Kosong"
        onEditAssessment={() => {}}
        onDeleteAssessment={() => {}}
      />,
    )

    expect(screen.getByText('Ulangan 1')).toBeTruthy()
    expect(screen.getByText('Ulangan 2')).toBeTruthy()
    // Tabel tidak ikut ter-render di ponsel.
    expect(document.querySelector('table')).toBeNull()
  })

  it('nilai yang sedang diedit ditandai lewat state draft', () => {
    const { container } = render(
      <AssessmentCards
        students={[student('1', 'Ahmad')]}
        assessments={[assessments[0]]}
        canWrite
        getScore={() => 80}
        isDraft={() => true}
        onChange={() => {}}
        averageOf={() => 80}
        averageLabel="Formatif"
        loading={false}
        emptyText="Kosong"
        onEditAssessment={() => {}}
        onDeleteAssessment={() => {}}
      />,
    )

    // AntD menandai draft dengan latar colorPrimaryBg pada input.
    const input = container.querySelector('.ant-input-number')
    expect(input?.getAttribute('style') ?? '').not.toBe('')
  })

  it('readOnly menonaktifkan input nilai', () => {
    render(
      <AssessmentCards
        students={[student('1', 'Ahmad')]}
        assessments={[assessments[0]]}
        canWrite={false}
        getScore={() => 70}
        isDraft={() => false}
        onChange={() => {}}
        averageOf={() => 70}
        averageLabel="Formatif"
        loading={false}
        emptyText="Kosong"
        onEditAssessment={() => {}}
        onDeleteAssessment={() => {}}
      />,
    )

    const input = screen.getByRole('spinbutton') as HTMLInputElement
    expect(input.disabled).toBe(true)
    expect(screen.queryByLabelText('Kelola ulangan')).toBeNull()
  })

  it('memakai teks kosong dari pemanggil', () => {
    render(
      <AssessmentCards
        students={[]}
        assessments={[]}
        canWrite
        getScore={() => null}
        isDraft={() => false}
        onChange={() => {}}
        averageOf={() => null}
        averageLabel="Formatif"
        loading={false}
        emptyText="Belum ada ulangan Formatif"
        onEditAssessment={() => {}}
        onDeleteAssessment={() => {}}
      />,
    )

    expect(screen.getByText('Belum ada ulangan Formatif')).toBeTruthy()
  })
})

describe('SummaryCards', () => {
  const base = {
    students: [student('1', 'Ahmad')],
    formatifLabel: 'Formatif 30%',
    sumatifLabel: 'Sumatif 40%',
    ptsLabel: 'PTS 15%',
    pasLabel: 'PAS 15%',
    kkm: 70,
  }

  it('menandai tuntas bila nilai akhir mencapai KKM', () => {
    render(
      <SummaryCards
        {...base}
        of={() => ({ formatif: 80, sumatif: 80, pts: 80, pas: 80, final: 80 })}
      />,
    )

    expect(screen.getByText(/Tuntas \(KKM 70\)/)).toBeTruthy()
  })

  it('menandai belum tuntas di bawah KKM', () => {
    render(
      <SummaryCards
        {...base}
        of={() => ({ formatif: 50, sumatif: 50, pts: 50, pas: 50, final: 50 })}
      />,
    )

    expect(screen.getByText(/Belum Tuntas \(KKM 70\)/)).toBeTruthy()
  })

  it('nilai kosong tidak diklaim tuntas', () => {
    render(
      <SummaryCards
        {...base}
        of={() => ({ formatif: null, sumatif: null, pts: null, pas: null, final: null })}
      />,
    )

    expect(screen.getByText('Belum Ada Nilai')).toBeTruthy()
    expect(screen.queryByText(/Tuntas/)).toBeNull()
  })
})
