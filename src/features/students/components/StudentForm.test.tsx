import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react'
import type { Student } from '../types'

const data = vi.hoisted(() => ({
  guardians: {} as Record<string, unknown[]>,
}))

vi.mock('../hooks', () => ({
  useClassesBrief: () => ({ data: [], isPending: false }),
  useDormsBrief: () => ({ data: [], isPending: false }),
  useExistingStudentCodes: () => ({ data: [] }),
  useStudentGuardians: (id: string | null | undefined) => ({
    data: id ? data.guardians[id] : undefined,
  }),
}))

vi.mock('../api', () => ({ generateRegistrationCode: () => 'REG-TEST-0001' }))

import { StudentForm } from './StudentForm'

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

function student(overrides: Partial<Student>): Student {
  return {
    id: 's1',
    registration_code: 'REG-1',
    nisn: null,
    nis: null,
    nik: null,
    name: 'Futihah',
    gender: null,
    status: 'active',
    total_points: 0,
    class_id: null,
    dorm_id: null,
    phone: null,
    photo_url: null,
    tags: [],
    wafa_level: null,
    guardian_name: null,
    guardian_relation: null,
    birth_place: null,
    birth_date: null,
    religion: null,
    address: null,
    nickname: null,
    kk_number: null,
    child_status: null,
    child_number: null,
    siblings_count: null,
    home_phone: null,
    origin_school: null,
    origin_graduation_year: null,
    admitted_at: null,
    uniform_size: null,
    graduated_at: null,
    graduation_year: null,
    last_class_id: null,
    deleted_at: null,
    ...overrides,
  }
}

const FUTIHAH = student({
  id: 'futihah',
  name: 'Futihah',
  nisn: '1111222233',
  nik: '3201010101010001',
  address: 'Jl. Kenangan 1',
})
const AKMAL = student({ id: 'akmal', name: 'Akmal' })

data.guardians.futihah = [
  { relation: 'father', name: 'Ayah Futihah', nik: '999' },
  { relation: 'mother', name: 'Ibu Futihah', nik: '888' },
]
data.guardians.akmal = []

/** Pindah santri tanpa menutup modal — kasus paling langsung untuk kebocoran state. */
function SwitchHarness() {
  const [current, setCurrent] = useState(FUTIHAH)
  return (
    <div>
      <button onClick={() => setCurrent(AKMAL)}>pindah</button>
      <StudentForm open student={current} submitting={false} onCancel={() => {}} onSubmit={() => {}} />
    </div>
  )
}

/** Alur nyata: simpan/tutup modal santri pertama, lalu buka santri kedua. */
function ReopenHarness() {
  const [current, setCurrent] = useState(FUTIHAH)
  const [open, setOpen] = useState(true)
  return (
    <div>
      <button onClick={() => setOpen(false)}>tutup</button>
      <button
        onClick={() => {
          setCurrent(AKMAL)
          setOpen(true)
        }}
      >
        lanjut
      </button>
      <StudentForm open={open} student={current} submitting={false} onCancel={() => {}} onSubmit={() => {}} />
    </div>
  )
}

function valueOf(id: string) {
  return (document.getElementById(id) as HTMLInputElement).value
}

function expectCleared() {
  expect(valueOf('nisn')).toBe('')
  expect(valueOf('nik')).toBe('')
  expect(valueOf('address')).toBe('')
  expect(valueOf('guardian_fields_father_name')).toBe('')
  expect(valueOf('guardian_fields_father_nik')).toBe('')
  expect(valueOf('guardian_fields_mother_name')).toBe('')
  expect(valueOf('guardian_fields_mother_nik')).toBe('')
}

afterEach(cleanup)

describe('StudentForm — data santri sebelumnya tidak boleh tertinggal', () => {
  it('mengosongkan field pribadi dan blok orang tua saat santri berganti', async () => {
    render(<SwitchHarness />)

    await waitFor(() => expect(valueOf('nisn')).toBe('1111222233'))
    expect(valueOf('nik')).toBe('3201010101010001')
    expect(valueOf('address')).toBe('Jl. Kenangan 1')
    expect(valueOf('guardian_fields_father_name')).toBe('Ayah Futihah')
    expect(valueOf('guardian_fields_mother_name')).toBe('Ibu Futihah')

    fireEvent.click(document.querySelector('button')!)

    await waitFor(() => expect(valueOf('name')).toBe('Akmal'))
    expectCleared()
  })

  it('placeholder blok orang tua memakai istilah Indonesia', async () => {
    render(<SwitchHarness />)

    await waitFor(() => expect(valueOf('guardian_fields_father_name')).toBe('Ayah Futihah'))
    const placeholder = (id: string) =>
      (document.getElementById(id) as HTMLInputElement).placeholder
    expect(placeholder('guardian_fields_father_name')).toBe('Nama ayah')
    expect(placeholder('guardian_fields_mother_name')).toBe('Nama ibu')
    expect(placeholder('guardian_fields_guardian_name')).toBe('Nama wali')
  })

  it('tidak membawa data saat modal ditutup lalu dibuka untuk santri lain', async () => {
    render(<ReopenHarness />)

    await waitFor(() => expect(valueOf('nisn')).toBe('1111222233'))
    expect(valueOf('guardian_fields_mother_name')).toBe('Ibu Futihah')

    fireEvent.click(
      [...document.querySelectorAll('button')].find((b) => b.textContent === 'tutup')!,
    )
    await waitFor(() => expect(document.getElementById('nisn')).toBeNull())

    fireEvent.click(
      [...document.querySelectorAll('button')].find((b) => b.textContent === 'lanjut')!,
    )
    await waitFor(() => expect(valueOf('name')).toBe('Akmal'))
    expectCleared()
  })
})
