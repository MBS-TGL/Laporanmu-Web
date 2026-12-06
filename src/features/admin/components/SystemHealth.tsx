import { useMemo } from 'react'
import { Popconfirm, Skeleton, Switch, Typography, message, theme } from 'antd'
import { useQuery } from '@tanstack/react-query'
import dayjs from 'dayjs'
import { useFeatureFlags, useToggleFlag } from '../../../shared/hooks/useFeatureFlags'
import { useRbac } from '../../../shared/rbac/useRbac'
import { fetchTableCount } from '../api'
import { Badge, Panel } from '../ui'
import { useAutomationRuns } from '../hooks'
import { AUTOMATIONS } from '../automation'

interface SystemHealthProps {
  active: boolean
}

/**
 * Kesehatan Sistem sebagai daftar label-nilai dua kolom, bukan baris berdivider.
 *
 * Versi sebaris memakai pembatas `|` antar item. Di panel selebar separuh
 * halaman, item ketiga membungkus ke baris kedua sehingga pembatas terakhir
 * menggantung di ujung baris pertama dan jarak antar kelompok tidak menentu.
 * Dengan grid dua kolom, label rata kiri dan nilai rata kolom yang sama, jadi
 * tidak ada pembatas yang bisa tertinggal dan ritmenya tetap di lebar apa pun.
 */
export function SystemHealth({ active }: SystemHealthProps) {
  const { token } = theme.useToken()
  const { role } = useRbac()
  const isDeveloper = role === 'developer'
  const flagsQuery = useFeatureFlags()
  const toggleMutation = useToggleFlag()

  const maintenanceFlag = useMemo(
    () => flagsQuery.data?.find((f) => f.key === 'system.maintenance'),
    [flagsQuery.data],
  )
  const maintenance = maintenanceFlag?.enabled ?? false

  // Ping = durasi head-count tabel kecil, proksi latensi DB dari browser
  const pingQuery = useQuery({
    queryKey: ['admin', 'db-ping'],
    queryFn: async () => {
      const t0 = performance.now()
      await fetchTableCount('profiles')
      return Math.round(performance.now() - t0)
    },
    staleTime: 30_000,
    refetchInterval: 60_000,
    enabled: active,
  })

  const runsQuery = useAutomationRuns({ enabled: active })
  const lastRun = runsQuery.data?.[0]

  const latency = pingQuery.data ?? 0
  const latencyTone = latency <= 800 ? 'success' : latency <= 2000 ? 'warning' : 'error'

  return (
    <Panel title="Kesehatan Sistem">
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'auto minmax(0, 1fr)',
          columnGap: 12,
          rowGap: 7,
          alignItems: 'center',
        }}
      >
        <Label token={token}>Latensi</Label>
        <span>
          {pingQuery.isPending ? (
            <Skeleton.Input active size="small" style={{ width: 52, height: 16 }} />
          ) : pingQuery.isError ? (
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
              tidak terukur
            </Typography.Text>
          ) : (
            <Badge tone={latencyTone} mono>
              {pingQuery.data} ms
            </Badge>
          )}
        </span>

        <Label token={token}>Maintenance</Label>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
          <Badge tone={maintenance ? 'error' : 'neutral'}>{maintenance ? 'Aktif' : 'Nonaktif'}</Badge>
          {isDeveloper && maintenanceFlag && (
            <Popconfirm
              title={maintenance ? 'Matikan Mode Maintenance?' : 'Aktifkan Mode Maintenance?'}
              description={
                maintenance
                  ? 'Aplikasi akan kembali dibuka untuk semua pengguna.'
                  : 'Akses publik dan staf non-developer akan ditutup.'
              }
              okText={maintenance ? 'Buka Akses' : 'Tutup Akses'}
              cancelText="Batal"
              okButtonProps={{ danger: !maintenance, loading: toggleMutation.isPending }}
              onConfirm={() => {
                toggleMutation.mutate(
                  { id: maintenanceFlag.id, enabled: !maintenance, key: maintenanceFlag.key },
                  {
                    onSuccess: () =>
                      message.success(`Mode maintenance ${!maintenance ? 'diaktifkan' : 'dinonaktifkan'}`),
                    onError: (err: Error) =>
                      message.error(err.message || 'Gagal mengubah mode maintenance'),
                  },
                )
              }}
            >
              {/* Area sentuh 44px: span pembungkus, switch tetap kecil secara visual */}
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: 11,
                  margin: -11,
                  cursor: 'pointer',
                }}
              >
                <Switch
                  size="small"
                  checked={maintenance}
                  loading={toggleMutation.isPending}
                  aria-label="Toggle mode maintenance"
                />
              </span>
            </Popconfirm>
          )}
        </span>

        <Label token={token}>Tugas terakhir</Label>
        <span style={{ minWidth: 0 }}>
          {runsQuery.isPending ? (
            <Skeleton.Input active size="small" style={{ width: 120, height: 16 }} />
          ) : lastRun ? (
            <span
              title={lastRun.summary}
              style={{
                display: 'block',
                fontSize: 12,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {AUTOMATIONS.find((a) => a.id === lastRun.automationId)?.label ?? lastRun.automationId}
              <span style={{ color: token.colorTextTertiary }}>
                {' '}
                · {dayjs(lastRun.startedAt).format('DD MMM HH:mm')}
              </span>
            </span>
          ) : (
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
              Belum pernah dijalankan
            </Typography.Text>
          )}
        </span>
      </div>
    </Panel>
  )
}

function Label({ token, children }: { token: { colorTextTertiary: string }; children: React.ReactNode }) {
  return (
    <span
      style={{
        fontSize: 11,
        fontWeight: 600,
        color: token.colorTextTertiary,
        whiteSpace: 'nowrap',
      }}
    >
      {children}
    </span>
  )
}
