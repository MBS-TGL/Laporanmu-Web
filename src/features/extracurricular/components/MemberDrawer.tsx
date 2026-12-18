import { useMemo, useState } from 'react'
import { App, Button, Drawer, Grid, Space, theme, Tooltip } from 'antd'
import { PrinterOutlined, WhatsAppOutlined } from '@ant-design/icons'
import { BroadcastModal } from '../../students/components/BroadcastModal'
import { useClassesBrief } from '../../students/hooks'
import { useStudentDetail } from '../../students/useStudentDetail'
import type { Student } from '../../students/types'
import { useDebounce } from '../../../shared/hooks/useDebounce'
import { resolveActivityIcon } from '../activityIcons'
import {
  useActivityMembers,
  useAddActivityMembers,
  useRemoveActivityMember,
  useRemoveActivityMembers,
  useSetMemberRole,
  useStudentsByClasses,
} from '../hooks'
import type { Activity } from '../types'
import { MemberAdd, type AddMode } from './MemberAdd'
import { MemberRoster } from './MemberRoster'
import { PrintModal } from './PrintModal'

interface MemberDrawerProps {
  open: boolean
  activity: Activity | null
  onClose: () => void
}

export function MemberDrawer({ open, activity, onClose }: MemberDrawerProps) {
  const { message } = App.useApp()
  const { token } = theme.useToken()
  const screens = Grid.useBreakpoint()
  const compact = screens.md === false
  const HeaderIcon = resolveActivityIcon(activity?.icon, activity?.name).Icon
  const { open: openStudentDetail } = useStudentDetail()

  const [mode, setMode] = useState<AddMode>('santri')
  const [picked, setPicked] = useState<string[]>([])
  const [classIds, setClassIds] = useState<string[]>([])
  const [search, setSearch] = useState('')
  const [classFilter, setClassFilter] = useState<string | null>(null)
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [printOpen, setPrintOpen] = useState(false)
  const [waOpen, setWaOpen] = useState(false)
  const debouncedSearch = useDebounce(search, 300)

  const membersQuery = useActivityMembers(open ? activity?.id : undefined)
  const addMutation = useAddActivityMembers()
  const removeMutation = useRemoveActivityMember()
  const bulkRemoveMutation = useRemoveActivityMembers()
  const roleMutation = useSetMemberRole()
  const classesQuery = useClassesBrief()
  const studentsQuery = useStudentsByClasses(mode === 'kelas' ? classIds : [])

  const members = useMemo(() => membersQuery.data ?? [], [membersQuery.data])
  const memberStudentIds = useMemo(() => new Set(members.map((m) => m.student_id)), [members])

  /** Kelas-kelas yang benar-benar ada di daftar anggota (untuk filter). */
  const memberClassOptions = useMemo(
    () =>
      [...new Set(members.map((m) => m.students?.classes?.name).filter((c): c is string => !!c))].sort(),
    [members],
  )

  const filteredMembers = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase()
    return members.filter((m) => {
      if (classFilter && m.students?.classes?.name !== classFilter) return false
      if (!q) return true
      const name = m.students?.name?.toLowerCase() ?? ''
      const code = m.students?.registration_code?.toLowerCase() ?? ''
      return name.includes(q) || code.includes(q)
    })
  }, [members, classFilter, debouncedSearch])

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds])
  const visibleIds = useMemo(() => filteredMembers.map((m) => m.id), [filteredMembers])
  const visibleIdSet = useMemo(() => new Set(visibleIds), [visibleIds])
  const allVisibleSelected = visibleIds.length > 0 && visibleIds.every((id) => selectedSet.has(id))
  const someVisibleSelected = visibleIds.some((id) => selectedSet.has(id))

  const toggleSelect = (memberId: string, checked: boolean) =>
    setSelectedIds((prev) => (checked ? [...prev, memberId] : prev.filter((id) => id !== memberId)))

  const toggleSelectAll = (checked: boolean) =>
    setSelectedIds((prev) =>
      checked
        ? [...new Set([...prev, ...visibleIds])]
        : prev.filter((id) => !visibleIdSet.has(id)),
    )

  const classStudents = mode === 'kelas' ? (studentsQuery.data ?? []) : []
  const freshClassStudents = classStudents.filter((s) => !memberStudentIds.has(s.id))
  const newCount = freshClassStudents.length
  const skippedCount = classStudents.length - newCount
  const classPreview =
    mode === 'kelas' && classIds.length > 0 && classStudents.length > 0
      ? {
          newCount,
          skippedCount,
          sampleNames: freshClassStudents.slice(0, 5).map((s) => s.name),
        }
      : null

  const resetMemberFilters = () => {
    setSearch('')
    setClassFilter(null)
  }

  const handleAdd = () => {
    if (!activity || picked.length === 0) return
    addMutation.mutate(
      { activityId: activity.id, studentIds: picked },
      {
        onSuccess: (count) => {
          if (count === 0) {
            message.warning('Semua santri yang dipilih sudah tergabung di kegiatan ini')
          } else {
            message.success(count === 1 ? '1 santri ditambahkan' : `${count} santri ditambahkan`)
          }
          setPicked([])
        },
        onError: (err: Error) => message.error(err.message || 'Gagal menambah anggota'),
      },
    )
  }

  const handleAddClass = () => {
    if (!activity || newCount === 0) return
    addMutation.mutate(
      { activityId: activity.id, studentIds: classStudents.map((s) => s.id) },
      {
        onSuccess: (count) => {
          if (count === 0) {
            message.warning('Semua santri di kelas yang dipilih sudah tergabung di kegiatan ini')
          } else {
            message.success(count === 1 ? '1 santri ditambahkan' : `${count} santri ditambahkan`)
          }
          setClassIds([])
        },
        onError: (err: Error) => message.error(err.message || 'Gagal menambah anggota'),
      },
    )
  }

  const handleRemove = (memberId: string, name?: string) => {
    removeMutation.mutate(memberId, {
      onSuccess: () => message.success(`${name ?? 'Anggota'} dikeluarkan dari kegiatan`),
      onError: (err: Error) => message.error(err.message || 'Gagal mengeluarkan anggota'),
    })
  }

  const handleBulkRemove = () => {
    if (selectedIds.length === 0) return
    bulkRemoveMutation.mutate(selectedIds, {
      onSuccess: () => {
        message.success(
          selectedIds.length === 1
            ? '1 anggota dikeluarkan dari kegiatan'
            : `${selectedIds.length} anggota dikeluarkan dari kegiatan`,
        )
        setSelectedIds([])
      },
      onError: (err: Error) => message.error(err.message || 'Gagal mengeluarkan anggota'),
    })
  }

  const handleRole = (memberId: string, role: string) => {
    roleMutation.mutate(
      { memberId, role },
      {
        onSuccess: () => message.success('Peran anggota diperbarui'),
        onError: (err: Error) => message.error(err.message || 'Gagal mengubah peran'),
      },
    )
  }

  const roleSavingId = roleMutation.isPending ? (roleMutation.variables?.memberId ?? null) : null
  const removingId = removeMutation.isPending ? (removeMutation.variables ?? null) : null
  const membersError = membersQuery.isError ? membersQuery.error : null

  return (
    <Drawer
      title={
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
          <span
            aria-hidden
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: 36,
              height: 36,
              borderRadius: 10,
              background: token.colorPrimaryBg,
              color: token.colorPrimary,
              fontSize: 18,
              flexShrink: 0,
            }}
          >
            <HeaderIcon />
          </span>
          <div style={{ minWidth: 0 }}>
            <div
              style={{
                fontSize: 16,
                fontWeight: 700,
                lineHeight: 1.3,
                color: token.colorText,
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              Anggota {activity?.name ?? ''}
            </div>
            <div
              style={{
                fontSize: 12.5,
                fontWeight: 400,
                lineHeight: 1.4,
                color: token.colorTextTertiary,
                marginTop: 2,
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {activity?.employees?.name
                ? `Pembina: ${activity.employees.name}`
                : 'Pembina belum ditentukan'}
            </div>
          </div>
        </div>
      }
      extra={
        <Space size={6}>
          <Tooltip title="Cetak daftar anggota">
            <Button
              icon={<PrinterOutlined />}
              disabled={members.length === 0}
              onClick={() => setPrintOpen(true)}
              aria-label="Cetak daftar anggota"
            >
              {compact ? null : 'Cetak'}
            </Button>
          </Tooltip>
          <Tooltip title="Kirim pesan WhatsApp ke wali anggota">
            <Button
              icon={<WhatsAppOutlined style={{ color: token.colorSuccess }} />}
              disabled={members.length === 0}
              onClick={() => setWaOpen(true)}
              aria-label="Kirim WhatsApp ke wali anggota"
            >
              {compact ? null : 'WA'}
            </Button>
          </Tooltip>
        </Space>
      }
      open={open}
      onClose={onClose}
      afterOpenChange={(visible) => {
        // reset setelah animasi tutup selesai agar state tambah anggota bersih
        if (!visible) {
          setMode('santri')
          setPicked([])
          setClassIds([])
          setSearch('')
          setClassFilter(null)
          setSelectedIds([])
        }
      }}
      size="min(760px, 96vw)"
      destroyOnHidden
      styles={{
        body: {
          padding: compact ? 16 : '20px 24px 24px',
        },
      }}
    >
      <MemberAdd
        compact={compact}
        mode={mode}
        onModeChange={setMode}
        picked={picked}
        onPickedChange={setPicked}
        onAdd={handleAdd}
        addPending={addMutation.isPending}
        classIds={classIds}
        onClassIdsChange={setClassIds}
        classes={classesQuery.data ?? []}
        classesLoading={classesQuery.isLoading}
        preview={classPreview}
        onAddClass={handleAddClass}
      />

      <MemberRoster
        compact={compact}
        total={members.length}
        members={filteredMembers}
        loading={membersQuery.isPending}
        error={membersError}
        onRetry={() => void membersQuery.refetch()}
        search={search}
        onSearchChange={setSearch}
        classFilter={classFilter}
        onClassFilterChange={setClassFilter}
        classOptions={memberClassOptions}
        onResetFilters={resetMemberFilters}
        selectedIds={selectedIds}
        allVisibleSelected={allVisibleSelected}
        someVisibleSelected={someVisibleSelected}
        onToggleSelect={toggleSelect}
        onToggleSelectAll={toggleSelectAll}
        bulkRemoving={bulkRemoveMutation.isPending}
        onBulkRemove={handleBulkRemove}
        roleSavingId={roleSavingId}
        removingId={removingId}
        onRoleChange={handleRole}
        onRemove={handleRemove}
        onOpenStudent={openStudentDetail}
      />

      {/* Cetak roster & broadcast WA ke wali anggota — reuse pola students/dorms */}
      <PrintModal open={printOpen} onClose={() => setPrintOpen(false)} activity={activity} />
      <BroadcastModal
        open={waOpen}
        onClose={() => setWaOpen(false)}
        students={members.map((m) => m.students).filter(Boolean) as unknown as Student[]}
      />
    </Drawer>
  )
}
