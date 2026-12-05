import { useMemo, useState, type ReactNode } from 'react'
import {
  Alert,
  App,
  Button,
  Card,
  Empty,
  Popconfirm,
  Select,
  Skeleton,
  Space,
  Switch,
  Tag,
  Typography,
  theme,
} from 'antd'
import {
  AppstoreOutlined,
  BookOutlined,
  CalendarOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  CommentOutlined,
  FileTextOutlined,
  IdcardOutlined,
  PhoneOutlined,
  ReloadOutlined,
  SolutionOutlined,
  TeamOutlined,
  UnorderedListOutlined,
  WarningOutlined,
  WalletOutlined,
} from '@ant-design/icons'
import { useNavigate } from 'react-router-dom'
import { PageHeader } from '../../shared/components/PageHeader'
import { StatChip } from '../../shared/components/StatChip'
import { useFlagMap } from '../../shared/hooks/useFeatureFlags'
import { useRbac } from '../../shared/rbac/useRbac'
import { useDismissTask, useRestoreTask, useTaskCenter, useTaskDismissals } from './hooks'
import { buildTasks } from './taskRegistry'
import type { TaskIcon, TaskItem, TaskSeverity } from './types'

const MODULE_OPTIONS = [
  { value: 'all', label: 'Semua modul' },
  { value: 'finance', label: 'Keuangan' },
  { value: 'boarding', label: 'Kesiswaan' },
  { value: 'academic', label: 'Akademik' },
  { value: 'library', label: 'Perpustakaan' },
  { value: 'counseling', label: 'Konseling' },
  { value: 'system', label: 'Sistem' },
]

// Ikon per tugas, bukan per modul: 'system' memuat masalah yang berbeda-beda
// (nomor WA, wali kelas, tahun ajaran) sehingga ikon gear tidak bermakna.
const TASK_ICON: Record<TaskIcon, ReactNode> = {
  attendance: <CheckCircleOutlined />,
  phone: <PhoneOutlined />,
  homeroom: <IdcardOutlined />,
  class: <TeamOutlined />,
  calendar: <CalendarOutlined />,
  finance: <WalletOutlined />,
  admission: <SolutionOutlined />,
  report: <FileTextOutlined />,
  absent: <CloseCircleOutlined />,
  library: <BookOutlined />,
  counseling: <CommentOutlined />,
}

const SEVERITY_META: Record<TaskSeverity, { label: string; color: string }> = {
  error: { label: 'Kritis', color: 'red' },
  warning: { label: 'Perlu tindakan', color: 'gold' },
  info: { label: 'Info', color: 'blue' },
}

