import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Alert,
  App,
  Button,
  Col,
  Dropdown,
  Empty,
  Grid,
  List,
  Popconfirm,
  Row,
  Tooltip,
  Typography,
  theme,
} from 'antd'
import {
  ClearOutlined,
  ExclamationCircleFilled,
  FileDoneOutlined,
  FileTextOutlined,
  MoreOutlined,
  ReadOutlined,
  ThunderboltOutlined,
  ToolOutlined,
  QuestionCircleOutlined,
} from '@ant-design/icons'
import { useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import dayjs from 'dayjs'
import { ShortcutsModal } from '../../../shared/components/ShortcutsModal'
import { Badge, MetricTile, Panel } from '../ui'
import { OverviewCharts } from '../components/OverviewCharts'
import { actionTone, groupAuditLogs } from '../auditGroups'
import { useTabActions } from '../../../shared/components/ActionsSlot'
import { useShortcuts, type ShortcutItem } from '../../../shared/hooks/useShortcuts'
import { useAuditActivity, useAuditLogs, useDetachRefs, useIntegrityIssues, useTableStats } from '../hooks'
import { runSyncStats, TABLE_LABELS } from '../api'
import { SystemHealth } from '../components/SystemHealth'
import { SetupChecklist } from '../components/SetupChecklist'

// Pie hanya menampilkan 7 tabel terbesar; sisanya digabung "Lainnya"
// agar tabel dominan (audit_logs) tidak menenggelamkan slice lain.
const PIE_TOP_N = 7

// Tab tujuan memakai key tab ?tab= AdminPage; `href` untuk modul di luar
// /admin. Key legacy (penyimpanan/otomatisasi/…) dihapus — langsung key aktif.
interface QuickLink {
  tab?: string
  href?: string
  label: string
  desc: string
  icon: React.ReactNode
}

// Hanya tujuan LINTAS MODUL. Tab admin (Basis Data, Penyimpanan, Otomasi,
// Pengaturan, Pengguna, Audit) sengaja tidak didaftarkan di sini — semuanya
// sudah ada di bar tab di atas halaman, jadi mengulanginya hanya menambah
// baris tanpa menambah jalan pintas.
const QUICK_LINKS: QuickLink[] = [
  { href: '/instruments', label: 'Evaluasi', desc: 'Angket AKPD, EDOM, sosiometri', icon: <FileDoneOutlined /> },
  { href: '/documents', label: 'Dokumen Akademik', desc: 'Kurmer, KHS, transkrip', icon: <FileTextOutlined /> },
  { href: '/worship', label: 'Ibadah', desc: 'Penguasaan ibadah santri', icon: <ReadOutlined /> },
]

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

      {/* Header seksi: label kiri, freshness kanan — bukan teks mengambang
          yang berdiri sendiri di atas grid metrik. */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'baseline',
          justifyContent: 'space-between',
          gap: 8,
          marginBottom: 8,
        }}
      >
        <span
          style={{
            fontSize: 11,
            fontWeight: 600,
            letterSpacing: '0.06em',
            textTransform: 'uppercase',
            color: token.colorTextTertiary,
          }}
        >
          Metrik Volume
        </span>
        {statsAgeMin !== null && !statsQuery.isFetching && (
          <Typography.Text type="secondary" style={{ fontSize: 11.5, fontVariantNumeric: 'tabular-nums' }}>
            Diperbarui {statsAgeMin === 0 ? 'baru saja' : `${statsAgeMin} mnt lalu`}
          </Typography.Text>
        )}
      </div>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: isMobile ? 'repeat(2, minmax(0, 1fr))' : 'repeat(4, minmax(0, 1fr))',
          gap: 10,
          marginBottom: 14,
        }}
      >
        <MetricTile
          label="Total Baris Data"
          value={totalRows.toLocaleString('id-ID')}
          hint={`${tableStats.length} tabel`}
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
          // "Terdaftar" salah, dan "berstatus aktif" juga salah — yang benar:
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

      {/* Panel triage TIDAK boleh bergantung pada `biggestTable`: kalau
          useTableStats gagal sementara integritas kosong, panel dulu lenyap
          dan staf kehilangan satu-satunya tempat melihat masalah — justru
          saat sistem sedang bermasalah. Syarat render kini salah satu:
          ada tabel terbesar, ada temuan, ATAU salah satu query gagal. */}
      {(biggestTable || openIssues.length > 0 || statsQuery.isError || integrityQuery.isError) && (
        <Panel
          heading
          style={{ marginBottom: 16 }}
          title={
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              Perlu Tindakan
              {openIssues.length > 0 && (
                <Badge tone="error" mono>
                  {openIssues.reduce((sum, i) => sum + i.count, 0)} temuan
                </Badge>
              )}
            </span>
          }
          description="Selesaikan langsung dari daftar berikut"
          extra={
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              {biggestTable && (
                <Badge mono>
                  Terbesar: {biggestTable.label} · {biggestTable.total.toLocaleString('id-ID')}
                </Badge>
              )}
              {biggestTableHideReason && <Badge tone="warning" mono>{biggestTableHideReason}</Badge>}
              {openIssues.some((i) => i.fixable) && (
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
              )}
            </span>
          }
          flush
        >
          {openIssues.length === 0 ? (
            <div style={{ padding: '12px 14px', fontSize: 12.5, color: token.colorTextSecondary }}>
              {integrityQuery.isError
                ? 'Pemeriksaan integritas gagal dijalankan — status data belum diketahui. Coba segarkan.'
                : 'Tidak ada temuan integritas yang perlu ditindaklanjuti.'}
            </div>
          ) : (
            <div>
              {openIssues.map((issue) => (
                <button
                  key={issue.label}
                  type="button"
                  onClick={() => onNavigateTab('database')}
                  style={{
                    display: 'flex',
                    width: '100%',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 16,
                    padding: '8px 14px',
                    border: 'none',
                    borderTop: `1px solid ${token.colorBorderSecondary}`,
                    background: 'transparent',
                    font: 'inherit',
                    textAlign: 'left',
                    cursor: 'pointer',
                  }}
                >
                  <span style={{ display: 'flex', alignItems: 'baseline', gap: 12, minWidth: 0 }}>
                    <span
                      style={{
                        width: 44,
                        flexShrink: 0,
                        fontVariantNumeric: 'tabular-nums',
                        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                        fontSize: 12,
                        fontWeight: 600,
                        color: issue.fixable ? token.colorError : token.colorWarning,
                      }}
                    >
                      {issue.count}
                    </span>
                    <span style={{ fontSize: 13, color: token.colorText }}>{issue.label}</span>
                  </span>
                  <span style={{ fontSize: 12.5, color: token.colorPrimary, whiteSpace: 'nowrap' }}>
                    Lihat
                  </span>
                </button>
              ))}
            </div>
          )}
        </Panel>
      )}

      <OverviewCharts
        activityData={activityData}
        pieData={pieData}
        range={range}
        onRangeChange={setRange}
        todayActivity={todayActivity}
        excludeLogs={excludeLogs}
        onToggleExcludeLogs={() => setExcludeLogs((prev) => !prev)}
        onOpenDatabase={() => onNavigateTab('database')}
      />

      {/* Baris bawah 5/7 seperti mockup: status sistem (kiri) berdampingan
          dengan feed audit (kanan) — bukan dua kolom setara. */}
      <Row gutter={[16, 16]} align="top">
        <Col xs={24} lg={10}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <SystemHealth active={active} onOpenDatabase={() => onNavigateTab('database')} />
            <SetupChecklist />
          </div>
        </Col>

        <Col xs={24} lg={14}>
          <Panel
            title="Audit Terbaru"
            description="Kejadian beruntun yang identik diringkas otomatis"
            extra={
              <Typography.Link style={{ fontSize: 12.5 }} onClick={() => onNavigateTab('audit')}>
                Lihat semua
              </Typography.Link>
            }
            flush
          >
            <List
              loading={recentQuery.isPending}
              dataSource={recentGroups}
              rowKey="key"
              locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Belum ada aktivitas audit" /> }}
              renderItem={(group) => (
                <List.Item style={{ padding: '8px 14px' }}>
                  <List.Item.Meta
                    title={
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                        <Badge tone={actionTone(group.action)} variant="outline" mono>
                          {group.collapsed ? `${group.action} ×${group.count}` : group.action}
                        </Badge>
                        <span style={{ fontSize: 12.5, color: token.colorTextSecondary }}>
                          {group.tableNames.length > 0
                            ? (TABLE_LABELS[group.tableNames[0]] ?? group.tableNames[0])
                            : '—'}
                        </span>
                      </span>
                    }
                    description={
                      <span style={{ fontSize: 12.5 }}>
                        {group.actors[0]} ·{' '}
                        {group.collapsed
                          ? `${dayjs(group.earliest).format('DD MMM HH:mm')} – ${dayjs(group.latest).format('HH:mm')}`
                          : dayjs(group.latest).format('DD MMM YYYY HH:mm')}
                      </span>
                    }
                  />
                </List.Item>
              )}
            />
          </Panel>

          <Panel title="Akses Cepat" description="Tujuan lintas modul" flush style={{ marginTop: 16 }}>
            {/* Pakai `List` yang sama dengan Audit Terbaru: pemisah antarbaris
                diurus AntD, bukan borderTop buatan sendiri — dua mekanisme
                berbeda membuat garis di bawah header terlihat lebih tebal. */}
            <List
              dataSource={QUICK_LINKS}
              rowKey={(link) => link.tab ?? link.href ?? link.label}
              renderItem={(link) => (
                <List.Item style={{ padding: 0 }}>
                  <button
                    type="button"
                    onClick={() => (link.tab ? onNavigateTab(link.tab) : navigate(link.href as string))}
                    onMouseEnter={(event) => {
                      event.currentTarget.style.background = token.colorFillQuaternary
                    }}
                    onMouseLeave={(event) => {
                      event.currentTarget.style.background = 'transparent'
                    }}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      width: '100%',
                      minHeight: 44,
                      padding: '9px 14px',
                      textAlign: 'left',
                      border: 'none',
                      background: 'transparent',
                      transition: 'background .15s',
                      cursor: 'pointer',
                      font: 'inherit',
                    }}
                  >
                    <span style={{ fontSize: 15, color: token.colorPrimary, flexShrink: 0 }}>{link.icon}</span>
                    <span style={{ minWidth: 0, flex: 1 }}>
                      <span style={{ display: 'block', fontWeight: 600, fontSize: 12.5, color: token.colorText }}>
                        {link.label}
                      </span>
                      <span style={{ display: 'block', fontSize: 11.5, color: token.colorTextSecondary }}>
                        {link.desc}
                      </span>
                    </span>
                  </button>
                </List.Item>
              )}
            />
          </Panel>
        </Col>
      </Row>

      <ShortcutsModal open={shortcuts.isOpen} onClose={shortcuts.close} sections={shortcuts.sections} />
    </div>
  )
}
