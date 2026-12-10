import { useState } from 'react'
import { App, Tabs } from 'antd'
import { PageHeader } from '../../shared/components/PageHeader'
import { ShellItem, ShellStagger } from '../../shared/components/ShellMotion'
import { TabActionsContext } from '../../shared/components/ActionsSlot'
import { YearSelect } from '../../shared/components/YearSelect'
import { useActiveYear } from '../../shared/hooks/useActiveYear'
import { useUrlTab } from '../../shared/hooks/useUrlTab'
import { usePermissions } from '../../shared/hooks/useProfile'
import { assignmentErrorMessage } from './api'
import {
  useAssignments,
  useCreateAssignment,
  useCreatePosition,
  useDeleteAssignment,
  useDeletePosition,
  usePositions,
  useUpdateAssignment,
  useUpdatePosition,
} from './hooks'
import { AssignModal } from './components/AssignModal'
import { PositionModal } from './components/PositionModal'
import { AssignmentsTab } from './tabs/AssignmentsTab'
import { StructureTab } from './tabs/StructureTab'
import type {
  AssignmentFormValues,
  PositionAssignment,
  PositionFormValues,
  StaffPosition,
} from './types'

const TAB_META = {
  structure: {
    label: 'Struktur',
    title: 'Struktur Organisasi',
    subtitle: 'Jabatan, penanggung jawab, dan penanda tangan dokumen resmi',
  },
  assignments: {
    label: 'Penugasan',
    title: 'Penugasan Jabatan',
    subtitle: 'Penetapan pemegang jabatan per tahun ajaran',
  },
} as const

const TAB_KEYS = ['structure', 'assignments'] as const

/**
 * Satu halaman, dua tab: direktori (baca) dan penugasan (tulis).
 * Semua mutasi dimiliki shell ini supaya modal tidak terduplikasi di tab.
 */
