import { useCallback, useMemo, useRef, useState } from 'react'
import {
  App,
  Button,
  Card,
  Empty,
  Grid,
  Input,
  Pagination,
  Popconfirm,
  Segmented,
  Select,
  Space,
  Table,
  Tag,
  Tooltip,
  type InputRef,
  type TableColumnsType,
  type TableProps,
} from 'antd'
import {
  DeleteOutlined,
  DownloadOutlined,
  EditOutlined,
  FallOutlined,
  FileDoneOutlined,
  PlusOutlined,
  QuestionCircleOutlined,
  RiseOutlined,
  SearchOutlined,
  UndoOutlined,
} from '@ant-design/icons'
import dayjs from 'dayjs'
import Papa from 'papaparse'
import { useTabActions } from '../../shared/components/ActionsSlot'
import { ShortcutsModal } from '../../shared/components/ShortcutsModal'
import { StatChip } from '../../shared/components/StatChip'
import { StatusTag } from '../../shared/components/StatusTag'
import { useShortcuts, type ShortcutItem } from '../../shared/hooks/useShortcuts'
import { usePermissions } from '../../shared/hooks/useProfile'
import { useTablePagination } from '../../shared/hooks/useTablePagination'
import { useSearchField, useUrlView } from '../../shared/view/useUrlView'
import { RULES_CODEC, RULES_VIEW_PARAMS } from './rulesView'
import { fetchPointRulesForExport } from './api'
import {
  useCreatePointRule,
  useDeletePointRule,
  usePointRules,
  usePointRulesBrief,
  useUpdatePointRule,
} from './hooks'
import { RuleForm } from './components/RuleForm'
import { RulesListMobile } from './components/RulesListMobile'
import { formatPoints, pointTagColor } from './pointRuleMeta'
import type {
  PointRule,
  PointRuleFilters,
  RuleFormValues,
  PointRuleSort,
  ReportKind,
} from './types'

