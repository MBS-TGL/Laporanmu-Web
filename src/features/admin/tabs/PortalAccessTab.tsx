import { useMemo, useState } from 'react'
import { Alert, Button, Col, Grid, Input, Popconfirm, Row, Space, Table, Tooltip, theme } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import {
  BellOutlined,
  CheckCircleOutlined,
  ReloadOutlined,
  SafetyOutlined,
  SearchOutlined,
  SendOutlined,
  WarningOutlined,
} from '@ant-design/icons'
import { SendPushModal } from '../components/SendPushModal'
import { useTabActions } from '../../../shared/components/ActionsSlot'
import { StatChip } from '../../../shared/components/StatChip'
import { deviceLabel } from '../deviceLabel'
import { Badge, CardList, CardRow, Panel } from '../ui'
import {
  useDeletePushSubscription,
  usePortalAttempts,
  usePortalSessions,
  usePushSubscriptions,
  useRevokePortalSession,
  type PortalAttempt,
  type PortalSession,
  type PushSubscriptionRow,
} from '../portal'

interface PortalAccessTabProps {
  active: boolean
}

// Kode akses portal tidak boleh tampil utuh di layar admin — siapa pun yang
// melihat layar bisa memakainya untuk masuk. Empat digit pertama cukup untuk
// mencocokkan pola brute-force.
function maskPrefix(value: string): string {
  return `${value.slice(0, 4)}••••`
}

