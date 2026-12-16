import { App } from 'antd'
import {
  useDeleteAcademicYear,
  useLockAcademicYear,
  useSetActiveAcademicYear,
  useUnlockAcademicYear,
} from './hooks'
import type { AcademicYear } from './types'

interface YearItemActionsOptions {
  classCounts: Map<string, number>
  onDeleted: (id: string) => void
}

export function useYearItemActions({ classCounts, onDeleted }: YearItemActionsOptions) {
  const { message, modal } = App.useApp()
  const deleteMutation = useDeleteAcademicYear()
  const setActiveMutation = useSetActiveAcademicYear()
  const lockMutation = useLockAcademicYear()
  const unlockMutation = useUnlockAcademicYear()

  const handleDelete = (year: AcademicYear) => {
    const used = classCounts.get(year.id) ?? 0
    if (used > 0) {
      modal.warning({
        title: 'Tahun akademik masih dipakai',
        content: `"${year.name}" masih terikat ${used} kelas. Arsipkan atau pindahkan kelasnya dulu sebelum menghapus.`,
        okText: 'Mengerti',
      })
      return
    }
    deleteMutation
      .mutateAsync(year.id)
      .then(() => {
        message.success('Tahun akademik dihapus')
        onDeleted(year.id)
      })
      .catch((err: Error) => message.error(err.message || 'Gagal menghapus'))
  }

  const handleSetActive = (id: string) => {
    setActiveMutation.mutate(id, {
      onSuccess: () => message.success('Tahun akademik diaktifkan'),
      onError: (err: Error) => message.error(err.message || 'Gagal mengaktifkan'),
    })
  }

  const handleLock = (year: AcademicYear) => {
    lockMutation.mutate(year.id, {
      onSuccess: () => message.success(`"${year.name}" dikunci, data periode ini tidak dapat diubah`),
      onError: (err: Error) => message.error(err.message || 'Gagal mengunci tahun akademik'),
    })
  }

  const handleUnlock = (year: AcademicYear) => {
    unlockMutation.mutate(year.id, {
      onSuccess: () => message.success(`"${year.name}" dibuka kembali`),
      onError: (err: Error) => message.error(err.message || 'Gagal membuka tahun akademik'),
    })
  }

  return {
    handleDelete,
    handleSetActive,
    handleLock,
    handleUnlock,
    deleteMutation,
    setActiveMutation,
    lockMutation,
    unlockMutation,
  }
}
