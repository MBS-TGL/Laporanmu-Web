import { useMemo, useRef, useState } from 'react'
import {
  Alert,
  App,
  Button,
  Col,
  Grid,
  Input,
  Popconfirm,
  Row,
  Space,
  Switch,
  Table,
  Tooltip,
  Typography,
  theme,
  type InputRef,
  type TableColumnsType,
} from 'antd'
import {
  CheckCircleOutlined,
  DatabaseOutlined,
  QuestionCircleOutlined,
  ReloadOutlined,
  SearchOutlined,
  TableOutlined,
  ToolOutlined,
  WarningOutlined,
} from '@ant-design/icons'
import dayjs from 'dayjs'
import { ShortcutsModal } from '../../../shared/components/ShortcutsModal'
import { StatChip } from '../../../shared/components/StatChip'
import { Badge, Panel } from '../ui'
import { useTabActions } from '../../../shared/components/ActionsSlot'
import { useDebounce } from '../../../shared/hooks/useDebounce'
import { useShortcuts, type ShortcutItem } from '../../../shared/hooks/useShortcuts'
import { useDetachRefs, useIntegrityIssues, useTableStats } from '../hooks'
import { criticalCount, groupIntegrityIssues, integrityScore, type IntegrityGroup } from '../integrityGroups'
import type { TableStat } from '../types'

const PAGE_SIZE = 6

