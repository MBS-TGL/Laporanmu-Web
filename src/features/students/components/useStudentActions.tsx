import { useRef } from 'react'
import type { Dispatch, SetStateAction } from 'react'
import { App, Button } from 'antd'
import type {
  useBulkDeleteStudents,
  useBulkRestoreStudents,
  useCreateStudent,
  useDeleteStudent,
  useGenerateStudentPins,
  useSaveStudentGuardians,
  useStudentStats,
  useStudents,
  useUpdateStudent,
} from '../hooks'
import type { Student, StudentFormValues } from '../types'

interface StudentActionMutations {
  create: ReturnType<typeof useCreateStudent>
  update: ReturnType<typeof useUpdateStudent>
  saveGuardians: ReturnType<typeof useSaveStudentGuardians>
  generatePins: ReturnType<typeof useGenerateStudentPins>
  remove: ReturnType<typeof useDeleteStudent>
  bulkDelete: ReturnType<typeof useBulkDeleteStudents>
  bulkRestore: ReturnType<typeof useBulkRestoreStudents>
}

interface UseStudentActionsParams {
  editing: Student | null
  privacy: boolean
  selectedIds: string[]
  setEditing: Dispatch<SetStateAction<Student | null>>
  setPrivacy: Dispatch<SetStateAction<boolean>>
  setFormOpen: Dispatch<SetStateAction<boolean>>
  setImportOpen: Dispatch<SetStateAction<boolean>>
  setExportOpen: Dispatch<SetStateAction<boolean>>
  setExportScope: Dispatch<SetStateAction<'filtered' | 'selected'>>
  setSelectedIds: Dispatch<SetStateAction<string[]>>
  setDetail: Dispatch<SetStateAction<Student | null>>
  mutations: StudentActionMutations
  studentsQuery: ReturnType<typeof useStudents>
  statsQuery: ReturnType<typeof useStudentStats>
}

/** Handler mutasi & aksi umum tab Santri Aktif, dipisah dari shell halaman. */
export function useStudentActions({
  editing,
  privacy,
  selectedIds,
  setEditing,
  setPrivacy,
  setFormOpen,
  setImportOpen,
  setExportOpen,
  setExportScope,
  setSelectedIds,
  setDetail,
  mutations,
  studentsQuery,
  statsQuery,
}: UseStudentActionsParams) {
  const { message } = App.useApp()
  const toastSeqRef = useRef(0)

  const showUndoToast = (ids: string[], count: number) => {
    const key = `undo-${++toastSeqRef.current}`
    message.open({
      key,
      type: 'success',
      duration: 6,
      content: (
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <span>{count === 1 ? '1 santri diarsipkan' : `${count} santri diarsipkan`}</span>
          <Button
            size="small"
            type="primary"
            onClick={() => {
              message.destroy(key)
              mutations.bulkRestore.mutate(ids, {
                onSuccess: () =>
                  message.success(count === 1 ? 'Santri dipulihkan' : `${count} santri dipulihkan`),
                onError: (err: Error) => message.error(err.message || 'Gagal memulihkan santri'),
              })
            }}
          >
            Batalkan
          </Button>
        </div>
      ),
    })
  }

  const handleSubmit = (values: StudentFormValues) => {
    const onError = (err: Error) => message.error(err.message || 'Gagal menyimpan santri')
    const persistGuardians = (studentId: string) => {
      if (!editing && !values.guardians?.length) return Promise.resolve()
      return mutations.saveGuardians.mutateAsync({ studentId, rows: values.guardians ?? [] })
    }
    if (editing) {
      mutations.update.mutate(
        { id: editing.id, values },
        {
          onSuccess: (updated) => {
            persistGuardians(updated.id)
              .then(() => {
                message.success('Santri diperbarui')
                setFormOpen(false)
                setDetail((current) => (current?.id === updated.id ? updated : current))
              })
              .catch((err: Error) => message.error(err.message || 'Gagal menyimpan data orang tua'))
          },
          onError,
        },
      )
    } else {
      mutations.create.mutate(values, {
        onSuccess: (created) => {
          persistGuardians(created.id)
            .then(() => {
              message.success('Santri ditambahkan')
              setFormOpen(false)
            })
            .catch((err: Error) =>
              message.error(err.message || 'Santri tersimpan, tetapi data orang tua gagal disimpan'),
            )
        },
        onError,
      })
    }
  }

  const togglePrivacy = () => {
    const next = !privacy
    setPrivacy(next)
    message.info(
      next ? 'Mode privasi diaktifkan, data sensitif disembunyikan' : 'Mode privasi dinonaktifkan',
    )
  }

  const handleRefresh = () => {
    void studentsQuery.refetch()
    void statsQuery.refetch()
  }

  const openCreate = () => {
    setEditing(null)
    setFormOpen(true)
  }

  const openEdit = (student: Student) => {
    setEditing(student)
    setFormOpen(true)
  }

  const openImport = () => setImportOpen(true)

  const openExport = (scope: 'filtered' | 'selected') => {
    setExportScope(scope)
    setExportOpen(true)
  }

  const handleDelete = (id: string) => {
    mutations.remove.mutate(id, {
      onSuccess: () => {
        message.success('Santri diarsipkan')
        setSelectedIds((prev) => prev.filter((sid) => sid !== id))
        setDetail((current) => (current?.id === id ? null : current))
        showUndoToast([id], 1)
      },
      onError: (err: Error) => message.error(err.message || 'Gagal mengarsipkan santri'),
    })
  }

  const bulkArchive = (ids: string[]) => {
    mutations.bulkDelete
      .mutateAsync(ids)
      .then(() => {
        setSelectedIds([])
        showUndoToast(ids, ids.length)
      })
      .catch((err: Error) => message.error(err.message || 'Gagal mengarsipkan santri'))
  }

  const bulkGeneratePins = (ids: string[]) => {
    mutations.generatePins
      .mutateAsync(ids)
      .then((results) => {
        message.success(
          results.length === 1 ? '1 PIN berhasil dibuat' : `${results.length} PIN berhasil dibuat`,
        )
      })
      .catch((err: Error) => message.error(err.message || 'Gagal membuat PIN'))
  }

  return {
    mutations,
    showUndoToast,
    handleSubmit,
    togglePrivacy,
    handleRefresh,
    openCreate,
    openEdit,
    openImport,
    openExport,
    handleDelete,
    bulkArchive,
    bulkGeneratePins,
    setSelectedIds,
    selectedIds,
  }
}
