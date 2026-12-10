import { useCallback, useMemo, useRef, useState } from 'react'
import {
  App,
  Button,
  Card,
  Empty,
  Grid,
  Input,
  Popconfirm,
  Progress,
  Select,
  Space,
  Table,
  Tag,
  Tooltip,
  type InputRef,
  type TableColumnsType,
} from 'antd'
import {
  DeploymentUnitOutlined,
  DeleteOutlined,
  EditOutlined,
  PlusOutlined,
  QuestionCircleOutlined,
  SearchOutlined,
  SyncOutlined,
  TeamOutlined,
  UndoOutlined,
} from '@ant-design/icons'
import { useTabActions } from '../../../shared/components/ActionsSlot'
import { ShortcutsModal } from '../../../shared/components/ShortcutsModal'
import { StatChip } from '../../../shared/components/StatChip'
import { useShortcuts, type ShortcutItem } from '../../../shared/hooks/useShortcuts'
import { useSearchField, useUrlView } from '../../../shared/view/useUrlView'
import { HALAQAH_GROUPS_CODEC, HALAQAH_GROUPS_VIEW_PARAMS } from '../halaqahGroupsView'
import { usePermissions } from '../../../shared/hooks/useProfile'
import { useTablePagination } from '../../../shared/hooks/useTablePagination'
import {
  useCreateHalaqah,
  useDeleteHalaqah,
  useUpdateHalaqah,
} from '../hooks'
import { useScopedHalaqah } from '../useHalaqahScope'
import { formatRoleCounts, summarizeMembers } from '../memberRoles'
import { HalaqahForm } from '../components/HalaqahForm'
import { GroupsListMobile } from '../components/GroupsListMobile'
import { MemberDrawer } from '../components/MemberDrawer'
import type { HalaqahGroup, HalaqahFormValues } from '../types'

function memberCount(group: HalaqahGroup): number {
  return summarizeMembers(group.members).total
}

