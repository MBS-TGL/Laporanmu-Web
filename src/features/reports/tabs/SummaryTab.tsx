import { useMemo } from 'react'
import {
  Alert,
  Button,
  Card,
  Empty,
  Grid,
  Progress,
  Skeleton,
  Space,
  Table,
  Tooltip,
  Typography,
  theme,
} from 'antd'
import type { TableProps } from 'antd'
import { AlertOutlined, CheckCircleOutlined, TeamOutlined, WalletOutlined } from '@ant-design/icons'
import { StatChip } from '../../../shared/components/StatChip'
import { useFlag } from '../../../shared/hooks/useFeatureFlags'
import { useRbac } from '../../../shared/rbac/useRbac'
import { formatRupiah } from '../../finance/sppUtil'
import { useClassReportSummary } from '../hooks'
import type { ClassSummaryRow, ReportFilters } from '../types'

const ATTENDANCE_META = [
  { key: 'hadir', label: 'Hadir' },
  { key: 'sakit', label: 'Sakit' },
  { key: 'izin', label: 'Izin' },
  { key: 'alpa', label: 'Alpa' },
  { key: 'pulang', label: 'Pulang' },
] as const

function attendancePct(row: ClassSummaryRow): number {
  const total = row.hadir + row.sakit + row.izin + row.alpa + row.pulang
  return total > 0 ? Math.round((row.hadir / total) * 100) : 0
}

function hasAnyMetric(rows: ClassSummaryRow[]): boolean {
  return rows.some(
    (row) =>
      row.hadir + row.sakit + row.izin + row.alpa + row.pulang > 0 ||
      row.points_net !== 0 ||
      row.spp_billed > 0 ||
      row.tahfidz_entries > 0 ||
      row.reports_done > 0,
  )
}

