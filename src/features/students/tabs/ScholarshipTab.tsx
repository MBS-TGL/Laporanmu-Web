import { useMemo, useState, type Key } from 'react'
import {
  App,
  Button,
  Card,
  Checkbox,
  Empty,
  Grid,
  Input,
  Segmented,
  Space,
  Table,
  Tag,
  Tooltip,
  theme,
  type TableColumnsType,
} from 'antd'
import {
  EditOutlined,
  EyeOutlined,
  GiftOutlined,
  InboxOutlined,
  PlusOutlined,
  SearchOutlined,
  TeamOutlined,
} from '@ant-design/icons'
import dayjs from 'dayjs'
import { CardList, CardRow } from '../../../shared/components/CardList'
import { ActionBar } from '../../../shared/components/ActionBar'
import { ClassChip } from '../../../shared/components/ClassChip'
import { SortIcon } from '../../../shared/components/SortIcon'
import { StatChip } from '../../../shared/components/StatChip'
import { usePermissions } from '../../../shared/hooks/useProfile'
import { formatDisplayName } from '../../../shared/utils/displayName'
import { useTablePagination } from '../../../shared/hooks/useTablePagination'
import { useSearchField, useUrlView } from '../../../shared/view/useUrlView'
import { SCHOLARSHIPS_CODEC, SCHOLARSHIPS_VIEW_PARAMS } from '../scholarshipView'
import {
  useArchiveScholarships,
  useCreateScholarship,
  useDeleteScholarship,
  useScholarships,
  useUpdateScholarship,
  type Scholarship,
  type ScholarshipUpsert,
} from '../scholarship'
import { ScholarshipDrawer } from '../components/ScholarshipDrawer'
import { ScholarshipModal } from '../components/ScholarshipModal'
import { benefitText } from '../scholarshipMeta'

const TYPE_FILTERS = [
  { label: 'Semua', value: '' },
  { label: 'Internal', value: 'internal' },
  { label: 'Eksternal', value: 'eksternal' },
]

const formatDate = (value: string) => dayjs(value).format('DD/MM/YYYY')

