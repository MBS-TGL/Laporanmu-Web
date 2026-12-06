import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Alert,
  App,
  Button,
  Empty,
  Grid,
  Input,
  Progress,
  Select,
  Space,
  Table,
  Tooltip,
  Typography,
  theme,
  type TableColumnsType,
} from 'antd'
import { useQueryClient } from '@tanstack/react-query'
import {
  CaretRightOutlined,
  HistoryOutlined,
  LoadingOutlined,
  SafetyCertificateOutlined,
  SearchOutlined,
  SyncOutlined,
} from '@ant-design/icons'
import dayjs from 'dayjs'
import { useTabActions } from '../../../shared/components/ActionsSlot'
import { StatChip } from '../../../shared/components/StatChip'
import { Badge, CardList, CardRow, Panel } from '../ui'
import { useDebounce } from '../../../shared/hooks/useDebounce'
import { useProfile } from '../../../shared/hooks/useProfile'
import { logAudit } from '../../../shared/utils/auditLogger'
import { insertAutomationRun, runDetachRefs, runRotateAuditLogs, runSyncStats } from '../api'
import { useAutomationRuns, useImportAutomationRuns, useIntegrityIssues, useRotationPreview } from '../hooks'
import { ConfirmRunModal, type RunPreviewRow } from '../components/ConfirmRunModal'
import {
  AUTOMATIONS,
  clearLegacyRuns,
  formatDuration,
  loadLegacyRuns,
  type Automation,
  type AutomationId,
  type AutomationRun,
} from '../automation'

const ROTATION_OPTIONS = [
  { value: 30, label: '30 hari' },
  { value: 45, label: '45 hari' },
  { value: 60, label: '60 hari' },
  { value: 90, label: '90 hari' },
]

const now = () => Date.now()

function summarizeStats(stats: Record<string, number>): string {
  return Object.entries(stats)
    .map(([key, value]) => `${key}=${value}`)
    .join(', ')
}

