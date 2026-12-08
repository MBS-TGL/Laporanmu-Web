import { useMemo, useState } from 'react'
import {
  App,
  Button,
  Card,
  DatePicker,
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
  Typography,
  type TableColumnsType,
} from 'antd'
import {
  DeleteOutlined,
  FallOutlined,
  PlusOutlined,
  RiseOutlined,
  SearchOutlined,
} from '@ant-design/icons'
import type { Dayjs } from 'dayjs'
import dayjs from 'dayjs'
import { useTabActions } from '../../shared/components/ActionsSlot'
import { StatusTag } from '../../shared/components/StatusTag'
import { YearSelect } from '../../shared/components/YearSelect'
import { useActiveYear } from '../../shared/hooks/useActiveYear'
import { usePermissions } from '../../shared/hooks/useProfile'
import { useTablePagination } from '../../shared/hooks/useTablePagination'
import { useSearchField, useUrlView } from '../../shared/view/useUrlView'
import { REPORTS_CODEC, REPORTS_VIEW_PARAMS } from './reportsView'
import { useStudentDetail } from '../students/useStudentDetail'
import { useCreateReport, useDeleteReport, usePointRulesBrief, useReports } from './hooks'
import { ReportForm } from './components/ReportForm'
import { ReportsListMobile } from './components/ReportsListMobile'
import type { BehaviorReport, ReportFilters, ReportFormValues, ReportKind } from './types'

