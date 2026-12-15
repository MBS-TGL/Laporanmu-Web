import { useEffect, useRef, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import {
  Alert,
  Avatar,
  Badge,
  Button,
  Card,
  Empty,
  Form,
  Grid,
  Input,
  message,
  Segmented,
  Skeleton,
  Space,
  Tabs,
  Tag,
  Tooltip,
  Typography,
} from 'antd'
import {
  BankOutlined,
  CalendarOutlined,
  FileTextOutlined,
  KeyOutlined,
  NumberOutlined,
  PoweroffOutlined,
  QuestionCircleOutlined,
  ReloadOutlined,
  SearchOutlined,
  StarOutlined,
  WalletOutlined,
} from '@ant-design/icons'
import { useSearchParams } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { formatDisplayName } from '../../shared/utils/displayName'
import { SppPanel } from '../portal/components/SppPanel'
import { AuthLayout, FONT_FAMILY } from '../../shared/components/AuthLayout'
import { PortalExtras } from './PortalExtras'

interface CheckStudentResult {
  student: {
    id: string
    name: string
    registration_code: string
    nisn: string | null
    gender: 'L' | 'P' | null
    status: string
    total_points: number
    class_name: string | null
    dorm_name: string | null
  }
  reports: {
    id: string
    points: number
    notes: string | null
    reported_at: string
    rule_name: string | null
  }[]
  report_cards: {
    month: number
    year: number
    character_score: number | null
    worship_score: number | null
    cleanliness_score: number | null
    quran_score: number | null
    language_score: number | null
    notes: string | null
  }[]
  attendance: {
    year: number
    month: number
    hadir: number
    sakit: number
    izin: number
    alpa: number
    pulang: number
  }[]
  suspensions: {
    id: string
    level: 'SMP' | 'SMA'
    start_date: string
    end_date: string
    status: 'active' | 'completed' | 'cancelled'
  }[]
  semester_reports?: {
    semester: number
    academic_year: string
    scores: Record<string, number | null>
    subject_names?: Record<string, string>
  }[]
  spp?: {
    items: {
      component: string
      period: string
      amount: number
      paid: number
      due_date: string | null
    }[]
    total_due: number
    total_paid: number
  }
  savings: {
    balance: number
    status: 'active' | 'closed'
    opened_at: string
    transactions: {
      id: string
      kind: 'deposit' | 'withdrawal'
      amount: number
      balance_after: number
      note: string | null
      occurred_at: string
    }[]
  } | null
}

const MONTH_NAMES = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
]

const RATE_MAX = 5
const RATE_COOLDOWN_MS = 30_000
const SESSION_KEY = 'laporanmu_guardian_session'
const ATTEMPTS_KEY = 'laporanmu_check_attempts'
const TAB_ORDER = ['perilaku', 'report-card', 'rapor_akademik', 'kehadiran', 'tagihan', 'tabungan', 'skorsing']

function readAttempts(): { count: number; until: number } {
  try {
    const raw = sessionStorage.getItem(ATTEMPTS_KEY)
    return raw ? (JSON.parse(raw) as { count: number; until: number }) : { count: 0, until: 0 }
  } catch {
    return { count: 0, until: 0 }
  }
}

function writeAttempts(value: { count: number; until: number }) {
  try {
    sessionStorage.setItem(ATTEMPTS_KEY, JSON.stringify(value))
  } catch {
    // sessionStorage bisa diblokir (mode privat) — percobaan tetap jalan.
  }
}

function loadSavedSession(): { code: string; pin: string } | null {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY)
    const saved = raw ? (JSON.parse(raw) as { code?: string; pin?: string }) : null
    return saved?.code && saved?.pin ? { code: saved.code, pin: saved.pin } : null
  } catch {
    return null
  }
}

function rupiah(n: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
  }).format(n)
}

function formatCode(raw: string): string {
  const clean = raw.replace(/-/g, '').toUpperCase().slice(0, 11)
  const parts = [clean.slice(0, 3), clean.slice(3, 7), clean.slice(7, 11)].filter(Boolean)
  return parts.join('-')
}

function avgOf(r: CheckStudentResult['report_cards'][number]): number | null {
  const values = [r.character_score, r.worship_score, r.cleanliness_score, r.quran_score, r.language_score].filter(
    (v): v is number => typeof v === 'number',
  )
  if (values.length === 0) return null
  return Math.round((values.reduce((a, b) => a + b, 0) / values.length) * 100) / 100
}

const SUSPENSION_STATUS_LABEL: Record<CheckStudentResult['suspensions'][number]['status'], string> = {
  active: 'Aktif',
  completed: 'Selesai',
  cancelled: 'Dibatalkan',
}

function formatDateID(iso: string): string {
  return new Date(iso).toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

function getInitials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('')
}

