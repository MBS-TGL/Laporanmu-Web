import { useMemo, useState } from 'react'
import {
  Alert,
  App,
  Button,
  Col,
  DatePicker,
  Empty,
  Grid,
  Input,
  Popconfirm,
  Row,
  Segmented,
  Space,
  Switch,
  Tooltip,
  Typography,
  theme,
} from 'antd'
import {
  AppstoreOutlined,
  CodeOutlined,
  EditOutlined,
  PlusOutlined,
  QuestionCircleOutlined,
  ReloadOutlined,
  SafetyCertificateOutlined,
  SearchOutlined,
  ToolOutlined,
} from '@ant-design/icons'
import { useQueryClient } from '@tanstack/react-query'
import dayjs, { type Dayjs } from 'dayjs'
import { ShortcutsModal } from '../../../shared/components/ShortcutsModal'
import { StatChip } from '../../../shared/components/StatChip'
import { Badge, Panel } from '../ui'
import { useTabActions } from '../../../shared/components/ActionsSlot'
import {
  useFeatureFlags,
  useFlag,
  useToggleFlag,
  type FeatureFlag,
} from '../../../shared/hooks/useFeatureFlags'
import {
  useAppSettings,
  useUpdateAppSetting,
  type MaintenanceMessageValue,
} from '../../../shared/hooks/useAppSettings'
import { useShortcuts, type ShortcutItem } from '../../../shared/hooks/useShortcuts'
import { FlagModal } from '../components/FlagModal'

const CATEGORY_LABEL: Record<string, string> = {
  system: 'Sistem',
  module: 'Modul',
}

const CATEGORY_FILTERS = [
  { label: 'Semua', value: 'all' },
  { label: 'Sistem', value: 'system' },
  { label: 'Modul', value: 'module' },
]

/** Baris yang tampil sebelum "Lihat semua" ditekan. Daftar 14 flag penuh
 *  membuat panel kiri jauh lebih tinggi dari kolom kanan. */
const COLLAPSED_ROWS = 6