export function RulesPage({ active = true }: { active?: boolean }) {
  const { message } = App.useApp()
  const { canWrite, canDelete } = usePermissions()
  const screens = Grid.useBreakpoint()

  // Filter hidup di URL (docs/UI-PATTERN.md §11): refresh dan tautan yang
  // dibagikan menghasilkan daftar yang sama. `pageSize` sengaja tetap lokal:
  // itu preferensi perangkat, bukan bagian dari tampilan yang dibagikan.
  const { view, setView, clearView } = useUrlView(RULES_CODEC, {
    ownedParams: RULES_VIEW_PARAMS,
    persistKey: 'behavior-rules-view',
  })
  const { search, setSearch } = useSearchField(view.search, setView)
  const category = view.category || undefined
  const kind: ReportKind = view.kind
  const sort = useMemo(
    () => (view.sort ? { key: view.sort, dir: view.dir || 'asc' } : null),
    [view.sort, view.dir],
  )
  // Tabel server-paginated: total asli dari rulesQuery, di-override di prop Table.
  const pg = useTablePagination(0, {
    label: 'aturan',
    page: view.page,
    onPageChange: (page) => setView({ page }),
  })

  // UI state
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<PointRule | null>(null)
  const [exporting, setExporting] = useState(false)
  const searchRef = useRef<InputRef>(null)

  // Statistik & opsi kategori dihitung dari brief (rules sedikit, staleTime 60s)
  const briefQuery = usePointRulesBrief()

  const filters: PointRuleFilters = useMemo(
    () => ({
      search: view.search || undefined,
      category,
      kind: kind || undefined,
      sort: sort?.key,
      dir: sort?.dir,
      page: pg.page,
      pageSize: pg.pageSize,
    }),
    [view.search, category, kind, sort, pg.page, pg.pageSize],
  )

  const rulesQuery = usePointRules(filters)
  const createMutation = useCreatePointRule()
  const updateMutation = useUpdatePointRule()
  const deleteMutation = useDeletePointRule()

  const hasActiveFilters = Boolean(view.search || category || kind || sort)

  const openCreate = () => {
    setEditing(null)
    setFormOpen(true)
  }

  const openEdit = (rule: PointRule) => {
    setEditing(rule)
    setFormOpen(true)
  }

  // Satu patch gabungan: dua panggilan setView dalam satu event saling menimpa
  // (lihat docs/ di useUrlView). `clearView` sekaligus menghapus filter tersimpan.
  const resetFilters = useCallback(() => {
    clearView()
  }, [clearView])

  const handleSubmit = (values: RuleFormValues) => {
    const onError = (err: Error) => message.error(err.message || 'Gagal menyimpan aturan poin')
    if (editing) {
      updateMutation.mutate(
        { id: editing.id, values },
        {
          onSuccess: () => {
            message.success('Aturan poin diperbarui')
            setFormOpen(false)
          },
          onError,
        },
      )
    } else {
      createMutation.mutate(values, {
        onSuccess: () => {
          message.success('Aturan poin ditambahkan')
          setFormOpen(false)
        },
        onError,
      })
    }
  }

  const handleDelete = (id: string) => {
    deleteMutation.mutate(id, {
      onSuccess: () => message.success('Aturan poin dihapus'),
      onError: (err: Error) => message.error(err.message || 'Gagal menghapus aturan poin'),
    })
  }

  const handleExport = async () => {
    setExporting(true)
    try {
      const rows = await fetchPointRulesForExport(filters)
      if (!rows.length) {
        message.warning('Tidak ada aturan untuk diekspor')
        return
      }
      const csv = Papa.unparse({
        fields: ['Aturan', 'Kategori', 'Poin', 'Tipe'],
        data: rows.map((r) => [
          r.name,
          r.category ?? '',
          r.points,
          r.is_negative ? 'Pelanggaran' : 'Prestasi',
        ]),
      })
      // BOM agar UTF-8 terbaca benar saat dibuka di Excel
      const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `aturan-poin-${dayjs().format('YYYY-MM-DD')}.csv`
      link.click()
      URL.revokeObjectURL(url)
      message.success(`${rows.length} aturan diekspor`)
    } catch (err) {
      message.error(err instanceof Error ? err.message : 'Gagal mengekspor CSV')
    } finally {
      setExporting(false)
    }
  }

  // Statistik global (tidak terpengaruh filter); chip diklik = pasang/bersihkan filter tipe
  const stats = useMemo(() => {
    const rules = briefQuery.data ?? []
    return {
      total: rules.length,
      negative: rules.filter((r) => r.points < 0).length,
      positive: rules.filter((r) => r.points > 0).length,
    }
  }, [briefQuery.data])

  const categoryOptions = useMemo(() => {
    const set = new Set<string>()
    for (const r of briefQuery.data ?? []) if (r.category) set.add(r.category)
    return [...set].sort((a, b) => a.localeCompare(b)).map((c) => ({ value: c, label: c }))
  }, [briefQuery.data])

  // ------------------------------------------------------------
  // Shortcut keyboard (palet via tombol ? atau ikon di header)
  // ------------------------------------------------------------
  const shortcutItems = useMemo<ShortcutItem[]>(
    () => [
      {
        keys: ['N'],
        label: 'Tambah Aturan',
        description: 'Buka form aturan poin baru',
        group: 'Aksi',
        icon: <PlusOutlined />,
        run: openCreate,
        when: canWrite,
      },
      {
        keys: ['Ctrl', 'K'],
        label: 'Fokus pencarian',
        group: 'Aksi',
        icon: <SearchOutlined />,
        run: () => searchRef.current?.focus(),
      },
      {
        keys: ['Esc'],
        label: 'Reset semua filter',
        group: 'Aksi',
        icon: <UndoOutlined />,
        run: resetFilters,
        when: hasActiveFilters,
      },
    ],
    [canWrite, hasActiveFilters, resetFilters],
  )

  const { isOpen, close, toggle, sections } = useShortcuts({
    items: [
      ...shortcutItems,
      {
        keys: ['?'],
        label: 'Palet shortcut',
        group: 'Bantuan',
        icon: <QuestionCircleOutlined />,
        run: () => toggle(),
      },
    ],
    isBlocked: formOpen,
  })

  // ------------------------------------------------------------
  // Tabel
  // ------------------------------------------------------------
  const handleTableChange: TableProps<PointRule>['onChange'] = (pagination, _filters, sorter, extra) => {
    if (extra.action === 'paginate') {
      pg.setPage(pagination.current ?? 1)
      pg.setPageSize(pagination.pageSize ?? 10)
      return
    }
    if (extra.action === 'sort') {
      const s = Array.isArray(sorter) ? sorter[0] : sorter
      // Satu patch gabungan: sort dan reset halaman ditulis sekali, karena dua
      // setView berurutan saling menimpa.
      setView(
        s.order && s.column
          ? {
              sort: s.column.key as PointRuleSort,
              dir: s.order === 'ascend' ? 'asc' : 'desc',
              page: 1,
            }
          : { sort: '', dir: '', page: 1 },
      )
    }
  }

  const sortOrderOf = (key: PointRuleSort) =>
    sort?.key === key ? (sort.dir === 'asc' ? 'ascend' : 'descend') : null

  const columns: TableColumnsType<PointRule> = [
    {
      title: 'Aturan',
      dataIndex: 'name',
      key: 'name',
      sorter: true,
      sortOrder: sortOrderOf('name'),
      render: (_, row) => <span style={{ fontWeight: 500 }}>{row.name}</span>,
    },
    {
      title: 'Kategori',
      dataIndex: 'category',
      key: 'category',
      render: (v: string | null) => (v ? <Tag>{v}</Tag> : '-'),
      responsive: ['md'],
    },
    {
      title: 'Poin',
      dataIndex: 'points',
      key: 'points',
      width: 110,
      sorter: true,
      sortOrder: sortOrderOf('points'),
      render: (v: number) => (
        <StatusTag color={pointTagColor(v)} icon={v < 0 ? <FallOutlined /> : <RiseOutlined />}>
          {formatPoints(v)}
        </StatusTag>
      ),
    },
    {
      title: 'Tipe',
      dataIndex: 'is_negative',
      key: 'is_negative',
      width: 120,
      render: (v: boolean) => (v ? 'Pelanggaran' : 'Prestasi'),
      responsive: ['md'],
    },
    {
      title: 'Aksi',
      key: 'actions',
      render: (_, row) =>
        canWrite || canDelete ? (
          <Space size="small">
            {canWrite && <Button type="text" icon={<EditOutlined />} onClick={() => openEdit(row)} />}
            {canDelete && (
              <Popconfirm
                title="Hapus aturan poin ini?"
                description="Aturan akan ditandai terhapus; catatan poin lama tetap tersimpan."
                onConfirm={() => handleDelete(row.id)}
                okText="Hapus"
                cancelText="Batal"
              >
                <Button type="text" danger icon={<DeleteOutlined />} />
              </Popconfirm>
            )}
          </Space>
        ) : (
          <span style={{ color: '#bbb' }}>—</span>
        ),
    },
  ]

  const actions = useTabActions(
    active,
    <>
      <Tooltip title="Palet shortcut (?)">
        <Button type="text" icon={<QuestionCircleOutlined />} onClick={() => toggle()} />
      </Tooltip>
      <Tooltip title="Ekspor data aturan (CSV)">
        <Button icon={<DownloadOutlined />} loading={exporting} onClick={handleExport} />
      </Tooltip>
      {canWrite && (
        <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
          Tambah Aturan
        </Button>
      )}
    </>,
  )

  return (
    <div>
      {actions}

      {/* Chip statistik — klik untuk memfilter tipe */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
        <StatChip
          icon={<FileDoneOutlined />}
          label="Total Aturan"
          value={stats.total}
          color="indigo"
          loading={briefQuery.isPending}
          active={!kind}
          onClick={() => setView({ kind: '', page: 1 })}
        />
        <StatChip
          icon={<FallOutlined />}
          label="Pelanggaran"
          value={stats.negative}
          color="rose"
          loading={briefQuery.isPending}
          active={kind === 'negative'}
          onClick={() => setView({ kind: kind === 'negative' ? '' : 'negative', page: 1 })}
        />
        <StatChip
          icon={<RiseOutlined />}
          label="Prestasi"
          value={stats.positive}
          color="emerald"
          loading={briefQuery.isPending}
          active={kind === 'positive'}
          onClick={() => setView({ kind: kind === 'positive' ? '' : 'positive', page: 1 })}
        />
      </div>

      <Card style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
          <Input
            ref={searchRef}
            placeholder="Cari nama atau kategori aturan"
            prefix={<SearchOutlined />}
            allowClear
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ flex: '1 1 240px', minWidth: 220 }}
          />
          <Select
            placeholder="Kategori"
            allowClear
            options={categoryOptions}
            value={category}
            onChange={(v) => setView({ category: v ?? '', page: 1 })}
            style={{ minWidth: 150 }}
          />
          <Segmented
            value={kind}
            onChange={(v) => setView({ kind: v as ReportKind, page: 1 })}
            options={[
              { label: 'Semua', value: '' },
              { label: 'Pelanggaran', value: 'negative' },
              { label: 'Prestasi', value: 'positive' },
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
          <>
            <RulesListMobile
              rows={rulesQuery.data?.data ?? []}
              loading={rulesQuery.isPending}
              canWrite={canWrite}
              canDelete={canDelete}
              hasFilters={hasActiveFilters}
              onEdit={openEdit}
              onDelete={handleDelete}
            />
            <Pagination
              simple
              current={pg.page}
              pageSize={pg.pageSize}
              total={rulesQuery.data?.total ?? 0}
              onChange={pg.setPage}
              style={{ display: 'flex', justifyContent: 'center', marginTop: 14 }}
            />
          </>
        ) : (
          <Table<PointRule>
            rowKey="id"
            columns={columns}
            dataSource={rulesQuery.data?.data ?? []}
            loading={rulesQuery.isPending}
            locale={{
              emptyText: (
                <Empty
                  image={Empty.PRESENTED_IMAGE_SIMPLE}
                  description={
                    hasActiveFilters
                      ? 'Tidak ada aturan yang cocok dengan filter'
                      : 'Belum ada aturan poin'
                  }
                />
              ),
            }}
            onChange={handleTableChange}
            pagination={{ ...pg.pagination, total: rulesQuery.data?.total ?? 0 }}
            scroll={{ x: true }}
          />
        )}
      </Card>

      <RuleForm
        open={formOpen}
        rule={editing}
        submitting={createMutation.isPending || updateMutation.isPending}
        onCancel={() => setFormOpen(false)}
        onSubmit={handleSubmit}
      />

      <ShortcutsModal open={isOpen} onClose={close} sections={sections} />
    </div>
  )
}