const KIND_OPTIONS = [
  { label: 'Semua', value: '' },
  { label: 'Pelanggaran', value: 'negative' },
  { label: 'Prestasi', value: 'positive' },
]

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function ReportsPage({ active = true }: { active?: boolean }) {
  const { message } = App.useApp()
  const { canDelete } = usePermissions()
  const screens = Grid.useBreakpoint()
  const { open: openStudentDetail } = useStudentDetail()
  const { year, years, setYear } = useActiveYear()
  // Filter hidup di URL (docs/UI-PATTERN.md §11). Kuncinya berprefiks `catatan_`
  // karena Aturan Poin berbagi route /discipline.
  const { view, setView } = useUrlView(REPORTS_CODEC, {
    ownedParams: REPORTS_VIEW_PARAMS,
    persistKey: 'behavior-reports-view',
  })
  const { search, setSearch } = useSearchField(view.search, setView)
  const ruleId = view.ruleId || undefined
  const kind: ReportKind = view.kind
  const dateRange = useMemo(
    () =>
      view.from && view.to
        ? ([dayjs(view.from).startOf('day'), dayjs(view.to).endOf('day')] as [Dayjs, Dayjs])
        : null,
    [view.from, view.to],
  )
  // Tabel server-paginated: total asli dari reportsQuery, di-override di prop Table.
  const pg = useTablePagination(0, {
    label: 'catatan',
    page: view.page,
    onPageChange: (page) => setView({ page }),
  })
  const [formOpen, setFormOpen] = useState(false)

  const filters: ReportFilters = useMemo(
    () => ({
      search: view.search || undefined,
      ruleId,
      kind,
      academicYearId: year?.id,
      from: dateRange?.[0]?.startOf('day').format(),
      to: dateRange?.[1]?.endOf('day').format(),
      page: pg.page,
      pageSize: pg.pageSize,
    }),
    [view.search, ruleId, kind, year?.id, dateRange, pg.page, pg.pageSize],
  )

  const reportsQuery = useReports(filters)
  const rulesQuery = usePointRulesBrief()
  const createMutation = useCreateReport()
  const deleteMutation = useDeleteReport()

  const handleCreate = (values: ReportFormValues) => {
    createMutation.mutate(values, {
      onSuccess: () => {
        message.success('Catatan poin tersimpan')
        setFormOpen(false)
      },
      onError: (err: Error) => message.error(err.message || 'Gagal menyimpan catatan poin'),
    })
  }

  const handleDelete = (id: string) => {
    deleteMutation.mutate(id, {
      onSuccess: () => message.success('Catatan poin dihapus'),
      onError: (err: Error) => message.error(err.message || 'Gagal menghapus catatan'),
    })
  }

  const columns: TableColumnsType<BehaviorReport> = [
    {
      title: 'Waktu',
      dataIndex: 'reported_at',
      key: 'reported_at',
      width: 170,
      render: (v: string) => formatDateTime(v),
    },
    {
      title: 'Santri',
      key: 'student',
      render: (_, row) => (
        <div>
          <Typography.Link
            style={{ fontWeight: 500 }}
            onClick={() => row.student && openStudentDetail(row.student.id)}
          >
            {row.student?.name ?? '-'}
          </Typography.Link>
          <div style={{ fontSize: 12, color: '#888' }}>{row.student?.registration_code}</div>
        </div>
      ),
    },
    {
      title: 'Aturan',
      key: 'rule',
      render: (_, row) => row.rule?.name ?? '-',
      responsive: ['md'],
    },
    {
      title: 'Kategori',
      key: 'category',
      render: (_, row) => (row.rule?.category ? <Tag>{row.rule.category}</Tag> : '-'),
      responsive: ['lg'],
    },
    {
      title: 'Poin',
      dataIndex: 'points',
      key: 'points',
      width: 110,
      render: (v: number) => (
        <StatusTag color={v < 0 ? 'red' : 'green'} icon={v < 0 ? <FallOutlined /> : <RiseOutlined />}>
          {v > 0 ? `+${v}` : v}
        </StatusTag>
      ),
    },
    {
      title: 'Catatan',
      dataIndex: 'notes',
      key: 'notes',
      render: (v: string | null) =>
        v ? (
          <Tooltip title={v}>
            <Typography.Text ellipsis style={{ maxWidth: 180 }}>
              {v}
            </Typography.Text>
          </Tooltip>
        ) : (
          '-'
        ),
      responsive: ['lg'],
    },
    {
      title: 'Pelapor',
      key: 'reporter',
      render: (_, row) => row.reporter?.name ?? '-',
      responsive: ['xl'],
    },
    {
      title: 'Aksi',
      key: 'actions',
      render: (_, row) =>
        canDelete ? (
          <Popconfirm
            title="Hapus catatan ini?"
            description="Poin siswa akan disesuaikan otomatis."
            onConfirm={() => handleDelete(row.id)}
            okText="Hapus"
            cancelText="Batal"
          >
            <Button type="text" danger icon={<DeleteOutlined />} />
          </Popconfirm>
        ) : (
          <span style={{ color: '#bbb' }}>—</span>
        ),
    },
  ]

  const actions = useTabActions(
    active,
    <Button type="primary" icon={<PlusOutlined />} onClick={() => setFormOpen(true)}>
      Catat Poin
    </Button>,
  )

  return (
    <div>
      {actions}

      <Card style={{ marginBottom: 16 }}>
        <Space wrap size="middle">
          <Input
            placeholder="Cari nama santri"
            prefix={<SearchOutlined />}
            allowClear
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ width: 220 }}
          />
          <Select
            placeholder="Aturan poin"
            allowClear
            showSearch
            optionFilterProp="label"
            style={{ minWidth: 220 }}
            value={ruleId}
            loading={rulesQuery.isPending}
            onChange={(v) => setView({ ruleId: v ?? '', page: 1 })}
            options={(rulesQuery.data ?? []).map((r) => ({
              value: r.id,
              label: r.name,
            }))}
          />
          <Segmented
            options={KIND_OPTIONS}
            value={kind}
            onChange={(v) => setView({ kind: v as ReportKind, page: 1 })}
          />
          <DatePicker.RangePicker
            value={dateRange}
            onChange={(v) =>
              setView({
                from: v?.[0]?.format('YYYY-MM-DD') ?? '',
                to: v?.[1]?.format('YYYY-MM-DD') ?? '',
                page: 1,
              })
            }
          />
          <YearSelect
            years={years}
            value={year?.id}
            onChange={(id) => {
              setYear(id)
              pg.setPage(1)
            }}
          />
        </Space>
      </Card>

      <Card>
        {screens.md === false ? (
          <>
            <ReportsListMobile
              rows={reportsQuery.data?.data ?? []}
              loading={reportsQuery.isPending}
              canDelete={canDelete}
              hasFilters={Boolean(view.search || ruleId || kind || dateRange)}
              onOpenStudent={openStudentDetail}
              onDelete={handleDelete}
            />
            <Pagination
              simple
              current={pg.page}
              pageSize={pg.pageSize}
              total={reportsQuery.data?.total ?? 0}
              onChange={pg.setPage}
              style={{ display: 'flex', justifyContent: 'center', marginTop: 14 }}
            />
          </>
        ) : (
          <Table<BehaviorReport>
            rowKey="id"
            columns={columns}
            dataSource={reportsQuery.data?.data ?? []}
            loading={reportsQuery.isPending}
            pagination={{ ...pg.pagination, total: reportsQuery.data?.total ?? 0 }}
            scroll={{ x: true }}
          />
        )}
      </Card>

      <ReportForm
        open={formOpen}
        submitting={createMutation.isPending}
        onCancel={() => setFormOpen(false)}
        onSubmit={handleCreate}
      />
    </div>
  )
}