const CARD_STYLE: CSSProperties = {
  borderRadius: 12,
  border: '1px solid #e2e8f0',
  boxShadow: '0 1px 3px 0 rgba(15, 23, 42, 0.05), 0 10px 25px -5px rgba(15, 23, 42, 0.03)',
  backgroundColor: '#ffffff',
}

type Tone = 'default' | 'good' | 'bad' | 'warn'

const TONE_COLOR: Record<Tone, string> = {
  default: '#0f172a',
  good: '#15803d',
  bad: '#dc2626',
  warn: '#d97706',
}

type Hue = 'indigo' | 'sky' | 'violet' | 'teal'

const HUE_COLORS: Record<Hue, { bg: string; fg: string }> = {
  indigo: { bg: '#eef2ff', fg: '#4f46e5' },
  sky: { bg: '#e0f2fe', fg: '#0284c7' },
  violet: { bg: '#f3e8ff', fg: '#7c3aed' },
  teal: { bg: '#ccfbf1', fg: '#0f766e' },
}

const TONE_ICON_COLORS: Record<Exclude<Tone, 'default'>, { bg: string; fg: string }> = {
  good: { bg: '#dcfce7', fg: '#15803d' },
  bad: { bg: '#fee2e2', fg: '#dc2626' },
  warn: { bg: '#fef3c7', fg: '#d97706' },
}

interface KpiItem {
  key: string
  label: string
  value: string
  hint: string
  tone: Tone
  icon: ReactNode
  hue: Hue
}

function KpiChip({
  item,
  active,
  compact,
  onSelect,
}: {
  item: KpiItem
  active: boolean
  compact: boolean
  onSelect: (key: string) => void
}) {
  const empty = item.value === '—'
  const palette = item.tone === 'default' ? HUE_COLORS[item.hue] : TONE_ICON_COLORS[item.tone]
  const valueColor = empty ? '#94a3b8' : item.tone === 'default' ? '#0f172a' : TONE_COLOR[item.tone]
  return (
    <Tooltip title={item.hint} placement="bottom" mouseEnterDelay={0.4}>
      <button
        type="button"
        className="kpi-chip"
        onClick={() => onSelect(item.key)}
        aria-label={`${item.label}: ${item.value}`}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 10,
          minHeight: 46,
          minWidth: 0,
          padding: '8px 12px 8px 8px',
          borderRadius: 10,
          border: `1px solid ${active ? '#4f46e5' : '#e2e8f0'}`,
          background: active ? '#f5f6ff' : '#ffffff',
          cursor: 'pointer',
          font: 'inherit',
          textAlign: 'left',
        }}
      >
        <span
          aria-hidden
          style={{
            width: 30,
            height: 30,
            borderRadius: 7,
            background: palette.bg,
            color: palette.fg,
            display: 'grid',
            placeItems: 'center',
            fontSize: 14,
            flexShrink: 0,
          }}
        >
          {item.icon}
        </span>
        <span
          style={{
            display: 'flex',
            flexDirection: compact ? 'column' : 'row',
            alignItems: compact ? 'flex-start' : 'baseline',
            gap: compact ? 0 : 8,
            minWidth: 0,
          }}
        >
          <span
            style={{
              fontSize: compact ? 15 : 16,
              fontWeight: 700,
              color: valueColor,
              fontVariantNumeric: 'tabular-nums',
              whiteSpace: 'nowrap',
            }}
          >
            {item.value}
          </span>
          <span style={{ fontSize: 12, color: '#64748b' }}>{item.label}</span>
        </span>
      </button>
    </Tooltip>
  )
}

function CardGrid({ children }: { children: ReactNode }) {
  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 320px), 1fr))',
        gap: 12,
      }}
    >
      {children}
    </div>
  )
}

function Pill({ label, children }: { label?: string; children: ReactNode }) {
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
        padding: '3px 8px',
        borderRadius: 6,
        background: '#f8fafc',
        border: '1px solid #e2e8f0',
        fontSize: 12,
        fontWeight: 500,
        color: '#0f172a',
      }}
    >
      {label ? <span style={{ color: '#64748b', fontWeight: 400 }}>{label}</span> : null}
      {children}
    </span>
  )
}

