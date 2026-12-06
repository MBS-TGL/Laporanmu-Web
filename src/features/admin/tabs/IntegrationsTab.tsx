import { useMemo, useState } from 'react'
import {
  Alert,
  App,
  Button,
  Col,
  Empty,
  Grid,
  Input,
  Popconfirm,
  Row,
  Space,
  Spin,
  Table,
  Tooltip,
  Typography,
  theme,
  type TableColumnsType,
} from 'antd'
import {
  ApiOutlined,
  CopyOutlined,
  KeyOutlined,
  PlusOutlined,
  ReloadOutlined,
  SafetyCertificateOutlined,
  StopOutlined,
} from '@ant-design/icons'
import dayjs from 'dayjs'
import { AppModal } from '../../../shared/components/AppModal'
import { ModalFooter } from '../../../shared/components/ModalFooter'
import { useTabActions } from '../../../shared/components/ActionsSlot'
import { StatChip } from '../../../shared/components/StatChip'
import { Badge, CardList, CardRow, Panel } from '../ui'
import { useApiKeys, useApiKeyUsage, useCreateApiKey, useRevokeApiKey, useApiRequestLogs, type ApiRequestLogRow } from '../integrations'

/**
 * Contoh payload webhook. Nama field persis seperti RPC `ppdb_admission_upsert`.
 * Nilainya sengaja placeholder (`CONTOH`, `xxxx`) supaya tidak terbaca sebagai
 * data santri sungguhan. Yang penting di sini hanya bentuk field-nya.
 */
const SAMPLE_PAYLOAD = `curl -X POST "$SUPABASE_URL/functions/v1/ppdb-webhook" \\
  -H "x-api-key: lmk_xxxxxxxxxxxx..." \\
  -H "Content-Type: application/json" \\
  -d '{
    "registration_number": "PPDB-2026-0001",
    "full_name": "[NAMA PENDAFTAR]",
    "gender": "L",
    "birth_place": "[KOTA]",
    "birth_date": "2013-05-17",
    "origin_school": "[SEKOLAH ASAL]",
    "target_grade": "7",
    "parent_name": "[NAMA ORANG TUA]",
    "parent_phone": "628xxxxxxxxxx"
  }'`

/** Webhook dipanggil server eksternal (bukan user Supabase), wajib no-verify-jwt. */
const DEPLOY_COMMAND = "supabase functions deploy ppdb-webhook --no-verify-jwt"

