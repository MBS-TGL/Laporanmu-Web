import { useMemo, useState } from 'react'
import {
  Alert,
  App,
  Button,
  Card,
  Checkbox,
  Empty,
  Grid,
  Input,
  Popconfirm,
  Select,
  Space,
  Table,
  Tooltip,
  theme,
  type TableColumnsType,
} from 'antd'
import {
  CheckCircleOutlined,
  ClearOutlined,
  SearchOutlined,
  StopOutlined,
  SyncOutlined,
  TeamOutlined,
} from '@ant-design/icons'
import { useSearchParams } from 'react-router-dom'
import { ActionBar } from '../../../shared/components/ActionBar'
import { useTabActions } from '../../../shared/components/ActionsSlot'
import { StatChip } from '../../../shared/components/StatChip'
import { CardList } from '../../../shared/components/CardList'
import { useTablePagination } from '../../../shared/hooks/useTablePagination'
import { usePermissions } from '../../../shared/hooks/useProfile'
import {
  useActivity,
  useActivityMembers,
  useSetMemberGrade,
  useSetMembersGrade,
} from '../hooks'
import type { ActivityMember } from '../types'

const PREDICATE_OPTIONS = ['A', 'B', 'C', 'D'].map((value) => ({ value, label: value }))

interface NoteCellProps {
  value: string
  saving: boolean
  readOnly: boolean
  name: string
  onCommit: (note: string | null) => void
}

function NoteCell({ value, saving, readOnly, name, onCommit }: NoteCellProps) {
  const [note, setNote] = useState(value)
  const commit = () => {
    const next = note.trim()
    if (next !== value.trim()) onCommit(next || null)
  }
  return (
    <Input.TextArea
      value={note}
      onChange={(e) => setNote(e.target.value)}
      onBlur={commit}
      autoSize={{ minRows: 2, maxRows: 5 }}
      maxLength={300}
      disabled={readOnly || saving}
      placeholder="Deskripsi capaian ekstrakurikuler…"
      aria-label={`Deskripsi ${name}`}
      style={{ fontSize: 12.5 }}
    />
  )
}

