import { useMemo, useState } from 'react'
import {
  Button,
  Card,
  DatePicker,
  Empty,
  Grid,
  Input,
  Pagination,
  Progress,
  Select,
  Table,
  Tag,
  theme,
  type TableColumnsType,
} from 'antd'
import {
  BarChartOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  ExportOutlined,
  SearchOutlined,
  TeamOutlined,
} from '@ant-design/icons'
import dayjs, { type Dayjs } from 'dayjs'
import { StatChip } from '../../../shared/components/StatChip'
import { ExportModal, type ExportColumn } from '../../../shared/export/ExportModal'
import { useTablePagination } from '../../../shared/hooks/useTablePagination'
import { useReportCardClasses } from '../../report-cards/hooks'
import { useKaihRecap } from '../hooks'
import type { KaihRecapRow } from '../api'

interface KaihRecapTabProps {
  active: boolean
  onOpenDetail: (row: KaihRecapRow, range: { from: string; to: string }) => void
}

/** Rekap 7 KAIH per rentang tanggal & kelas. Semua santri aktif tampil. */
export function KaihRecapTab({ active, onOpenDetail }: KaihRecapTabProps) {
  const { token } = theme.useToken()
  const screens = Grid.useBreakpoint()

  const [range, setRange] = useState<[Dayjs, Dayjs]>([dayjs().startOf('month'), dayjs()])
  const [classId, setClassId] = useState<string | undefined>()
  const [search, setSearch] = useState('')
  const [exportOpen, setExportOpen] = useState(false)

  const from = range[0].format('YYYY-MM-DD')
  const to = range[1].format('YYYY-MM-DD')

  const classesQuery = useReportCardClasses()
  const recapQuery = useKaihRecap({ from, to, classId: classId ?? null, search: search.trim() || null }, active && Boolean(from && to))
  const rows = useMemo(() => recapQuery.data ?? [], [recapQuery.data])

  const stats = useMemo(() => {
    const total = rows.length
    const filled = rows.filter((r) => r.status === 'filled').length
    const empty = total - filled
    const percent = total > 0 ? Math.round((filled / total) * 100) : 0
    const points = rows.reduce((acc, r) => acc + Number(r.total_points || 0), 0)
    return { total, filled, empty, percent, points }
  }, [rows])

  const pg = useTablePagination(rows.length, { label: 'santri', defaultPageSize: 25 })
  const paginatedRows = useMemo(
    () => rows.slice((pg.page - 1) * pg.pageSize, pg.page * pg.pageSize),
    [rows, pg.page, pg.pageSize],
  )

  const columns: TableColumnsType<KaihRecapRow> = [
    {
      title: 'No',
      key: 'no',
      width: 56,
      align: 'center',
      render: (_, __, index) => (pg.page - 1) * pg.pageSize + index + 1,
    },
    { title: 'NIS', dataIndex: 'nis', key: 'nis', width: 110 },
    {
      title: 'Nama Santri',
      dataIndex: 'name',
      key: 'name',
      render: (v: string) => <span style={{ fontWeight: 600 }}>{v}</span>,
      sorter: (a, b) => a.name.localeCompare(b.name),
    },
    { title: 'Kelas', key: 'class', width: 120, render: (_, r) => r.class_name ?? '—' },
    {
      title: 'Hari Mengisi',
      dataIndex: 'days_filled',
      key: 'days',
      width: 120,
      align: 'center',
      sorter: (a, b) => a.days_filled - b.days_filled,
      render: (v: number) => <span style={{ fontVariantNumeric: 'tabular-nums' }}>{v}</span>,
    },
    {
      title: 'Kebiasaan',
      dataIndex: 'habit_count',
      key: 'habit',
      width: 110,
      align: 'center',
      responsive: ['md'],
      render: (v: number) => <span style={{ fontVariantNumeric: 'tabular-nums' }}>{v}</span>,
    },
    {
      title: 'Kegiatan',
      dataIndex: 'activity_count',
      key: 'activity',
      width: 110,
      align: 'center',
      responsive: ['md'],
      render: (v: number) => <span style={{ fontVariantNumeric: 'tabular-nums' }}>{v}</span>,
    },
    {
      title: 'Total Poin',
      dataIndex: 'total_points',
      key: 'points',
      width: 110,
      align: 'center',
      sorter: (a, b) => Number(a.total_points) - Number(b.total_points),
      render: (v: number) => (
        <span style={{ fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{Number(v).toFixed(2)}</span>
      ),
    },
    {
      title: 'Status',
      key: 'status',
      width: 120,
      align: 'center',
      render: (_, r) =>
        r.status === 'filled' ? (
          <Tag color="success" icon={<CheckCircleOutlined />}>Sudah Isi</Tag>
        ) : (
          <Tag color="error" icon={<CloseCircleOutlined />}>Belum Isi</Tag>
        ),
    },
    {
      title: 'Aksi',
      key: 'actions',
      width: 100,
      align: 'center',
      render: (_, r) => (
        <Button size="small" onClick={() => onOpenDetail(r, { from, to })}>
          Detail
        </Button>
      ),
    },
  ]

  const subtitle = `${from} sampai ${to} · ${classId ? 'kelas terpilih' : 'semua kelas'}`

  const exportColumns: ExportColumn<KaihRecapRow>[] = [
    { header: 'NIS', value: (r) => r.nis ?? '' },
    { header: 'Nama Santri', value: (r) => r.name },
    { header: 'Kelas', value: (r) => r.class_name ?? '' },
    { header: 'Hari Mengisi', value: (r) => r.days_filled },
    { header: 'Kebiasaan', value: (r) => r.habit_count },
    { header: 'Kegiatan', value: (r) => r.activity_count },
    { header: 'Total Poin', value: (r) => Number(r.total_points).toFixed(2) },
    { header: 'Status', value: (r) => (r.status === 'filled' ? 'Sudah Isi' : 'Belum Isi') },
  ]

  return (
    <div style={{ display: 'grid', gap: 14 }}>
      <Card style={{ borderColor: token.colorBorderSecondary }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
          <DatePicker.RangePicker
            value={range}
            onChange={(v) => v?.[0] && v?.[1] && setRange([v[0], v[1]])}
            format="DD/MM/YYYY"
            allowClear={false}
          />
          <Select
            placeholder="Semua kelas"
            allowClear
            showSearch
            optionFilterProp="label"
            style={{ minWidth: 180 }}
            value={classId}
            onChange={setClassId}
            options={(classesQuery.data ?? []).map((c) => ({ value: c.id, label: c.name }))}
          />
          <Input
            allowClear
            prefix={<SearchOutlined style={{ color: token.colorTextTertiary }} />}
            placeholder="Cari nama atau NIS…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ flex: '1 1 220px', minWidth: 180 }}
          />
          <Button
            icon={<ExportOutlined />}
            onClick={() => setExportOpen(true)}
            disabled={rows.length === 0}
          >
            Ekspor
          </Button>
        </div>
        <div style={{ fontSize: 12.5, color: token.colorTextSecondary, marginTop: 8 }}>{subtitle}</div>
      </Card>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        <StatChip
          icon={<TeamOutlined />}
          label="Total Santri"
          value={stats.total}
          color="indigo"
          loading={recapQuery.isPending}
        />
        <StatChip
          icon={<CheckCircleOutlined />}
          label="Sudah Mengisi"
          value={stats.filled}
          color="emerald"
          loading={recapQuery.isPending}
        />
        <StatChip
          icon={<CloseCircleOutlined />}
          label="Belum Mengisi"
          value={stats.empty}
          color="rose"
          loading={recapQuery.isPending}
        />
        <StatChip
          icon={<BarChartOutlined />}
          label="Total Poin"
          value={stats.points.toFixed(2)}
          color="purple"
          loading={recapQuery.isPending}
        />
      </div>

      <Card style={{ borderColor: token.colorBorderSecondary }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 12.5, fontWeight: 600, color: token.colorTextSecondary }}>
            Persentase santri yang mengisi
          </span>
          <Progress
            percent={stats.percent}
            status={stats.percent === 100 ? 'success' : 'active'}
            style={{ flex: 1, minWidth: 200, marginBottom: 0 }}
          />
        </div>
      </Card>

      {recapQuery.isError ? (
        <Card>
          <Empty description="Gagal memuat rekap 7 KAIH. Periksa koneksi lalu coba lagi.">
            <Button onClick={() => void recapQuery.refetch()}>Coba lagi</Button>
          </Empty>
        </Card>
      ) : screens.md === false ? (
        <>
          <div style={{ display: 'grid', gap: 10 }}>
            {paginatedRows.map((r) => (
              <Card key={r.student_id} style={{ borderColor: token.colorBorderSecondary }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 600 }}>{r.name}</div>
                    <div style={{ fontSize: 12, color: token.colorTextTertiary }}>
                      {r.nis ?? '—'} · {r.class_name ?? 'Tanpa kelas'}
                    </div>
                  </div>
                  {r.status === 'filled' ? (
                    <Tag color="success">Sudah Isi</Tag>
                  ) : (
                    <Tag color="error">Belum Isi</Tag>
                  )}
                </div>
                <div
                  style={{
                    display: 'flex',
                    gap: 12,
                    marginTop: 10,
                    fontSize: 12.5,
                    color: token.colorTextSecondary,
                    flexWrap: 'wrap',
                  }}
                >
                  <span>{r.days_filled} hari</span>
                  <span>{r.activity_count} kegiatan</span>
                  <span>{Number(r.total_points).toFixed(2)} poin</span>
                </div>
                <div style={{ marginTop: 10 }}>
                  <Button size="small" block onClick={() => onOpenDetail(r, { from, to })}>
                    Detail
                  </Button>
                </div>
              </Card>
            ))}
          </div>
          {rows.length > pg.pageSize && (
            <Pagination
              simple
              current={pg.page}
              pageSize={pg.pageSize}
              total={rows.length}
              onChange={(page) => pg.setPage(page)}
              style={{ display: 'flex', justifyContent: 'center', marginTop: 14 }}
            />
          )}
        </>
      ) : (
        <Card style={{ borderColor: token.colorBorderSecondary }}>
          <Table<KaihRecapRow>
            rowKey="student_id"
            size="small"
            columns={columns}
            dataSource={paginatedRows}
            loading={recapQuery.isPending}
            pagination={pg.pagination}
            scroll={{ x: 'max-content' }}
            locale={{
              emptyText: <Empty description="Tidak ada santri untuk filter ini" />,
            }}
          />
        </Card>
      )}

      <ExportModal<KaihRecapRow>
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        title="Ekspor Rekap 7 KAIH"
        subtitle={`${from} sampai ${to}`}
        filename="rekap-7-kaih"
        sheetName="7 KAIH"
        columns={exportColumns}
        scopes={[
          {
            key: 'filtered',
            label: `Hasil filter (${rows.length})`,
            description: 'Seluruh santri aktif pada rentang dan filter yang sedang tampil.',
            getRows: async () => rows,
          },
        ]}
        auditTable="mutabaah_logs"
        auditSource="OPERATIONAL"
      />
    </div>
  )
}
