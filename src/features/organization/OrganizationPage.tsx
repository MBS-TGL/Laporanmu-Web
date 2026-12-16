import { useMemo, useState } from 'react'
import { App } from 'antd'
import { useSearchParams } from 'react-router-dom'
import { PageHeader } from '../../shared/components/PageHeader'
import { TabBar } from '../../shared/components/TabBar'
import { ShellItem, ShellStagger } from '../../shared/components/ShellMotion'
import { TabActionsContext } from '../../shared/components/ActionsSlot'
import { YearSelect } from '../../shared/components/YearSelect'
import { useActiveYear } from '../../shared/hooks/useActiveYear'
import { useUrlTab } from '../../shared/hooks/useUrlTab'
import { usePermissions } from '../../shared/hooks/useProfile'
import {
  academicPeriodLabel,
  previousAcademicPeriod,
} from '../../shared/utils/academicPeriod'
import { assignmentErrorMessage, signerErrorMessage } from './api'
import {
  useAllAssignments,
  useAssignments,
  useCopyAssignments,
  useCreateAssignment,
  useCreatePosition,
  useDeleteAssignment,
  useDeletePosition,
  useDocumentSigners,
  usePositions,
  useSaveSignerConfig,
  useUpdateAssignment,
  useUpdatePosition,
} from './hooks'
import { printOrgChart } from './chartPrint'
import { AssignModal } from './components/AssignModal'
import { PositionModal } from './components/PositionModal'
import { SignerModal, type SignerFormValues } from './components/SignerModal'
import { AssignmentsTab } from './tabs/AssignmentsTab'
import { SignersTab } from './tabs/SignersTab'
import { StructureTab } from './tabs/StructureTab'
import {
  ACTIVE_ASSIGNMENTS_SEARCH_PARAM,
  ASSIGNMENT_VIEW_KEYS,
  ASSIGNMENT_VIEW_PARAM,
  normalizeView,
  STRUCTURE_VIEW_KEYS,
  STRUCTURE_VIEW_PARAM,
  type AssignmentView,
  type StructureView,
} from './organizationView'
import type { SignerRow } from './documentSigners'
import type {
  AssignmentFormValues,
  DocumentSignerOverride,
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
  signers: {
    label: 'Penanda Tangan',
    title: 'Penanda Tangan & SK',
    subtitle: 'Pemetaan penanda tangan dokumen resmi, spesimen TTD, dan kelengkapan Nomor SK',
  },
} as const

const TAB_KEYS = ['structure', 'assignments', 'signers'] as const

const EMPTY_POSITIONS: StaffPosition[] = []
const EMPTY_ASSIGNMENTS: PositionAssignment[] = []
const EMPTY_OVERRIDES: DocumentSignerOverride[] = []

/**
 * Satu halaman, tiga tab: direktori (baca), penugasan (tulis), dan penanda
 * tangan (pemetaan SK + spesimen). Semua mutasi dimiliki shell ini supaya
 * modal tidak terduplikasi di tab.
 */