export function DatabaseTab({ active }: { active: boolean }) {
  const { message } = App.useApp()
  const { token } = theme.useToken()
  const screens = Grid.useBreakpoint()
  const isMobile = !screens.md
  const searchRef = useRef<InputRef>(null)
  const [search, setSearch] = useState('')
  const debouncedSearch = useDebounce(search, 300)
  const [autoRefresh, setAutoRefresh] = useState(false)

  // Auto-refresh via refetchInterval react-query (bukan setInterval manual —
  // bebas stale-closure dan berhenti otomatis saat tab tidak aktif)
  const statsQuery = useTableStats({ refetchInterval: autoRefresh ? 60_000 : false })
  const integrityQuery = useIntegrityIssues({ refetchInterval: autoRefresh ? 60_000 : false })

  const repairMutation = useDetachRefs()

  const handleRepair = () => {
    repairMutation.mutate(undefined, {
      onSuccess: (result) =>
        message.success(
          `Perbaikan selesai. ${result.classRefs} relasi kelas dan ${result.dormRefs} relasi asrama dilepas`,
        ),
      onError: (err: Error) => message.error(err.message || 'Gagal menjalankan perbaikan'),
    })
  }

  const handleRefresh = () => {
    void statsQuery.refetch()
    void integrityQuery.refetch()
  }

  const tableStats = useMemo(() => statsQuery.data ?? [], [statsQuery.data])
  const filteredTables = useMemo(() => {
    const term = debouncedSearch.trim().toLowerCase()
    if (!term) return tableStats
    return tableStats.filter((t) => t.label.toLowerCase().includes(term) || t.key.includes(term))
  }, [tableStats, debouncedSearch])

  const issues = useMemo(() => integrityQuery.data ?? [], [integrityQuery.data])
  // Dua pemeriksaan relasi (kelas & asrama) digabung menjadi satu baris karena
  // satu tombol Perbaiki menangani keduanya. Skor dihitung dari grup, supaya
  // satu masalah tidak terhitung dua kali.
  const groups = useMemo(() => groupIntegrityIssues(issues), [issues])
  const passed = groups.filter((g) => g.count === 0).length
  const score = integrityScore(groups)
  const findingCount = useMemo(() => groups.reduce((sum, g) => sum + g.count, 0), [groups])
  const critical = criticalCount(groups)
  const totalRows = useMemo(() => tableStats.reduce((sum, t) => sum + t.total, 0), [tableStats])

  const columns = useMemo<TableColumnsType<TableStat>>(
    () => [
      {
        title: 'Tabel',
        dataIndex: 'label',
        key: 'label',
        render: (_, t) => (
          <div style={{ minWidth: 0 }}>
            <div style={{ fontWeight: 600, color: token.colorText }}>{t.label}</div>
            <code
              style={{
                fontSize: 11.5,
                color: token.colorTextSecondary,
                fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
              }}
            >
              {t.key}
            </code>
          </div>
        ),
      },
      {
        title: 'Total Baris',
        dataIndex: 'total',
        key: 'total',
        width: 130,
        align: 'right',
        sorter: (a, b) => a.total - b.total,
        render: (v: number) => (
          <span style={{ fontVariantNumeric: 'tabular-nums', fontWeight: 600 }}>{v.toLocaleString('id-ID')}</span>
        ),
      },
      {
        title: 'Aktif',
        key: 'active',
        width: 130,
        align: 'right',
        render: (_, t) =>
          t.active === null ? (
            <Badge variant="outline">Permanen</Badge>
          ) : (
            <span style={{ fontVariantNumeric: 'tabular-nums' }}>{t.active.toLocaleString('id-ID')}</span>
          ),
      },
      {
        title: 'Baris Terbaru',
        dataIndex: 'latestCreatedAt',
        key: 'latestCreatedAt',
        width: 170,
        align: 'right',
        sorter: (a, b) => String(a.latestCreatedAt ?? '').localeCompare(String(b.latestCreatedAt ?? '')),
        render: (v: string | null) => (
          <span style={{ fontVariantNumeric: 'tabular-nums', color: token.colorTextSecondary }}>
            {v ? dayjs(v).format('DD MMM YYYY HH:mm') : '—'}
          </span>
        ),
      },
    ],
    [token],
  )

  const shortcutItems = useMemo<ShortcutItem[]>(
    () => [
      {
        keys: ['R'],
        label: 'Segarkan hitungan & cek',
        group: 'Aksi',
        icon: <ReloadOutlined />,
        run: handleRefresh,
      },
      {
        keys: ['Ctrl', 'K'],
        label: 'Fokus ke pencarian tabel',
        group: 'Navigasi',
        icon: <SearchOutlined />,
        run: () => searchRef.current?.focus(),
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  )
  const shortcuts = useShortcuts({ items: shortcutItems })

  // Aksi tab diportal ke kanan judul shell — hasil dirender di JSX
  const actions = useTabActions(
    active,
    <>
      <Tooltip title="Shortcut keyboard (?)">
        <Button
          aria-label="Bantuan shortcut keyboard"
          icon={<QuestionCircleOutlined />}
          onClick={shortcuts.open}
          style={isMobile ? { width: 44, height: 44 } : undefined}
        />
      </Tooltip>
      <Tooltip title="Muat ulang (R)">
        <Button
          icon={<ReloadOutlined spin={statsQuery.isFetching || integrityQuery.isFetching} />}
          aria-label="Muat ulang hitungan & cek"
          onClick={handleRefresh}
          style={isMobile ? { width: 44, height: 44 } : undefined}
        />
      </Tooltip>
    </>,
  )

  const renderIssue = (group: IntegrityGroup) => {
    const ok = group.count === 0
    return (
      <div
        key={group.id}
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          gap: 12,
          padding: '10px 12px',
          borderRadius: 10,
          marginBottom: 8,
          border: `1px solid ${
            ok ? token.colorBorderSecondary : group.fixable ? token.colorWarningBorder : token.colorErrorBorder
          }`,
          background: ok ? 'transparent' : group.fixable ? token.colorWarningBg : token.colorErrorBg,
        }}
      >
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            {ok ? (
              <CheckCircleOutlined style={{ color: token.colorSuccess }} />
            ) : (
              <WarningOutlined style={{ color: group.fixable ? token.colorWarning : token.colorError }} />
            )}
            <b style={{ fontSize: 13 }}>{group.label}</b>
            <Badge tone={ok ? 'success' : group.fixable ? 'warning' : 'error'} mono={!ok}>
              {ok ? 'Aman' : `${group.count} temuan`}
            </Badge>
          </div>
          <div style={{ fontSize: 12.5, color: token.colorTextSecondary, marginTop: 4, paddingLeft: 22 }}>
            {group.detail}
          </div>
        </div>
        {group.fixable && !ok && (
          <Popconfirm
            title="Jalankan perbaikan?"
            description="Relasi santri ke kelas/asrama terarsip akan dilepas. Tindakan ini tercatat di audit log."
            okText="Perbaiki"
            cancelText="Batal"
            onConfirm={handleRepair}
          >
            {/* Aksi perbaikan adalah satu-satunya hal yang bisa dilakukan di
                panel ini, jadi ia aksi utama: primary, bukan abu-abu. */}
            <Button
              size="small"
              type="primary"
              icon={<ToolOutlined />}
              loading={repairMutation.isPending}
              style={{ flexShrink: 0 }}
            >
              Perbaiki
            </Button>
          </Popconfirm>
        )}
      </div>
    )
  }

  // Daftar kartu dipakai di ponsel: tabel 4 kolom di 390px hanya menghasilkan
  // gulir horizontal di dalam panel. Nama + key di kiri, angka di kanan.
  const mobileList = (
    <div>
      {filteredTables.map((t) => (
        <div
          key={t.key}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            padding: '10px 14px',
            borderTop: `1px solid ${token.colorBorderSecondary}`,
          }}
        >
          <div style={{ minWidth: 0 }}>
            <div style={{ fontWeight: 600, fontSize: 13, color: token.colorText }}>{t.label}</div>
            <code
              style={{
                fontSize: 11.5,
                color: token.colorTextSecondary,
                fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
              }}
            >
              {t.key}
              {t.active === null ? ' · permanen' : ''}
            </code>
          </div>
          <span
            style={{
              fontVariantNumeric: 'tabular-nums',
              fontWeight: 600,
              fontSize: 13,
              flexShrink: 0,
            }}
          >
            {t.total.toLocaleString('id-ID')}
          </span>
        </div>
      ))}
    </div>
  )

  return (
    <div>
      {actions}

      {/* Empat chip sesuai mockup. "Cek Lolos" memakai pecahan (2/4) karena itu
          yang langsung terbaca; persennya pindah ke badge panel integritas. */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
        <StatChip
          icon={<DatabaseOutlined />}
          label="Total Baris"
          value={totalRows.toLocaleString('id-ID')}
          color="indigo"
          loading={statsQuery.isPending}
        />
        <StatChip
          icon={<TableOutlined />}
          label="Tabel Terpantau"
          value={tableStats.length}
          color="sky"
          loading={statsQuery.isPending}
        />
        <StatChip
          icon={<CheckCircleOutlined />}
          label="Cek Lolos"
          value={`${passed}/${groups.length}`}
          color={passed === groups.length ? 'emerald' : 'rose'}
          loading={integrityQuery.isPending}
        />
        <StatChip
          icon={<WarningOutlined />}
          label="Temuan"
          value={findingCount.toLocaleString('id-ID')}
          color="amber"
          loading={integrityQuery.isPending}
        />
      </div>

      {(statsQuery.isError || integrityQuery.isError) && (
        <Alert
          type="error"
          showIcon
          style={{ marginBottom: 16 }}
          message="Gagal memuat data database"
          description={
            statsQuery.isError
              ? 'Hitungan tabel tidak bisa diambil dari server.'
              : 'Cek integritas tidak bisa dijalankan dari server.'
          }
          action={
            <Button size="small" icon={<ReloadOutlined />} onClick={handleRefresh}>
              Coba lagi
            </Button>
          }
        />
      )}

      <Row gutter={[12, 12]}>
        <Col xs={24} lg={13}>
          <Panel
            title="Hitungan Tabel"
            flush
            extra={
              <Space size={10} wrap>
                <Input
                  ref={searchRef}
                  placeholder="Cari tabel…"
                  prefix={<SearchOutlined style={{ color: token.colorTextTertiary }} />}
                  allowClear
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  aria-label="Cari nama tabel"
                  style={{ width: isMobile ? '100%' : 200 }}
                />
                <Tooltip title="Muat ulang tiap 60 detik">
                  <Space size={6} style={{ flexShrink: 0 }}>
                    <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                      Auto-refresh
                    </Typography.Text>
                    <Switch
                      size="small"
                      checked={autoRefresh}
                      onChange={setAutoRefresh}
                      aria-label="Muat ulang otomatis tiap 60 detik"
                    />
                  </Space>
                </Tooltip>
              </Space>
            }
          >
            {isMobile ? (
              filteredTables.length === 0 ? (
                <Typography.Text type="secondary" style={{ padding: 16, display: 'block' }}>
                  Tidak ada tabel yang cocok dengan pencarian
                </Typography.Text>
              ) : (
                mobileList
              )
            ) : (
              <Table<TableStat>
                rowKey="key"
                size="small"
                columns={columns}
                dataSource={filteredTables}
                loading={statsQuery.isPending}
                scroll={{ x: 'max-content' }}
                pagination={{
                  pageSize: PAGE_SIZE,
                  showSizeChanger: false,
                  showTotal: (total, range) =>
                    `Menampilkan ${range[0]}–${range[1]} dari ${total} tabel`,
                  hideOnSinglePage: false,
                }}
                locale={{
                  emptyText: (
                    <Typography.Text type="secondary" style={{ fontSize: 12.5 }}>
                      Tidak ada tabel yang cocok dengan pencarian
                    </Typography.Text>
                  ),
                }}
              />
            )}
          </Panel>
        </Col>

        <Col xs={24} lg={11}>
          <Panel
            title="Cek Integritas Data"
            description="Dijalankan di sisi aplikasi terhadap data hidup"
            flush
            extra={
              <Badge tone={critical > 0 ? 'error' : findingCount > 0 ? 'warning' : 'success'} mono>
                {score}% · {critical} Kritis
              </Badge>
            }
          >
            {integrityQuery.isPending ? (
              <Typography.Text type="secondary" style={{ padding: 16, display: 'block' }}>
                Memeriksa…
              </Typography.Text>
            ) : (
              <div style={{ padding: 12 }}>{groups.map(renderIssue)}</div>
            )}
          </Panel>
        </Col>
      </Row>

      <ShortcutsModal open={shortcuts.isOpen} onClose={shortcuts.close} sections={shortcuts.sections} />
    </div>
  )
}