export function IntegrationsTab({ active }: { active: boolean }) {
  const { message } = App.useApp()
  const { token } = theme.useToken()
  const screens = Grid.useBreakpoint()
  const isMobile = !screens.md
  const keysQuery = useApiKeys()
  const usageQuery = useApiKeyUsage()
  const createMutation = useCreateApiKey()
  const revokeMutation = useRevokeApiKey()

  const [nameDraft, setNameDraft] = useState('')
  const [createOpen, setCreateOpen] = useState(false)
  const [createdKey, setCreatedKey] = useState<string | null>(null)

  // Log permintaan webhook: server-paginated, 10 per halaman
  const LOG_PAGE_SIZE = 10
  const [logPage, setLogPage] = useState(1)
  const logsQuery = useApiRequestLogs(logPage, LOG_PAGE_SIZE)
  const logColumns = useMemo(
    () => [
      {
        title: 'Waktu',
        dataIndex: 'created_at',
        width: 150,
        render: (v: string) => dayjs(v).format('DD MMM YYYY HH:mm:ss'),
      },
      {
        title: 'Path',
        dataIndex: 'path',
        render: (v: string | null) => (
          <code style={{ fontSize: 12 }}>{v ?? '—'}</code>
        ),
      },
      {
        title: 'Status',
        dataIndex: 'status',
        width: 90,
        render: (v: number | null) =>
          v === null ? (
            <Badge variant="outline">?</Badge>
          ) : (
            <Badge
              tone={v < 400 ? 'success' : v < 500 ? 'warning' : 'error'}
              variant="outline"
              mono
            >
              {v}
            </Badge>
          ),
      },
      {
        title: 'IP Sumber',
        dataIndex: 'source_ip',
        width: 140,
        render: (v: string | null) => v ?? '—',
      },
    ] as TableColumnsType<ApiRequestLogRow>,
    [],
  )

  const openCreate = () => {
    setNameDraft('')
    setCreatedKey(null)
    setCreateOpen(true)
  }

  const submitCreate = () => {
    createMutation.mutate(nameDraft.trim(), {
      onSuccess: ({ rawKey }) => setCreatedKey(rawKey),
      onError: (err: Error) => message.error(err.message || 'Gagal membuat API key'),
    })
  }

  const copyKey = async () => {
    if (!createdKey) return
    await navigator.clipboard.writeText(createdKey)
    message.success('API key disalin')
  }

  const actions = useTabActions(
    active,
    <>
      <Tooltip title="Segarkan (R)">
        <Button
          icon={<ReloadOutlined spin={keysQuery.isFetching} />}
          aria-label="Segarkan data integrasi"
          onClick={() => {
            void keysQuery.refetch()
            void usageQuery.refetch()
          }}
          style={isMobile ? { width: 44, height: 44 } : undefined}
        />
      </Tooltip>
      <Button
        type="primary"
        icon={<PlusOutlined />}
        onClick={openCreate}
        style={isMobile ? { width: 44, height: 44 } : undefined}
      >
        {isMobile ? null : 'Buat Key'}
      </Button>
    </>,
  )

  const columns = [
    {
      title: 'Nama',
      dataIndex: 'name',
      render: (name: string) => (
        <Space size={8}>
          <KeyOutlined style={{ color: token.colorTextSecondary }} />
          <Typography.Text strong>{name}</Typography.Text>
        </Space>
      ),
    },
    {
      title: 'Prefix',
      dataIndex: 'key_prefix',
      render: (prefix: string) => <code style={{ fontSize: 12 }}>{prefix}…</code>,
    },
    {
      title: 'Status',
      dataIndex: 'revoked_at',
      width: 110,
      render: (revokedAt: string | null) => (
        <Badge tone={revokedAt ? 'error' : 'success'}>{revokedAt ? 'Dicabut' : 'Aktif'}</Badge>
      ),
    },
    {
      title: 'Terakhir Dipakai',
      dataIndex: 'last_used_at',
      width: 170,
      render: (v: string | null) => (v ? dayjs(v).format('DD MMM YYYY HH:mm') : 'Belum pernah'),
    },
    {
      title: 'Dibuat',
      dataIndex: 'created_at',
      width: 130,
      render: (v: string) => dayjs(v).format('DD MMM YYYY'),
    },
    {
      title: 'Aksi',
      key: 'actions',
      width: 110,
      align: 'center' as const,
      render: (_: unknown, row: { id: string; name: string; revoked_at: string | null }) =>
        row.revoked_at ? (
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            Tidak ada
          </Typography.Text>
        ) : (
          <Popconfirm
            title="Cabut key ini?"
            description="Webhook dengan key ini langsung ditolak. Key yang dicabut tidak bisa diaktifkan kembali."
            okText="Ya, Cabut"
            cancelText="Batal"
            okButtonProps={{ danger: true, loading: revokeMutation.isPending }}
            onConfirm={() =>
              revokeMutation.mutate(
                { id: row.id, name: row.name },
                {
                  onSuccess: () => message.success('API key dicabut'),
                  onError: (err: Error) => message.error(err.message || 'Gagal mencabut key'),
                },
              )
            }
          >
            <Button size="small" danger icon={<StopOutlined />}>
              Cabut
            </Button>
          </Popconfirm>
        ),
    },
  ]

  return (
    <div>
      {actions}

      {/* Tiga chip ringkas: jumlah key, yang masih aktif, dan trafik 24 jam. */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
        <StatChip
          icon={<KeyOutlined />}
          label="API Key"
          value={(keysQuery.data ?? []).length}
          color="indigo"
          loading={keysQuery.isPending}
        />
        <StatChip
          icon={<SafetyCertificateOutlined />}
          label="Key Aktif"
          value={(keysQuery.data ?? []).filter((k) => !k.revoked_at).length}
          color="emerald"
          loading={keysQuery.isPending}
        />
        <StatChip
          icon={<ApiOutlined />}
          label="Permintaan 24 Jam"
          value={usageQuery.data?.last24h ?? 0}
          color="sky"
          loading={usageQuery.isPending}
        />
      </div>

      <Panel
        title="Kunci API & Webhook PPDB"
        description={`Endpoint: /functions/v1/ppdb-webhook · Raw key hanya tampil sekali saat dibuat`}
        style={{ marginBottom: 16 }}
        flush
        extra={
          <Tooltip title="Raw key hanya bisa dilihat sekali. Simpan di tempat aman.">
            <Button type="primary" size="small" icon={<PlusOutlined />} onClick={openCreate}>
              Buat Key
            </Button>
          </Tooltip>
        }
      >
        {keysQuery.isPending ? (
          <div style={{ textAlign: 'center', padding: 24 }}>
            <Spin />
          </div>
        ) : keysQuery.isError ? (
          <div style={{ padding: 16 }}>
            <Alert
              type="error"
              showIcon
              message="Gagal memuat API key"
              description="Pastikan migration 0051_ppdb_webhook.sql sudah diterapkan di Supabase."
            />
          </div>
        ) : keysQuery.data.length === 0 ? (
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            style={{ padding: 24 }}
            description="Belum ada API key. Buat key pertama, lalu pasang di web formulir PPDB."
          />
        ) : isMobile ? (
          <CardList
            items={keysQuery.data}
            getKey={(row) => row.id}
            emptyText="Belum ada API key."
            renderRow={(row) => (
              <CardRow
                title={row.name}
                subtitle={`${row.key_prefix}…`}
                meta={row.last_used_at ? dayjs(row.last_used_at).format('DD MMM YYYY') : 'Belum dipakai'}
                badge={
                  <>
                    <Badge tone={row.revoked_at ? 'error' : 'success'}>
                      {row.revoked_at ? 'Dicabut' : 'Aktif'}
                    </Badge>
                    <span style={{ fontSize: 11.5, color: token.colorTextTertiary }}>
                      Dibuat {dayjs(row.created_at).format('DD MMM YYYY')}
                    </span>
                  </>
                }
                actions={
                  !row.revoked_at ? (
                    <Popconfirm
                      title="Cabut key ini?"
                      description="Webhook dengan key ini langsung ditolak. Key yang dicabut tidak bisa diaktifkan kembali."
                      okText="Ya, Cabut"
                      cancelText="Batal"
                      okButtonProps={{ danger: true }}
                      onConfirm={() =>
                        revokeMutation.mutate(
                          { id: row.id, name: row.name },
                          {
                            onSuccess: () => message.success('API key dicabut'),
                            onError: (err: Error) => message.error(err.message || 'Gagal mencabut key'),
                          },
                        )
                      }
                    >
                      <Button size="small" danger icon={<StopOutlined />}>
                        Cabut
                      </Button>
                    </Popconfirm>
                  ) : undefined
                }
              />
            )}
          />
        ) : (
          <Table
            rowKey="id"
            size="small"
            columns={columns}
            dataSource={keysQuery.data}
            pagination={false}
            scroll={{ x: 700 }}
          />
        )}
      </Panel>

      {/* Dua panel sejajar: log (kiri, lebih lebar karena 4 kolom) dan contoh
          payload (kanan). Bertumpuk penuh membuat halaman memanjang padahal
          keduanya dibaca bergantian. */}
      <Row gutter={[12, 12]} align="top">
        <Col xs={24} lg={14}>
          <Panel title="Log Permintaan Webhook" description="7 hari terakhir · 10 entri terbaru" flush>
            {logsQuery.isPending ? (
              <div style={{ textAlign: 'center', padding: 24 }}>
                <Spin />
              </div>
            ) : logsQuery.isError ? (
              <div style={{ padding: 16 }}>
                <Alert type="error" showIcon message="Gagal memuat log permintaan" description={String(logsQuery.error)} />
              </div>
            ) : (logsQuery.data?.data.length ?? 0) === 0 ? (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                style={{ padding: 24 }}
                description="Belum ada permintaan webhook dalam 7 hari terakhir."
              />
            ) : isMobile ? (
              <CardList<ApiRequestLogRow>
                items={logsQuery.data.data}
                getKey={(row) => row.id}
                emptyText="Belum ada permintaan webhook dalam 7 hari terakhir."
                pagination={{
                  pageSize: LOG_PAGE_SIZE,
                  page: logPage,
                  onPageChange: setLogPage,
                }}
                renderRow={(row) => (
                  <CardRow
                    title={row.path ?? '—'}
                    meta={dayjs(row.created_at).format('DD MMM HH:mm:ss')}
                    badge={
                      <>
                        {row.status === null ? (
                          <Badge variant="outline">?</Badge>
                        ) : (
                          <Badge
                            tone={row.status < 400 ? 'success' : row.status < 500 ? 'warning' : 'error'}
                            mono
                          >
                            {row.status}
                          </Badge>
                        )}
                        <span style={{ fontSize: 11.5, color: token.colorTextTertiary }}>
                          {row.source_ip ?? 'IP tidak tercatat'}
                        </span>
                      </>
                    }
                  />
                )}
              />
            ) : (
              <Table<ApiRequestLogRow>
                rowKey="id"
                size="small"
                columns={logColumns}
                dataSource={logsQuery.data.data}
                scroll={{ x: 'max-content' }}
                pagination={{
                  current: logPage,
                  pageSize: LOG_PAGE_SIZE,
                  total: logsQuery.data.total,
                  showSizeChanger: false,
                  onChange: setLogPage,
                }}
              />
            )}
          </Panel>
        </Col>

        <Col xs={24} lg={10}>
          <Panel
            title="Contoh Payload Webhook"
            description="Satu kali deploy perubahan ini agar permintaan eksternal diterima"
            extra={<Badge variant="outline">no-verify-jwt</Badge>}
          >
            <Space direction="vertical" size={10} style={{ width: '100%' }}>
              <div>
                <div style={{ fontSize: 12, fontWeight: 600, color: token.colorTextSecondary, marginBottom: 4 }}>
                  Perintah deploy
                </div>
                <pre style={codeStyle(token)}>{DEPLOY_COMMAND}</pre>
              </div>
              <div>
                <div style={{ fontSize: 12, fontWeight: 600, color: token.colorTextSecondary, marginBottom: 4 }}>
                  URL endpoint
                </div>
                <pre style={codeStyle(token)}>
                  POST {'{SUPABASE_URL}'}/functions/v1/ppdb-webhook{'\n'}Header: x-api-key: &lt;API key&gt;
                </pre>
              </div>
              <div>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    marginBottom: 4,
                  }}
                >
                  <span style={{ fontSize: 12, fontWeight: 600, color: token.colorTextSecondary }}>
                    Contoh permintaan
                  </span>
                  <Button
                    size="small"
                    type="text"
                    icon={<CopyOutlined />}
                    onClick={() => {
                      void navigator.clipboard.writeText(SAMPLE_PAYLOAD)
                      message.success('Contoh payload disalin')
                    }}
                  >
                    Salin
                  </Button>
                </div>
                <pre style={codeStyle(token)}>{SAMPLE_PAYLOAD}</pre>
              </div>
              <Alert
                type="info"
                showIcon
                message="Rate limit 30 permintaan per menit per key"
                description="Tanpa --no-verify-jwt, permintaan dari server formulir eksternal ditolak Supabase sebelum sampai ke function."
              />
            </Space>
          </Panel>
        </Col>
      </Row>

      <AppModal
        title={createdKey ? 'API Key Dibuat' : 'Buat API Key'}
        subtitle={
          createdKey
            ? 'Salin sekarang. Setelah ditutup, key tidak bisa dilihat lagi.'
            : 'Nama key membantu mengenali pemakainya, misalnya "Web PPDB Resmi".'
        }
        icon={<KeyOutlined />}
        open={createOpen}
        onCancel={() => setCreateOpen(false)}
        footer={null}
        destroyOnHidden
        size="md"
      >
        {createdKey ? (
          <Space direction="vertical" size={12} style={{ width: '100%' }}>
            <Alert
              type="warning"
              showIcon
              message="Key ini hanya tampil sekali"
              description="Simpan di tempat aman sebelum menutup dialog. Kalau hilang, buat key baru lalu cabut yang lama."
            />
            <Input.TextArea readOnly value={createdKey} autoSize style={{ fontFamily: 'monospace', fontSize: 12 }} />
            <Button type="primary" icon={<CopyOutlined />} onClick={() => void copyKey()}>
              Salin Key
            </Button>
            <ModalFooter onCancel={() => setCreateOpen(false)} okText="Tutup" onOk={() => setCreateOpen(false)} />
          </Space>
        ) : (
          <Space direction="vertical" size={12} style={{ width: '100%' }}>
            <Input
              placeholder="Nama key, misal Web PPDB Resmi"
              value={nameDraft}
              maxLength={60}
              onChange={(e) => setNameDraft(e.target.value)}
              onPressEnter={() => nameDraft.trim().length >= 2 && submitCreate()}
            />
            <ModalFooter
              onCancel={() => setCreateOpen(false)}
              okText="Buat Key"
              okDisabled={nameDraft.trim().length < 2}
              okLoading={createMutation.isPending}
              onOk={submitCreate}
            />
          </Space>
        )}
      </AppModal>
    </div>
  )
}

function codeStyle(token: { colorBgLayout: string; colorBorderSecondary: string }) {
  return {
    margin: 0,
    marginTop: 6,
    padding: 12,
    borderRadius: 10,
    background: token.colorBgLayout,
    border: `1px solid ${token.colorBorderSecondary}`,
    fontSize: 12,
    fontFamily: 'monospace',
    whiteSpace: 'pre-wrap' as const,
    wordBreak: 'break-all' as const,
  }
}
