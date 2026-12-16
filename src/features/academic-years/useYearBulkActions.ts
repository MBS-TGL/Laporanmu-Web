import { App } from 'antd'
import { useMemo } from 'react'
import {
  useBulkDeleteAcademicYears,
  useBulkLockAcademicYears,
  useBulkUnlockAcademicYears,
} from './hooks'
import type { AcademicYear } from './types'

interface YearBulkActionsOptions {
  allYears: AcademicYear[]
  classCounts: Map<string, number>
  selectedIds: string[]
  clearSelection: () => void
}

export function useYearBulkActions({
  allYears,
  classCounts,
  selectedIds,
  clearSelection,
}: YearBulkActionsOptions) {
  const { message, modal } = App.useApp()
  const bulkDeleteMutation = useBulkDeleteAcademicYears()
  const bulkLockMutation = useBulkLockAcademicYears()
  const bulkUnlockMutation = useBulkUnlockAcademicYears()

  const selectedYears = useMemo(
    () => allYears.filter((year) => selectedIds.includes(year.id)),
    [allYears, selectedIds],
  )
  const unlockedSelectedIds = useMemo(
    () => selectedYears.filter((year) => !year.is_locked).map((year) => year.id),
    [selectedYears],
  )
  const lockedSelectedIds = useMemo(
    () => selectedYears.filter((year) => year.is_locked).map((year) => year.id),
    [selectedYears],
  )
  const usedSelectedYears = useMemo(
    () => selectedYears.filter((year) => (classCounts.get(year.id) ?? 0) > 0),
    [selectedYears, classCounts],
  )

  const handleBulkLock = () => {
    if (unlockedSelectedIds.length === 0) return
    bulkLockMutation.mutate(unlockedSelectedIds, {
      onSuccess: (result) => {
        if (result.failures.length > 0) {
          message.warning(
            `${result.done} periode dikunci, ${result.failures.length} gagal: ${result.failures[0]}`,
          )
        } else {
          message.success(`${result.done} periode dikunci`)
        }
        clearSelection()
      },
      onError: (err: Error) => message.error(err.message || 'Gagal mengunci periode'),
    })
  }

  const handleBulkUnlock = () => {
    if (lockedSelectedIds.length === 0) return
    bulkUnlockMutation.mutate(lockedSelectedIds, {
      onSuccess: (result) => {
        if (result.failures.length > 0) {
          message.warning(
            `${result.done} periode dibuka, ${result.failures.length} gagal: ${result.failures[0]}`,
          )
        } else {
          message.success(`${result.done} periode dibuka kembali`)
        }
        clearSelection()
      },
      onError: (err: Error) => message.error(err.message || 'Gagal membuka kunci periode'),
    })
  }

  const handleBulkDelete = () => {
    if (usedSelectedYears.length > 0) {
      modal.warning({
        title: 'Sebagian periode masih dipakai',
        content: `${usedSelectedYears
          .map((year) => `${year.name} (${classCounts.get(year.id) ?? 0} kelas)`)
          .join(', ')} masih terikat kelas. Pisahkan kelasnya dulu sebelum menghapus.`,
        okText: 'Mengerti',
      })
      return
    }
    const ids = selectedYears.map((year) => year.id)
    bulkDeleteMutation.mutate(ids, {
      onSuccess: () => {
        message.success(`${ids.length} periode dihapus`)
        clearSelection()
      },
      onError: (err: Error) => message.error(err.message || 'Gagal menghapus periode'),
    })
  }

  return {
    unlockedSelectedIds,
    lockedSelectedIds,
    usedSelectedYears,
    handleBulkLock,
    handleBulkUnlock,
    handleBulkDelete,
    bulkLockMutation,
    bulkUnlockMutation,
    bulkDeleteMutation,
  }
}
