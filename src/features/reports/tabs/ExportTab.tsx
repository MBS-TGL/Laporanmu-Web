import { useState } from 'react'
import { Alert, App, Button, Card, Space, Typography } from 'antd'
import { DownloadOutlined } from '@ant-design/icons'
import { downloadXlsx } from '../../../shared/export/download'
import { useFlag } from '../../../shared/hooks/useFeatureFlags'
import { useRbac } from '../../../shared/rbac/useRbac'
import {
  fetchAttendanceExportRows,
  fetchDapodikExportRows,
  fetchPointExportRows,
  fetchSppExportRows,
  fetchTahfidzExportRows,
} from '../api'
import { useClassReportSummary } from '../hooks'
import { dapodikTable, validateDapodikRows, type DapodikIssue } from '../dapodik'
import {
  attendanceTable,
  pointTable,
  sppTable,
  summaryTable,
  tahfidzTable,
} from '../reportExport'
import type { ReportFilters } from '../types'

type ExportKey = 'summary' | 'attendance' | 'points' | 'spp' | 'tahfidz' | 'dapodik'

export function ExportTab({ filters }: { filters: ReportFilters }) {
  const { message } = App.useApp()
  const { can } = useRbac()
  const financeEnabled = useFlag('module.finance_spp')
  const showFinance = financeEnabled && can('finance:read')
  const summaryQuery = useClassReportSummary(filters)
  const [busy, setBusy] = useState<ExportKey | null>(null)
  const [dapodikIssues, setDapodikIssues] = useState<DapodikIssue[]>([])

  const period = `${filters.from} sampai ${filters.to}`

  const run = async (key: ExportKey, task: () => Promise<void>) => {
    setBusy(key)
    try {
      await task()
    } catch (error) {
      message.error(error instanceof Error ? error.message : 'Gagal menyiapkan ekspor')
    } finally {
      setBusy(null)
    }
  }

  const downloadSummary = () =>
    run('summary', async () => {
      const rows = summaryQuery.data ?? []
      if (rows.length === 0) {
        message.info('Tidak ada data pada filter ini')
        return
      }
      const table = summaryTable(rows, showFinance)
      await downloadXlsx(`rekap-kelas-${filters.from}-${filters.to}`, 'Rekap Kelas', table.headers, table.rows)
    })

  const downloadAttendance = () =>
    run('attendance', async () => {
      const table = attendanceTable(await fetchAttendanceExportRows(filters))
      if (table.rows.length === 0) {
        message.info('Tidak ada data absensi pada filter ini')
        return
      }
      await downloadXlsx(`absensi-santri-${filters.from}-${filters.to}`, 'Absensi', table.headers, table.rows)
    })

  const downloadPoints = () =>
    run('points', async () => {
      const table = pointTable(await fetchPointExportRows(filters))
      if (table.rows.length === 0) {
        message.info('Tidak ada data poin pada filter ini')
        return
      }
      await downloadXlsx(`poin-santri-${filters.from}-${filters.to}`, 'Poin', table.headers, table.rows)
    })

  const downloadSpp = () =>
    run('spp', async () => {
      const table = sppTable(await fetchSppExportRows(filters))
      if (table.rows.length === 0) {
        message.info('Tidak ada data SPP pada filter ini')
        return
      }
      await downloadXlsx(`spp-santri-${filters.from}-${filters.to}`, 'SPP', table.headers, table.rows)
    })

  const downloadTahfidz = () =>
    run('tahfidz', async () => {
      const table = tahfidzTable(await fetchTahfidzExportRows(filters))
      if (table.rows.length === 0) {
        message.info('Tidak ada data tahfidz pada filter ini')
        return
      }
      await downloadXlsx(`tahfidz-santri-${filters.from}-${filters.to}`, 'Tahfidz', table.headers, table.rows)
    })

  const downloadDapodik = () =>
    run('dapodik', async () => {
      const rows = await fetchDapodikExportRows(filters)
      if (rows.length === 0) {
        message.info('Tidak ada santri aktif pada filter kelas ini')
        return
      }
      const table = dapodikTable(rows)
      const issues = validateDapodikRows(rows)
      setDapodikIssues(issues)
      await downloadXlsx(
        `dapodik-santri-${filters.from}-${filters.to}`,
        'Dapodik Santri',
        table.headers,
        table.rows,
      )
      if (issues.length > 0) {
        message.warning(
          `${issues.length} baris belum lengkap untuk Dapodik/EMIS. Semua baris tetap diekspor; lihat daftar di bawah.`,
        )
      } else {
        message.success('Ekspor Dapodik/EMIS siap')
      }
    })

  return (
    <Card>
      <Typography.Paragraph type="secondary" style={{ marginTop: 0 }}>
        Ekspor mengikuti periode dan kelas yang dipilih: {period}.
      </Typography.Paragraph>

      <Space direction="vertical" size={12} style={{ width: '100%' }}>
        <Button
          icon={<DownloadOutlined />}
          loading={busy === 'summary'}
          disabled={summaryQuery.isPending}
          onClick={() => void downloadSummary()}
          style={{ minHeight: 44 }}
        >
          Rekap Kelas
        </Button>
        <Button
          icon={<DownloadOutlined />}
          loading={busy === 'attendance'}
          onClick={() => void downloadAttendance()}
          style={{ minHeight: 44 }}
        >
          Absensi Santri
        </Button>
        <Button
          icon={<DownloadOutlined />}
          loading={busy === 'points'}
          onClick={() => void downloadPoints()}
          style={{ minHeight: 44 }}
        >
          Poin Santri
        </Button>
        {showFinance && (
          <Button
            icon={<DownloadOutlined />}
            loading={busy === 'spp'}
            onClick={() => void downloadSpp()}
            style={{ minHeight: 44 }}
          >
            SPP Santri
          </Button>
        )}
        <Button
          icon={<DownloadOutlined />}
          loading={busy === 'tahfidz'}
          onClick={() => void downloadTahfidz()}
          style={{ minHeight: 44 }}
        >
          Tahfidz Santri
        </Button>
        <Button
          icon={<DownloadOutlined />}
          loading={busy === 'dapodik'}
          onClick={() => void downloadDapodik()}
          style={{ minHeight: 44 }}
        >
          Dapodik / EMIS Santri
        </Button>
        <Typography.Text type="secondary" style={{ fontSize: 12 }}>
          Ekspor Dapodik/EMIS memakai roster santri aktif pada filter kelas; kolom mengikuti
          template resmi dan baris yang belum lengkap dilaporkan di bawah tanpa dibuang.
        </Typography.Text>

        {dapodikIssues.length > 0 && (
          <Alert
            type="warning"
            showIcon
            message={`${dapodikIssues.length} baris butuh perbaikan data`}
            description={
              <div style={{ maxHeight: 220, overflowY: 'auto' }}>
                {dapodikIssues.map((issue) => (
                  <div key={issue.rowNumber} style={{ fontSize: 12, lineHeight: 1.7 }}>
                    Baris {issue.rowNumber} · {issue.name}: {issue.missing.join(', ')}
                  </div>
                ))}
              </div>
            }
          />
        )}
      </Space>
    </Card>
  )
}