export function CheckPage() {
  const [searchParams] = useSearchParams()
  const deepCode = formatCode(searchParams.get('code') ?? '')
  const [form] = Form.useForm<{ code: string; pin: string }>()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<CheckStudentResult | null>(null)
  const [credentials, setCredentials] = useState<{ code: string; pin: string } | null>(null)
  const [restoring, setRestoring] = useState<boolean>(() => {
    const saved = loadSavedSession()
    // Link dengan ?code= untuk santri lain tidak boleh tertimpa sesi lama.
    return saved !== null && (!deepCode || deepCode === saved.code)
  })
  const [fetchedAt, setFetchedAt] = useState<Date | null>(null)
  const [behaviorFilter, setBehaviorFilter] = useState<'all' | 'violation' | 'achievement'>('all')
  const [behaviorLimit, setBehaviorLimit] = useState(30)
  const [activeTab, setActiveTab] = useState('perilaku')
  const [showForgotPin, setShowForgotPin] = useState(false)
  const tabsRef = useRef<HTMLDivElement>(null)
  const screens = Grid.useBreakpoint()
  const isMobile = screens.md === false

  useEffect(() => {
    document.title = 'Cek Wali Santri · Laporanmu'
  }, [])

  const [lockSeconds, setLockSeconds] = useState(() => {
    const remaining = Math.ceil((readAttempts().until - Date.now()) / 1000)
    return remaining > 0 ? remaining : 0
  })
  const rateLimited = lockSeconds > 0

  useEffect(() => {
    if (!rateLimited) return
    const id = window.setInterval(() => setLockSeconds((sec) => Math.max(0, sec - 1)), 1000)
    return () => window.clearInterval(id)
  }, [rateLimited])

  const doCheck = async (
    code: string,
    pin: string,
    opts?: { silent?: boolean },
  ): Promise<boolean> => {
    const silent = opts?.silent ?? false
    setLoading(true)
    if (!silent) setError(null)
    const { data, error: rpcError } = await supabase.rpc('check_student', {
      p_code: code,
      p_pin: pin,
    })
    setLoading(false)

    const res = data as unknown as CheckStudentResult | { error: string } | null
    if (rpcError || !res || 'error' in res) {
      if (silent) return false
      const wrongCredentials = !rpcError && !!res && 'error' in res
      if (wrongCredentials) {
        const count = readAttempts().count + 1
        const locked = count >= RATE_MAX
        writeAttempts({ count: locked ? 0 : count, until: locked ? Date.now() + RATE_COOLDOWN_MS : 0 })
        if (locked) setLockSeconds(Math.ceil(RATE_COOLDOWN_MS / 1000))
      }
      setError(
        res && 'error' in res
          ? res.error
          : 'Gagal memeriksa data. Periksa kode registrasi atau PIN Anda.',
      )
      return false
    }
    sessionStorage.removeItem(ATTEMPTS_KEY)
    sessionStorage.setItem(SESSION_KEY, JSON.stringify({ code, pin }))
    if (!silent) form.setFieldValue('pin', '')
    setResult(res)
    setCredentials({ code, pin })
    setFetchedAt(new Date())
    return true
  }

  const doCheckRef = useRef(doCheck)
  useEffect(() => {
    doCheckRef.current = doCheck
  })
  useEffect(() => {
    const saved = loadSavedSession()
    if (!saved) return
    if (deepCode && deepCode !== saved.code) {
      sessionStorage.removeItem(SESSION_KEY)
      return
    }
    void doCheckRef.current(saved.code, saved.pin, { silent: true })
      .then((ok) => {
        if (!ok) sessionStorage.removeItem(SESSION_KEY)
      })
      .finally(() => setRestoring(false))
    // Sengaja sekali saat mount: `deepCode` dibaca dari URL awal, dan `doCheckRef`
    // mencegah effect ikut jalan saat form berubah. Menambah dependensi di sini
    // akan menghapus sesi tersimpan hanya karena URL berubah.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleLogout = () => {
    sessionStorage.removeItem(SESSION_KEY)
    setResult(null)
    setCredentials(null)
    setError(null)
    setFetchedAt(null)
    setBehaviorFilter('all')
    setBehaviorLimit(30)
    setActiveTab('perilaku')
  }

  const handleRefresh = () => {
    const saved = loadSavedSession()
    if (!saved) return
    void doCheck(saved.code, saved.pin, { silent: true }).then((ok) => {
      if (!ok) message.error('Gagal memuat ulang data. Periksa koneksi lalu coba lagi.')
    })
  }

  const handleSubmit = async (values: { code: string; pin: string }) => {
    const remaining = Math.ceil((readAttempts().until - Date.now()) / 1000)
    if (remaining > 0) {
      setLockSeconds(remaining)
      return
    }
    await doCheck(values.code, values.pin)
  }

  const violations = result?.reports.filter((r) => r.points < 0) ?? []
  const achievements = result?.reports.filter((r) => r.points >= 0) ?? []
  const filteredReports = (result?.reports ?? []).filter((r) =>
    behaviorFilter === 'all' ? true : behaviorFilter === 'violation' ? r.points < 0 : r.points >= 0,
  )
  const sppOutstanding = (result?.spp?.items ?? []).reduce(
    (sum, item) => sum + Math.max(0, item.amount - item.paid),
    0,
  )
  const sppUnpaidCount = (result?.spp?.items ?? []).filter((i) => i.amount > i.paid).length
  const hasSpp = (result?.spp?.items.length ?? 0) > 0

  const byPeriodDesc = (a: { year: number; month: number }, b: { year: number; month: number }) =>
    b.year * 12 + b.month - (a.year * 12 + a.month)
  const latestCard = result ? [...result.report_cards].sort(byPeriodDesc)[0] : undefined
  const latestAvg = latestCard ? avgOf(latestCard) : null
  const latestAtt = result ? [...result.attendance].sort(byPeriodDesc)[0] : undefined
  const attTotal = latestAtt ? latestAtt.hadir + latestAtt.sakit + latestAtt.izin + latestAtt.alpa : 0
  const attPct = latestAtt && attTotal > 0 ? Math.round((latestAtt.hadir / attTotal) * 100) : null

  const studentStatus = result?.student.status ?? ''
  const isStudentActive = ['active', 'aktif'].includes(studentStatus.toLowerCase())

  const kpis: KpiItem[] = result
    ? [
        {
          key: 'perilaku',
          label: 'Poin Perilaku',
          value: String(result.student.total_points),
          hint: `${violations.length} pelanggaran, ${achievements.length} prestasi`,
          tone: result.student.total_points < 0 ? 'bad' : result.student.total_points > 0 ? 'good' : 'default',
          icon: <StarOutlined />,
          hue: 'indigo',
        },
        {
          key: 'report-card',
          label: latestCard ? `Evaluasi ${MONTH_NAMES[latestCard.month - 1]}` : 'Evaluasi Harian',
          value: latestAvg !== null ? String(latestAvg) : '—',
          hint: latestAvg !== null ? 'Rata-rata evaluasi harian' : 'Belum ada rapor',
          tone: 'default',
          icon: <FileTextOutlined />,
          hue: 'sky',
        },
        {
          key: 'kehadiran',
          label: latestAtt ? `Kehadiran ${MONTH_NAMES[latestAtt.month - 1]}` : 'Kehadiran',
          value: attPct !== null ? `${attPct}%` : '—',
          hint: latestAtt
            ? `${latestAtt.alpa} alpa, ${latestAtt.sakit} sakit, ${latestAtt.izin} izin`
            : 'Belum ada data',
          tone: latestAtt && latestAtt.alpa > 0 ? 'warn' : 'default',
          icon: <CalendarOutlined />,
          hue: 'teal',
        },
        {
          key: 'tagihan',
          label: 'Tagihan SPP',
          value: !hasSpp ? '—' : sppOutstanding > 0 ? rupiah(sppOutstanding) : 'Lunas',
          hint: !hasSpp
            ? 'Belum ada tagihan'
            : sppUnpaidCount > 0
              ? `${sppUnpaidCount} tagihan belum lunas`
              : 'Tidak ada tunggakan',
          tone: !hasSpp ? 'default' : sppOutstanding > 0 ? 'bad' : 'good',
          icon: <WalletOutlined />,
          hue: 'violet',
        },
        ...(result.savings
          ? [
              {
                key: 'tabungan',
                label: 'Saldo Tabungan',
                value: rupiah(result.savings.balance),
                hint: result.savings.status === 'closed' ? 'Rekening ditutup' : 'Rekening aktif',
                tone: 'default' as Tone,
                icon: <BankOutlined />,
                hue: 'sky' as Hue,
              },
            ]
          : []),
      ]
    : []

  const goToTab = (key: string) => {
    setActiveTab(key)
    tabsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }

  return (
    <AuthLayout
      subtitle="Portal informasi dan perkembangan santri bagi wali santri"
      maxWidth={result ? 960 : 420}
      footerLinks={[
        { to: '/verify', label: 'Verifikasi Dokumen Rapor' },
        { to: '/login', label: 'Masuk Staf' },
        { to: '/', label: 'Kembali ke Beranda' },
      ]}
    >
      {restoring || (loading && !result) ? (
        /* Loading State Skeleton saat memulihkan sesi atau saat form disubmit */
        <Card
          className="auth-card-shadow"
          style={{
            borderRadius: 12,
            border: '1px solid #e2e8f0',
            backgroundColor: '#ffffff',
          }}
          styles={{ body: { padding: isMobile ? '24px 18px' : '32px 28px' } }}
        >
          <div style={{ textAlign: 'center', marginBottom: 20 }}>
            <Skeleton.Avatar active size={48} shape="square" style={{ borderRadius: 10, marginBottom: 12 }} />
            <Skeleton.Input active size="small" style={{ width: 180, display: 'block', margin: '0 auto 8px' }} />
            <Skeleton.Input active size="small" style={{ width: 240, display: 'block', margin: '0 auto' }} />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8, margin: '20px 0 16px' }}>
            <Skeleton.Button active block style={{ height: 44, borderRadius: 8 }} />
            <Skeleton.Button active block style={{ height: 44, borderRadius: 8 }} />
            <Skeleton.Button active block style={{ height: 44, borderRadius: 8 }} />
            <Skeleton.Button active block style={{ height: 44, borderRadius: 8 }} />
          </div>
          <Skeleton active paragraph={{ rows: 3 }} />
          <div style={{ textAlign: 'center', marginTop: 14 }}>
            <Typography.Text type="secondary" style={{ fontSize: 12, color: '#94a3b8' }}>
              Memeriksa dan menyinkronkan data santri...
            </Typography.Text>
          </div>
        </Card>
      ) : result ? (
        <Space direction="vertical" size="middle" style={{ width: '100%' }}>
          {/* Profile Card */}
          <Card style={{ ...CARD_STYLE, overflow: 'hidden' }} styles={{ body: { padding: 0 } }}>
            <div
              style={{
                padding: isMobile ? 16 : 22,
                background: '#ffffff',
                display: 'grid',
                gridTemplateColumns: 'minmax(0, 1fr) auto',
                gap: 16,
                alignItems: 'start',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: isMobile ? 12 : 16, minWidth: 0 }}>
                <Avatar
                  shape="square"
                  size={isMobile ? 48 : 56}
                  style={{
                    background: '#4f46e5',
                    fontSize: isMobile ? 16 : 20,
                    fontWeight: 600,
                    flexShrink: 0,
                    borderRadius: 12,
                  }}
                >
                  {getInitials(result.student.name)}
                </Avatar>
                <div style={{ minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <Typography.Title
                      level={isMobile ? 5 : 4}
                      style={{ margin: 0, letterSpacing: '-0.02em', fontSize: isMobile ? 16 : 18 }}
                    >
                      {formatDisplayName(result.student.name)}
                    </Typography.Title>
                    {studentStatus ? (
                      <Tag color={isStudentActive ? 'green' : 'default'} style={{ margin: 0, borderRadius: 4 }}>
                        {isStudentActive ? 'Aktif' : studentStatus}
                      </Tag>
                    ) : null}
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
                    <Pill label="Kelas">{result.student.class_name ?? '—'}</Pill>
                    {result.student.dorm_name ? <Pill label="Asrama">{result.student.dorm_name}</Pill> : null}
                    <Pill label="Kode">
                      <Typography.Text copyable={{ text: result.student.registration_code }} style={{ fontSize: 12 }}>
                        {result.student.registration_code}
                      </Typography.Text>
                    </Pill>
                    {result.student.nisn ? <Pill label="NISN">{result.student.nisn}</Pill> : null}
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6 }}>
                <Space size={8}>
                  <Tooltip title="Muat ulang data">
                    <Button
                      icon={<ReloadOutlined style={{ fontSize: 13 }} />}
                      loading={loading}
                      onClick={handleRefresh}
                      size="small"
                    />
                  </Tooltip>
                  <Button icon={<PoweroffOutlined style={{ fontSize: 13 }} />} onClick={handleLogout} size="small">
                    Keluar
                  </Button>
                </Space>
                {fetchedAt ? (
                  <Typography.Text type="secondary" style={{ fontSize: 11.5, whiteSpace: 'nowrap' }}>
                    {fetchedAt.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}
                  </Typography.Text>
                ) : null}
              </div>
            </div>

            {/* KPI Strip */}
            <div
              style={{
                borderTop: '1px solid #f1f5f9',
                background: '#f8fafc',
                padding: isMobile ? '12px 14px' : '14px 20px',
                display: 'flex',
                flexWrap: 'wrap',
                gap: 8,
              }}
            >
              {kpis.map((item) => (
                <KpiChip
                  key={item.key}
                  item={item}
                  active={activeTab === item.key}
                  compact={isMobile}
                  onSelect={goToTab}
                />
              ))}
            </div>
          </Card>

          {credentials && <PortalExtras code={credentials.code} pin={credentials.pin} />}

          {result.suspensions.some((s) => s.status === 'active') && (
            <Alert
              type="error"
              showIcon
              message="Santri sedang menjalani skorsing"
              description="Silakan hubungi pihak madrasah/asrama untuk informasi lebih lanjut."
              style={{ borderRadius: 8 }}
            />
          )}

          {/* Tabs Content */}
          <div ref={tabsRef}>
            <Card style={CARD_STYLE} styles={{ body: { padding: isMobile ? '8px 14px 18px' : '10px 20px 20px' } }}>
              <Tabs
                activeKey={activeTab}
                onChange={setActiveTab}
                items={[
                  {
                    key: 'perilaku',
                    label: 'Perilaku',
                    children: (
                      <Space direction="vertical" size="small" style={{ width: '100%' }}>
                        {result.reports.length > 0 && (
                          <Segmented
                            block
                            value={behaviorFilter}
                            onChange={(value) => {
                              setBehaviorFilter(value as 'all' | 'violation' | 'achievement')
                              setBehaviorLimit(30)
                            }}
                            options={[
                              { label: 'Semua', value: 'all' },
                              { label: `Pelanggaran (${violations.length})`, value: 'violation' },
                              { label: `Prestasi (${achievements.length})`, value: 'achievement' },
                            ]}
                          />
                        )}
                        {result.reports.length === 0 && (
                          <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Belum ada catatan perilaku" />
                        )}
                        {filteredReports.slice(0, behaviorLimit).map((r) => (
                          <div
                            key={r.id}
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              gap: 8,
                              padding: '10px 12px',
                              borderRadius: 8,
                              background: r.points < 0 ? '#fff1f0' : '#f0fdf4',
                              border: `1px solid ${r.points < 0 ? '#ffccc7' : '#bbf7d0'}`,
                            }}
                          >
                            <div>
                              <Typography.Text strong style={{ fontSize: 13, color: '#0f172a' }}>
                                {r.rule_name ?? '—'}
                              </Typography.Text>
                              <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>
                                {new Date(r.reported_at).toLocaleDateString('id-ID', {
                                  day: '2-digit',
                                  month: 'short',
                                  year: 'numeric',
                                })}
                                {r.notes ? ` · ${r.notes}` : ''}
                              </div>
                            </div>
                            <Tag color={r.points < 0 ? 'red' : 'green'} style={{ fontWeight: 600 }}>
                              {r.points > 0 ? `+${r.points}` : r.points}
                            </Tag>
                          </div>
                        ))}
                        {filteredReports.length > behaviorLimit && (
                          <Button block onClick={() => setBehaviorLimit((n) => n + 30)}>
                            Tampilkan lebih banyak ({filteredReports.length - behaviorLimit} lagi)
                          </Button>
                        )}
                      </Space>
                    ),
                  },
                  {
                    key: 'report-card',
                    label: 'Evaluasi Harian',
                    children: (
                      <CardGrid>
                        {result.report_cards.length === 0 && (
                          <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Belum ada evaluasi harian" />
                        )}
                        {result.report_cards.map((r, i) => {
                          const avg = avgOf(r)
                          return (
                            <Card key={`${r.year}-${r.month}-${i}`} size="small" style={{ borderRadius: 8 }}>
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <Typography.Text strong>
                                  {MONTH_NAMES[r.month - 1]} {r.year}
                                </Typography.Text>
                                {avg !== null && <Tag color="blue">Rata-rata: {avg}</Tag>}
                              </div>
                              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(80px, 1fr))', gap: 8, marginTop: 10 }}>
                                {(
                                  [
                                    ['Akhlak', r.character_score],
                                    ['Ibadah', r.worship_score],
                                    ['Kebersihan', r.cleanliness_score],
                                    ["Al-Qur'an", r.quran_score],
                                    ['Bahasa', r.language_score],
                                  ] as const
                                ).map(([label, v]) => (
                                  <div key={label}>
                                    <div style={{ fontSize: 11, color: '#64748b' }}>{label}</div>
                                    <div style={{ fontSize: 15, fontWeight: 700 }}>{v ?? '—'}</div>
                                  </div>
                                ))}
                              </div>
                              {r.notes && (
                                <div style={{ fontSize: 12, fontStyle: 'italic', color: '#64748b', marginTop: 8 }}>
                                  “{r.notes}”
                                </div>
                              )}
                            </Card>
                          )
                        })}
                      </CardGrid>
                    ),
                  },
                  {
                    key: 'rapor_akademik',
                    label: 'Rapor Akademik',
                    children:
                      !result.semester_reports || result.semester_reports.length === 0 ? (
                        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Belum ada data rapor semester" />
                      ) : (
                        <CardGrid>
                          {result.semester_reports.map((sr, idx) => (
                            <Card key={idx} size="small" style={{ borderRadius: 8 }}>
                              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 10 }}>
                                <Typography.Text strong>
                                  Semester {sr.semester} · {sr.academic_year}
                                </Typography.Text>
                                <Tag color="blue">Rapor Umum</Tag>
                              </div>
                              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(130px, 1fr))', gap: '6px 12px' }}>
                                {Object.entries(sr.scores || {}).map(([subjKey, score]) => (
                                  <div key={subjKey} style={{ fontSize: 12 }}>
                                    <span style={{ color: '#64748b' }}>{sr.subject_names?.[subjKey] || subjKey}: </span>
                                    <b>{score ?? '—'}</b>
                                  </div>
                                ))}
                              </div>
                            </Card>
                          ))}
                        </CardGrid>
                      ),
                  },
                  {
                    key: 'kehadiran',
                    label: 'Kehadiran',
                    children:
                      result.attendance.length === 0 ? (
                        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Belum ada data kehadiran" />
                      ) : (
                        <CardGrid>
                          {result.attendance.map((a) => {
                            const total = a.hadir + a.sakit + a.izin + a.alpa
                            const pct = total > 0 ? Math.round((a.hadir / total) * 100) : null
                            return (
                              <Card key={`${a.year}-${a.month}`} size="small" style={{ borderRadius: 8 }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                  <Typography.Text strong>
                                    {MONTH_NAMES[a.month - 1]} {a.year}
                                  </Typography.Text>
                                  {pct !== null && <Tag color="green">{pct}% hadir</Tag>}
                                </div>
                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 6, marginTop: 10, textAlign: 'center' }}>
                                  {[
                                    ['Hadir', a.hadir, '#15803d'],
                                    ['Sakit', a.sakit, '#0f172a'],
                                    ['Izin', a.izin, '#0f172a'],
                                    ['Alpa', a.alpa, a.alpa > 0 ? '#dc2626' : '#0f172a'],
                                    ['Pulang', a.pulang, '#0f172a'],
                                  ].map(([lbl, val, clr]) => (
                                    <div key={lbl as string}>
                                      <div style={{ fontSize: 16, fontWeight: 700, color: clr as string }}>{val}</div>
                                      <div style={{ fontSize: 11, color: '#64748b' }}>{lbl}</div>
                                    </div>
                                  ))}
                                </div>
                              </Card>
                            )
                          })}
                        </CardGrid>
                      ),
                  },
                  {
                    key: 'tagihan',
                    label: (
                      <span>
                        Tagihan SPP {sppOutstanding > 0 ? <Badge status="error" /> : null}
                      </span>
                    ),
                    children: hasSpp ? (
                      <SppPanel
                        items={result.spp?.items ?? []}
                        totalDue={result.spp?.total_due ?? 0}
                        totalPaid={result.spp?.total_paid ?? 0}
                      />
                    ) : (
                      <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Belum ada tagihan SPP" />
                    ),
                  },
                  {
                    key: 'tabungan',
                    label: 'Tabungan',
                    children: !result.savings ? (
                      <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Belum ada rekening tabungan" />
                    ) : (
                      <Space direction="vertical" size="small" style={{ width: '100%' }}>
                        <div style={{ padding: '12px 14px', background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 8 }}>
                          <div style={{ fontSize: 12, color: '#15803d' }}>Saldo tabungan:</div>
                          <div style={{ fontSize: 24, fontWeight: 700, color: '#15803d' }}>
                            {rupiah(result.savings.balance)}
                          </div>
                        </div>
                        {result.savings.transactions.map((t) => (
                          <div
                            key={t.id}
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              padding: '8px 12px',
                              borderRadius: 6,
                              background: t.kind === 'deposit' ? '#f0fdf4' : '#fff1f0',
                            }}
                          >
                            <div>
                              <div style={{ fontSize: 12.5, fontWeight: 600 }}>
                                {t.kind === 'deposit' ? 'Setoran' : 'Penarikan'}
                              </div>
                              <div style={{ fontSize: 11.5, color: '#64748b' }}>
                                {formatDateID(t.occurred_at)} {t.note ? `· ${t.note}` : ''}
                              </div>
                            </div>
                            <div style={{ fontWeight: 600, fontSize: 13, color: t.kind === 'deposit' ? '#16a34a' : '#dc2626' }}>
                              {t.kind === 'deposit' ? '+' : '−'}{rupiah(t.amount)}
                            </div>
                          </div>
                        ))}
                      </Space>
                    ),
                  },
                  {
                    key: 'skorsing',
                    label: 'Skorsing',
                    children: result.suspensions.length === 0 ? (
                      <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Tidak ada riwayat skorsing" />
                    ) : (
                      <Space direction="vertical" size="small" style={{ width: '100%' }}>
                        {result.suspensions.map((s) => (
                          <Card key={s.id} size="small" style={{ borderRadius: 8 }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                              <Typography.Text strong>Skorsing {s.level}</Typography.Text>
                              <Tag color={s.status === 'active' ? 'red' : 'green'}>
                                {SUSPENSION_STATUS_LABEL[s.status]}
                              </Tag>
                            </div>
                            <div style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>
                              {formatDateID(s.start_date)} – {formatDateID(s.end_date)}
                            </div>
                          </Card>
                        ))}
                      </Space>
                    ),
                  },
                ]
                  .filter((tab) => tab.key !== 'skorsing' || result.suspensions.length > 0)
                  .filter((tab) => tab.key !== 'tabungan' || result.savings !== null)
                  .sort((a, b) => TAB_ORDER.indexOf(a.key) - TAB_ORDER.indexOf(b.key))}
              />
            </Card>
          </div>
        </Space>
      ) : (
        /* Login Portal Form */
        <Card
          className="auth-card-shadow"
          style={{
            borderRadius: 12,
            border: '1px solid #e2e8f0',
            backgroundColor: '#ffffff',
          }}
          styles={{ body: { padding: isMobile ? '20px 18px' : '26px 24px' } }}
        >
          <div style={{ marginBottom: 18 }}>
            <Typography.Title
              level={4}
              style={{
                margin: 0,
                fontSize: 17,
                fontWeight: 700,
                letterSpacing: '-0.02em',
                color: '#0f172a',
                fontFamily: FONT_FAMILY,
              }}
            >
              Portal Wali Santri
            </Typography.Title>
            <Typography.Text
              style={{
                fontSize: 12.5,
                color: '#64748b',
                display: 'block',
                marginTop: 2,
                fontFamily: FONT_FAMILY,
              }}
            >
              Pantau rekam perilaku, nilai rapor, dan kehadiran putra/putri Anda
            </Typography.Text>
          </div>

          {error && (
            <Alert
              role="alert"
              type="error"
              showIcon={false}
              message={error}
              style={{
                marginBottom: 16,
                borderRadius: 6,
                fontSize: 12.5,
                padding: '8px 12px',
              }}
            />
          )}

          {rateLimited && (
            <Alert
              type="warning"
              showIcon={false}
              message={`Percobaan gagal terlalu sering. Coba lagi dalam ${lockSeconds} detik.`}
              style={{ marginBottom: 16, borderRadius: 6, fontSize: 12.5 }}
            />
          )}

          <Form
            form={form}
            layout="vertical"
            requiredMark={false}
            onFinish={handleSubmit}
            initialValues={{ code: deepCode }}
          >
            <Form.Item
              name="code"
              label={
                <span style={{ fontSize: 12.5, fontWeight: 600, color: '#1e293b' }}>
                  Kode Registrasi Santri
                </span>
              }
              normalize={formatCode}
              rules={[{ required: true, message: 'Kode registrasi wajib diisi' }]}
              extra={
                <span style={{ fontSize: 11.5, color: '#94a3b8' }}>
                  Diberikan oleh pihak sekolah / pengurus asrama
                </span>
              }
              style={{ marginBottom: 14 }}
            >
              <Input
                autoFocus={!deepCode}
                className="clean-input"
                prefix={<NumberOutlined style={{ color: '#94a3b8', marginRight: 6, fontSize: 13 }} />}
                placeholder="REG-XXXX-XXXX"
                size="large"
                autoComplete="off"
                autoCapitalize="characters"
                style={{
                  height: 42,
                  borderRadius: 7,
                  fontSize: 13.5,
                  fontFamily: FONT_FAMILY,
                }}
              />
            </Form.Item>

            <Form.Item
              name="pin"
              label={
                <span style={{ fontSize: 12.5, fontWeight: 600, color: '#1e293b' }}>
                  PIN Rahasia
                </span>
              }
              normalize={(value: string) => (value ?? '').replace(/\D/g, '')}
              rules={[
                { required: true, message: 'PIN wajib diisi' },
                { pattern: /^\d{4,6}$/, message: 'PIN terdiri dari 4–6 angka' },
              ]}
              style={{ marginBottom: 16 }}
            >
              <Input.Password
                className="clean-input"
                prefix={<KeyOutlined style={{ color: '#94a3b8', marginRight: 6, fontSize: 13 }} />}
                placeholder="4–6 digit angka"
                inputMode="numeric"
                maxLength={6}
                size="large"
                autoFocus={deepCode !== ''}
                autoComplete="off"
                style={{
                  height: 42,
                  borderRadius: 7,
                  fontSize: 13.5,
                }}
              />
            </Form.Item>

            <Form.Item style={{ marginBottom: 10 }}>
              <Button
                type="primary"
                htmlType="submit"
                block
                size="large"
                loading={loading}
                disabled={rateLimited}
                className="clean-primary-btn"
                icon={<SearchOutlined style={{ fontSize: 13 }} />}
                style={{
                  height: 42,
                  borderRadius: 7,
                  fontSize: 13.5,
                }}
              >
                {rateLimited ? `Tunggu ${lockSeconds} dtk` : 'Lihat Data Santri'}
              </Button>
            </Form.Item>
          </Form>

          <div style={{ textAlign: 'center', marginTop: 10 }}>
            <Button
              type="link"
              size="small"
              icon={<QuestionCircleOutlined />}
              onClick={() => setShowForgotPin((v) => !v)}
              style={{ fontSize: 12, color: '#4f46e5' }}
            >
              Lupa PIN?
            </Button>
            {showForgotPin && (
              <div style={{ fontSize: 12, color: '#64748b', marginTop: 6, lineHeight: 1.45 }}>
                PIN hanya diketahui oleh wali dan sekolah. Hubungi musyrif atau pengasuhan untuk mengatur ulang PIN.
              </div>
            )}
          </div>
        </Card>
      )}
    </AuthLayout>
  )
}

export default CheckPage
