import { App, Alert, Button, Card, Empty, Grid, Progress, Skeleton, Table, Typography, theme } from 'antd'
import type { TableColumnsType } from 'antd'
import {
  CheckCircleOutlined,
  ReloadOutlined,
  RiseOutlined,
  TeamOutlined,
  WalletOutlined,
} from '@ant-design/icons'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { StatChip } from '../../../shared/components/StatChip'
import { YearSelect } from '../../../shared/components/YearSelect'
import { useActiveYear } from '../../../shared/hooks/useActiveYear'
import { usePermissions } from '../../../shared/hooks/useProfile'
import { useAnalyticsOverview, useRefreshAnalytics } from '../analytics'
import { AnalyticsListMobile } from '../components/AnalyticsListMobile'
import type { AnalyticsReportRow } from '../analyticsTypes'

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']
const rupiah = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
})

function monthLabel(year: number, month: number): string {
  return `${MONTHS_SHORT[month - 1] ?? month} ${String(year).slice(2)}`
}

/** Analitik tahunan dari read model analytics. Read-only. */
export function AnalyticsTab() {
  const { message } = App.useApp()
  const { token } = theme.useToken()
  const screens = Grid.useBreakpoint()
  const isMobile = !screens.md
  const { canDelete } = usePermissions()
  const { year, years, setYear } = useActiveYear()
  const overviewQuery = useAnalyticsOverview(year?.id)
  const refresh = useRefreshAnalytics()

  const overview = overviewQuery.data
  const attendance = overview?.attendance ?? []
  const points = overview?.points ?? []
  const reports = overview?.reports ?? []

  const attendanceWithData = attendance.filter(
    (row) => row.hadir + row.sakit + row.izin + row.alpa + row.pulang > 0,
  )
  const lastAttendance = attendanceWithData[attendanceWithData.length - 1]
  const attendanceTotal = lastAttendance
    ? lastAttendance.hadir + lastAttendance.sakit + lastAttendance.izin + lastAttendance.alpa + lastAttendance.pulang
    : 0
  const attendancePct =
    lastAttendance && attendanceTotal > 0
      ? Math.round((lastAttendance.hadir / attendanceTotal) * 100)
      : null

  const pointsWithData = points.filter((row) => row.positive + row.negative > 0)
  const lastPoints = pointsWithData[pointsWithData.length - 1]
  const netPoints = lastPoints ? lastPoints.positive - lastPoints.negative : 0

  const attendanceData = attendanceWithData.map((row) => ({
    label: monthLabel(row.year, row.month),
    Hadir: row.hadir,
    Sakit: row.sakit,
    Izin: row.izin,
    Alpa: row.alpa,
  }))

  const pointsData = pointsWithData.map((row) => ({
    label: monthLabel(row.year, row.month),
    Positif: row.positive,
    Negatif: row.negative,
  }))

  const refreshedLabel = overview?.refreshed_at
    ? new Date(overview.refreshed_at).toLocaleString('id-ID', {
        dateStyle: 'medium',
        timeStyle: 'short',
      })
    : null

  const columns: TableColumnsType<AnalyticsReportRow> = [
    {
      title: 'Kelas',
      dataIndex: 'class_name',
      render: (value: string | null) => value ?? 'Tanpa kelas',
    },
    { title: 'Terisi', dataIndex: 'filled', align: 'right', width: 100 },
    { title: 'Lengkap', dataIndex: 'complete', align: 'right', width: 110 },
    {
      title: 'Progres',
      key: 'progress',
      width: 180,
      render: (_, row) => {
        const pct = row.filled > 0 ? Math.round((row.complete / row.filled) * 100) : 0
        return (
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <Progress
              percent={pct}
              size="small"
              showInfo={false}
              strokeColor={pct >= 100 ? token.colorSuccess : token.colorPrimary}
              style={{ width: 96, marginBottom: 0 }}
            />
            <Typography.Text style={{ fontSize: 12.5, fontVariantNumeric: 'tabular-nums' }}>
              {pct}%
            </Typography.Text>
          </span>
        )
      },
    },
  ]

  return (
    <div>
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: 12,
          marginBottom: 16,
        }}
      >
        <YearSelect years={years} value={year?.id} onChange={setYear} />
        <Typography.Text type="secondary" style={{ fontSize: 12.5 }}>
          {refreshedLabel ? `Data per ${refreshedLabel}` : 'Belum ada data analitik'}
        </Typography.Text>
        {canDelete && (
          <Button
            icon={<ReloadOutlined />}
            loading={refresh.isPending}
            style={{ marginLeft: 'auto' }}
            onClick={() =>
              refresh.mutate(undefined, {
                onSuccess: () => message.success('Analitik disegarkan'),
                onError: (err) => message.error((err as Error).message || 'Gagal menyegarkan analitik'),
              })
            }
          >
            Segarkan
          </Button>
        )}
      </div>

      {!year ? (
        <Card>
          <Empty description="Pilih tahun ajaran untuk melihat analitik." />
        </Card>
      ) : overviewQuery.isPending ? (
        <Card>
          <Skeleton active paragraph={{ rows: 8 }} />
        </Card>
      ) : overviewQuery.isError ? (
        <Alert
          type="error"
          showIcon
          message="Gagal memuat analitik."
          description="Periksa koneksi lalu coba lagi."
          action={
            <Button size="small" onClick={() => void overviewQuery.refetch()}>
              Coba lagi
            </Button>
          }
        />
      ) : (
        <>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
              gap: 12,
              marginBottom: 16,
            }}
          >
            <StatChip
              icon={<TeamOutlined />}
              label="Santri"
              value={overview?.enrollment?.total ?? 0}
              color="indigo"
            />
            <StatChip
              icon={<CheckCircleOutlined />}
              label={
                lastAttendance
                  ? `Kehadiran ${monthLabel(lastAttendance.year, lastAttendance.month)}`
                  : 'Kehadiran bulan terakhir'
              }
              value={attendancePct === null ? '-' : `${attendancePct}%`}
              color="emerald"
            />
            <StatChip
              icon={<RiseOutlined />}
              label={
                lastPoints
                  ? `Poin ${monthLabel(lastPoints.year, lastPoints.month)}`
                  : 'Poin bersih bulan terakhir'
              }
              value={lastPoints ? netPoints : '-'}
              color={netPoints < 0 ? 'rose' : 'sky'}
            />
            <StatChip
              icon={<WalletOutlined />}
              label="Tunggakan SPP"
              value={rupiah.format(Number(overview?.finance?.outstanding ?? 0))}
              color="amber"
            />
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
              gap: 16,
              marginBottom: 16,
            }}
          >
            <Card title="Kehadiran per bulan" size="small">
              {attendanceData.length === 0 ? (
                <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Belum ada data absensi" />
              ) : (
                <ResponsiveContainer width="100%" height={240}>
                  <BarChart data={attendanceData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="label" fontSize={11} />
                    <YAxis allowDecimals={false} fontSize={11} />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="Hadir" stackId="a" fill="#10b981" isAnimationActive={false} />
                    <Bar dataKey="Sakit" stackId="a" fill="#f59e0b" isAnimationActive={false} />
                    <Bar dataKey="Izin" stackId="a" fill="#0ea5e9" isAnimationActive={false} />
                    <Bar dataKey="Alpa" stackId="a" fill="#ef4444" isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </Card>

            <Card title="Poin per bulan" size="small">
              {pointsData.length === 0 ? (
                <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Belum ada data poin" />
              ) : (
                <ResponsiveContainer width="100%" height={240}>
                  <BarChart data={pointsData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="label" fontSize={11} />
                    <YAxis allowDecimals={false} fontSize={11} />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="Positif" fill="#10b981" isAnimationActive={false} />
                    <Bar dataKey="Negatif" fill="#f43f5e" isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </Card>
          </div>

          <Card title="Kelengkapan rapor per kelas" size="small">
            {isMobile ? (
              <AnalyticsListMobile rows={reports} />
            ) : (
            <Table<AnalyticsReportRow>
              rowKey={(row) => row.class_id ?? row.class_name ?? 'kelas'}
              size="small"
              columns={columns}
              dataSource={reports}
              pagination={false}
              scroll={{ x: true }}
              locale={{
                emptyText: (
                  <Empty
                    image={Empty.PRESENTED_IMAGE_SIMPLE}
                    description="Belum ada rapor untuk tahun ajaran ini"
                  />
                ),
              }}
            />
            )}
          </Card>
        </>
      )}
    </div>
  )
}