export function FlagsTab({ active }: { active: boolean }) {
  const { message } = App.useApp()
  const { token } = theme.useToken()
  const screens = Grid.useBreakpoint()
  const isMobile = !screens.md
  const qc = useQueryClient()
  const flagsQuery = useFeatureFlags()
  const toggleMutation = useToggleFlag()
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('all')
  const [expanded, setExpanded] = useState(false)
  const [flagModal, setFlagModal] = useState<{ open: boolean; flag: FeatureFlag | null }>({
    open: false,
    flag: null,
  })

  const maintenance = useFlag('system.maintenance', false)
  const settingsQuery = useAppSettings()
  const updateSetting = useUpdateAppSetting()

  // Draft pesan pemeliharaan dihidrasi sekali dari app_settings agar
  // ketikan user tidak tertimpa saat refetch di tengah pengetikan
  const [msgDraft, setMsgDraft] = useState<{ message: string; until: Dayjs | null }>({
    message: '',
    until: null,
  })
  const [msgHydrated, setMsgHydrated] = useState(false)
  const [hydratedFrom, setHydratedFrom] = useState<typeof settingsQuery.data>(undefined)
  if (!msgHydrated && settingsQuery.data && settingsQuery.data !== hydratedFrom) {
    setHydratedFrom(settingsQuery.data)
    const raw = (settingsQuery.data.find((s) => s.key === 'maintenance.message')?.value ?? {}) as MaintenanceMessageValue
    setMsgDraft({ message: raw.message ?? '', until: raw.until ? dayjs(raw.until) : null })
    setMsgHydrated(true)
  }

  const saveMaintenanceMessage = () => {
    updateSetting.mutate(
      {
        key: 'maintenance.message',
        value: { message: msgDraft.message.trim(), until: msgDraft.until ? msgDraft.until.toISOString() : null },
      },
      {
        onSuccess: () => message.success('Pesan pemeliharaan disimpan'),
        onError: (err: Error) => message.error(err.message || 'Gagal menyimpan pesan'),
      },
    )
  }

  const allFlags = useMemo(() => flagsQuery.data ?? [], [flagsQuery.data])
  const activeCount = allFlags.filter((f) => f.enabled).length
  const categories = new Set(allFlags.map((f) => f.category))

  // Urutkan: yang terbaru diupdate di atas
  const sortedFlags = useMemo(
    () => [...allFlags].sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime()),
    [allFlags],
  )

  // Pencarian & filter kategori. Sebelumnya dua kontrol ini ada di UI tapi
  // daftar selalu merender `sortedFlags` mentah, jadi mengetik tidak mengubah
  // apa pun. Sekarang benar-benar menyaring.
  const filteredFlags = useMemo(() => {
    const term = search.trim().toLowerCase()
    return sortedFlags.filter((flag) => {
      if (category !== 'all' && flag.category !== category) return false
      if (!term) return true
      return (
        flag.label.toLowerCase().includes(term) ||
        flag.key.toLowerCase().includes(term) ||
        (flag.description ?? '').toLowerCase().includes(term)
      )
    })
  }, [sortedFlags, category, search])

  const visibleFlags = expanded ? filteredFlags : filteredFlags.slice(0, COLLAPSED_ROWS)

  const handleToggle = (flag: FeatureFlag, enabled: boolean) => {
    toggleMutation.mutate(
      { id: flag.id, enabled, key: flag.key },
      {
        onSuccess: () => message.success(`Flag "${flag.label}" ${enabled ? 'diaktifkan' : 'dimatikan'}`),
        onError: (err: Error) => message.error(err.message || 'Gagal mengubah flag'),
      },
    )
  }

  const shortcutItems = useMemo<ShortcutItem[]>(
    () => [
      {
        keys: ['R'],
        label: 'Segarkan feature flags',
        group: 'Aksi',
        icon: <ReloadOutlined />,
        run: () => void flagsQuery.refetch(),
      },
    ],
    [flagsQuery],
  )
  const shortcuts = useShortcuts({ items: shortcutItems })

  // Aksi tab diportal ke kanan judul shell. Tombol utama di sini, bukan di
  // header Panel, supaya satu aksi hanya punya satu tempat.
  const actions = useTabActions(
    active,
    <>
      <Tooltip title="Segarkan flags (R)">
        <Button
          icon={<ReloadOutlined spin={flagsQuery.isFetching} />}
          aria-label="Segarkan flags"
          onClick={() => void flagsQuery.refetch()}
          style={isMobile ? { width: 44, height: 44 } : undefined}
        />
      </Tooltip>
      <Tooltip title="Shortcut keyboard (?)">
        <Button
          aria-label="Bantuan shortcut keyboard"
          icon={<QuestionCircleOutlined />}
          onClick={shortcuts.open}
          style={isMobile ? { width: 44, height: 44 } : undefined}
        />
      </Tooltip>
      <Button
        type="primary"
        icon={<PlusOutlined />}
        onClick={() => setFlagModal({ open: true, flag: null })}
        style={isMobile ? { width: 44, height: 44 } : undefined}
      >
        {isMobile ? null : 'Tambah Flag'}
      </Button>
    </>,
  )

  const renderFlag = (flag: FeatureFlag) => {
    const isToggling = toggleMutation.isPending && toggleMutation.variables?.id === flag.id
    return (
      <div
        key={flag.key}
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          gap: 12,
          padding: '12px 16px',
          borderTop: `1px solid ${token.colorBorderSecondary}`,
        }}
      >
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <b style={{ fontSize: 13.5, color: token.colorText }}>{flag.label}</b>
            <code
              style={{
                fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                fontSize: 11.5,
                color: token.colorTextSecondary,
              }}
            >
              {flag.key}
            </code>
            <Badge variant="outline">{CATEGORY_LABEL[flag.category] ?? flag.category}</Badge>
            {flag.key === 'system.maintenance' && <Badge tone="warning">Developer-only bypass</Badge>}
          </div>
          {flag.description && (
            <div style={{ fontSize: 12.5, color: token.colorTextSecondary, marginTop: 3, lineHeight: 1.5 }}>
              {flag.description}
            </div>
          )}
          <div style={{ fontSize: 11.5, color: token.colorTextTertiary, marginTop: 5 }}>
            {flag.updated_at ? `Diperbarui ${dayjs(flag.updated_at).format('DD MMM YYYY HH:mm')}` : 'Belum pernah diubah'}
            {flag.updated_by ? ` · Oleh: ${flag.updated_by.substring(0, 8)}…` : ''}
          </div>
        </div>

        <Space size={4} style={{ flexShrink: 0 }}>
          <Tooltip title="Edit flag">
            <Button
              type="text"
              size="small"
              icon={<EditOutlined />}
              aria-label={`Edit ${flag.label}`}
              onClick={() => setFlagModal({ open: true, flag })}
              style={isMobile ? { width: 44, height: 44 } : undefined}
            />
          </Tooltip>
          <Popconfirm
            title={flag.enabled ? 'Nonaktifkan flag ini?' : 'Aktifkan flag ini?'}
            description="Perubahan langsung berlaku untuk seluruh pengguna."
            okText="Ya, ubah"
            cancelText="Batal"
            onConfirm={() => handleToggle(flag, !flag.enabled)}
          >
            <Switch
              checked={flag.enabled}
              loading={isToggling}
              aria-label={`${flag.enabled ? 'Nonaktifkan' : 'Aktifkan'} ${flag.label}`}
              onChange={(checked) => handleToggle(flag, checked)}
            />
          </Popconfirm>
        </Space>
      </div>
    )
  }

  return (
    <div>
      {actions}

      {/* Tiga chip ringkas: jumlah flag, yang aktif, dan status maintenance.
          Status maintenance berupa chip, bukan panel terpisah, supaya satu
          layar tidak memuat dua kontrol untuk hal yang sama. */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
        <StatChip
          icon={<AppstoreOutlined />}
          label="Feature Flag"
          value={allFlags.length}
          color="indigo"
          loading={flagsQuery.isPending}
        />
        <StatChip
          icon={<SafetyCertificateOutlined />}
          label="Aktif"
          value={activeCount}
          color="emerald"
          loading={flagsQuery.isPending}
        />
        <StatChip
          icon={<ToolOutlined />}
          label={maintenance ? 'Mode Maintenance Aktif' : 'Mode Maintenance'}
          value={maintenance ? 'Aktif' : 'Mati'}
          color={maintenance ? 'rose' : 'slate'}
        />
      </div>

      <Row gutter={[16, 16]} align="top">
        <Col xs={24} xl={16}>
          <Panel
            title="Feature Flags"
            flush
            footer={
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <span>
                  Menampilkan {visibleFlags.length} dari {filteredFlags.length} feature flag
                </span>
                {filteredFlags.length > COLLAPSED_ROWS && (
                  <Button type="link" size="small" onClick={() => setExpanded((v) => !v)}>
                    {expanded ? 'Ringkas' : `Lihat semua (${filteredFlags.length})`}
                  </Button>
                )}
              </div>
            }
          >
            {/* Baris pencarian & filter di dalam panel: menyaring satu daftar
                berarti kontrolnya menempel pada daftar itu. */}
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                gap: 8,
                padding: '10px 16px',
                borderBottom: `1px solid ${token.colorBorderSecondary}`,
              }}
            >
              <Input
                placeholder="Cari key atau nama fitur…"
                prefix={<SearchOutlined style={{ color: token.colorTextTertiary }} />}
                allowClear
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                aria-label="Cari feature flag"
                style={{ flex: '1 1 240px', minWidth: 0, maxWidth: isMobile ? '100%' : 360 }}
              />
              <Segmented
                value={category}
                onChange={(v) => setCategory(v as string)}
                options={CATEGORY_FILTERS}
                size={isMobile ? 'small' : 'middle'}
              />
              <span
                style={{
                  marginLeft: 'auto',
                  fontSize: 12,
                  color: token.colorTextSecondary,
                  fontVariantNumeric: 'tabular-nums',
                  whiteSpace: 'nowrap',
                }}
              >
                {activeCount} aktif · {allFlags.length - activeCount} nonaktif
              </span>
            </div>

            {flagsQuery.isPending ? (
              <Typography.Text type="secondary" style={{ padding: 16, display: 'block' }}>
                Memuat flag…
              </Typography.Text>
            ) : flagsQuery.isError ? (
              <div style={{ padding: 16 }}>
                <Alert
                  type="error"
                  showIcon
                  message="Gagal memuat feature flags"
                  description="Pastikan migration 0023_feature_flags.sql sudah diterapkan di Supabase."
                />
              </div>
            ) : filteredFlags.length === 0 ? (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description={search || category !== 'all' ? 'Tidak ada flag yang cocok dengan filter.' : 'Belum ada feature flag.'}
                style={{ padding: 24 }}
              />
            ) : (
              <div>{visibleFlags.map((flag) => renderFlag(flag))}</div>
            )}
          </Panel>
        </Col>

        <Col xs={24} xl={8}>
          <Space direction="vertical" size={16} style={{ width: '100%' }}>
            {/* Pesan pemeliharaan: teks yang dibaca pengguna saat aplikasi
                ditutup. Statusnya badge, bukan saklar, karena saklarnya ada
                pada baris flag `system.maintenance` di daftar sebelah. */}
            <Panel
              title="Pesan Pemeliharaan"
              description="Ditampilkan saat Mode Maintenance aktif"
              extra={
                <Badge tone={maintenance ? 'error' : 'neutral'}>{maintenance ? 'Aktif' : 'Nonaktif'}</Badge>
              }
            >
              <Space direction="vertical" size={10} style={{ width: '100%' }}>
                <div>
                  <label
                    htmlFor="maintenance-message"
                    style={{ display: 'block', fontSize: 12, fontWeight: 600, color: token.colorTextSecondary, marginBottom: 4 }}
                  >
                    Pesan untuk pengguna
                  </label>
                  <Input.TextArea
                    id="maintenance-message"
                    rows={3}
                    maxLength={300}
                    showCount
                    placeholder="Kosongkan untuk memakai pesan bawaan sistem."
                    value={msgDraft.message}
                    onChange={(e) => setMsgDraft((d) => ({ ...d, message: e.target.value }))}
                  />
                </div>
                <div>
                  <label
                    htmlFor="maintenance-until"
                    style={{ display: 'block', fontSize: 12, fontWeight: 600, color: token.colorTextSecondary, marginBottom: 4 }}
                  >
                    Estimasi selesai (opsional)
                  </label>
                  <DatePicker
                    id="maintenance-until"
                    showTime={{ format: 'HH:mm' }}
                    placeholder="Pilih tanggal & jam"
                    value={msgDraft.until}
                    onChange={(v) => setMsgDraft((d) => ({ ...d, until: v }))}
                    style={{ width: '100%' }}
                  />
                </div>
                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                  <Button
                    type="primary"
                    loading={updateSetting.isPending}
                    onClick={saveMaintenanceMessage}
                  >
                    Simpan Pesan
                  </Button>
                </div>
              </Space>
            </Panel>

            <Panel title="Info Sistem">
              <Space direction="vertical" size={8} style={{ width: '100%' }}>
                <InfoRow label="Jumlah feature flag" value={String(allFlags.length)} />
                <InfoRow
                  label="Kategori terdaftar"
                  value={[...categories].map((c) => CATEGORY_LABEL[c] ?? c).join(', ') || 'Belum ada'}
                />
                <InfoRow label="Supabase URL" value={supabaseUrlHost()} />
                <InfoRow label="Versi aplikasi" value={appVersion()} />
              </Space>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 14 }}>
                <Button
                  size="small"
                  icon={<ReloadOutlined />}
                  onClick={() => {
                    qc.invalidateQueries()
                    message.success('Semua cache query dibuang, data akan diambil ulang')
                  }}
                >
                  Buang Cache Query
                </Button>
                <Button size="small" icon={<CodeOutlined />} onClick={() => window.location.reload()}>
                  Muat Ulang
                </Button>
              </div>
            </Panel>
          </Space>
        </Col>
      </Row>

      <FlagModal
        open={flagModal.open}
        flag={flagModal.flag}
        onClose={() => setFlagModal({ open: false, flag: null })}
      />

      <ShortcutsModal open={shortcuts.isOpen} onClose={shortcuts.close} sections={shortcuts.sections} />
    </div>
  )
}

function InfoRow({ label, value }: { label: string; value: string }) {
  const { token } = theme.useToken()
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, fontSize: 13 }}>
      <span style={{ color: token.colorTextSecondary }}>{label}</span>
      <span
        style={{
          fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
          fontSize: 12,
          textAlign: 'right',
          minWidth: 0,
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
        }}
        title={value}
      >
        {value}
      </span>
    </div>
  )
}

function supabaseUrlHost(): string {
  try {
    return new URL(import.meta.env.VITE_SUPABASE_URL as string).host
  } catch {
    return 'tidak tersedia'
  }
}

function appVersion(): string {
  return (import.meta.env.VITE_APP_VERSION as string | undefined) ?? '1.0.0'
}
