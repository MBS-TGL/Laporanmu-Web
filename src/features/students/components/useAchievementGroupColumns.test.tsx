import { describe, expect, it } from 'vitest'
import { renderHook } from '@testing-library/react'
import { useAchievementGroupColumns } from './useAchievementGroupColumns'

function buildColumns() {
  const { result } = renderHook(() =>
    useAchievementGroupColumns({
      page: 1,
      pageSize: 10,
      canWrite: true,
      canDelete: true,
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

describe('useAchievementGroupColumns', () => {
  // Ambang sama dengan tabel per santri; header/nilai tidak boleh wrap.
  it('memakai lebar kolom yang sudah teruji', () => {
    const columns = buildColumns()
    expect(widthOf(columns, 'no')).toBeGreaterThanOrEqual(64)
    expect(widthOf(columns, 'members')).toBeGreaterThanOrEqual(140)
    expect(widthOf(columns, 'level')).toBeGreaterThanOrEqual(150)
    expect(widthOf(columns, 'date')).toBeGreaterThanOrEqual(130)
    expect(widthOf(columns, 'actions')).toBeGreaterThanOrEqual(132)
  })

  it('kolom Prestasi menyerap sisa lebar kartu', () => {
    expect(hasWidth(buildColumns(), 'title')).toBe(false)
  })

  it('tanggal dirender satu baris', () => {
    const column = buildColumns().find((c) => c.key === 'date')
    const render = column && 'render' in column ? column.render : undefined
    const node = render?.('2026-11-22', {} as never, 0) as {
      props: { style?: Record<string, unknown> }
    }
    expect(node.props.style?.whiteSpace).toBe('nowrap')
  })
})