export function SummaryTab({ filters }: { filters: ReportFilters }) {
  const { token } = theme.useToken()
  const screens = Grid.useBreakpoint()
  const isMobile = !screens.md
  const { can } = useRbac()
  const financeEnabled = useFlag('module.finance_spp')
  const showFinance = financeEnabled && can('finance:read')
  const query = useClassReportSummary(filters)
  const rows = useMemo(() => query.data ?? [], [query.data])

  const totals = useMemo(() => {
    const recorded = rows.reduce(
      (sum, row) => sum + row.hadir + row.sakit + row.izin + row.alpa + row.pulang,
      0,
    )
    const hadir = rows.reduce((sum, row) => sum + row.hadir, 0)
    return {
      students: rows.reduce((sum, row) => sum + row.student_count, 0),
      recorded,
      attendancePct: recorded > 0 ? Math.round((hadir / recorded) * 100) : 0,
      points: rows.reduce((sum, row) => sum + row.points_net, 0),
      billed: rows.reduce((sum, row) => sum + row.spp_billed, 0),
      paid: rows.reduce((sum, row) => sum + row.spp_paid, 0),
      outstanding: rows.reduce((sum, row) => sum + row.spp_outstanding, 0),
      tahfidz: rows.reduce((sum, row) => sum + row.tahfidz_entries, 0),
      reportsDone: rows.reduce((sum, row) => sum + row.reports_done, 0),
      reportsExpected: rows.reduce((sum, row) => sum + row.reports_expected, 0),
    }
  }, [rows])

  if (query.isPending) {
    return (
      <Card>
        <Skeleton active paragraph={{ rows: 6 }} />
      </Card>
    )
  }

  if (query.isError) {
    return (
      <Alert
        type="error"
        showIcon
        message="Gagal memuat rekap"
        description={query.error instanceof Error ? query.error.message : 'Data tidak tersedia'}
        action={
          <Button size="small" onClick={() => void query.refetch()}>
            Coba lagi
          </Button>
        }
      />
    )
  }

  if (rows.length === 0) {
    return (
      <Card>
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description="Tidak ada kelas pada filter ini"
        />
      </Card>
    )
  }

  const columns: TableProps<ClassSummaryRow>['columns'] = [
    {
      title: 'Kelas',
      dataIndex: 'class_name',
      width: 180,
      ellipsis: true,
      render: (value: string) => <Typography.Text strong>{value}</Typography.Text>,
    },
    {
      title: 'Santri',
      dataIndex: 'student_count',
      width: 70,
      align: 'right',
    },
    {
      title: 'Kehadiran',
      key: 'attendance',
      width: 104,
      align: 'right',
      render: (_value, row) => {
        const total = row.hadir + row.sakit + row.izin + row.alpa + row.pulang
        if (total === 0) return <Typography.Text type="secondary">Belum ada</Typography.Text>
        return (
          <Tooltip
            title={ATTENDANCE_META.map((meta) => `${meta.label} ${row[meta.key]}`).join(' · ')}
          >
            <span style={{ fontVariantNumeric: 'tabular-nums' }}>{attendancePct(row)}%</span>
          </Tooltip>
        )
      },
    },
    {
      title: 'Poin',
      dataIndex: 'points_net',
      width: 70,
      align: 'right',
      render: (value: number) =>
        value === 0 ? (
          <Typography.Text type="secondary">0</Typography.Text>
        ) : (
          <Typography.Text type={value < 0 ? 'danger' : 'success'} style={{ fontWeight: 600 }}>
            {value}
          </Typography.Text>
        ),
    },
    ...(showFinance
      ? [
          {
            title: 'SPP',
            key: 'spp',
            width: 158,
            align: 'right' as const,
            render: (_value: unknown, row: ClassSummaryRow) => (
              <Tooltip title={`Terbayar ${formatRupiah(row.spp_paid)} dari ${formatRupiah(row.spp_billed)}`}>
                <span style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {formatRupiah(row.spp_paid)}
                  <Typography.Text type="secondary"> / {formatRupiah(row.spp_billed)}</Typography.Text>
                </span>
              </Tooltip>
            ),
          },
          {
            title: 'Tunggakan',
            dataIndex: 'spp_outstanding',
            width: 118,
            align: 'right' as const,
            render: (value: number) =>
              value > 0 ? (
                <Typography.Text type="danger" style={{ fontWeight: 600 }}>
                  {formatRupiah(value)}
                </Typography.Text>
              ) : (
                <Typography.Text type="secondary">Lunas</Typography.Text>
              ),
          },
        ]
      : []),
    {
      title: 'Tahfidz',
      dataIndex: 'tahfidz_entries',
      width: 82,
      align: 'right',
      render: (value: number) =>
        value === 0 ? <Typography.Text type="secondary">0</Typography.Text> : value,
    },
    {
      title: 'Rapor',
      key: 'reports',
      width: 96,
      align: 'right',
      render: (_value, row) => {
        if (row.reports_expected === 0) return <Typography.Text type="secondary">-</Typography.Text>
        const pct = Math.round((row.reports_done / row.reports_expected) * 100)
        return (
          <Tooltip title={`${row.reports_done} dari ${row.reports_expected} evaluasi terisi`}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, justifyContent: 'flex-end' }}>
              <Progress
                percent={pct}
                showInfo={false}
                size="small"
                strokeColor={pct >= 100 ? token.colorSuccess : token.colorWarning}
                style={{ width: 40, margin: 0 }}
              />
              <span style={{ fontVariantNumeric: 'tabular-nums', fontSize: 12 }}>{pct}%</span>
            </div>
          </Tooltip>
        )
      },
    },
  ]

  const showEmptyNotice = !hasAnyMetric(rows)

  return (
    <div>
      <Space wrap size={[8, 8]} style={{ marginBottom: 14 }}>
        <StatChip icon={<TeamOutlined />} label="Santri" value={totals.students} color="indigo" />
        <StatChip
          icon={<CheckCircleOutlined />}
          label="Kehadiran"
          value={`${totals.attendancePct}%`}
          color="emerald"
        />
        <StatChip icon={<AlertOutlined />} label="Poin Bersih" value={totals.points} color="amber" />
        {showFinance && (
          <StatChip
            icon={<WalletOutlined />}
            label="Tunggakan"
            value={formatRupiah(totals.outstanding)}
            color="rose"
          />
        )}
      </Space>

      {showEmptyNotice && (
        <Alert
          type="info"
          showIcon
          message="Periode ini belum punya catatan"
          description="Belum ada absensi, poin, SPP, tahfidz, atau rapor yang tercatat pada rentang tanggal ini. Coba pilih periode lain."
          style={{ marginBottom: 12 }}
        />
      )}

      {isMobile ? (
        <div style={{ display: 'grid', gap: 10 }}>
          {rows.map((row) => (
            <Card key={row.class_id} styles={{ body: { padding: 14 } }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}>
                <Typography.Text strong ellipsis>
                  {row.class_name}
                </Typography.Text>
                <Typography.Text type="secondary" style={{ fontSize: 12, whiteSpace: 'nowrap' }}>
                  {row.student_count} santri
                </Typography.Text>
              </div>
              <Row2 label="Kehadiran" value={`${attendancePct(row)}%`} />
              <Row2 label="Poin" value={String(row.points_net)} />
              {showFinance && (
                <>
                  <Row2 label="SPP terbayar" value={formatRupiah(row.spp_paid)} />
                  {row.spp_outstanding > 0 && (
                    <Row2 label="Tunggakan" value={formatRupiah(row.spp_outstanding)} danger />
                  )}
                </>
              )}
              <Row2 label="Setoran tahfidz" value={String(row.tahfidz_entries)} />
              <Row2
                label="Rapor terisi"
                value={
                  row.reports_expected > 0
                    ? `${row.reports_done}/${row.reports_expected}`
                    : '-'
                }
              />
            </Card>
          ))}
        </div>
      ) : (
        <Card styles={{ body: { padding: 0 } }}>
          <Table<ClassSummaryRow>
            rowKey="class_id"
            size="middle"
            tableLayout="fixed"
            columns={columns}
            dataSource={rows}
            pagination={false}
            locale={{ emptyText: 'Tidak ada kelas pada filter ini' }}
            summary={() => (
              <Table.Summary fixed>
                <Table.Summary.Row style={{ background: token.colorFillQuaternary }}>
                  <Table.Summary.Cell index={0}>
                    <Typography.Text strong>Total {rows.length} kelas</Typography.Text>
                  </Table.Summary.Cell>
                  <Table.Summary.Cell index={1} align="right">
                    <Typography.Text strong>{totals.students}</Typography.Text>
                  </Table.Summary.Cell>
                  <Table.Summary.Cell index={2} align="right">
                    <Typography.Text strong>{totals.attendancePct}%</Typography.Text>
                  </Table.Summary.Cell>
                  <Table.Summary.Cell index={3} align="right">
                    <Typography.Text strong>{totals.points}</Typography.Text>
                  </Table.Summary.Cell>
                  {showFinance && (
                    <>
                      <Table.Summary.Cell index={4} align="right">
                        <Typography.Text strong>{formatRupiah(totals.paid)}</Typography.Text>
                      </Table.Summary.Cell>
                      <Table.Summary.Cell index={5} align="right">
                        <Typography.Text strong type={totals.outstanding > 0 ? 'danger' : undefined}>
                          {totals.outstanding > 0 ? formatRupiah(totals.outstanding) : 'Lunas'}
                        </Typography.Text>
                      </Table.Summary.Cell>
                    </>
                  )}
                  <Table.Summary.Cell index={showFinance ? 6 : 4} align="right">
                    <Typography.Text strong>{totals.tahfidz}</Typography.Text>
                  </Table.Summary.Cell>
                  <Table.Summary.Cell index={showFinance ? 7 : 5} align="right">
                    <Typography.Text strong>
                      {totals.reportsExpected > 0
                        ? `${Math.round((totals.reportsDone / totals.reportsExpected) * 100)}%`
                        : '-'}
                    </Typography.Text>
                  </Table.Summary.Cell>
                </Table.Summary.Row>
              </Table.Summary>
            )}
          />
        </Card>
      )}

      <Typography.Paragraph type="secondary" style={{ fontSize: 12, marginTop: 10 }}>
        Kehadiran dihitung dari total hari tercatat. Arahkan kursor ke persentase untuk melihat
        rincian hadir, sakit, izin, alpa, dan pulang.
      </Typography.Paragraph>
    </div>
  )
}

function Row2({ label, value, danger }: { label: string; value: string; danger?: boolean }) {
  return (
    <div
      style={{
        display: 'flex',
        justifyContent: 'space-between',
        gap: 12,
        marginTop: 6,
        fontSize: 13,
      }}
    >
      <Typography.Text type="secondary">{label}</Typography.Text>
      <Typography.Text strong type={danger ? 'danger' : undefined}>
        {value}
      </Typography.Text>
    </div>
  )
}