/** Beasiswa santri: sumber, bentuk bantuan, dan masa berlaku. */
export function ScholarshipTab() {
  const { message, modal } = App.useApp()
  const { token } = theme.useToken()
  const { canWrite, canDelete } = usePermissions()
  const screens = Grid.useBreakpoint()
  const isMobile = !screens.md

  const query = useScholarships()
  const createMutation = useCreateScholarship()
  const updateMutation = useUpdateScholarship()
  const deleteMutation = useDeleteScholarship()
  const archiveMutation = useArchiveScholarships()

  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<Scholarship | null>(null)
  const [detailRow, setDetailRow] = useState<Scholarship | null>(null)

  // Filter hidup di URL (docs/UI-PATTERN.md §11) agar tautan bisa dibagikan.
  const { view, setView } = useUrlView(SCHOLARSHIPS_CODEC, {
    ownedParams: SCHOLARSHIPS_VIEW_PARAMS,
    persistKey: 'students-scholarships-view',
  })
  const { search, setSearch } = useSearchField(view.search, setView)
  const typeFilter = view.type

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase()
    return (query.data ?? []).filter((row) => {
      if (typeFilter && row.type !== typeFilter) return false
      return !q ? true : `${row.student?.name ?? ''} ${row.name}`.toLowerCase().includes(q)
    })
  }, [query.data, search, typeFilter])

  // Pilihan ber-scope filter: berganti pencarian/jenis mengosongkan pilihan
  // tanpa setState di effect (pola Rekap Prestasi dan Hub Wali).
  const selectionScope = `${view.search.trim()}|${typeFilter}`
  const [selection, setSelection] = useState<{ scope: string; keys: string[] }>({
    scope: selectionScope,
    keys: [],
  })
  const selectedKeys = useMemo(
    () => (selection.scope === selectionScope ? selection.keys : []),
    [selection, selectionScope],
  )
  const selectedRows = useMemo(() => {
    const ids = new Set(selectedKeys)
    return rows.filter((row) => ids.has(row.id))
  }, [rows, selectedKeys])
  const setSelectedKeys = (next: string[] | ((keys: string[]) => string[])) => {
    setSelection((prev) => {
      const current = prev.scope === selectionScope ? prev.keys : []
      return {
        scope: selectionScope,
        keys: typeof next === 'function' ? next(current) : next,
      }
    })
  }
  const toggleKey = (key: string, checked: boolean) =>
    setSelectedKeys((keys) => (checked ? [...keys, key] : keys.filter((item) => item !== key)))

  const pg = useTablePagination(rows.length, {
    label: 'beasiswa',
    defaultPageSize: 10,
    page: view.page,
    onPageChange: (page) => setView({ page }),
  })

  const openCreate = () => {
    setEditing(null)
    setOpen(true)
  }

  const openEdit = (row: Scholarship) => {
    setEditing(row)
    setDetailRow(null)
    setOpen(true)
  }

  const closeModal = () => {
    setOpen(false)
    setEditing(null)
  }

  const archiveRow = (row: Scholarship) => {
    deleteMutation.mutate(row.id, {
      onSuccess: () => {
        setDetailRow(null)
        message.success('Beasiswa diarsipkan')
      },
      onError: (err: Error) => message.error(err.message || 'Gagal mengarsipkan beasiswa'),
    })
  }

  const confirmArchive = (row: Scholarship) => {
    modal.confirm({
      title: 'Arsipkan beasiswa ini?',
      content: `${row.name} milik ${formatDisplayName(row.student?.name) || 'santri'} akan hilang dari daftar dan tetap tersimpan sebagai arsip.`,
      okText: 'Ya, Arsipkan',
      cancelText: 'Batal',
      onOk: () => archiveRow(row),
    })
  }

  const archiveSelected = () => {
    const targets = selectedRows
    if (targets.length === 0) return
    archiveMutation.mutate(
      targets.map((row) => row.id),
      {
        onSuccess: () => {
          setSelectedKeys([])
          message.success(`${targets.length} beasiswa diarsipkan`)
        },
        onError: (err: Error) => message.error(err.message || 'Gagal mengarsipkan beasiswa'),
      },
    )
  }

  const sortIcon = ({ sortOrder }: { sortOrder?: 'ascend' | 'descend' | null }) => (
    <SortIcon sortOrder={sortOrder} />
  )

  const columns: TableColumnsType<Scholarship> = [
    {
      title: 'No',
      key: 'no',
      width: 64,
      align: 'center',
      render: (_value, _row, index) => (pg.page - 1) * pg.pageSize + index + 1,
    },
    {
      title: 'Santri',
      key: 'student',
      sorter: (a, b) => (a.student?.name ?? '').localeCompare(b.student?.name ?? ''),
      sortIcon,
      render: (_, row) => {
        const studentName = formatDisplayName(row.student?.name)
        return (
          <div style={{ minWidth: 0 }}>
            <div
              title={studentName || undefined}
              style={{
                fontWeight: 600,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {studentName || '—'}
            </div>
            {row.student?.classes?.name && (
              <div style={{ marginTop: 4 }}>
                <ClassChip name={row.student.classes.name} />
              </div>
            )}
          </div>
        )
      },
    },
    {
      title: 'Beasiswa',
      dataIndex: 'name',
      key: 'name',
      ellipsis: true,
      sorter: (a, b) => a.name.localeCompare(b.name),
      sortIcon,
    },
    {
      title: 'Jenis',
      dataIndex: 'type',
      key: 'type',
      width: 98,
      sorter: (a, b) => a.type.localeCompare(b.type),
      sortIcon,
      render: (value: Scholarship['type']) => (
        <Tag>{value === 'internal' ? 'Internal' : 'Eksternal'}</Tag>
      ),
    },
    {
      title: 'Bantuan',
      key: 'benefit',
      width: 170,
      ellipsis: true,
      render: (_, row) => (
        <span style={{ fontVariantNumeric: 'tabular-nums' }}>{benefitText(row)}</span>
      ),
    },
    {
      title: 'Periode',
      key: 'period',
      width: 184,
      sorter: (a, b) => a.period_start.localeCompare(b.period_start),
      sortIcon,
      render: (_, row) =>
        `${formatDate(row.period_start)}${row.period_end ? ` – ${formatDate(row.period_end)}` : ''}`,
    },
    {
      title: 'Aksi',
      key: 'actions',
      // Tiga tombol ikon 32px + padding sel 16px kiri-kanan = 128px. Lebih
      // sempit dari ini membuat isi sel meluber ke kanan melewati kartu.
      width: 132,
      align: 'right',
      render: (_, row) => (
        <Space size={0}>
          <Tooltip title="Lihat detail">
            <Button
              type="text"
              aria-label="Lihat detail beasiswa"
              icon={<EyeOutlined />}
              onClick={() => setDetailRow(row)}
            />
          </Tooltip>
          {canWrite && (
            <Tooltip title="Edit beasiswa">
              <Button
                type="text"
                aria-label="Edit beasiswa"
                icon={<EditOutlined />}
                onClick={() => openEdit(row)}
              />
            </Tooltip>
          )}
          {canDelete && (
            <Tooltip title="Arsipkan beasiswa">
              <Button
                type="text"
                aria-label="Arsipkan beasiswa"
                icon={<InboxOutlined />}
                onClick={() => confirmArchive(row)}
              />
            </Tooltip>
          )}
        </Space>
      ),
    },
  ]

  const rowSelection = canWrite
    ? {
        selectedRowKeys: selectedKeys,
        onChange: (keys: Key[]) => setSelectedKeys(keys as string[]),
        selections: [
          {
            key: 'all-filtered',
            text: `Pilih semua hasil filter (${rows.length})`,
            onSelect: () => setSelectedKeys(rows.map((row) => row.id)),
          },
          Table.SELECTION_INVERT,
          { key: 'none', text: 'Kosongkan pilihan', onSelect: () => setSelectedKeys([]) },
        ],
      }
    : undefined

  const submit = (values: ScholarshipUpsert) => {
    const onSuccess = () => {
      message.success(editing ? 'Beasiswa diperbarui' : 'Beasiswa dicatat')
      closeModal()
    }
    const onError = (err: Error) => message.error(err.message || 'Gagal menyimpan beasiswa')
    if (editing) {
      updateMutation.mutate({ id: editing.id, values }, { onSuccess, onError })
    } else {
      createMutation.mutate(values, { onSuccess, onError })
    }
  }

  const total = rows.length
  const recipients = new Set(rows.map((row) => row.student_id)).size
  const emptyText = search || typeFilter ? 'Tidak ada yang cocok' : 'Belum ada beasiswa'
  const saving = createMutation.isPending || updateMutation.isPending

  return (
    <div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
        <StatChip
          icon={<GiftOutlined />}
          label="Total Beasiswa"
          value={total}
          color="indigo"
          loading={query.isPending}
          error={query.isError}
        />
        <StatChip
          icon={<TeamOutlined />}
          label="Santri Penerima"
          value={recipients}
          color="emerald"
          loading={query.isPending}
          error={query.isError}
        />
      </div>

      <Card style={{ borderColor: token.colorBorderSecondary }}>
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 12,
            alignItems: 'center',
            paddingBottom: 14,
            marginBottom: 14,
            borderBottom: `1px dashed ${token.colorBorderSecondary}`,
          }}
        >
          <Segmented
            options={TYPE_FILTERS}
            value={typeFilter}
            onChange={(value) => setView({ type: String(value), page: 1 })}
          />
          <Input
            allowClear
            prefix={<SearchOutlined style={{ color: token.colorTextTertiary }} />}
            placeholder="Cari santri atau nama beasiswa…"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            style={{ flex: '1 1 220px', minWidth: 180 }}
          />
          {canWrite && (
            <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
              Tambah Beasiswa
            </Button>
          )}
        </div>

        {query.isError ? (
          <Empty description="Gagal memuat beasiswa. Periksa koneksi lalu coba lagi.">
            <Button onClick={() => void query.refetch()}>Coba lagi</Button>
          </Empty>
        ) : isMobile ? (
          <CardList
            flush
            items={rows}
            loading={query.isPending}
            getKey={(row) => row.id}
            pagination={{ pageSize: pg.pageSize, page: pg.page, onPageChange: pg.setPage }}
            emptyText={emptyText}
            renderRow={(row) => (
              <CardRow
                title={formatDisplayName(row.student?.name) || '—'}
                subtitle={row.name}
                badge={
                  <>
                    {canWrite && (
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          minWidth: 44,
                          minHeight: 44,
                          marginLeft: -11,
                        }}
                      >
                        <Checkbox
                          checked={selectedKeys.includes(row.id)}
                          onChange={(event) => toggleKey(row.id, event.target.checked)}
                          aria-label={`Pilih ${formatDisplayName(row.student?.name) || row.name}`}
                        />
                      </span>
                    )}
                    <Tag style={{ marginInlineEnd: 0 }}>
                      {row.type === 'internal' ? 'Internal' : 'Eksternal'}
                    </Tag>
                    <Tag
                      color={row.status === 'active' ? 'green' : 'default'}
                      style={{ marginInlineEnd: 0 }}
                    >
                      {row.status === 'active' ? 'Aktif' : 'Selesai'}
                    </Tag>
                  </>
                }
                fields={[
                  {
                    label: 'Bantuan',
                    value: <span style={{ fontVariantNumeric: 'tabular-nums' }}>{benefitText(row)}</span>,
                  },
                  {
                    label: 'Periode',
                    value: `${formatDate(row.period_start)}${row.period_end ? ` – ${formatDate(row.period_end)}` : ''}`,
                  },
                ]}
                actions={
                  <Space size={0}>
                    <Button
                      type="text"
                      aria-label="Lihat detail beasiswa"
                      icon={<EyeOutlined />}
                      onClick={() => setDetailRow(row)}
                    />
                    {canWrite && (
                      <Button
                        type="text"
                        aria-label="Edit beasiswa"
                        icon={<EditOutlined />}
                        onClick={() => openEdit(row)}
                      />
                    )}
                    {canDelete && (
                      <Button
                        type="text"
                        aria-label="Arsipkan beasiswa"
                        icon={<InboxOutlined />}
                        onClick={() => confirmArchive(row)}
                      />
                    )}
                  </Space>
                }
              />
            )}
          />
        ) : (
          <Table<Scholarship>
            rowKey="id"
            className="students-table"
            columns={columns}
            dataSource={rows}
            loading={query.isPending}
            pagination={pg.pagination}
            rowSelection={rowSelection}
            showSorterTooltip={false}
            tableLayout="fixed"
            onChange={(_pagination, _filters, _sorter, extra) => {
              if (extra.action === 'sort') pg.reset()
            }}
            locale={{ emptyText: <Empty description={emptyText} /> }}
          />
        )}
      </Card>

      <ActionBar
        count={selectedRows.length}
        onClear={() => setSelectedKeys([])}
        actions={[
          {
            key: 'archive',
            label: 'Arsipkan',
            icon: <InboxOutlined />,
            variant: 'danger',
            hidden: !canDelete,
            loading: archiveMutation.isPending,
            confirm: {
              title: `Arsipkan ${selectedRows.length} beasiswa?`,
              description:
                'Beasiswa hilang dari daftar dan tetap tersimpan sebagai arsip. Potongan tagihan santri terkait ikut dihitung ulang.',
              okText: 'Ya, Arsipkan',
            },
            onClick: archiveSelected,
          },
        ]}
      />

      {open && (
        <ScholarshipModal
          editing={editing}
          saving={saving}
          onClose={closeModal}
          onSubmit={submit}
        />
      )}

      <ScholarshipDrawer
        scholarship={detailRow}
        onClose={() => setDetailRow(null)}
        canWrite={canWrite}
        canDelete={canDelete}
        archiving={deleteMutation.isPending}
        onEdit={openEdit}
        onArchive={archiveRow}
      />
    </div>
  )
}
