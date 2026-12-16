import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { ProfileTab } from './ProfileTab'
import type { ProfileRow } from '../tracerTypes'

const row = (over: Partial<ProfileRow['student']> = {}): ProfileRow => ({
  student: {
    id: 's1',
    name: 'Futihah Qudrotin Mukhlisah',
    registration_code: 'ALM-2026-3892',
    nisn: '0108814501',
    graduation_year: 2026,
    level: 'SMA',
    ...over,
  },
  profile: null,
})

const baseProps = {
  loading: false,
  isError: false,
  canWrite: true,
  pagination: { current: 1, pageSize: 10, total: 47, onChange: vi.fn() },
  totalRows: 47,
  hasActiveFilter: false,
  onEdit: vi.fn(),
  onClearFilters: vi.fn(),
}

/** Render ke string: cukup untuk memastikan apa yang benar-benar tampil. */
const html = (props: Parameters<typeof ProfileTab>[0]) =>
  renderToStaticMarkup(createElement(ProfileTab, props))

describe('ProfileTab (mobile)', () => {
  it('menampilkan kontrol halaman saat data lebih dari satu halaman', () => {
    const out = html({ ...baseProps, rows: [row()], isMobile: true })
    // 47 alumni / 10 per halaman = butuh navigasi, bukan 10 baris pertama saja.
    expect(out).toContain('ant-pagination')
  })

  it('tidak menampilkan kontrol halaman bila data muat satu halaman', () => {
    const out = html({
      ...baseProps,
      rows: [row()],
      isMobile: true,
      pagination: { current: 1, pageSize: 10, total: 4, onChange: vi.fn() },
      totalRows: 4,
    })
    expect(out).not.toContain('ant-pagination')
  })

  it('membaca nilai pagination yang valid (bukan `false`)', () => {
    const out = html({ ...baseProps, rows: [row()], isMobile: true })
    expect(out).toContain('ant-pagination')
  })

  it('menampilkan status kegiatan dari profil', () => {
    const out = html({
      ...baseProps,
      rows: [
        {
          ...row(),
          profile: {
            id: 'p1',
            student_id: 's1',
            graduation_year: 2026,
            current_status: 'studying',
            institution: 'Universitas Jember',
            program: 'Teknik Informatika',
            city: 'Jember',
            phone: null,
            email: null,
            note: null,
            verified_at: null,
            deleted_at: null,
          },
        },
      ],
      isMobile: true,
    })
    expect(out).toContain('Kuliah')
    expect(out).toContain('Universitas Jember')
  })

  it('menulis "Belum diisi" untuk alumni tanpa profil', () => {
    const out = html({ ...baseProps, rows: [row()], isMobile: true })
    expect(out).toContain('Belum diisi')
  })

  it('status tak dikenal di DB tidak membuat render gagal', () => {
    const out = html({
      ...baseProps,
      rows: [
        {
          ...row(),
          // Nilai lama/di luar daftar: harus jatuh ke label "Belum diketahui".
          profile: {
            id: 'p2',
            student_id: 's1',
            graduation_year: null,
            current_status: 'entah' as never,
            institution: null,
            program: null,
            city: null,
            phone: null,
            email: null,
            note: null,
            verified_at: null,
            deleted_at: null,
          },
        },
      ],
      isMobile: true,
    })
    expect(out).toContain('Belum diketahui')
  })

  it('empty state jujur saat gagal memuat, bukan "belum ada alumni"', () => {
    const out = html({ ...baseProps, rows: [], isMobile: true, isError: true, totalRows: 0 })
    expect(out).toContain('Gagal memuat')
    expect(out).not.toContain('Belum ada alumni lulus')
  })
})