function formatTime(value: string | null): string {
  if (!value) return '—'
  return new Date(value).toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function PortalAccessTab({ active }: PortalAccessTabProps) {
  const { token } = theme.useToken()
  const screens = Grid.useBreakpoint()
  const isMobile = !screens.md
  const [search, setSearch] = useState('')
  const [sendPushOpen, setSendPushOpen] = useState(false)

  const sessions = usePortalSessions(active)
  const attempts = usePortalAttempts(active)
  const subscriptions = usePushSubscriptions(active)
  const revoke = useRevokePortalSession()
  const removePush = useDeletePushSubscription()

  const sessionRows = useMemo(() => sessions.data ?? [], [sessions.data])
  const activeSessions = useMemo(() => sessionRows.filter((s) => s.is_active).length, [sessionRows])
  const attemptRows = useMemo(() => attempts.data ?? [], [attempts.data])
  const pushRows = useMemo(() => subscriptions.data ?? [], [subscriptions.data])

  // Deteksi brute-force: prefix kode yang gagal >= 3 kali dalam riwayat
  const bruteForceAlerts = useMemo(() => {
    const counts = new Map<string, number>()
    for (const a of attemptRows) {
      counts.set(a.code_prefix, (counts.get(a.code_prefix) ?? 0) + 1)
    }
    return Array.from(counts.entries())
      .filter(([, count]) => count >= 3)
      .map(([prefix, count]) => ({ prefix, count }))
  }, [attemptRows])

  // Filter sesi & push berdasarkan pencarian nama santri / kelas
  const filteredSessions = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return sessionRows
    return sessionRows.filter(
      (s) =>
        s.student_name.toLowerCase().includes(q) ||
        (s.class_name && s.class_name.toLowerCase().includes(q)),
    )
  }, [sessionRows, search])

  const filteredPushRows = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return pushRows
    return pushRows.filter((p) => p.student_name.toLowerCase().includes(q))
  }, [pushRows, search])

  const sessionColumns: ColumnsType<PortalSession> = [
    {
      title: 'Santri',
      key: 'student',
      // Tanpa `width`, kolom ini menyerap SEMUA sisa ruang dan nama pendek
      // melebar sampai ratusan piksel. Pemotongan teks dilakukan di dalam sel
      // (bukan `ellipsis` kolom) karena sel ini memuat dua baris: nama + kelas.
      width: 280,
      render: (_v, row) => (
        <div style={{ minWidth: 0 }}>
          <div
            style={{
              fontWeight: 600,
              color: token.colorText,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
            title={row.student_name}
          >
            {row.student_name}
          </div>
          <div style={{ fontSize: 12, color: token.colorTextSecondary }}>{row.class_name ?? '—'}</div>
        </div>
      ),
    },
    {
      title: 'Status',
      key: 'status',
      width: 110,
      render: (_v, row) =>
        row.is_active ? <Badge tone="success">Aktif</Badge> : <Badge>Berakhir</Badge>,
    },
    { title: 'Dibuat', dataIndex: 'created_at', key: 'created_at', width: 140, render: formatTime },
    { title: 'Terakhir Dilihat', dataIndex: 'last_seen_at', key: 'last_seen_at', width: 150, render: formatTime },
    { title: 'Kedaluwarsa', dataIndex: 'expires_at', key: 'expires_at', width: 140, render: formatTime },
    {
      title: 'Aksi',
      key: 'action',
      // 100px terlalu sempit untuk tombol berlabel "Cabut" + padding sel 14px;
      // tombolnya terpotong atau turun baris.
      width: 120,
      align: 'center',
      render: (_v, row) =>
        row.is_active ? (
          <Popconfirm
            title="Cabut sesi ini?"
            description="Santri harus login ulang di portal."
            okText="Ya, Cabut"
            cancelText="Batal"
            onConfirm={() => revoke.mutate(row.id)}
          >
            <Button size="small" danger loading={revoke.isPending} style={{ borderRadius: 999 }}>
              Cabut
            </Button>
          </Popconfirm>
        ) : (
          <span style={{ color: token.colorTextTertiary }}>—</span>
        ),
    },
  ]

  const attemptColumns: ColumnsType<PortalAttempt> = [
    {
      title: 'Kode (prefix)',
      dataIndex: 'code_prefix',
      key: 'code_prefix',
      render: (value: string) => (
        <span
          style={{
            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
            fontSize: 12.5,
            color: token.colorText,
          }}
        >
          {maskPrefix(value)}
        </span>
      ),
    },
    {
      title: 'Waktu',
      dataIndex: 'attempted_at',
      key: 'attempted_at',
      width: 180,
      render: formatTime,
    },
  ]

  const pushColumns: ColumnsType<PushSubscriptionRow> = [
    { title: 'Santri', dataIndex: 'student_name', key: 'student_name' },
    {
      title: 'Perangkat',
      dataIndex: 'user_agent',
      key: 'user_agent',
      render: (value: string | null) => (
        <span style={{ fontSize: 12.5, color: token.colorTextSecondary }}>{deviceLabel(value)}</span>
      ),
    },
    { title: 'Terakhir Dipakai', dataIndex: 'last_used_at', key: 'last_used_at', width: 160, render: formatTime },
    {
      title: 'Hapus',
      key: 'action',
      width: 80,
      align: 'center',
      render: (_v, row) => (
        <Popconfirm
          title="Hapus langganan push?"
          description="Perangkat ini berhenti menerima notifikasi portal."
          okText="Ya, Hapus"
          cancelText="Batal"
          onConfirm={() => removePush.mutate(row.id)}
        >
          <Button type="text" size="small" danger loading={removePush.isPending} style={{ paddingInline: 4 }}>
            Hapus
          </Button>
        </Popconfirm>
      ),
    },
  ]

  const reloadAll = () => {
    void sessions.refetch()
    void attempts.refetch()
    void subscriptions.refetch()
  }

  // Aksi tab diportal ke kanan judul halaman — bukan baris sendiri di dalam
  // konten. Di mobile label disembunyikan (ikon 44px) supaya tetap satu baris.
  const actions = useTabActions(
    active,
    <>
      <Tooltip title="Muat ulang sesi, percobaan, dan langganan">
        <Button
          icon={<ReloadOutlined />}
          onClick={reloadAll}
          aria-label="Muat ulang data portal"
          style={isMobile ? { width: 44, height: 44 } : undefined}
        >
          {isMobile ? null : 'Muat Ulang'}
        </Button>
      </Tooltip>
      <Tooltip title="Kirim notifikasi push ke perangkat yang berlangganan">
        <Button
          type="primary"
          icon={<SendOutlined />}
          onClick={() => setSendPushOpen(true)}
          disabled={pushRows.length === 0}
          aria-label="Kirim notifikasi push"
          style={isMobile ? { width: 44, height: 44 } : undefined}
        >
          {isMobile ? null : 'Kirim Push'}
        </Button>
      </Tooltip>
    </>,
  )

  return (
    <div>
      {actions}
      <Space direction="vertical" size={16} style={{ width: '100%' }}>
        {/*
         * Banner brute-force: section berbingkai dengan ikon di luar kotak teks,
         * bukan `Alert` AntD. `Alert` menaruh ikon di dalam bilah berwarna dan
         * memaksa latar penuh — dua hal yang membuatnya terbaca sebagai galat
         * sistem, padahal ini peringatan operasional biasa.
         */}
        {bruteForceAlerts.length > 0 && (
          <div
            role="status"
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: 12,
              padding: '12px 14px',
              borderRadius: 10,
              border: `1px solid ${token.colorWarningBorder}`,
              background: token.colorWarningBg,
            }}
          >
            <WarningOutlined style={{ fontSize: 18, color: token.colorWarning, marginTop: 1, flexShrink: 0 }} />
            <div style={{ minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <strong style={{ fontSize: 13, color: token.colorText }}>
                  Terdeteksi Lonjakan Percobaan Login Gagal
                </strong>
                {bruteForceAlerts.map((b) => (
                  <Badge key={b.prefix} tone="warning" mono>
                    Kode: {maskPrefix(b.prefix)} ({b.count}× gagal)
                  </Badge>
                ))}
              </div>
              <div style={{ marginTop: 3, fontSize: 12.5, color: token.colorTextSecondary }}>
                Sistem otomatis menerapkan pembatasan frekuensi (rate limiting) per prefix kode akses.
              </div>
            </div>
          </div>
        )}

        {/* Metrik sebagai chip berikon + pencarian sebaris. Chip lebih ringkas
            daripada tile angka besar: tiga angka pendek tidak butuh blok penuh,
            dan ikon memudahkan pemindaian tanpa membaca label. */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
          }}
        >
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, flex: '1 1 360px', minWidth: 0 }}>
            <StatChip
              icon={<CheckCircleOutlined />}
              label="Sesi Aktif"
              value={activeSessions}
              color="emerald"
              loading={sessions.isLoading}
            />
            <StatChip
              icon={<SafetyOutlined />}
              label="Gagal (7 hari)"
              value={attemptRows.length}
              color="rose"
              loading={attempts.isLoading}
            />
            <StatChip
              icon={<BellOutlined />}
              label="Langganan Push"
              value={pushRows.length}
              color="indigo"
              loading={subscriptions.isLoading}
            />
          </div>

          <Input
            placeholder="Cari santri atau kelas…"
            prefix={<SearchOutlined style={{ color: token.colorTextTertiary }} />}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            allowClear
            style={{ width: isMobile ? '100%' : 260 }}
          />
        </div>

        <Panel
          title="Sesi Portal Santri"
          extra={
            <span style={{ fontSize: 12, color: token.colorTextSecondary, fontVariantNumeric: 'tabular-nums' }}>
              {search
                ? `${filteredSessions.length} cocok · ${sessionRows.length} total`
                : `${activeSessions} sesi aktif · ${sessionRows.length} total`}
            </span>
          }
          flush
        >
          {sessions.isError ? (
            <div style={{ padding: 16 }}>
              <Alert
                type="error"
                showIcon
                message="Gagal memuat sesi portal"
                description={(sessions.error as Error).message}
                action={<Button size="small" onClick={() => void sessions.refetch()}>Coba lagi</Button>}
              />
            </div>
          ) : isMobile ? (
            <CardList<PortalSession>
              items={filteredSessions}
              getKey={(row) => row.id}
              loading={sessions.isLoading}
              pagination={{ pageSize: 10 }}
              emptyText={search ? 'Tidak ada sesi yang cocok dengan pencarian.' : 'Belum ada sesi portal.'}
              renderRow={(row) => (
                <CardRow
                  title={row.student_name}
                  subtitle={row.class_name ?? '—'}
                  meta={formatTime(row.last_seen_at)}
                  badge={
                    <>
                      {row.is_active ? <Badge tone="success">Aktif</Badge> : <Badge>Berakhir</Badge>}
                      <span style={{ fontSize: 11.5, color: token.colorTextTertiary }}>
                        Dibuat {formatTime(row.created_at)}
                      </span>
                    </>
                  }
                  actions={
                    row.is_active ? (
                      <Popconfirm
                        title="Cabut sesi ini?"
                        description="Santri harus login ulang di portal."
                        okText="Ya, Cabut"
                        cancelText="Batal"
                        onConfirm={() => revoke.mutate(row.id)}
                      >
                        <Button size="small" danger loading={revoke.isPending}>
                          Cabut
                        </Button>
                      </Popconfirm>
                    ) : undefined
                  }
                />
              )}
            />
          ) : (
            <Table<PortalSession>
              rowKey="id"
              size="small"
              columns={sessionColumns}
              dataSource={filteredSessions}
              loading={sessions.isLoading}
              pagination={{ pageSize: 10, hideOnSinglePage: true }}
              scroll={{ x: 940 }}
              locale={{ emptyText: search ? 'Tidak ada sesi yang cocok dengan pencarian.' : 'Belum ada sesi portal.' }}
            />
          )}
        </Panel>

        {/* Dua panel bawah berdampingan 5:7 seperti referensi — bertumpuk penuh
            membuat halaman memanjang dan keduanya sama-sama lebar kosong. */}
        <Row gutter={[12, 12]} align="top">
          <Col xs={24} lg={10}>
            <Panel
              title="Percobaan Masuk Gagal"
              extra={<Badge mono>{attemptRows.length} · 7 hari</Badge>}
              flush
            >
              {attempts.isError ? (
                <div style={{ padding: 16 }}>
                  <Alert
                    type="error"
                    showIcon
                    message="Gagal memuat percobaan login"
                    description={(attempts.error as Error).message}
                    action={<Button size="small" onClick={() => void attempts.refetch()}>Coba lagi</Button>}
                  />
                </div>
              ) : isMobile ? (
                <CardList<PortalAttempt>
                  items={attemptRows}
                  getKey={(row) => `${row.code_prefix}-${row.attempted_at}`}
                  loading={attempts.isLoading}
                  pagination={{ pageSize: 10 }}
                  emptyText="Tidak ada percobaan gagal. Bagus."
                  renderRow={(row) => (
                    <CardRow
                      title={maskPrefix(row.code_prefix)}
                      meta={formatTime(row.attempted_at)}
                    />
                  )}
                />
              ) : (
                <Table<PortalAttempt>
                  rowKey={(row) => `${row.code_prefix}-${row.attempted_at}`}
                  size="small"
                  columns={attemptColumns}
                  dataSource={attemptRows}
                  loading={attempts.isLoading}
                  pagination={{ pageSize: 10, hideOnSinglePage: true }}
                  locale={{ emptyText: 'Tidak ada percobaan gagal. Bagus.' }}
                />
              )}
            </Panel>
          </Col>

          <Col xs={24} lg={14}>
            <Panel
              title="Langganan Push Notifikasi"
              extra={<Badge mono>{pushRows.length} perangkat</Badge>}
              flush
            >
              {subscriptions.isError ? (
                <div style={{ padding: 16 }}>
                  <Alert
                    type="error"
                    showIcon
                    message="Gagal memuat langganan push"
                    description={(subscriptions.error as Error).message}
                    action={<Button size="small" onClick={() => void subscriptions.refetch()}>Coba lagi</Button>}
                  />
                </div>
              ) : isMobile ? (
                <CardList<PushSubscriptionRow>
                  items={filteredPushRows}
                  getKey={(row) => row.id}
                  loading={subscriptions.isLoading}
                  pagination={{ pageSize: 10 }}
                  emptyText={
                    search
                      ? 'Tidak ada perangkat yang cocok dengan pencarian.'
                      : 'Belum ada perangkat yang mengaktifkan notifikasi.'
                  }
                  renderRow={(row) => (
                    <CardRow
                      title={row.student_name}
                      subtitle={deviceLabel(row.user_agent)}
                      meta={formatTime(row.last_used_at)}
                      actions={
                        <Popconfirm
                          title="Hapus langganan push?"
                          description="Perangkat ini berhenti menerima notifikasi portal."
                          okText="Ya, Hapus"
                          cancelText="Batal"
                          onConfirm={() => removePush.mutate(row.id)}
                        >
                          <Button type="text" size="small" danger loading={removePush.isPending}>
                            Hapus
                          </Button>
                        </Popconfirm>
                      }
                    />
                  )}
                />
              ) : (
                <Table<PushSubscriptionRow>
                  rowKey="id"
                  size="small"
                  columns={pushColumns}
                  dataSource={filteredPushRows}
                  loading={subscriptions.isLoading}
                  pagination={{ pageSize: 10, hideOnSinglePage: true }}
                  scroll={{ x: 640 }}
                  locale={{
                    emptyText: search
                      ? 'Tidak ada perangkat yang cocok dengan pencarian.'
                      : 'Belum ada perangkat yang mengaktifkan notifikasi.',
                  }}
                />
              )}
            </Panel>
          </Col>
        </Row>

        {/* Modal kirim notifikasi push manual */}
        <SendPushModal
          open={sendPushOpen}
          onClose={() => setSendPushOpen(false)}
          subscriptions={pushRows}
        />
      </Space>
    </div>
  )
}
