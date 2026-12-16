import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import {
  Alert,
  App,
  Button,
  Col,
  Dropdown,
  Grid,
  Popconfirm,
  Row,
  Tooltip,
  theme,
} from 'antd'
import {
  ClearOutlined,
  ExclamationCircleFilled,
  MoreOutlined,
  ThunderboltOutlined,
  ToolOutlined,
  QuestionCircleOutlined,
} from '@ant-design/icons'
import { useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import dayjs from 'dayjs'
import { ShortcutsModal } from '../../../shared/components/ShortcutsModal'
import { MetricTile } from '../ui'
import { TableDistribution } from '../components/OverviewPanels'
import { AuditRecent } from '../components/AuditRecent'
import { ActionPanel, type ActionItem } from '../components/ActionPanel'
import { groupAuditLogs } from '../auditGroups'
import { useTabActions } from '../../../shared/components/ActionsSlot'
import { useShortcuts, type ShortcutItem } from '../../../shared/hooks/useShortcuts'
import { useAuditActivity, useAuditLogs, useDetachRefs, useIntegrityIssues, useTableStats } from '../hooks'
import { runSyncStats } from '../api'
import { SystemHealth } from '../components/SystemHealth'
import { useSetupSteps } from '../components/useSetupSteps'

// recharts hanya untuk panel aktivitas audit — dimuat terpisah dari tab.
const ActivityChart = lazy(() =>
  import('../components/ActivityChart').then((m) => ({ default: m.ActivityChart })),
)

// Pie hanya menampilkan 7 tabel terbesar; sisanya digabung "Lainnya"
// agar tabel dominan (audit_logs) tidak menenggelamkan slice lain.
const PIE_TOP_N = 7

export function OverviewTab({ onNavigateTab, active }: { onNavigateTab: (tab: string) => void; active: boolean }) {
  const { token } = theme.useToken()
  const screens = Grid.useBreakpoint()
  const isMobile = !screens.md
  const navigate = useNavigate()
  const [range, setRange] = useState(7)
  const [excludeLogs, setExcludeLogs] = useState(true)

  const statsQuery = useTableStats()
  const activityQuery = useAuditActivity(range)
  const integrityQuery = useIntegrityIssues()
  const recentQuery = useAuditLogs({ page: 1, pageSize: 20 })

  const tableStats = useMemo(() => statsQuery.data ?? [], [statsQuery.data])
  const totalRows = useMemo(() => tableStats.reduce((sum, t) => sum + t.total, 0), [tableStats])
  const biggestTable = useMemo(
    () => [...tableStats].sort((a, b) => b.total - a.total)[0],
    [tableStats],
  )
  const pieData = useMemo(() => {
    const filtered = excludeLogs
      ? tableStats.filter((t) => t.key !== 'audit_logs' && t.key !== 'api_request_log')
      : tableStats
    const sorted = [...filtered].sort((a, b) => b.total - a.total)
    const top = sorted.slice(0, PIE_TOP_N).map((t) => ({ name: t.label, value: t.total }))
    const restTotal = sorted.slice(PIE_TOP_N).reduce((sum, t) => sum + t.total, 0)
    // "Lainnya" ikut diurutkan: kalau selalu ditempel di akhir, bar-nya bisa
    // lebih panjang daripada bar di atasnya dan peringkat jadi menyesatkan.
    const out = restTotal > 0 ? [...top, { name: 'Lainnya', value: restTotal }] : top
    return out.sort((a, b) => b.value - a.value)
  }, [tableStats, excludeLogs])
  const activityData = useMemo(
    () => (activityQuery.data ?? []).map((d) => ({ ...d, label: dayjs(d.date).format('DD/MM') })),
    [activityQuery.data],
  )
  // Ringkas LOGIN/SYNC beruntun jadi satu baris supaya aktivitas lain terlihat.
  const recentGroups = useMemo(
    () => groupAuditLogs(recentQuery.data?.data ?? []).slice(0, 5),
    [recentQuery.data],
  )
  const todayActivity = activityQuery.data?.at(-1)?.total ?? 0
  const integrityIssues = useMemo(() => integrityQuery.data ?? [], [integrityQuery.data])
  // Urut menurun: temuan terbesar dulu, supaya yang paling mendesak terbaca pertama.
  const openIssues = useMemo(
    () => integrityIssues.filter((i) => i.count > 0).sort((a, b) => b.count - a.count),
    [integrityIssues],
  )
  const studentsStat = tableStats.find((t) => t.key === 'students')
  const profilesStat = tableStats.find((t) => t.key === 'profiles')
  const auditStat = tableStats.find((t) => t.key === 'audit_logs')

  /**
   * Alasan tabel terbesar tidak bisa ditampilkan. Tanpa ini, panel triage
   * tampak "tidak ada masalah" padahal yang gagal adalah hitungannya.
   */
  const biggestTableHideReason = statsQuery.isError
    ? 'Volume tabel gagal dibaca'
    : !statsQuery.isPending && !biggestTable
      ? 'Belum ada tabel berisi data'
      : null

  /**
   * Panel triage mengisi kolom kanan baris pertama. Kalau tidak ada temuan,
   * kolom itu jatuh ke distribusi tabel, sehingga tidak ada ruang kosong
   * tinggi. Panel tetap muncul saat query gagal, agar staf tidak kehilangan
   * satu-satunya tempat melihat masalah justru ketika sistem bermasalah.
   */
  const showTriage = Boolean(
    biggestTable || openIssues.length > 0 || statsQuery.isError || integrityQuery.isError,
  )

  const { steps, loading: stepsLoading } = useSetupSteps()
  // Satu daftar untuk dua jenis pekerjaan: temuan data (angka, baris bisa
  // diklik ke Basis Data) dan langkah setup yang belum selesai (tombol
  // "Lengkapi" ke halaman yang memperbaikinya). Dua panel terpisah dulu
  // membuat halaman punya dua daftar tugas yang harus dibaca terpisah.
  const actionItems = useMemo<ActionItem[]>(
    () => [
      ...openIssues.map((issue) => ({
        key: issue.id,
        label: issue.label,
        count: issue.count,
        tone: issue.fixable ? ('error' as const) : ('warning' as const),
      })),
      ...steps
        .filter((step) => !step.done)
        .map((step) => ({
          key: `setup:${step.label}`,
          label: step.label,
          tone: 'neutral' as const,
          action: { label: 'Lengkapi', onClick: () => navigate(step.href) },
        })),
    ],
    [openIssues, steps, navigate],
  )

  // shortcutItems dibuat stabil: refetch dibungkus ref agar memo tidak
  // ter-buang tiap transisi isFetching query
  const refreshRef = useRef<() => void>(() => {})
  useEffect(() => {
    refreshRef.current = () => {
      void statsQuery.refetch()
      void activityQuery.refetch()
      void integrityQuery.refetch()
      void recentQuery.refetch()
    }
  })
  const shortcutItems = useMemo<ShortcutItem[]>(
    () => [
      {
        keys: ['R'],
        label: 'Segarkan semua data',
        group: 'Aksi',
        icon: <ThunderboltOutlined />,
        run: () => refreshRef.current(),
      },
    ],
    [],
  )
  const shortcuts = useShortcuts({ items: shortcutItems })
  const isRefreshing =
    statsQuery.isFetching || activityQuery.isFetching || integrityQuery.isFetching || recentQuery.isFetching

  // Aksi cepat ringkasan: segarkan, sinkron statistik, buang cache admin
  const { message, modal } = App.useApp()
  const qc = useQueryClient()
  const detachMutation = useDetachRefs()
  const [syncing, setSyncing] = useState(false)
  const handleSyncStats = () => {
    setSyncing(true)
    runSyncStats()
      .then((result) => {
        message.success(`Statistik disinkronkan. ${Object.values(result).join(', ')}`)
        void statsQuery.refetch()
      })
      .catch((err: Error) => message.error(err.message || 'Gagal menyinkronkan statistik'))
      .finally(() => setSyncing(false))
  }
  const handleClearCache = () => {
    qc.removeQueries({ queryKey: ['admin'] })
    message.success('Cache admin dibuang. Data dimuat ulang dari server')
    refreshRef.current()
  }
  // Konfirmasi sebelum aksi berat: membuang cache memaksa semua query admin
  // diambil ulang dari server. Tidak menghapus data, jadi tombolnya primary
  // (bukan danger) — sama seperti pola konfirmasi lain di aplikasi ini.
  const confirmClearCache = () => {
    modal.confirm({
      title: 'Buang cache admin?',
      icon: <ExclamationCircleFilled style={{ color: token.colorWarning }} />,
      content: 'Semua data admin akan diambil ulang dari server. Halaman bisa terasa berat sesaat.',
      okText: 'Ya, Buang',
      cancelText: 'Batal',
      onOk: handleClearCache,
    })
  }
  const handleRepair = () => {
    detachMutation.mutate(undefined, {
      onSuccess: (result) =>
        message.success(
          `Perbaikan selesai. ${result.classRefs} relasi kelas dan ${result.dormRefs} relasi asrama dilepas`,
        ),
      onError: (err: Error) => message.error(err.message || 'Gagal menjalankan perbaikan'),
    })
  }

  // Aksi tab diportal ke kanan judul shell — hasil WAJIB dirender di JSX.
  // "Segarkan" sengaja TIDAK diulang di sini: ia sudah punya tombol sendiri
  // (aksi paling sering), dropdown hanya untuk aksi jarang/destruktif.
  const quickActionItems = [
    { key: 'sync', icon: <ToolOutlined />, label: 'Sinkronkan statistik', disabled: syncing },
    {
      key: 'clear',
      icon: <ClearOutlined />,
      label: <span style={{ color: token.colorError }}>Buang cache admin</span>,
      danger: true,
    },
  ]
  const actions = useTabActions(
    active,
    <>
      <Tooltip title="Segarkan semua data (R)">
        <Button
          icon={<ThunderboltOutlined spin={isRefreshing} />}
          aria-label="Segarkan semua data"
          onClick={() => shortcutItems[0].run()}
          style={isMobile ? { width: 44, height: 44 } : undefined}
        />
      </Tooltip>
      <Dropdown
        trigger={['click']}
        menu={{
          items: quickActionItems,
          onClick: ({ key }) => {
            if (key === 'sync') handleSyncStats()
            else if (key === 'clear') confirmClearCache()
          },
        }}
      >
        <Tooltip title="Aksi pemeliharaan">
          <Button
            aria-label="Aksi pemeliharaan"
            icon={<MoreOutlined spin={syncing} />}
            style={isMobile ? { width: 44, height: 44 } : undefined}
          />
        </Tooltip>
      </Dropdown>
      <Tooltip title="Shortcut keyboard (?)">
        <Button
          aria-label="Bantuan shortcut keyboard"
          icon={<QuestionCircleOutlined />}
          onClick={shortcuts.open}
          style={isMobile ? { width: 44, height: 44 } : undefined}
        />
      </Tooltip>
    </>,
  )

  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30_000)
    return () => clearInterval(timer)
  }, [])

  // Freshness: umur cache stats (menit) — indikator data diperbarui kapan
  const statsAgeMin = statsQuery.dataUpdatedAt
    ? Math.max(0, Math.floor((now - statsQuery.dataUpdatedAt) / 60_000))
    : null

  return (
    <div>
      {actions}

      {(statsQuery.isError || activityQuery.isError || integrityQuery.isError || recentQuery.isError) && (
        <Alert
          type="error"
          showIcon
          style={{ marginBottom: 16 }}
          message="Sebagian data gagal dimuat"
          description="Ada query yang tidak bisa diambil dari server. Coba segarkan, dan kalau berulang periksa koneksi Supabase."
          action={
            <Button
              size="small"
              icon={<ThunderboltOutlined />}
              onClick={() => shortcutItems[0].run()}
            >
              Segarkan
            </Button>
          }
        />
      )}

      {/* Satu strip metrik. Waktu pembaruan dulu baris teks sendiri di bawah
          strip (30px penuh). Karena ketiga angka datang dari query yang sama,
          waktu itu cukup menumpang di hint tile pertama, sehingga tidak ada
          baris menggantung. */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: isMobile ? 'repeat(2, minmax(0, 1fr))' : 'repeat(4, minmax(0, 1fr))',
          gap: 10,
          marginBottom: 12,
        }}
      >
        <MetricTile
          label="Total Baris Data"
          value={totalRows.toLocaleString('id-ID')}
          hint={
            statsAgeMin === null
              ? `${tableStats.length} tabel`
              : `${tableStats.length} tabel · ${statsAgeMin === 0 ? 'baru saja' : `${statsAgeMin} mnt lalu`}`
          }
          loading={statsQuery.isPending}
          error={statsQuery.isError}
          errorText="Statistik tabel gagal diambil dari server."
          onClick={() => onNavigateTab('database')}
        />
        <MetricTile
          label="Santri Aktif"
          value={studentsStat?.active ?? '–'}
          // `active` dari admin_table_stats = baris `deleted_at is null`
          // (0078_admin_wafa.sql:83), BUKAN `status = 'active'`. Hint lama
          // "Terdaftar" salah, dan "berstatus aktif" juga salah: yang benar
          // belum dihapus, termasuk santri lulus/keluar yang belum diarsipkan.
          hint="Belum terhapus"
          loading={statsQuery.isPending}
          error={statsQuery.isError}
          errorText="Jumlah santri gagal diambil dari server."
          onClick={() => navigate('/students')}
        />
        <MetricTile
          label="Akun Pengguna"
          value={profilesStat?.total ?? '–'}
          hint="Staf"
          loading={statsQuery.isPending}
          error={statsQuery.isError}
          errorText="Jumlah akun pengguna gagal diambil dari server."
          onClick={() => onNavigateTab('users')}
        />
        <MetricTile
          label="Jejak Audit"
          value={auditStat?.total?.toLocaleString('id-ID') ?? '–'}
          hint={`${todayActivity} hari ini`}
          loading={statsQuery.isPending}
          error={statsQuery.isError || activityQuery.isError}
          errorText={
            statsQuery.isError
              ? 'Jumlah jejak audit gagal diambil dari server.'
              : 'Aktivitas hari ini gagal dihitung.'
          }
          onClick={() => onNavigateTab('audit')}
        />
      </div>

      {/* Dua kolom, masing-masing flex-column. Panel tidak lagi dipaksa
          setinggi tetangganya, dan pasangannya dipilih agar tinggi kolom
          seimbang:

          kiri  = Aktivitas (300) + Perlu Tindakan (230) + Kesehatan (110)
          kanan = Distribusi (280) + Audit Terbaru (300)

          Sebelumnya Kesehatan Sistem duduk di baris sendiri berpasangan
          dengan Audit Terbaru: strip 110px di kolom 300px, sehingga ada ruang
          kosong di atas dan di bawah kartunya. Di dalam flex-column, tiap
          panel menempel ke panel sebelumnya tanpa celah milik baris. */}
      <Row gutter={[12, 12]} align="top">
        <Col xs={24} lg={12}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <Suspense
              fallback={
                <div style={{ height: isMobile ? 180 : 200, display: 'grid', placeItems: 'center' }}>
                  <span className="route-spinner" />
                </div>
              }
            >
              <ActivityChart
                data={activityData}
                range={range}
                onRangeChange={setRange}
                todayActivity={todayActivity}
                height={isMobile ? 180 : 200}
              />
            </Suspense>
            {showTriage && (
              <ActionPanel
                items={actionItems}
                totalFindings={openIssues.reduce((sum, i) => sum + i.count, 0)}
                loading={integrityQuery.isPending || stepsLoading}
                errorText={
                  integrityQuery.isError
                    ? 'Pemeriksaan integritas gagal dijalankan. Status data belum diketahui, coba segarkan.'
                    : biggestTableHideReason ?? undefined
                }
                emptyText="Tidak ada temuan integritas dan semua langkah setup selesai."
                onOpenFindings={() => onNavigateTab('database')}
                repair={
                  openIssues.some((i) => i.fixable) ? (
                    <Popconfirm
                      title="Jalankan perbaikan integritas?"
                      description="Relasi santri ke kelas/asrama terarsip akan dilepas. Tindakan ini tercatat di audit log."
                      okText="Perbaiki"
                      cancelText="Batal"
                      onConfirm={handleRepair}
                    >
                      <Button size="small" type="primary" danger icon={<ToolOutlined />} loading={detachMutation.isPending}>
                        Perbaiki
                      </Button>
                    </Popconfirm>
                  ) : undefined
                }
              />
            )}
            <SystemHealth active={active} />
          </div>
        </Col>

        <Col xs={24} lg={12}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <TableDistribution
              data={pieData}
              excludeLogs={excludeLogs}
              onToggleExcludeLogs={() => setExcludeLogs((prev) => !prev)}
              onOpenDatabase={() => onNavigateTab('database')}
            />
            <AuditRecent
              groups={recentGroups}
              loading={recentQuery.isPending}
              onOpenAll={() => onNavigateTab('audit')}
            />
          </div>
        </Col>
      </Row>

      <ShortcutsModal open={shortcuts.isOpen} onClose={shortcuts.close} sections={shortcuts.sections} />
    </div>
  )
}