export function OrganizationPage() {
  const { message } = App.useApp()
  const { canWrite, canDelete } = usePermissions()
  const { tab, setTab } = useUrlTab('structure', { keys: TAB_KEYS })
  const [visited, setVisited] = useState<string[]>([tab])
  if (!visited.includes(tab)) setVisited([...visited, tab])
  const meta = TAB_META[tab as keyof typeof TAB_META] ?? TAB_META.structure
  const [actionsHost, setActionsHost] = useState<HTMLDivElement | null>(null)
  const [searchParams, setSearchParams] = useSearchParams()

  const structureView = normalizeView(
    searchParams.get(STRUCTURE_VIEW_PARAM),
    STRUCTURE_VIEW_KEYS,
    'cards',
  )
  const assignmentView = normalizeView(
    searchParams.get(ASSIGNMENT_VIEW_PARAM),
    ASSIGNMENT_VIEW_KEYS,
    'active',
  )

  const updateParam = (key: string, value: string | null, fallback?: string) => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        if (!value || (fallback && value === fallback)) next.delete(key)
        else next.set(key, value)
        return next
      },
      { preventScrollReset: true },
    )
  }

  const setStructureView = (next: StructureView) =>
    updateParam(STRUCTURE_VIEW_PARAM, next, 'cards')

  const setAssignmentView = (next: AssignmentView) =>
    updateParam(ASSIGNMENT_VIEW_PARAM, next, 'active')

  const handleManageEmployee = (employeeName: string) => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        next.delete(ASSIGNMENT_VIEW_PARAM)
        if (employeeName) next.set(ACTIVE_ASSIGNMENTS_SEARCH_PARAM, employeeName)
        else next.delete(ACTIVE_ASSIGNMENTS_SEARCH_PARAM)
        return next
      },
      { preventScrollReset: true },
    )
  }

  const { year, years, setYear } = useActiveYear()
  const positionsQuery = usePositions()
  const assignmentsQuery = useAssignments(year?.id)
  const documentSignersQuery = useDocumentSigners(tab === 'signers')
  const historyQuery = useAllAssignments(tab === 'assignments' && assignmentView === 'history')

  const positions = positionsQuery.data ?? EMPTY_POSITIONS
  const assignments = assignmentsQuery.data ?? EMPTY_ASSIGNMENTS
  const overrides = documentSignersQuery.data ?? EMPTY_OVERRIDES

  const currentYearLabel = year ? academicPeriodLabel(year) : undefined
  const previousYear = useMemo(
    () => previousAcademicPeriod(years, year?.id),
    [years, year?.id],
  )
  const previousYearLabel = previousYear ? academicPeriodLabel(previousYear) : undefined

  const [positionModal, setPositionModal] = useState<{
    open: boolean
    editing: StaffPosition | null
  }>({ open: false, editing: null })
  const [assignModal, setAssignModal] = useState<{
    open: boolean
    editing: PositionAssignment | null
    presetPositionId?: string
    presetPrimary?: boolean
  }>({ open: false, editing: null })
  const [signerModal, setSignerModal] = useState<{
    open: boolean
    row: SignerRow | null
  }>({ open: false, row: null })

  const [markingPrimary, setMarkingPrimary] = useState<string | null>(null)

  const createPosition = useCreatePosition()
  const updatePosition = useUpdatePosition()
  const deletePosition = useDeletePosition()
  const createAssignment = useCreateAssignment()
  const updateAssignment = useUpdateAssignment()
  const deleteAssignment = useDeleteAssignment()
  const saveSignerConfig = useSaveSignerConfig()
  const copyAssignments = useCopyAssignments()

  const reload = () => {
    void positionsQuery.refetch()
    void assignmentsQuery.refetch()
    if (tab === 'signers') void documentSignersQuery.refetch()
    if (tab === 'assignments' && assignmentView === 'history') void historyQuery.refetch()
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

  const handleCopyAssignments = () => {
    if (!year || !previousYear) return
    copyAssignments.mutate(
      { sourceYearId: previousYear.id, targetYearId: year.id },
      {
        onSuccess: (result) => {
          if (result.copied === 0) {
            message.info(
              `Tidak ada penugasan baru yang disalin dari ${result.sourceName}. ${result.skipped} dilewati.`,
            )
            return
          }
          const skipped = result.skipped > 0 ? `, ${result.skipped} dilewati` : ''
          message.success(`${result.copied} penugasan disalin dari ${result.sourceName}${skipped}.`)
        },
        onError: (err) =>
          message.error(err instanceof Error ? err.message : 'Gagal menyalin penugasan'),
      },
    )
  }

  const handleSignerSubmit = (values: SignerFormValues) => {
    const row = signerModal.row
    if (!row) return
    saveSignerConfig.mutate(
      {
        documentKey: row.document.key,
        positionId: values.positionId,
        assignmentId: values.assignmentId,
        decreeNo: values.decreeNo,
        specimenDataUrl: values.specimenDataUrl,
        removeSpecimen: values.removeSpecimen,
        currentSignatureUrl: values.currentSignatureUrl,
      },
      {
        onSuccess: () => {
          message.success('Penanda tangan diperbarui')
          setSignerModal({ open: false, row: null })
        },
        onError: (err) => message.error(signerErrorMessage(err)),
      },
    )
  }

  const handlePrintChart = () => {
    try {
      printOrgChart({
        positions,
        assignments,
        periodLabel: currentYearLabel,
      })
    } catch (err) {
      message.error(err instanceof Error ? err.message : 'Gagal mencetak bagan')
    }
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
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    flexWrap: 'wrap',
                  }}
                >
                  <YearSelect
                    years={years}
                    value={year?.id}
                    onChange={setYear}
                    placeholder="Tahun ajaran"
                  />
                  <div
                    ref={setActionsHost}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      flexWrap: 'wrap',
                    }}
                  />
                </div>
              }
            />
          </ShellItem>

          <ShellItem>
            <TabBar
              variant="underline"
              idPrefix="organization"
              label="Bagian organisasi"
              items={TAB_KEYS.map((key) => ({
                key,
                label: TAB_META[key].label,
                panelId: `organization-panel-${key}`,
              }))}
              value={tab}
              onChange={setTab}
            />
            {TAB_KEYS.filter((key) => key === tab || visited.includes(key)).map((key) => (
              <div
                key={key}
                role="tabpanel"
                id={`organization-panel-${key}`}
                aria-labelledby={`organization-tab-${key}`}
                hidden={key !== tab}
                tabIndex={0}
              >
                {key === 'structure' ? (
                    <StructureTab
                      active={tab === 'structure'}
                      positions={positions}
                      assignments={assignments}
                      academicYearName={currentYearLabel}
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
                      view={structureView}
                      onViewChange={setStructureView}
                      onPrintChart={handlePrintChart}
                    />
                  ) : key === 'assignments' ? (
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
                      subView={assignmentView}
                      onSubViewChange={setAssignmentView}
                      onManageEmployee={handleManageEmployee}
                      historyRows={historyQuery.data ?? EMPTY_ASSIGNMENTS}
                      historyLoading={historyQuery.isFetching}
                      historyError={historyQuery.error}
                      onRetryHistory={() => void historyQuery.refetch()}
                      previousYearLabel={previousYearLabel}
                      currentYearLabel={currentYearLabel}
                      copyPending={copyAssignments.isPending}
                      onCopyFromPrevious={handleCopyAssignments}
                    />
                  ) : (
                    <SignersTab
                      active={tab === 'signers'}
                      positions={positions}
                      assignments={assignments}
                      overrides={overrides}
                      loading={
                        positionsQuery.isPending ||
                        assignmentsQuery.isPending ||
                        (tab === 'signers' && documentSignersQuery.isPending)
                      }
                      error={
                        positionsQuery.error ??
                        assignmentsQuery.error ??
                        (tab === 'signers' ? documentSignersQuery.error : null)
                      }
                      canWrite={canWrite}
                      onRetry={reload}
                      onConfigure={(row) => setSignerModal({ open: true, row })}
                    />
                  )}
              </div>
            ))}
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

      <SignerModal
        open={signerModal.open}
        row={signerModal.row}
        positions={positions}
        assignments={assignments}
        academicYearName={currentYearLabel}
        submitting={saveSignerConfig.isPending}
        onCancel={() => setSignerModal({ open: false, row: null })}
        onSubmit={handleSignerSubmit}
      />
    </div>
  )
}