/** Tab Kelompok: CRUD kelompok halaqah + anggota (konten halaman lama). */
export function KelompokTab({ active }: { active: boolean }) {
  const { message } = App.useApp()
  const { canWrite, canDelete } = usePermissions()
  const screens = Grid.useBreakpoint()
  const scope = useScopedHalaqah()
  // Musyrif pemegang kelompok (akun guru) boleh mengelola anggota kelompoknya,
  // tapi tetap tidak boleh membuat/edit/menghapus grup.
  const canManageMembers = canWrite || canDelete || scope.scoped

  // Filter hidup di URL (docs/UI-PATTERN.md §11); kunci `kelompok_`/`gHal`
  // menjaga tab Kelompok tidak menimpa filter tab Halaqah lain.
  const { view, setView, clearView } = useUrlView(HALAQAH_GROUPS_CODEC, {
    ownedParams: HALAQAH_GROUPS_VIEW_PARAMS,
    persistKey: 'halaqah-groups-view',
  })
  const { search, setSearch } = useSearchField(view.search, setView)
  const gender = view.gender || undefined

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<HalaqahGroup | null>(null)
  const [memberGroup, setMemberGroup] = useState<HalaqahGroup | null>(null)
  const searchRef = useRef<InputRef>(null)

  const halaqahQuery = scope.groupsQuery
  const createMutation = useCreateHalaqah()
  const updateMutation = useUpdateHalaqah()
  const deleteMutation = useDeleteHalaqah()
  // Memo terpisah: `scope.groups ?? []` adalah ekspresi logis, bisa berbeda
  // identitas tiap render sehingga useMemo di bawah tidak pernah jalan.
  const allGroups = useMemo(() => scope.groups ?? [], [scope.groups])
  const isRefreshing = halaqahQuery.isFetching

  const rows = useMemo(() => {
    const q = view.search.trim().toLowerCase()
    return allGroups.filter((g) => {
      if (
        q &&
        !`${g.name} ${g.employees?.name ?? ''} ${g.place ?? ''} ${g.schedule ?? ''}`
          .toLowerCase()
          .includes(q)
      )
        return false
      if (gender && g.gender !== gender) return false
      return true
    })
  }, [allGroups, view.search, gender])

  const pg = useTablePagination(rows.length, {
    label: 'halaqah',
    page: view.page,
    onPageChange: (page) => setView({ page }),
  })

  const resetFilters = useCallback(() => {
    clearView()
  }, [clearView])

  const hasActiveFilters = Boolean(view.search || gender)

  const stats = useMemo(() => {
    const totalMembers = allGroups.reduce((sum, g) => sum + memberCount(g), 0)
    const capacity = allGroups.reduce((sum, g) => sum + (g.capacity || 0), 0)
    const full = allGroups.filter((g) => g.capacity > 0 && memberCount(g) >= g.capacity).length
    return { total: allGroups.length, totalMembers, capacity, full }
  }, [allGroups])

  const openCreate = () => {
    setEditing(null)
    setFormOpen(true)
  }

  const openEdit = (group: HalaqahGroup) => {
    setEditing(group)
    setFormOpen(true)
  }

  const handleSubmit = (values: HalaqahFormValues) => {
    const onError = (err: Error) => message.error(err.message || 'Gagal menyimpan halaqah')
    if (editing) {
      updateMutation.mutate(
        { id: editing.id, values },
        {
          onSuccess: () => {
            message.success('Halaqah diperbarui')
            setFormOpen(false)
          },
          onError,
        },
      )
    } else {
      createMutation.mutate(values, {
        onSuccess: () => {
          message.success('Halaqah ditambahkan')
          setFormOpen(false)
        },
        onError,
      })
    }
  }

  const handleDelete = (id: string) => {
    deleteMutation.mutate(id, {
      onSuccess: () => message.success('Halaqah dihapus'),
      onError: (err: Error) => message.error(err.message || 'Gagal menghapus halaqah'),
    })
  }

  const shortcutItems = useMemo<ShortcutItem[]>(
    () => [
      {
        keys: ['N'],
        label: 'Tambah halaqah',
        group: 'Aksi',
        icon: <PlusOutlined />,
        run: openCreate,
        when: canWrite,
      },
      {
        keys: ['Ctrl', 'K'],
        label: 'Fokus pencarian',
        group: 'Navigasi',
        icon: <SearchOutlined />,
        run: () => searchRef.current?.focus(),
      },
      {
        keys: ['Esc'],
        label: 'Reset semua filter',
        group: 'Navigasi',
        icon: <UndoOutlined />,
        run: resetFilters,
        when: hasActiveFilters,
      },
    ],
    [canWrite, hasActiveFilters, resetFilters],
  )

  const shortcuts = useShortcuts({
    items: [
      ...shortcutItems,
      {
        keys: ['?'],
        label: 'Palet shortcut',
        group: 'Bantuan',
        icon: <QuestionCircleOutlined />,
        run: () => shortcuts.toggle(),
      },
    ],
    isBlocked: formOpen || memberGroup !== null,
  })

  const columns: TableColumnsType<HalaqahGroup> = [
    {
      title: 'Halaqah',
      dataIndex: 'name',
      key: 'name',
      render: (_, row) => (
        <div>
          <Button
            type="link"
            style={{ padding: 0, height: 'auto', fontWeight: 600 }}
            onClick={() => setMemberGroup(row)}
          >
            {row.name}
          </Button>
          {row.schedule && (
            <div style={{ fontSize: 12, color: 'rgba(0,0,0,0.45)' }}>{row.schedule}</div>
          )}
        </div>
      ),
    },
    {
      title: 'Musyrif',
      key: 'musyrif',
      width: 180,
      render: (_, row) => row.employees?.name ?? '-',
    },
    {
      title: 'Kategori',
      dataIndex: 'gender',
      key: 'gender',
      width: 100,
      render: (v: 'L' | 'P' | null) =>
        v ? <Tag color={v === 'L' ? 'blue' : 'magenta'}>{v === 'L' ? 'Putra' : 'Putri'}</Tag> : '-',
      responsive: ['md'],
    },
    {
      title: 'Tempat',
      dataIndex: 'place',
      key: 'place',
      width: 140,
      render: (v: string | null) => v ?? '-',
      responsive: ['md'],
    },
    {
      title: 'Anggota',
      key: 'members',
      width: 200,
      render: (_, row) => {
        const summary = summarizeMembers(row.members)
        const count = summary.total
        const pct = row.capacity > 0 ? Math.min(100, Math.round((count / row.capacity) * 100)) : 0
        const roles = formatRoleCounts(summary)
        return (
          <div style={{ minWidth: 140 }}>
            <span style={{ fontWeight: 600 }}>
              {count}
              {row.capacity > 0 ? ` / ${row.capacity}` : ''}
            </span>
            {row.capacity > 0 && (
              <Progress
                percent={pct}
                size="small"
                showInfo={false}
                strokeColor={pct >= 100 ? '#f43f5e' : undefined}
                style={{ marginBottom: 0 }}
              />
            )}
            {roles ? (
              <div style={{ fontSize: 11.5, color: 'rgba(0,0,0,0.45)', lineHeight: 1.5 }}>{roles}</div>
            ) : null}
          </div>
        )
      },
    },
    {
      title: 'Aksi',
      key: 'actions',
      width: 150,
      render: (_, row) =>
        canManageMembers ? (
          <Space size="small">
            <Tooltip title="Kelola anggota">
              <Button type="text" icon={<TeamOutlined />} onClick={() => setMemberGroup(row)} />
            </Tooltip>
            {canWrite && (
              <Tooltip title="Edit">
                <Button type="text" icon={<EditOutlined />} onClick={() => openEdit(row)} />
              </Tooltip>
            )}
            {canDelete && (
              <Popconfirm
                title="Hapus halaqah ini?"
                description="Riwayat setoran tahfidz santri tidak ikut terhapus."
                onConfirm={() => handleDelete(row.id)}
                okText="Hapus"
                cancelText="Batal"
              >
                <Tooltip title="Hapus">
                  <Button type="text" danger icon={<DeleteOutlined />} />
                </Tooltip>
              </Popconfirm>
            )}
          </Space>
        ) : (
          <span style={{ color: '#bbb' }}>—</span>
        ),
    },
  ]

  // Aksi halaman di ujung kanan tab bar — pola sama dengan tab lain (judul & subtitle dirender shell)
  const tabActions = useTabActions(
    active,
    <Space wrap>
      <Tooltip title="Muat ulang (R)">
        <Button icon={<SyncOutlined spin={isRefreshing} />} onClick={() => void halaqahQuery.refetch()} />
      </Tooltip>
      <Tooltip title="Palet shortcut (?)">
        <Button icon={<QuestionCircleOutlined />} onClick={shortcuts.open} />
      </Tooltip>
      {canWrite && (
        <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
          Tambah Halaqah
        </Button>
      )}
    </Space>,
  )

  return (
    <div>
      {tabActions}

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
        <StatChip
          icon={<DeploymentUnitOutlined />}
          label="Total Halaqah"
          value={stats.total}
          color="indigo"
          loading={scope.isLoading}
        />
        <StatChip
          icon={<TeamOutlined />}
          label="Total Anggota"
          value={stats.totalMembers}
          color="emerald"
          loading={scope.isLoading}
        />
        <StatChip
          icon={<TeamOutlined />}
          label="Kapasitas Total"
          value={stats.capacity}
          color="sky"
          loading={scope.isLoading}
        />
        <StatChip
          icon={<TeamOutlined />}
          label="Halaqah Penuh"
          value={stats.full}
          color="rose"
          loading={scope.isLoading}
        />
      </div>

      <Card style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
          <Input
            ref={searchRef}
            placeholder="Cari nama halaqah, musyrif, atau tempat"
            prefix={<SearchOutlined />}
            allowClear
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ flex: '1 1 240px', minWidth: 220 }}
          />
          <Select
            placeholder="Kategori"
            allowClear
            style={{ minWidth: 130 }}
            value={gender}
            onChange={(v) => setView({ gender: (v as 'L' | 'P' | undefined) ?? '', page: 1 })}
            options={[
              { value: 'L', label: 'Putra' },
              { value: 'P', label: 'Putri' },
            ]}
          />
          {hasActiveFilters && (
            <Button icon={<UndoOutlined />} onClick={resetFilters}>
              Reset
            </Button>
          )}
        </div>
      </Card>

      <Card>
        {screens.md === false ? (
          <GroupsListMobile
            rows={rows}
            loading={scope.isLoading}
            canWrite={canWrite}
            canDelete={canDelete}
            canManageMembers={canManageMembers}
            hasFilters={hasActiveFilters}
            scoped={scope.scoped}
            page={pg.page}
            pageSize={pg.pageSize}
            onPageChange={pg.setPage}
            onOpenMembers={setMemberGroup}
            onEdit={openEdit}
            onDelete={handleDelete}
          />
        ) : (
        <Table<HalaqahGroup>
          rowKey="id"
          columns={columns}
          dataSource={rows}
          loading={scope.isLoading}
          locale={{
            emptyText: (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description={
                  hasActiveFilters
                    ? 'Tidak ada halaqah yang cocok dengan filter'
                    : scope.scoped
                      ? 'Kamu belum ditunjuk sebagai musyrif kelompok halaqah. Hubungi admin untuk ditugaskan.'
                      : 'Belum ada halaqah'
                }
              />
            ),
          }}
          pagination={pg.pagination}
          scroll={{ x: true }}
        />
        )}
      </Card>

      <HalaqahForm
        open={formOpen}
        group={editing}
        submitting={createMutation.isPending || updateMutation.isPending}
        onCancel={() => setFormOpen(false)}
        onSubmit={handleSubmit}
      />

      <MemberDrawer
        open={memberGroup !== null}
        group={memberGroup}
        canManage={canManageMembers}
        onClose={() => setMemberGroup(null)}
      />

      <ShortcutsModal open={shortcuts.isOpen} onClose={shortcuts.close} sections={shortcuts.sections} />
    </div>
  )
}
