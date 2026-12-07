import { useMemo, useRef, useState } from 'react'
import {
  Alert,
  App,
  Button,
  Card,
  Checkbox,
  Dropdown,
  Empty,
  Form,
  Grid,
  Input,
  Popconfirm,
  Select,
  Space,
  Switch,
  Table,
  Tooltip,
  theme,
  type InputRef,
  type TableColumnsType,
  type TableProps,
} from 'antd'
import {
  CloseOutlined,
  DeleteOutlined,
  EditOutlined,
  ExportOutlined,
  MoreOutlined,
  PlusOutlined,
  QuestionCircleOutlined,
  ReloadOutlined,
  SearchOutlined,
} from '@ant-design/icons'
import { AppModal } from '../../../shared/components/AppModal'
import { ActionBar } from '../../../shared/components/ActionBar'
import { useTabActions } from '../../../shared/components/ActionsSlot'
import { CardList, CardRow } from '../../../shared/components/CardList'
import { SortIcon } from '../../../shared/components/SortIcon'
import { ShortcutsModal } from '../../../shared/components/ShortcutsModal'
import { StatusTag } from '../../../shared/components/StatusTag'
import { useDebounce } from '../../../shared/hooks/useDebounce'
import { usePermissions } from '../../../shared/hooks/useProfile'
import { useShortcuts, type ShortcutItem } from '../../../shared/hooks/useShortcuts'
import { useTablePagination } from '../../../shared/hooks/useTablePagination'
import { columnSortOrder, sortByFromTableChange } from '../../../shared/utils/tableSort'
import {
  useCreateProgram,
  useDeleteProgram,
  usePrograms,
  useSetProgramsActive,
  useUpdateProgram,
} from '../hooks'
import { ProgramExport } from '../components/ProgramExport'
import { selectPrograms, type ProgramStatusFilter } from '../programView'
import {
  PROGRAM_SORT_OPTIONS,
  PROGRAM_SORT_PAIRS,
  type ClassProgram,
  type ClassProgramFormValues,
  type ProgramSort,
} from '../types'

