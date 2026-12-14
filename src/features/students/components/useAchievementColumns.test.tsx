import { describe, expect, it } from 'vitest'
import { renderHook } from '@testing-library/react'
import { useAchievementColumns } from './useAchievementColumns'
import type { Achievement } from '../../extras/api'

function buildColumns() {
  const { result } = renderHook(() =>
    useAchievementColumns({
      page: 1,
      pageSize: 10,
      canWrite: true,
      canDelete: true,
      onDetail: () => {},
      onEdit: () => {},
      onArchive: () => {},
    }),
  )
  return result.current
}

const widthOf = (columns: ReturnType<typeof buildColumns>, key: string) => {
  const column = columns.find((c) => c.key === key)
  return column && 'width' in column ? Number(column.width) : undefined
}

const hasWidth = (columns: ReturnType<typeof buildColumns>, key: string) => {
  const column = columns.find((c) => c.key === key)
  return !!column && 'width' in column && column.width !== undefined
}

describe('useAchievementColumns', () => {
  // Padding sel 16px per sisi memakan 32px. Lebar di bawah ambang ini membuat
  // header atau nilai pecah dua baris, sehingga tinggi baris tidak seragam.
  it('kolom No cukup lebar untuk header "NO" satu baris', () => {
    expect(widthOf(buildColumns(), 'no')).toBeGreaterThanOrEqual(64)
  })

  it('kolom Tanggal cukup lebar untuk "22 Nov 2026"', () => {
    expect(widthOf(buildColumns(), 'date')).toBeGreaterThanOrEqual(130)
  })

  it('kolom Tingkat cukup lebar untuk "Kabupaten/Kota" dan "Juara Harapan 1"', () => {
    expect(widthOf(buildColumns(), 'level')).toBeGreaterThanOrEqual(150)
  })

  it('kolom Aksi memuat tiga tombol ikon 32px + padding sel', () => {
    expect(widthOf(buildColumns(), 'actions')).toBeGreaterThanOrEqual(132)
  })

  it('kolom Santri dan Prestasi menyerap sisa lebar kartu', () => {
    const columns = buildColumns()
    expect(hasWidth(columns, 'name')).toBe(false)
    expect(hasWidth(columns, 'title')).toBe(false)
  })

  it('tanggal dirender satu baris', () => {
    const columns = buildColumns()
    const column = columns.find((c) => c.key === 'date')
    const render = column && 'render' in column ? column.render : undefined
    const node = render?.('2026-11-22', {} as Achievement, 0) as { props: { style?: Record<string, unknown> } }
    expect(node.props.style?.whiteSpace).toBe('nowrap')
  })
})