export function AutomationTab({ active }: { active: boolean }) {
  const { message } = App.useApp()
  const { token } = theme.useToken()
  const screens = Grid.useBreakpoint()
  const isMobile = !screens.md
  const qc = useQueryClient()
  const { role } = useProfile()
  // RBAC per task: destruktif hanya developer/admin (guard UI + handler)
  const canRunDestructive = role === 'developer' || role === 'admin'
  const [runningId, setRunningId] = useState<AutomationId | null>(null)
  const [progress, setProgress] = useState(0)
  const [rotationDays, setRotationDays] = useState(45)
  const [confirmAutomation, setConfirmAutomation] = useState<Automation | null>(null)
  const [runSearch, setRunSearch] = useState('')
  const debouncedRunSearch = useDebounce(runSearch, 300)

  // Riwayat server-side (tabel task_runs, migrasi 0062), persist lintas perangkat
  const runsQuery = useAutomationRuns({ enabled: active })
  const importRunsMutation = useImportAutomationRuns()
  const integrityQuery = useIntegrityIssues()
  const rotationPreview = useRotationPreview(rotationDays, confirmAutomation?.id === 'rotate_logs')
  const runs = useMemo(() => runsQuery.data ?? [], [runsQuery.data])

  // Migrasi sekali: riwayat localStorage lama diunggah ke server lalu dibuang
  const didMigrate = useRef(false)
  useEffect(() => {
    if (!runsQuery.isSuccess || didMigrate.current) return
    didMigrate.current = true
    if ((runsQuery.data ?? []).length === 0) {
      const legacy = loadLegacyRuns()
      if (legacy.length > 0) {
        importRunsMutation.mutate(legacy, {
          onSuccess: () => {
            clearLegacyRuns()
            message.info(`${legacy.length} riwayat lama dimigrasi ke server`)
          },
        })
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runsQuery.isSuccess, runsQuery.data])

  const recordRun = (
    automation: Automation,
    ok: boolean,
    durationMs: number,
    detail: string,
    affected: Record<string, number> | null,
  ) => {
    insertAutomationRun({ automationId: automation.id, ok, durationMs, affected, detail })
      .then(() => void qc.invalidateQueries({ queryKey: ['admin', 'automation-runs'] }))
      .catch(() => message.warning('Riwayat gagal tersimpan ke server'))
  }

  const finishRun = (automation: Automation, startedAt: number, summary: string, affected: Record<string, number> | null) => {
    setRunningId(null)
    setProgress(0)
    message.success(`${automation.label} selesai. ${summary}`)
    recordRun(automation, true, now() - startedAt, summary, affected)
    void logAudit({
      action: 'EXECUTE',
      source: 'SYSTEM',
      tableName: 'task_runs',
      recordId: automation.id,
      newData: { aksi: 'automation_manual', ringkasan: summary },
    })
  }

  const runAutomation = (automation: Automation) => {
    if (automation.destructive && !canRunDestructive) {
      message.error('Tugas destruktif hanya untuk developer/admin.')
      return
    }
    const startedAt = now()
    setRunningId(automation.id)
    setProgress(20)

    const runner = async (): Promise<{ summary: string; affected: Record<string, number> | null }> => {
      if (automation.id === 'sync_stats') {
        setProgress(60)
        const stats = await runSyncStats()
        return { summary: summarizeStats(stats), affected: stats }
      }
      if (automation.id === 'detach_refs') {
        setProgress(50)
        const { classRefs, dormRefs } = await runDetachRefs()
        setProgress(85)
        const summary = `${classRefs} relasi kelas, ${dormRefs} relasi asrama dilepas`
        return { summary, affected: { classRefs, dormRefs } }
      }
      setProgress(40)
      const deleted = await runRotateAuditLogs(rotationDays)
      setProgress(85)
      return { summary: `${deleted} audit log dihapus (> ${rotationDays} hari)`, affected: { deleted } }
    }

    runner()
      .then(({ summary, affected }) => finishRun(automation, startedAt, summary, affected))
      .catch((err: unknown) => {
        setRunningId(null)
        setProgress(0)
        const detail = err instanceof Error ? err.message : 'Gagal menjalankan tugas'
        message.error(detail)
        recordRun(automation, false, now() - startedAt, detail, null)
      })
  }

  // Dry-run preview untuk modal konfirmasi aksi destruktif
  const preview = useMemo<RunPreviewRow[]>(() => {
    if (!confirmAutomation) return []
    if (confirmAutomation.id === 'rotate_logs') {
      return [
        {
          label: `Audit log lebih lama dari ${rotationDays} hari`,
          value: `${(rotationPreview.data ?? 0).toLocaleString('id-ID')} baris akan dihapus`,
        },
      ]
    }
    if (confirmAutomation.id === 'detach_refs') {
      const classRefs = integrityQuery.data?.find((i) => i.id === 'refs_dead_class')?.count ?? 0
      const dormRefs = integrityQuery.data?.find((i) => i.id === 'refs_dead_dorm')?.count ?? 0
      return [
        { label: 'Santri menunjuk kelas terhapus', value: `${classRefs} relasi akan dilepas` },
        { label: 'Santri menunjuk asrama terhapus', value: `${dormRefs} relasi akan dilepas` },
      ]
    }
    return []
  }, [confirmAutomation, rotationDays, rotationPreview.data, integrityQuery.data])

  const filteredRuns = useMemo(() => {
    const term = debouncedRunSearch.trim().toLowerCase()
    if (!term) return runs
    return runs.filter((run) => {
      const automationLabel = AUTOMATIONS.find((a) => a.id === run.automationId)?.label.toLowerCase() ?? ''
      return automationLabel.includes(term) || run.summary.toLowerCase().includes(term)
    })
  }, [runs, debouncedRunSearch])

  const successCount = runs.filter((run) => run.ok).length
  const lastRun = runs[0]

  const runColumns = useMemo<TableColumnsType<AutomationRun>>(
    () => [
      {
        title: 'Tugas',
        dataIndex: 'automationId',
        key: 'automationId',
        width: 160,
        render: (id: AutomationId) => AUTOMATIONS.find((a) => a.id === id)?.label ?? id,
      },
      {
        title: 'Ringkasan',
        dataIndex: 'summary',
        key: 'summary',
        render: (v: string) => <span style={{ fontSize: 12.5 }}>{v}</span>,
      },
      {
        title: 'Durasi',
        dataIndex: 'durationMs',
        key: 'durationMs',
        width: 95,
        render: (v: number) => <Badge variant="outline" mono>{formatDuration(v)}</Badge>,
      },
      {
        title: 'Waktu',
        dataIndex: 'startedAt',
        key: 'startedAt',
        width: 140,
        render: (v: string) => dayjs(v).format('DD MMM YYYY HH:mm'),
      },
      {
        title: 'Status',
        dataIndex: 'ok',
        key: 'ok',
        width: 85,
        render: (ok: boolean) => (
          <Badge tone={ok ? 'success' : 'error'}>{ok ? 'Sukses' : 'Gagal'}</Badge>
        ),
      },
    ],
    [],
  )

  // Info mode eksekusi diportal ke kanan judul shell
  const actions = useTabActions(
    active,
    <Tooltip title="Tugas dijalankan langsung dari browser (direct query)">
      <Badge variant="outline">Direct Query</Badge>
    </Tooltip>,
  )

  return (
    <div>
      {actions}

      {/* Tiga chip ringkas: jumlah tugas, eksekusi sukses, dan waktu jalan
          terakhir. Sebelumnya angka ini terkubur di dalam panel riwayat, jadi
          status sistem hanya terbaca setelah menggulir tabel. */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
        <StatChip icon={<SyncOutlined />} label="Tugas Manual" value={AUTOMATIONS.length} color="indigo" />
        <StatChip
          icon={<SafetyCertificateOutlined />}
          label="Eksekusi Sukses"
          value={successCount}
          color="emerald"
          loading={runsQuery.isPending}
        />
        <StatChip
          icon={<HistoryOutlined />}
          label="Terakhir Dijalankan"
          value={lastRun ? dayjs(lastRun.startedAt).format('DD MMM, HH:mm') : 'Belum ada'}
          color="slate"
          loading={runsQuery.isPending}
        />
      </div>

      {/* Kartu tugas: satu kolom di ponsel, dua di tablet, tiga di desktop.
          Bentuk kartu, bukan baris tabel, karena tiap tugas membawa kontrol
          sendiri: tombol jalan, pilihan rentang, dan progres saat berjalan. */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: isMobile
            ? '1fr'
            : screens.lg
              ? 'repeat(3, minmax(0, 1fr))'
              : 'repeat(2, minmax(0, 1fr))',
          gap: 12,
          marginBottom: 16,
        }}
      >
        {AUTOMATIONS.map((automation) => {
          const isRunning = runningId === automation.id
          return (
            <div
              key={automation.id}
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
                padding: 14,
                minWidth: 0,
                borderRadius: 14,
                border: `1px solid ${token.colorBorderSecondary}`,
                background: token.colorBgContainer,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <b style={{ fontSize: 13.5, color: token.colorText }}>{automation.label}</b>
                {isRunning ? (
                  <Badge tone="primary">
                    <LoadingOutlined /> Berjalan
                  </Badge>
                ) : (
                  <Badge tone={automation.destructive ? 'warning' : 'success'}>
                    {automation.destructive ? 'Konfirmasi' : 'Aman'}
                  </Badge>
                )}
              </div>

              <p style={{ margin: 0, fontSize: 12.5, color: token.colorTextSecondary, lineHeight: 1.5 }}>
                {automation.description}
              </p>

              {automation.id === 'rotate_logs' && (
                <Space size={6} wrap>
                  <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                    Lebih dari
                  </Typography.Text>
                  <Select
                    size="small"
                    value={rotationDays}
                    onChange={setRotationDays}
                    options={ROTATION_OPTIONS}
                    style={{ width: 100 }}
                    disabled={isRunning}
                    aria-label="Batas umur audit log yang dihapus"
                  />
                </Space>
              )}

              {/* Aksi selalu di dasar kartu supaya tombol sejajar antar kartu */}
              <div style={{ marginTop: 'auto', paddingTop: 4 }}>
                {isRunning ? (
                  <Progress percent={progress} size="small" strokeColor={token.colorPrimary} />
                ) : automation.destructive ? (
                  <Tooltip
                    title={
                      canRunDestructive
                        ? 'Perlu konfirmasi ketik JALANKAN + pratinjau dampak'
                        : 'Hanya developer/admin yang boleh menjalankan tugas destruktif'
                    }
                  >
                    <Button
                      danger
                      block
                      disabled={runningId !== null || !canRunDestructive}
                      onClick={() => setConfirmAutomation(automation)}
                    >
                      {automation.id === 'rotate_logs' ? 'Rotasi' : 'Jalankan'}
                    </Button>
                  </Tooltip>
                ) : (
                  <Button
                    block
                    icon={<CaretRightOutlined />}
                    disabled={runningId !== null}
                    onClick={() => runAutomation(automation)}
                  >
                    Jalankan
                  </Button>
                )}
              </div>
            </div>
          )
        })}
      </div>

      <Panel
        title="Riwayat Eksekusi"
        flush
        extra={
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <Badge mono>{runs.length} catatan</Badge>
            <Input
              placeholder="Cari tugas atau ringkasan…"
              allowClear
              prefix={<SearchOutlined style={{ color: token.colorTextTertiary }} />}
              value={runSearch}
              onChange={(e) => setRunSearch(e.target.value)}
              aria-label="Cari riwayat eksekusi"
              style={{ width: isMobile ? '100%' : 220, maxWidth: '100%' }}
            />
          </div>
        }
      >
        {runsQuery.isError ? (
          <div style={{ padding: 16 }}>
            <Alert
              type="error"
              showIcon
              message="Gagal memuat riwayat eksekusi"
              description="Riwayat tersimpan di server tidak bisa dibaca. Tugas tetap bisa dijalankan, tetapi hasilnya mungkin tidak tercatat."
            />
          </div>
        ) : isMobile ? (
          <CardList<AutomationRun>
            items={filteredRuns}
            getKey={(run) => run.id}
            pagination={{ pageSize: 8 }}
            emptyText={
              runSearch
                ? 'Tidak ada riwayat yang cocok dengan pencarian.'
                : 'Belum ada riwayat. Jalankan salah satu tugas di atas.'
            }
            renderRow={(run) => (
              <CardRow
                title={AUTOMATIONS.find((a) => a.id === run.automationId)?.label ?? run.automationId}
                subtitle={run.summary}
                meta={dayjs(run.startedAt).format('DD MMM HH:mm')}
                badge={
                  <>
                    <Badge tone={run.ok ? 'success' : 'error'}>{run.ok ? 'Sukses' : 'Gagal'}</Badge>
                    <Badge variant="outline" mono>
                      {formatDuration(run.durationMs)}
                    </Badge>
                  </>
                }
              />
            )}
          />
        ) : (
          <Table<AutomationRun>
            rowKey="id"
            size="small"
            columns={runColumns}
            dataSource={filteredRuns}
            loading={runsQuery.isPending}
            scroll={{ x: 760 }}
            pagination={runs.length > 8 ? { pageSize: 8, showSizeChanger: false } : false}
            locale={{
              emptyText: (
                <Empty
                  image={Empty.PRESENTED_IMAGE_SIMPLE}
                  description={
                    runSearch
                      ? 'Tidak ada riwayat yang cocok dengan pencarian.'
                      : 'Belum ada riwayat. Jalankan salah satu tugas di atas.'
                  }
                />
              ),
            }}
          />
        )}
      </Panel>

      <ConfirmRunModal
        automation={confirmAutomation}
        preview={preview}
        previewLoading={confirmAutomation?.id === 'rotate_logs' ? rotationPreview.isPending : integrityQuery.isPending}
        confirmWord="JALANKAN"
        open={confirmAutomation !== null}
        loading={runningId !== null}
        onClose={() => setConfirmAutomation(null)}
        onConfirm={() => {
          const automation = confirmAutomation
          setConfirmAutomation(null)
          if (automation) runAutomation(automation)
        }}
      />
    </div>
  )
}