/** Master program kelas khusus (ICP). Tab hanya tampil bila `module.icp` aktif. */
export function ProgramsTab({ active }: { active: boolean }) {
  const { message, modal } = App.useApp()
  const { token } = theme.useToken()
  const screens = Grid.useBreakpoint()
  const isMobile = !screens.md
  const { canWrite, canDelete } = usePermissions()
  const programsQuery = usePrograms(active)
  const createMutation = useCreateProgram()
  const updateMutation = useUpdateProgram()
  const deleteMutation = useDeleteProgram()
  const setActiveMutation = useSetProgramsActive()

  const [search, setSearch] = useState('')
  const debouncedSearch = useDebounce(search, 300)
  const [status, setStatus] = useState<ProgramStatusFilter>()
  const [sortBy, setSortBy] = useState<ProgramSort>('name_asc')
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<ClassProgram | null>(null)
  const [exportOpen, setExportOpen] = useState(false)
  const [exportScope, setExportScope] = useState<'filtered' | 'selected'>('filtered')
  const [form] = Form.useForm<ClassProgramFormValues>()
  const searchInputRef = useRef<InputRef>(null)

  const allPrograms = useMemo(() => programsQuery.data ?? [], [programsQuery.data])

  const rows = useMemo(
    () => selectPrograms(allPrograms, { search: debouncedSearch, status, sortBy }),
    [allPrograms, debouncedSearch, status, sortBy],
  )

  const pg = useTablePagination(rows.length, {
    label: 'program',
    storageKey: 'programs_page_size',
  })
  const resetPage = pg.reset

  const paginatedRows = useMemo(
    () => rows.slice((pg.page - 1) * pg.pageSize, pg.page * pg.pageSize),
    [rows, pg.page, pg.pageSize],
  )

  // Tidak ada early return: `active` hanya menggerbangi query & portal aksi,
  // sementara ClassesPage sudah hanya merender tab ini saat tab-nya aktif.

  const hasFilters = Boolean(debouncedSearch.trim() || status)

  const clearFilters = () => {
    setSearch('')
    setStatus(undefined)
    resetPage()
  }

  // ── Mutasi ────────────────────────────────────────────────────────────────
  const submit = (values: ClassProgramFormValues) => {
    const onError = (err: Error) => message.error(err.message || 'Gagal menyimpan program')
    if (editing) {
      updateMutation.mutate(
        { id: editing.id, values },
        { onSuccess: () => { message.success('Program diperbarui'); setOpen(false) }, onError },
      )
    } else {
      createMutation.mutate(values, {
        onSuccess: () => { message.success('Program ditambahkan'); setOpen(false) },
        onError,
      })
    }
  }

  const handleDelete = (row: ClassProgram) =>
    deleteMutation.mutate(row.id, {
      onSuccess: () => {
        message.success('Program dihapus')
        setSelectedIds((prev) => prev.filter((id) => id !== row.id))
      },
      onError: (err: Error) => message.error(err.message || 'Gagal menghapus'),
    })

  // Menu kartu tidak bisa memakai Popconfirm, jadi konfirmasi lewat modal.
  const confirmDelete = (row: ClassProgram) =>
    modal.confirm({
      title: 'Hapus program ini?',
      content:
        'Program disembunyikan dari pilihan kelas. Kelas yang sudah memakainya tetap menyimpan catatan program ini.',
      okText: 'Hapus',
      okButtonProps: { danger: true },
      cancelText: 'Batal',
      onOk: () => handleDelete(row),
    })

  const setActiveBulk = (ids: string[], isActive: boolean) =>
    setActiveMutation.mutate(
      { ids, isActive },
      {
        onSuccess: () => {
          message.success(
            isActive ? `${ids.length} program diaktifkan` : `${ids.length} program dinonaktifkan`,
          )
          setSelectedIds([])
        },
        onError: (err: Error) => message.error(err.message || 'Gagal mengubah status program'),
      },
    )

  const openExport = (scope: 'filtered' | 'selected') => {
    setExportScope(scope)
    setExportOpen(true)
  }

  // ── Tabel ─────────────────────────────────────────────────────────────────
  const handleTableChange: TableProps<ClassProgram>['onChange'] = (_p, _f, sorter, extra) => {
    if (extra.action !== 'sort') return
    const s = Array.isArray(sorter) ? sorter[0] : sorter
    setSortBy(sortByFromTableChange(s, PROGRAM_SORT_PAIRS) ?? 'name_asc')
    resetPage()
  }

  const sortIcon = ({ sortOrder }: { sortOrder?: 'ascend' | 'descend' | null }) => (
    <SortIcon sortOrder={sortOrder} />
  )

  const columns: TableColumnsType<ClassProgram> = [
    {
      title: 'Nama Program',
      dataIndex: 'name',
      key: 'name',
      sorter: true,
      sortIcon,
      sortOrder: columnSortOrder(sortBy, 'name', PROGRAM_SORT_PAIRS),
      render: (v: string) => <span style={{ fontWeight: 600 }}>{v}</span>,
    },
    {
      title: 'Kode',
      dataIndex: 'code',
      key: 'code',
      width: 110,
      render: (v: string | null) => v ?? '—',
    },
    {
      title: 'Tingkat',
      dataIndex: 'level',
      key: 'level',
      width: 130,
      sorter: true,
      sortIcon,
      sortOrder: columnSortOrder(sortBy, 'level', PROGRAM_SORT_PAIRS),
      render: (v: string | null) => v ?? '—',
    },
    {
      title: 'Status',
      dataIndex: 'is_active',
      key: 'status',
      width: 120,
      sorter: true,
      sortIcon,
      sortOrder: columnSortOrder(sortBy, 'status', PROGRAM_SORT_PAIRS),
      render: (v: boolean) => (
        <StatusTag color={v ? 'success' : undefined}>{v ? 'Aktif' : 'Nonaktif'}</StatusTag>
      ),
    },
    {
      title: 'Aksi',
      key: 'actions',
      width: 100,
      align: 'right',
      render: (_, r) =>
        canWrite || canDelete ? (
          <Space size={2}>
            {canWrite && (
              <Tooltip title="Edit program">
                <Button
                  type="text"
                  size="small"
                  aria-label={`Edit program ${r.name}`}
                  icon={<EditOutlined />}
                  onClick={() => { setEditing(r); setOpen(true) }}
                />
              </Tooltip>
            )}
            {canDelete && (
              <Popconfirm
                title="Hapus program ini?"
                description="Program disembunyikan dari pilihan kelas. Kelas yang sudah memakainya tetap menyimpan catatan program ini."
                okText="Hapus"
                okButtonProps={{ danger: true }}
                cancelText="Batal"
                onConfirm={() => handleDelete(r)}
              >
                <Tooltip title="Hapus program">
                  <Button
                    type="text"
                    size="small"
                    danger
                    aria-label={`Hapus program ${r.name}`}
                    icon={<DeleteOutlined />}
                  />
                </Tooltip>
              </Popconfirm>
            )}
          </Space>
        ) : (
          <span style={{ color: token.colorTextQuaternary }}>—</span>
        ),
    },
  ]

  const emptyText = hasFilters ? (
    <Empty
      image={Empty.PRESENTED_IMAGE_SIMPLE}
      description="Tidak ada program yang cocok dengan filter"
    >
      <Button icon={<CloseOutlined />} onClick={clearFilters}>
        Reset filter
      </Button>
    </Empty>
  ) : (
    <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Belum ada program kelas khusus">
      {canWrite && (
        <Button
          type="primary"
          icon={<PlusOutlined />}
          onClick={() => { setEditing(null); setOpen(true) }}
        >
          Tambah Program Pertama
        </Button>
      )}
    </Empty>
  )

  // CardList membungkus deskripsinya dengan `Empty` sendiri, jadi jangan diberi
  // elemen `Empty` (akan tersarang dua kali).
  const emptyTextMobile = hasFilters
    ? 'Tidak ada program yang cocok dengan filter'
    : 'Belum ada program kelas khusus'

  const openCreate = () => {
    setEditing(null)
    setOpen(true)
  }

  const shortcutItems: ShortcutItem[] = [
    {
      keys: ['Ctrl', 'K'],
      label: 'Fokus ke search',
      group: 'Navigasi',
      icon: <SearchOutlined />,
      run: () => searchInputRef.current?.focus(),
    },
    {
      keys: ['Esc'],
      label: 'Tutup / reset filter',
      group: 'Navigasi',
      icon: <CloseOutlined />,
      run: () => {
        if (search) {
          setSearch('')
          return
        }
        clearFilters()
      },
    },
    {
      keys: ['N'],
      label: 'Tambah program baru',
      group: 'Aksi',
      icon: <PlusOutlined />,
      when: canWrite,
      run: openCreate,
    },
    {
      keys: ['R'],
      label: 'Muat ulang data',
      group: 'Tampilan',
      icon: <ReloadOutlined />,
      run: () => void programsQuery.refetch(),
    },
    {
      keys: ['?'],
      label: 'Toggle palet shortcut',
      group: 'Tampilan',
      icon: <QuestionCircleOutlined />,
      run: () => shortcuts.toggle(),
    },
  ]

  const isBlocked = open || exportOpen
  const shortcuts = useShortcuts({ items: shortcutItems, isBlocked })

  // Aksi tab di PageHeader (pola StudentsPage/YearsTab): muat ulang → shortcut → primary
  const tabActions = useTabActions(
    active,
    <Space wrap>
      <Tooltip title="Muat ulang (R)">
        <Button
          aria-label="Muat ulang data"
          icon={<ReloadOutlined spin={programsQuery.isFetching} />}
          onClick={() => void programsQuery.refetch()}
        />
      </Tooltip>
      <Tooltip title="Shortcut keyboard (?)">
        <Button aria-label="Palet shortcut" icon={<QuestionCircleOutlined />} onClick={shortcuts.open} />
      </Tooltip>
      {canWrite && (
        <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
          Tambah Program
        </Button>
      )}
    </Space>,
  )

  const rowSelection: TableProps<ClassProgram>['rowSelection'] = canWrite
    ? {
        selectedRowKeys: selectedIds,
        onChange: (keys) => setSelectedIds(keys as string[]),
        selections: [
          {
            key: 'all-filtered',
            text: `Pilih semua hasil filter (${rows.length} program)`,
            onSelect: () => setSelectedIds(rows.map((r) => r.id)),
          },
          Table.SELECTION_INVERT,
          {
            key: 'none',
            text: 'Kosongkan pilihan',
            onSelect: () => setSelectedIds([]),
          },
        ],
      }
    : undefined

  return (
    <div style={{ display: 'grid', gap: 14 }}>
      {/* Aksi tab di ujung kanan PageHeader — portal via ActionsSlot */}
      {tabActions}

      <Card style={{ borderColor: token.colorBorderSecondary }}>
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 12,
            marginBottom: 14,
            paddingBottom: 14,
            borderBottom: `1px dashed ${token.colorBorderSecondary}`,
          }}
        >
          <Input
            ref={searchInputRef}
            placeholder="Cari nama / kode / tingkat…"
            prefix={<SearchOutlined />}
            allowClear
            value={search}
            onChange={(e) => { setSearch(e.target.value); resetPage() }}
            style={{ flex: '1 1 240px', minWidth: 220 }}
          />
          <Select
            placeholder="Status"
            allowClear
            style={{ minWidth: 140 }}
            value={status}
            onChange={(v) => { setStatus(v as ProgramStatusFilter); resetPage() }}
            options={[
              { value: 'active', label: 'Aktif' },
              { value: 'inactive', label: 'Nonaktif' },
            ]}
          />
          <Select
            placeholder="Urutkan"
            style={{ minWidth: 160 }}
            value={sortBy}
            onChange={(v) => { setSortBy(v as ProgramSort); resetPage() }}
            options={PROGRAM_SORT_OPTIONS}
          />
          <Button
            icon={<CloseOutlined />}
            disabled={!hasFilters && sortBy === 'name_asc'}
            onClick={() => { clearFilters(); setSortBy('name_asc') }}
            style={{ marginLeft: 'auto' }}
          >
            Reset
          </Button>
        </div>

        {programsQuery.isError ? (
          <Alert
            type="error"
            showIcon
            style={{ borderRadius: 10 }}
            message="Gagal memuat program kelas"
            description={programsQuery.error instanceof Error ? programsQuery.error.message : undefined}
            action={
              <Button size="small" onClick={() => void programsQuery.refetch()}>
                Coba lagi
              </Button>
            }
          />
        ) : isMobile ? (
          <CardList
            items={rows}
            getKey={(p) => p.id}
            loading={programsQuery.isPending}
            emptyText={emptyTextMobile}
            flush
            pagination={{ page: pg.page, pageSize: pg.pageSize, onPageChange: pg.setPage }}
            renderRow={(row) => {
              const moreItems = [
                ...(canWrite
                  ? [{ key: 'edit', icon: <EditOutlined />, label: 'Edit program', onClick: () => { setEditing(row); setOpen(true) } }]
                  : []),
                ...(canDelete
                  ? [{
                      key: 'delete',
                      icon: <DeleteOutlined />,
                      label: 'Hapus program',
                      danger: true,
                      onClick: () => confirmDelete(row),
                    }]
                  : []),
              ]
              const checked = selectedIds.includes(row.id)
              return (
                <CardRow
                  title={
                    canWrite ? (
                      <Button
                        type="link"
                        onClick={() => { setEditing(row); setOpen(true) }}
                        style={{ padding: 0, height: 'auto', fontWeight: 600, fontSize: 13 }}
                      >
                        {row.name}
                      </Button>
                    ) : (
                      row.name
                    )
                  }
                  subtitle={[row.code, row.level].filter(Boolean).join(' · ') || undefined}
                  badge={
                    <StatusTag color={row.is_active ? 'success' : undefined}>
                      {row.is_active ? 'Aktif' : 'Nonaktif'}
                    </StatusTag>
                  }
                  fields={row.description ? [{ label: 'Deskripsi', value: row.description }] : undefined}
                  actions={
                    <>
                      {canWrite && (
                        <Checkbox
                          checked={checked}
                          onChange={(e) =>
                            setSelectedIds(
                              e.target.checked
                                ? [...selectedIds, row.id]
                                : selectedIds.filter((id) => id !== row.id),
                            )
                          }
                          aria-label={`Pilih program ${row.name}`}
                          style={{ minWidth: 44, height: 44, display: 'grid', placeItems: 'center' }}
                        />
                      )}
                      {moreItems.length > 0 && (
                        <Dropdown menu={{ items: moreItems }} trigger={['click']}>
                          <Button
                            type="text"
                            icon={<MoreOutlined />}
                            aria-label={`Aksi untuk program ${row.name}`}
                            style={{ minWidth: 44, height: 44 }}
                          />
                        </Dropdown>
                      )}
                    </>
                  }
                />
              )
            }}
          />
        ) : (
          <Table<ClassProgram>
            rowKey="id"
            columns={columns}
            dataSource={paginatedRows}
            loading={programsQuery.isPending}
            onChange={handleTableChange}
            showSorterTooltip={false}
            rowSelection={rowSelection}
            locale={{ emptyText }}
            pagination={pg.pagination}
            scroll={{ x: 'max-content' }}
          />
        )}
      </Card>

      <ActionBar
        count={selectedIds.length}
        onClear={() => setSelectedIds([])}
        actions={[
          { key: 'export', label: 'Ekspor', icon: <ExportOutlined />, onClick: () => openExport('selected') },
          {
            key: 'activate',
            label: 'Aktifkan',
            hidden: !canWrite,
            loading: setActiveMutation.isPending && setActiveMutation.variables?.isActive === true,
            onClick: () => setActiveBulk(selectedIds, true),
          },
          {
            key: 'deactivate',
            label: 'Nonaktifkan',
            hidden: !canWrite,
            loading: setActiveMutation.isPending && setActiveMutation.variables?.isActive === false,
            confirm: {
              title: `Nonaktifkan ${selectedIds.length} program terpilih?`,
              description: 'Program nonaktif tidak lagi muncul di pilihan program pada form kelas. Program tetap tersimpan.',
              okText: 'Ya, Nonaktifkan',
            },
            onClick: () => setActiveBulk(selectedIds, false),
          },
        ]}
      />

      {open && (
        <AppModal
          open
          title={editing ? 'Edit Program' : 'Tambah Program'}
          subtitle="Program kelas khusus, mis. ICP atau kelas bilingual."
          icon={<PlusOutlined />}
          onCancel={() => setOpen(false)}
          onOk={() => form.submit()}
          okText="Simpan"
          confirmLoading={createMutation.isPending || updateMutation.isPending}
          width={480}
          destroyOnHidden
        >
          <Form<ClassProgramFormValues>
            form={form}
            layout="vertical"
            initialValues={{
              name: editing?.name ?? '',
              code: editing?.code ?? '',
              level: editing?.level ?? '',
              description: editing?.description ?? '',
              is_active: editing?.is_active ?? true,
            }}
            onFinish={submit}
          >
            <Form.Item name="name" label="Nama Program" rules={[{ required: true, message: 'Nama wajib diisi' }]}>
              <Input placeholder="Contoh: International Class Program" maxLength={120} />
            </Form.Item>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <Form.Item name="code" label="Kode">
                <Input placeholder="ICP" maxLength={30} />
              </Form.Item>
              <Form.Item name="level" label="Tingkat">
                <Input placeholder="7-9" maxLength={30} />
              </Form.Item>
            </div>
            <Form.Item name="description" label="Deskripsi">
              <Input.TextArea rows={2} maxLength={300} />
            </Form.Item>
            <Form.Item name="is_active" label="Status" valuePropName="checked" style={{ marginBottom: 0 }}>
              <Switch checkedChildren="Aktif" unCheckedChildren="Nonaktif" />
            </Form.Item>
          </Form>
        </AppModal>
      )}

      <ProgramExport
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        filteredRows={rows}
        allPrograms={allPrograms}
        selectedIds={selectedIds}
        defaultScope={exportScope}
      />

      <ShortcutsModal open={shortcuts.isOpen} onClose={shortcuts.close} sections={shortcuts.sections} />
    </div>
  )
}