export function OrganizationPage() {
  const { message } = App.useApp()
  const { canWrite, canDelete } = usePermissions()
  const { tab, setTab } = useUrlTab('structure', { keys: TAB_KEYS })
  const meta = TAB_META[tab as keyof typeof TAB_META] ?? TAB_META.structure
  const [actionsHost, setActionsHost] = useState<HTMLDivElement | null>(null)

  const { year, years, setYear } = useActiveYear()
  const positionsQuery = usePositions()
  const assignmentsQuery = useAssignments(year?.id)

  const positions = positionsQuery.data ?? []
  const assignments = assignmentsQuery.data ?? []

  const [positionModal, setPositionModal] = useState<{ open: boolean; editing: StaffPosition | null }>({
    open: false,
    editing: null,
  })
  const [assignModal, setAssignModal] = useState<{
    open: boolean
    editing: PositionAssignment | null
    presetPositionId?: string
    /** Jabatan preset belum punya pemegang utama → pemegang baru jadi utama. */
    presetPrimary?: boolean
  }>({ open: false, editing: null })

  /** id penugasan yang sedang ditandai utama, untuk status loading di kartu. */
  const [markingPrimary, setMarkingPrimary] = useState<string | null>(null)

  const createPosition = useCreatePosition()
  const updatePosition = useUpdatePosition()
  const deletePosition = useDeletePosition()
  const createAssignment = useCreateAssignment()
  const updateAssignment = useUpdateAssignment()
  const deleteAssignment = useDeleteAssignment()

  const reload = () => {
    void positionsQuery.refetch()
    void assignmentsQuery.refetch()
  }

  const handlePositionSubmit = (values: PositionFormValues) => {
    const onError = (err: Error) => message.error(err.message || 'Gagal menyimpan jabatan')
    if (positionModal.editing) {
      updatePosition.mutate(
        { id: positionModal.editing.id, values },
        {
          onSuccess: () => {
            message.success('Jabatan diperbarui')
            setPositionModal({ open: false, editing: null })
          },
          onError,
        },
      )
      return
    }
    createPosition.mutate(values, {
      onSuccess: () => {
        message.success('Jabatan ditambahkan')
        setPositionModal({ open: false, editing: null })
      },
      onError,
    })
  }

  const handlePositionDelete = () => {
    const target = positionModal.editing
    if (!target) return
    deletePosition
      .mutateAsync(target.id)
      .then(() => {
        message.success('Jabatan dihapus')
        setPositionModal({ open: false, editing: null })
      })
      .catch((err: unknown) => message.error(assignmentErrorMessage(err)))
  }

  const handleAssignSubmit = (values: AssignmentFormValues) => {
    const close = () => setAssignModal({ open: false, editing: null })
    const onError = (err: unknown) => message.error(assignmentErrorMessage(err))
    if (assignModal.editing) {
      updateAssignment.mutate(
        { id: assignModal.editing.id, values },
        {
          onSuccess: () => {
            message.success('Penugasan diperbarui')
            close()
          },
          onError,
        },
      )
      return
    }
    createAssignment.mutate(values, {
      onSuccess: () => {
        message.success('Jabatan ditetapkan')
        close()
      },
      onError,
    })
  }

  /**
   * Tandai penugasan yang sudah ada sebagai pemegang utama.
   *
   * Memakai `updateAssignment` dengan data baris itu sendiri, hanya `is_primary`
   * yang diubah. Jalan lama (`onAssign`) membuka form penugasan BARU, sehingga
   * jabatan yang sudah berisi orang mendapat pemegang kedua, bukan menjadi
   * utama — dan tombol "Tetapkan" tampak tidak berpengaruh.
   */
  const handleSetPrimary = (row: PositionAssignment) => {
    if (row.is_primary) return
    setMarkingPrimary(row.id)
    updateAssignment.mutate(
      {
        id: row.id,
        values: {
          position_id: row.position_id,
          employee_id: row.employee_id,
          academic_year_id: row.academic_year_id,
          started_at: row.started_at,
          ended_at: row.ended_at ?? undefined,
          is_primary: true,
          decree_no: row.decree_no ?? undefined,
          note: row.note ?? undefined,
        },
      },
      {
        onSuccess: () => message.success('Pemegang utama diperbarui'),
        onError: (err: unknown) => message.error(assignmentErrorMessage(err)),
        onSettled: () => setMarkingPrimary(null),
      },
    )
  }

  const handleAssignDelete = (row: PositionAssignment) => {
    deleteAssignment
      .mutateAsync(row.id)
      .then(() => message.success('Penugasan dihapus'))
      .catch((err: unknown) => message.error(assignmentErrorMessage(err)))
  }

  return (
    <div>
      <TabActionsContext.Provider value={actionsHost}>
        <ShellStagger>
          <ShellItem>
            <PageHeader
              title={meta.title}
              subtitle={meta.subtitle}
              extra={
                <div
                  ref={setActionsHost}
                  style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}
                />
              }
            />
          </ShellItem>

          <ShellItem>
            <div style={{ marginBottom: 14 }}>
              <YearSelect
                years={years}
                value={year?.id}
                onChange={setYear}
                placeholder="Tahun ajaran"
              />
            </div>
          </ShellItem>

          <ShellItem>
            <Tabs
              activeKey={tab}
              onChange={setTab}
              items={TAB_KEYS.map((key) => ({
                key,
                label: TAB_META[key].label,
                children:
                  key === 'structure' ? (
                    <StructureTab
                      positions={positions}
                      assignments={assignments}
                      academicYearName={year?.name}
                      loading={positionsQuery.isPending || assignmentsQuery.isPending}
                      error={positionsQuery.error ?? assignmentsQuery.error}
                      canWrite={canWrite}
                      onRetry={reload}
                      onAssign={(position) =>
                        setAssignModal({
                          open: true,
                          editing: null,
                          presetPositionId: position.id,
                          presetPrimary: !assignments.some(
                            (row) => row.position_id === position.id && row.is_primary,
                          ),
                        })
                      }
                      onEdit={(assignment) =>
                        setAssignModal({ open: true, editing: assignment })
                      }
                      onSetPrimary={handleSetPrimary}
                      markingPrimary={markingPrimary}
                      onAddPosition={() => setPositionModal({ open: true, editing: null })}
                      onEditPosition={(position) =>
                        setPositionModal({ open: true, editing: position })
                      }
                    />
                  ) : (
                    <AssignmentsTab
                      active={tab === 'assignments'}
                      assignments={assignments}
                      positions={positions}
                      loading={assignmentsQuery.isPending}
                      error={assignmentsQuery.error}
                      canWrite={canWrite}
                      canDelete={canDelete}
                      onRetry={reload}
                      onCreate={() => setAssignModal({ open: true, editing: null })}
                      onEdit={(row) => setAssignModal({ open: true, editing: row })}
                      onDelete={handleAssignDelete}
                    />
                  ),
              }))}
            />
          </ShellItem>
        </ShellStagger>
      </TabActionsContext.Provider>

      <PositionModal
        open={positionModal.open}
        position={positionModal.editing}
        submitting={createPosition.isPending || updatePosition.isPending}
        canDelete={canDelete}
        onCancel={() => setPositionModal({ open: false, editing: null })}
        onSubmit={handlePositionSubmit}
        onDelete={handlePositionDelete}
      />

      <AssignModal
        open={assignModal.open}
        assignment={assignModal.editing}
        presetPositionId={assignModal.presetPositionId}
        presetPrimary={assignModal.presetPrimary ?? true}
        positions={positions}
        defaultAcademicYearId={year?.id}
        submitting={createAssignment.isPending || updateAssignment.isPending}
        onCancel={() => setAssignModal({ open: false, editing: null })}
        onSubmit={handleAssignSubmit}
      />
    </div>
  )
}