/** Tab Nilai: predikat A-D & deskripsi anggota per kegiatan ekstrakurikuler. */
export function ScoresTab({ active }: { active: boolean }) {
  const { message } = App.useApp()
  const { token } = theme.useToken()
  const { canWrite } = usePermissions()
  const screens = Grid.useBreakpoint()
  const compact = screens.md === false
  const [searchParams, setSearchParams] = useSearchParams()
  const [search, setSearch] = useState('')
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [bulkPredicate, setBulkPredicate] = useState<string | null>(null)
  const [bulkNote, setBulkNote] = useState('')
  const [bulkAction, setBulkAction] = useState<'apply' | 'reset-selected' | 'reset-all' | null>(
    null,
  )

  const activityQuery = useActivity()
  const activities = useMemo(() => activityQuery.data ?? [], [activityQuery.data])
  const activityParam = searchParams.get('activity')
  const activeActivityId =
    activityParam && activities.some((a) => a.id === activityParam)
      ? activityParam
      : activities[0]?.id

  const membersQuery = useActivityMembers(activeActivityId)
  const members = useMemo(() => membersQuery.data ?? [], [membersQuery.data])
  const gradeMutation = useSetMemberGrade()
  const bulkMutation = useSetMembersGrade()
  const gradeSavingId = gradeMutation.isPending
    ? (gradeMutation.variables?.memberId ?? null)
    : null

  const memberClassOptions = useMemo(
    () =>
      [
        ...new Set(
          members
            .map((m) => m.students?.classes?.name)
            .filter((name): name is string => Boolean(name)),
        ),
      ].sort(),
    [members],
  )
  const classParam = searchParams.get('class')
  const activeClassFilter =
    classParam && memberClassOptions.includes(classParam) ? classParam : null

  const classFiltered = useMemo(
    () =>
      activeClassFilter
        ? members.filter((m) => m.students?.classes?.name === activeClassFilter)
        : members,
    [members, activeClassFilter],
  )

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return classFiltered
    return classFiltered.filter((m) => {
      const name = m.students?.name?.toLowerCase() ?? ''
      const nis = m.students?.nis?.toLowerCase() ?? ''
      const code = m.students?.registration_code?.toLowerCase() ?? ''
      return name.includes(q) || nis.includes(q) || code.includes(q)
    })
  }, [classFiltered, search])

  const pg = useTablePagination(filtered.length, {
    label: 'anggota',
    storageKey: 'extracurricular-scores-page-size',
  })

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds])
  const allFilteredSelected = filtered.length > 0 && filtered.every((m) => selectedSet.has(m.id))
  const someFilteredSelected = filtered.some((m) => selectedSet.has(m.id))

  const toggleSelect = (memberId: string, checked: boolean) =>
    setSelectedIds((prev) =>
      checked ? [...new Set([...prev, memberId])] : prev.filter((id) => id !== memberId),
    )

  const toggleSelectAllFiltered = (checked: boolean) =>
    setSelectedIds(checked ? filtered.map((m) => m.id) : [])

  const clearSelection = () => {
    setSelectedIds([])
    setBulkPredicate(null)
    setBulkNote('')
  }

  const runBulk = (
    action: 'apply' | 'reset-selected' | 'reset-all',
    memberIds: string[],
    patch: { predicate?: string | null; note?: string | null },
    successText: string,
  ) => {
    if (memberIds.length === 0) return
    setBulkAction(action)
    bulkMutation.mutate(
      { memberIds, patch },
      {
        onSuccess: () => {
          message.success(successText)
          clearSelection()
        },
        onError: (err: Error) => message.error(err.message || 'Gagal memperbarui penilaian massal'),
        onSettled: () => setBulkAction(null),
      },
    )
  }

  const applyBulkGrade = () => {
    if (selectedIds.length === 0) return
    const patch: { predicate?: string | null; note?: string | null } = {}
    if (bulkPredicate) patch.predicate = bulkPredicate
    const note = bulkNote.trim()
    if (note) patch.note = note
    if (patch.predicate === undefined && patch.note === undefined) return
    const parts = [
      patch.predicate ? `predikat ${patch.predicate}` : '',
      patch.note ? 'deskripsi' : '',
    ].filter(Boolean)
    runBulk(
      'apply',
      selectedIds,
      patch,
      `${selectedIds.length} anggota diperbarui (${parts.join(' & ')})`,
    )
  }

  const resetSelected = () => {
    if (selectedIds.length === 0) return
    runBulk(
      'reset-selected',
      selectedIds,
      { predicate: null, note: null },
      `${selectedIds.length} anggota terpilih direset`,
    )
  }

  const resetAllFiltered = () => {
    const ids = filtered.map((m) => m.id)
    if (ids.length === 0) return
    runBulk('reset-all', ids, { predicate: null, note: null }, `${ids.length} anggota direset`)
  }

  const canResetFiltered = filtered.some((m) => m.predicate || (m.note ?? '').trim())

  const stats = useMemo(
    () => ({
      total: classFiltered.length,
      graded: classFiltered.filter((m) => m.predicate).length,
    }),
    [classFiltered],
  )

  const syncActivity = (id: string) => {
    const sp = new URLSearchParams(searchParams)
    sp.set('activity', id)
    sp.delete('class')
    setSearchParams(sp, { replace: true, preventScrollReset: true })
    clearSelection()
    pg.setPage(1)
  }

  const changeClass = (value?: string) => {
    const sp = new URLSearchParams(searchParams)
    if (value) sp.set('class', value)
    else sp.delete('class')
    setSearchParams(sp, { replace: true, preventScrollReset: true })
    clearSelection()
    pg.setPage(1)
  }

  const handleGrade = (
    memberId: string,
    patch: { predicate?: string | null; note?: string | null },
  ) => {
    gradeMutation.mutate(
      { memberId, patch },
      {
        onError: (err: Error) => message.error(err.message || 'Gagal menyimpan penilaian'),
      },
    )
  }

  const tabActions = useTabActions(
    active,
    <Space wrap>
      <Tooltip title="Muat ulang daftar anggota">
        <Button
          aria-label="Muat ulang daftar anggota"
          icon={<SyncOutlined spin={membersQuery.isFetching} />}
          onClick={() => void membersQuery.refetch()}
        />
      </Tooltip>
    </Space>,
  )

  if (activityQuery.isPending) {
    return (
      <Card loading style={{ minHeight: 300 }}>
        {tabActions}
      </Card>
    )
  }

  if (activities.length === 0) {
    return (
      <Card>
        {tabActions}
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description="Belum ada kegiatan ekstrakurikuler. Tambahkan kegiatan terlebih dahulu."
        />
      </Card>
    )
  }

  const selectedActivity = activities.find((a) => a.id === activeActivityId)

  const columns: TableColumnsType<ActivityMember> = [
    {
      title: 'No',
      key: 'no',
      width: 64,
      render: (_value, _row, index) => (pg.page - 1) * pg.pageSize + index + 1,
    },
    {
      title: 'NIS',
      key: 'nis',
      width: 130,
      render: (_value, row) => (
        <span style={{ fontSize: 12.5, fontVariantNumeric: 'tabular-nums' }}>
          {row.students?.nis ?? '—'}
        </span>
      ),
    },
    {
      title: 'Nama Siswa',
      key: 'name',
      render: (_value, row) => (
        <div style={{ minWidth: 0 }}>
          <div style={{ fontWeight: 600, fontSize: 14, lineHeight: 1.35 }}>
            {row.students?.name ?? '-'}
          </div>
          <div style={{ fontSize: 12, color: token.colorTextTertiary, marginTop: 2 }}>
            {row.students?.classes?.name ?? 'Tanpa kelas'}
          </div>
        </div>
      ),
    },
    {
      title: 'Predikat',
      key: 'predicate',
      width: 132,
      render: (_value, row) => (
        <Select
          allowClear
          value={row.predicate ?? undefined}
          loading={gradeSavingId === row.id}
          disabled={!canWrite}
          onChange={(value) => handleGrade(row.id, { predicate: value ?? null })}
          options={PREDICATE_OPTIONS}
          placeholder="A-D"
          aria-label={`Predikat ${row.students?.name ?? 'anggota'}`}
          style={{ width: 104 }}
          popupMatchSelectWidth={false}
        />
      ),
    },
    {
      title: 'Deskripsi',
      key: 'note',
      render: (_value, row) => (
        <NoteCell
          value={row.note ?? ''}
          saving={gradeSavingId === row.id}
          readOnly={!canWrite}
          name={row.students?.name ?? 'anggota'}
          onCommit={(note) => handleGrade(row.id, { note })}
        />
      ),
    },
  ]

  const renderMobileCard = (row: ActivityMember) => {
    const name = row.students?.name ?? '-'
    return (
      <div
        style={{
          padding: 12,
          borderRadius: 10,
          border: `1px solid ${token.colorBorderSecondary}`,
          background: token.colorBgContainer,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
          {canWrite && (
            <Checkbox
              checked={selectedSet.has(row.id)}
              onChange={(e) => toggleSelect(row.id, e.target.checked)}
              aria-label={`Pilih ${name}`}
              style={{ marginTop: 2 }}
            />
          )}
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ fontWeight: 600, fontSize: 14, lineHeight: 1.35 }}>{name}</div>
            <div style={{ fontSize: 12, color: token.colorTextTertiary, marginTop: 2 }}>
              NIS {row.students?.nis ?? '—'}
              {row.students?.classes?.name ? ` · ${row.students.classes.name}` : ''}
            </div>
          </div>
        </div>
        <div style={{ display: 'grid', gap: 8, marginTop: 10 }}>
          <Select
            allowClear
            value={row.predicate ?? undefined}
            loading={gradeSavingId === row.id}
            disabled={!canWrite}
            onChange={(value) => handleGrade(row.id, { predicate: value ?? null })}
            options={PREDICATE_OPTIONS}
            placeholder="Predikat A-D"
            aria-label={`Predikat ${name}`}
            style={{ width: '100%' }}
            popupMatchSelectWidth={false}
          />
          <NoteCell
            value={row.note ?? ''}
            saving={gradeSavingId === row.id}
            readOnly={!canWrite}
            name={name}
            onCommit={(note) => handleGrade(row.id, { note })}
          />
        </div>
      </div>
    )
  }

  return (
    <div>
      {tabActions}

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
        <StatChip
          icon={<TeamOutlined />}
          label="Total Anggota"
          value={stats.total}
          color="indigo"
          loading={membersQuery.isPending}
        />
        <StatChip
          icon={<CheckCircleOutlined />}
          label="Sudah Dinilai"
          value={stats.graded}
          color="emerald"
          loading={membersQuery.isPending}
        />
        <StatChip
          icon={<StopOutlined />}
          label="Belum Dinilai"
          value={stats.total - stats.graded}
          color="amber"
          loading={membersQuery.isPending}
          hideIfZero
        />
      </div>

      <Card>
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 8,
            alignItems: 'center',
            marginBottom: 14,
            paddingBottom: 14,
            borderBottom: `1px dashed ${token.colorBorderSecondary}`,
          }}
        >
          <Select
            showSearch
            optionFilterProp="label"
            placeholder="Pilih kegiatan"
            value={activeActivityId}
            onChange={syncActivity}
            loading={activityQuery.isPending}
            options={activities.map((a) => ({ value: a.id, label: a.name }))}
            aria-label="Pilih kegiatan"
            style={{
              flex: compact ? '1 1 100%' : '0 1 240px',
              minWidth: compact ? 0 : 180,
            }}
          />
          <Select
            allowClear
            placeholder="Semua kelas"
            value={activeClassFilter ?? undefined}
            onChange={changeClass}
            options={memberClassOptions.map((name) => ({ value: name, label: name }))}
            aria-label="Filter kelas"
            popupMatchSelectWidth={false}
            style={{
              flex: compact ? '1 1 100%' : '0 1 200px',
              minWidth: compact ? 0 : 160,
            }}
          />
          <Input
            allowClear
            prefix={<SearchOutlined />}
            placeholder="Cari nama atau NIS"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              clearSelection()
              pg.setPage(1)
            }}
            aria-label="Cari anggota"
            style={{ flex: '1 1 220px', minWidth: 0 }}
          />
          {canWrite && members.length > 0 && (
            <Popconfirm
              title={`Reset predikat & deskripsi ${filtered.length} anggota?`}
              description="Semua predikat dan deskripsi pada daftar hasil filter dikosongkan."
              okText="Reset"
              okButtonProps={{ danger: true }}
              cancelText="Batal"
              onConfirm={resetAllFiltered}
            >
              <Button
                danger
                icon={<ClearOutlined />}
                loading={bulkAction === 'reset-all'}
                disabled={!canResetFiltered}
              >
                Reset semua
              </Button>
            </Popconfirm>
          )}
        </div>

        {membersQuery.isError ? (
          <Alert
            type="error"
            showIcon
            message="Gagal memuat anggota kegiatan"
            description={membersQuery.error.message}
            action={
              <Button size="small" onClick={() => void membersQuery.refetch()}>
                Coba lagi
              </Button>
            }
          />
        ) : members.length === 0 && !membersQuery.isPending ? (
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description={
              <>
                <div>Kegiatan &quot;{selectedActivity?.name}&quot; belum punya anggota.</div>
                <div style={{ fontSize: 12, color: token.colorTextTertiary, marginTop: 4 }}>
                  Buka tab Kegiatan, klik nama kegiatan untuk menambah anggota.
                </div>
              </>
            }
          />
        ) : filtered.length === 0 && !membersQuery.isPending ? (
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description={
              search.trim() || activeClassFilter
                ? 'Tidak ada anggota yang cocok dengan filter'
                : 'Tidak ada anggota'
            }
          />
        ) : compact ? (
          <>
            {canWrite && filtered.length > 0 && (
              <div style={{ display: 'flex', alignItems: 'center', marginBottom: 10 }}>
                <Checkbox
                  checked={allFilteredSelected}
                  indeterminate={!allFilteredSelected && someFilteredSelected}
                  onChange={(e) => toggleSelectAllFiltered(e.target.checked)}
                >
                  Pilih semua hasil filter ({filtered.length} anggota)
                </Checkbox>
              </div>
            )}
            <CardList<ActivityMember>
              items={filtered}
              getKey={(row) => row.id}
              loading={membersQuery.isPending}
              pagination={{
                page: pg.page,
                pageSize: pg.pageSize,
                onPageChange: pg.setPage,
              }}
              flush
              renderRow={renderMobileCard}
            />
          </>
        ) : (
          <Table<ActivityMember>
            rowKey="id"
            columns={columns}
            dataSource={filtered}
            loading={membersQuery.isPending}
            pagination={pg.pagination}
            rowSelection={
              canWrite
                ? {
                    selectedRowKeys: selectedIds,
                    onChange: (keys) => setSelectedIds(keys as string[]),
                    selections: [
                      {
                        key: 'all-filtered',
                        text: `Pilih semua hasil filter (${filtered.length} anggota)`,
                        onSelect: () => setSelectedIds(filtered.map((m) => m.id)),
                      },
                      Table.SELECTION_INVERT,
                      {
                        key: 'none',
                        text: 'Kosongkan pilihan',
                        onSelect: () => setSelectedIds([]),
                      },
                    ],
                    columnWidth: 48,
                  }
                : undefined
            }
            locale={{
              emptyText: (
                <Empty
                  image={Empty.PRESENTED_IMAGE_SIMPLE}
                  description={
                    search.trim() || activeClassFilter
                      ? 'Tidak ada anggota yang cocok dengan filter'
                      : 'Tidak ada anggota'
                  }
                />
              ),
            }}
          />
        )}
      </Card>

      <ActionBar
        count={canWrite ? selectedIds.length : 0}
        onClear={clearSelection}
        actions={[
          {
            key: 'reset-selected',
            label: 'Reset terpilih',
            icon: <ClearOutlined />,
            variant: 'danger',
            tooltip: 'Kosongkan predikat & deskripsi anggota terpilih',
            loading: bulkAction === 'reset-selected',
            confirm: {
              title: `Reset predikat & deskripsi ${selectedIds.length} anggota terpilih?`,
              description: 'Predikat dan deskripsi dikosongkan untuk anggota yang dipilih.',
              okText: 'Reset',
            },
            onClick: resetSelected,
          },
        ]}
        extra={
          <>
            <Select
              allowClear
              size="small"
              placeholder="Predikat"
              value={bulkPredicate ?? undefined}
              onChange={(value) => setBulkPredicate(value ?? null)}
              options={PREDICATE_OPTIONS}
              aria-label="Predikat massal"
              style={{ width: 120 }}
              popupMatchSelectWidth={false}
            />
            <Input
              allowClear
              size="small"
              placeholder="Deskripsi (opsional)"
              value={bulkNote}
              onChange={(e) => setBulkNote(e.target.value)}
              maxLength={300}
              aria-label="Deskripsi massal"
              style={{ width: 200 }}
            />
            <Button
              size="small"
              type="primary"
              disabled={!bulkPredicate && !bulkNote.trim()}
              loading={bulkAction === 'apply'}
              onClick={applyBulkGrade}
            >
              Terapkan
            </Button>
          </>
        }
      />
    </div>
  )
}
