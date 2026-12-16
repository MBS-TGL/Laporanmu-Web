import { lazy, Suspense, useMemo, useState } from 'react'
import {
  Alert,
  App,
  Button,
  Grid,
  Segmented,
  Skeleton,
  Space,
  Spin,
  Tooltip,
  Typography,
  theme,
} from 'antd'
import { motion } from 'motion/react'
import {
  BookOutlined,
  BulbOutlined,
  CopyOutlined,
  ExportOutlined,
  FallOutlined,
  ReadOutlined,
  SyncOutlined,
  TeamOutlined,
  ThunderboltOutlined,
  WalletOutlined,
} from '@ant-design/icons'
import { IconBox } from '../../../shared/components/IconBox'
import { useTabActions } from '../../../shared/components/ActionsSlot'
import { StatChip } from '../../../shared/components/StatChip'
import { Panel } from '../ui'
import { useFlag } from '../../../shared/hooks/useFeatureFlags'
import { swapTransition, swapVariants } from '../../../shared/motion'
import { MODEL } from '../../../shared/lib/ai'
import dayjs from 'dayjs'
import { buildInsightPrompt, generateInsight, saveInsightLog } from '../../insights/api'
import { useInvalidateInsightLogs, useInsightLogs, useSnapshot } from '../../insights/hooks'
import type { InsightPreset } from '../../insights/types'

// 4 chart recharts (~316 KB) baru diunduh setelah tab insight tampil.
const InsightCharts = lazy(() =>
  import('../../insights/components/InsightCharts').then((m) => ({ default: m.InsightCharts })),
)

const PRESETS: { key: InsightPreset; label: string; icon: React.ReactNode }[] = [
  { key: 'general', label: 'Ringkasan Umum', icon: <BulbOutlined /> },
  { key: 'risk', label: 'Santri Berisiko', icon: <FallOutlined /> },
  { key: 'ops', label: 'Operasional Harian', icon: <ThunderboltOutlined /> },
  { key: 'leadership', label: 'Laporan Pimpinan', icon: <ExportOutlined /> },
]

/** Inline `**tebal**` dari jawaban AI → <strong>; sisanya teks polos. */
function renderInline(text: string): React.ReactNode {
  const parts = text.split(/\*\*(.+?)\*\*/g)
  return parts.map((part, i) => (i % 2 === 1 ? <strong key={i}>{part}</strong> : part))
}

/** Renderer mini untuk jawaban AI: heading "## ", bullet "- ", dan **tebal** inline. */
function InsightText({ text }: { text: string }) {
  const { token } = theme.useToken()
  const lines = text.split('\n')
  const blocks: React.ReactNode[] = []
  let bullets: string[] = []

  const flushBullets = (key: string) => {
    if (bullets.length === 0) return
    blocks.push(
      <ul key={key} style={{ margin: '6px 0 6px', paddingLeft: 20 }}>
        {bullets.map((b, i) => (
          <li key={i} style={{ marginBottom: 4 }}>
            {renderInline(b)}
          </li>
        ))}
      </ul>,
    )
    bullets = []
  }

  lines.forEach((raw, index) => {
    const line = raw.trim()
    if (!line) {
      flushBullets(`ul-${index}`)
      return
    }
    if (line.startsWith('## ')) {
      flushBullets(`ul-${index}`)
      blocks.push(
        <Typography.Title level={5} key={`h-${index}`} style={{ marginTop: 14, marginBottom: 4 }}>
          {line.slice(3)}
        </Typography.Title>,
      )
      return
    }
    if (line.startsWith('- ')) {
      bullets.push(line.slice(2))
      return
    }
    flushBullets(`ul-${index}`)
    blocks.push(
      <p key={`p-${index}`} style={{ margin: '6px 0' }}>
        {renderInline(line)}
      </p>,
    )
  })
  flushBullets('ul-end')

  return <div style={{ color: token.colorText }}>{blocks}</div>
}