export function TasksPage() {
  const { message } = App.useApp()
  const navigate = useNavigate()
  const { token } = theme.useToken()
  const { can } = useRbac()
  const flags = useFlagMap()
  const centerQuery = useTaskCenter()
  const dismissalsQuery = useTaskDismissals()
  const dismissMutation = useDismissTask()
  const restoreMutation = useRestoreTask()

  const [moduleFilter, setModuleFilter] = useState<string>('all')
  const [showHidden, setShowHidden] = useState(false)

  const tasks = useMemo(
    () => buildTasks(centerQuery.data, { flags, can }),
    [centerQuery.data, flags, can],
  )
  const dismissed = useMemo(
    () => new Set(dismissalsQuery.data ?? []),
    [dismissalsQuery.data],
  )
  const activeTasks = tasks.filter((task) => !dismissed.has(task.key))
  const hiddenCount = tasks.length - activeTasks.length
  const shownTasks = showHidden ? tasks : activeTasks
  const filteredTasks =
    moduleFilter === 'all'
      ? shownTasks
      : shownTasks.filter((task) => task.module === moduleFilter)

  // Jumlah kelompok, bukan penjumlahan lintas satuan: 16 kelas + 50 santri
  // + 10 kelas tidak punya arti. "Kritis" tetap hitung item, satuan sama.
  const totalGroups = activeTasks.length
  const urgentCount = activeTasks.filter((task) => task.severity === 'error').length
  const moduleCount = new Set(activeTasks.map((task) => task.module)).size

  const onDismiss = (task: TaskItem) => {
    dismissMutation.mutate(task.key, {
      onError: (error) =>
        message.error(
          error instanceof Error
            ? error.message
            : 'Gagal menyembunyikan. Pastikan migrasi 0082 sudah dijalankan.',
        ),
    })
  }

  const onRestore = (task: TaskItem) => {
    restoreMutation.mutate(task.key, {
      onError: (error) =>
        message.error(error instanceof Error ? error.message : 'Gagal menampilkan kembali'),
    })
  }

  const emptyDescription =
    tasks.length === 0
      ? 'Tidak ada tindakan untuk hari ini. Data sekolah dalam kondisi aman.'
      : hiddenCount > 0 && !showHidden
        ? 'Semua tindakan sudah disembunyikan hari ini. Tampilkan kembali bila perlu.'
        : 'Tidak ada tindakan pada modul ini.'

  return (
    <div>
      <PageHeader
        title="Pusat Tugas"
        subtitle="Tindakan hari ini dari data sekolah"
        extra={
          <Button
            icon={<ReloadOutlined />}
            loading={centerQuery.isFetching}
            onClick={() => void centerQuery.refetch()}
          >
            Muat ulang
          </Button>
        }
      />

      <Space wrap size={[8, 8]} style={{ marginBottom: 14 }}>
        <StatChip
          icon={<UnorderedListOutlined />}
          label="Tindakan"
          value={totalGroups}
          color="indigo"
          loading={centerQuery.isPending}
          active={moduleFilter === 'all'}
          onClick={() => setModuleFilter('all')}
        />
        <StatChip
          icon={<WarningOutlined />}
          label="Kritis"
          value={urgentCount}
          color="rose"
          loading={centerQuery.isPending}
        />
        <StatChip
          icon={<AppstoreOutlined />}
          label="Modul"
          value={moduleCount}
          color="sky"
          loading={centerQuery.isPending}
        />
      </Space>

      <Space wrap size={[10, 10]} style={{ marginBottom: 14 }}>
        <Select
          value={moduleFilter}
          onChange={setModuleFilter}
          options={MODULE_OPTIONS}
          style={{ minWidth: 170 }}
          aria-label="Filter modul"
        />
        <Space size={6}>
          <Switch checked={showHidden} onChange={setShowHidden} />
          <Typography.Text>Tampilkan yang disembunyikan</Typography.Text>
          {hiddenCount > 0 && <Tag>{hiddenCount}</Tag>}
        </Space>
      </Space>

      {centerQuery.isError && (
        <Alert
          type="error"
          showIcon
          message="Gagal memuat pusat tugas"
          description={
            centerQuery.error instanceof Error ? centerQuery.error.message : 'Data tidak tersedia'
          }
          action={
            <Button size="small" onClick={() => void centerQuery.refetch()}>
              Coba lagi
            </Button>
          }
          style={{ marginBottom: 12 }}
        />
      )}

      {dismissalsQuery.isError && (
        <Alert
          type="warning"
          showIcon
          message="Penanda sembunyikan belum aktif"
          description="Jalankan migrasi 0082 agar tindakan bisa disembunyikan per hari."
          style={{ marginBottom: 12 }}
        />
      )}

      {centerQuery.isPending ? (
        <Card>
          <Skeleton active paragraph={{ rows: 5 }} />
        </Card>
      ) : filteredTasks.length === 0 ? (
        <Card>
          <Empty
            description={emptyDescription}
            image={Empty.PRESENTED_IMAGE_SIMPLE}
          >
            {hiddenCount > 0 && !showHidden && (
              <Button onClick={() => setShowHidden(true)}>Tampilkan yang disembunyikan</Button>
            )}
          </Empty>
        </Card>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {filteredTasks.map((task) => {
            const hidden = dismissed.has(task.key)
            return (
              <Card
                key={task.key}
                styles={{ body: { padding: 16 } }}
                style={{ borderColor: hidden ? token.colorBorderSecondary : undefined }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: 12,
                    flexWrap: 'wrap',
                  }}
                >
                  <span
                    aria-hidden="true"
                    style={{
                      width: 38,
                      height: 38,
                      flexShrink: 0,
                      display: 'grid',
                      placeItems: 'center',
                      borderRadius: 10,
                      background: token.colorFillQuaternary,
                      color: token.colorTextSecondary,
                      fontSize: 17,
                    }}
                  >
                    {TASK_ICON[task.icon]}
                  </span>

                  <div style={{ flex: 1, minWidth: 220 }}>
                    <Space size={6} wrap>
                      <Typography.Text strong>{task.title}</Typography.Text>
                      <Tag color={SEVERITY_META[task.severity].color}>
                        {SEVERITY_META[task.severity].label}
                      </Tag>
                      {hidden && <Tag>Disembunyikan</Tag>}
                    </Space>
                    <Typography.Paragraph
                      type="secondary"
                      style={{ fontSize: 12.5, margin: '4px 0 0' }}
                    >
                      {task.description}
                    </Typography.Paragraph>
                  </div>

                  <Space wrap>
                    <Button
                      type="primary"
                      style={{ minHeight: 44 }}
                      onClick={() => navigate(task.route)}
                    >
                      {task.actionLabel}
                    </Button>
                    {hidden ? (
                      <Button
                        type="text"
                        style={{ minHeight: 44 }}
                        loading={restoreMutation.isPending}
                        onClick={() => onRestore(task)}
                      >
                        Tampilkan
                      </Button>
                    ) : (
                      <Popconfirm
                        title="Sembunyikan tindakan ini hari ini?"
                        description="Tindakan muncul lagi besok bila datanya belum beres."
                        okText="Ya, Sembunyikan"
                        cancelText="Batal"
                        okButtonProps={{ loading: dismissMutation.isPending }}
                        onConfirm={() => onDismiss(task)}
                      >
                        <Button type="text" style={{ minHeight: 44 }}>
                          Sembunyikan
                        </Button>
                      </Popconfirm>
                    )}
                  </Space>
                </div>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