export function InsightsTab({ active }: { active: boolean }) {
  const { message } = App.useApp()
  const { token } = theme.useToken()
  const screens = Grid.useBreakpoint()
  const isMobile = !screens.md
  const aiEnabled = useFlag('insights.ai_enabled', true)

  const snapshotQuery = useSnapshot()
  const snapshot = snapshotQuery.data

  const [preset, setPreset] = useState<InsightPreset>('general')
  const [result, setResult] = useState<string>('')
  const [generating, setGenerating] = useState(false)

  // Riwayat snapshot server-side (tabel insight_logs, migrasi 0062)
  const historyQuery = useInsightLogs({ enabled: active })
  const invalidateHistory = useInvalidateInsightLogs()

  const handleGenerate = async (which: InsightPreset = preset) => {
    setPreset(which)
    if (!snapshot) return
    setGenerating(true)
    try {
      const text = await generateInsight(snapshot, which)
      setResult(text)
      if (text.startsWith('Maaf') || text.startsWith('Tidak bisa') || text.startsWith('API Key')) {
        message.warning('Jawaban AI tidak optimal. Periksa koneksi atau API key.')
      } else {
        // Simpan snapshot sukses ke riwayat server (gagal simpan tidak mengganggu hasil)
        saveInsightLog({ prompt: buildInsightPrompt(snapshot, which), result: text, model: MODEL })
          .then(invalidateHistory)
          .catch(() => message.warning('Riwayat gagal tersimpan ke server'))
      }
    } catch (err) {
      message.error(err instanceof Error ? err.message : 'Gagal menghasilkan insight')
    } finally {
      setGenerating(false)
    }
  }

  const handleCopy = async () => {
    if (!result) return
    try {
      await navigator.clipboard.writeText(result)
      message.success('Insight disalin ke clipboard')
    } catch {
      message.error('Gagal menyalin')
    }
  }

  // Aksi tab diportal ke kanan judul shell — WAJIB sebelum early-return
  // !aiEnabled agar urutan hook tetap konsisten; hasil dirender di JSX
  const actions = useTabActions(
    active,
    <>
      <Tooltip title="Muat data terbaru (R)">
        <Button
          icon={<SyncOutlined spin={snapshotQuery.isFetching} />}
          aria-label="Muat data terbaru"
          onClick={() => void snapshotQuery.refetch()}
          style={isMobile ? { width: 44, height: 44 } : undefined}
        />
      </Tooltip>
      <Button
        type="primary"
        icon={<BulbOutlined />}
        loading={generating}
        disabled={!snapshot}
        onClick={() => void handleGenerate(preset)}
        style={isMobile ? { width: 44, height: 44 } : undefined}
      >
        {isMobile ? null : 'Hasilkan Insight'}
      </Button>
    </>,
  )

  const chips = useMemo(
    () => [
      { label: 'Santri Aktif', value: snapshot?.studentTotal ?? '…' },
      { label: 'Poin Berisiko', value: snapshot?.studentRisk ?? '…' },
      { label: 'Setoran Tahfidz 7 Hari', value: snapshot?.tahfidz7d ?? '…' },
      {
        label: 'Saldo Tabungan',
        value: snapshot
          ? new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(
              snapshot.savingsBalance,
            )
          : '…',
      },
      { label: 'Buku Terlambat', value: snapshot?.booksOverdue ?? '…' },
    ],
    [snapshot],
  )

  if (!aiEnabled) {
    return (
      <Alert
        type="info"
        showIcon
        message="Modul AI Insights Dinonaktifkan"
        description="Fitur ini sedang dimatikan oleh developer. Aktifkan kembali lewat flag insights.ai_enabled di tab Pengaturan Developer."
      />
    )
  }

  const view = generating ? 'generating' : result ? 'result' : 'empty'

  return (
    <div>
      {actions}

      {!snapshotQuery.isPending && snapshotQuery.isError && (
        <Alert
          type="error"
          showIcon
          style={{ marginBottom: 16 }}
          message="Gagal memuat data ringkasan"
          description="Data pondok tidak bisa diambil. Coba muat ulang halaman."
        />
      )}

      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: 6,
          marginBottom: 12,
        }}
      >
        <StatChip
          icon={<TeamOutlined />}
          label="Santri Aktif"
          value={chips[0].value}
          color="indigo"
          loading={snapshotQuery.isPending}
        />
        <StatChip
          icon={<FallOutlined />}
          label="Poin Berisiko"
          value={chips[1].value}
          color="rose"
          loading={snapshotQuery.isPending}
        />
        <StatChip
          icon={<ReadOutlined />}
          label="Setoran Tahfidz 7 Hari"
          value={chips[2].value}
          color="emerald"
          loading={snapshotQuery.isPending}
        />
        <StatChip
          icon={<WalletOutlined />}
          label="Saldo Tabungan"
          value={chips[3].value}
          color="amber"
          loading={snapshotQuery.isPending}
        />
        <StatChip
          icon={<BookOutlined />}
          label="Buku Terlambat"
          value={chips[4].value}
          color="slate"
          loading={snapshotQuery.isPending}
        />
      </div>

      {snapshot && !snapshotQuery.isPending && (
        <Suspense fallback={<Skeleton active paragraph={{ rows: 6 }} />}>
          <InsightCharts snapshot={snapshot} />
        </Suspense>
      )}

      <Panel
        title="Analisis AI"
        description={
          snapshot
            ? `Snapshot ${new Date(snapshot.generatedAt).toLocaleTimeString('id-ID')}`
            : 'Pilih perspektif lalu hasilkan insight'
        }
        extra={
          result && !generating ? (
            <Button size="small" icon={<CopyOutlined />} onClick={() => void handleCopy()}>
              Salin
            </Button>
          ) : undefined
        }
      >
        {/*
          Baris kontrol: selector perspektif di kiri (memilih langsung
          menghasilkan, perilaku lama dipertahankan), Salin di kanan. Segmented
          dibuat blok dan boleh membungkus di ponsel: empat label berikon tidak
          muat dalam satu baris 390px dan akan memotong label terakhir.
        */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 10,
            alignItems: isMobile ? 'stretch' : 'center',
            justifyContent: 'space-between',
            marginBottom: 16,
          }}
        >
          <Space wrap size={10} style={{ width: isMobile ? '100%' : undefined }}>
            <Typography.Text strong style={{ fontSize: 13 }}>
              Perspektif
            </Typography.Text>
            <Segmented
              block={isMobile}
              size={isMobile ? 'small' : 'middle'}
              value={preset}
              onChange={(v) => void handleGenerate(v as InsightPreset)}
              disabled={generating || !snapshot}
              options={PRESETS.map((p) => ({ value: p.key, label: p.label, icon: p.icon }))}
            />
          </Space>
        </div>

        {/*
          Pergantian state kosong/proses/hasil — fade-up singkat per ganti key.
          Sengaja TANPA AnimatePresence mode="wait": konten baru tidak boleh
          menunggu exit animation (bisa tertahan bila frame freeze/reduced-motion).
        */}
        <motion.div key={view} variants={swapVariants} initial="initial" animate="animate" transition={swapTransition}>
          {generating ? (
            <div style={{ textAlign: 'center', padding: '48px 0' }}>
              <Spin size="large" />
              <div style={{ marginTop: 16, color: token.colorTextSecondary, fontSize: 13 }}>
                AI sedang menganalisis data pondok…
              </div>
            </div>
          ) : result ? (
            <div style={{ maxWidth: 780 }}>
              <InsightText text={result} />
            </div>
          ) : (
            <div style={{ textAlign: 'center', padding: '40px 16px' }}>
              <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 12 }}>
                <IconBox icon={<BulbOutlined />} size={56} />
              </div>
              <Typography.Title level={5} style={{ marginTop: 0, marginBottom: 4 }}>
                Belum ada insight
              </Typography.Title>
              <Typography.Paragraph type="secondary" style={{ maxWidth: 520, margin: '0 auto' }}>
                Pilih perspektif di atas, lalu klik <b>Hasilkan Insight</b>. AI menganalisis
                angka terkini dari modul siswa, kelas, asrama, tahfidz, poin, tabungan, dan
                perpustakaan, tanpa mengarang data.
              </Typography.Paragraph>
            </div>
          )}
        </motion.div>
      </Panel>

      {/* Riwayat snapshot server-side. Tiga keadaan dibedakan: memuat, gagal,
          dan kosong. Sebelumnya panel lenyap total saat query gagal, jadi user
          tidak bisa membedakan "belum ada riwayat" dari "gagal dimuat". */}
      <Panel
        title="Riwayat Analisis"
        description={
          historyQuery.isPending
            ? 'Memuat riwayat'
            : historyQuery.isError
              ? 'Riwayat tidak bisa dibaca'
              : `${historyQuery.data?.length ?? 0} analisis tersimpan`
        }
        style={{ marginTop: 16 }}
        flush
      >
        {historyQuery.isPending ? (
          <div style={{ padding: 16 }}>
            <Skeleton active paragraph={{ rows: 2 }} />
          </div>
        ) : historyQuery.isError ? (
          <div style={{ padding: 16 }}>
            <Alert
              type="error"
              showIcon
              message="Gagal memuat riwayat analisis"
              description="Riwayat tersimpan tidak bisa diambil dari server. Hasil baru tetap bisa dibuat."
            />
          </div>
        ) : (historyQuery.data?.length ?? 0) === 0 ? (
          <div style={{ padding: '16px 16px', fontSize: 12.5, color: token.colorTextSecondary }}>
            Belum ada analisis tersimpan. Hasil yang berhasil dibuat akan muncul di sini.
          </div>
        ) : (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 4,
              padding: 8,
            }}
          >
            {historyQuery.data?.map((entry) => (
              <button
                key={entry.id}
                type="button"
                onClick={() => setResult(entry.result)}
                style={{
                  display: 'flex',
                  alignItems: 'baseline',
                  gap: 12,
                  minHeight: 44,
                  textAlign: 'left',
                  padding: '8px 10px',
                  borderRadius: 10,
                  border: 'none',
                  background: 'none',
                  font: 'inherit',
                  cursor: 'pointer',
                  transition: 'background-color 0.15s',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = token.colorFillQuaternary
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = 'none'
                }}
              >
                <Typography.Text type="secondary" style={{ fontSize: 12, whiteSpace: 'nowrap' }}>
                  {dayjs(entry.createdAt).format('DD MMM YYYY HH:mm')}
                </Typography.Text>
                <Typography.Text style={{ fontSize: 12.5 }} ellipsis>
                  {entry.result.split('\n').find((l) => l.trim() && !l.startsWith('##')) ?? 'Snapshot analisis'}
                </Typography.Text>
              </button>
            ))}
          </div>
        )}
      </Panel>
    </div>
  )
}
