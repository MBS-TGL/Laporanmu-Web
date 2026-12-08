import { useMemo, useState } from 'react'
import {
  App,
  Button,
  Card,
  Empty,
  Grid,
  Input,
  Popconfirm,
  Space,
  Table,
  Tag,
  theme,
  type TableColumnsType,
} from 'antd'
import { DeleteOutlined, EditOutlined, PlusOutlined, QrcodeOutlined, ScanOutlined, SearchOutlined } from '@ant-design/icons'
import { StatChip } from '../../../shared/components/StatChip'
import { useTabActions } from '../../../shared/components/ActionsSlot'
import { usePermissions } from '../../../shared/hooks/useProfile'
import { useUrlFilter } from '../../../shared/hooks/useUrlFilter'
import { filterByName } from './filterByName'
import { useCreateQrPoint, useDeleteQrPoint, useQrPoints, useUpdateQrPoint } from './hooks'
import { QR_CATEGORY_LABEL, type QrPoint, type QrPointFormValues } from './types'
import { QrPointModal } from './QrPointModal'
import { QrScanModal } from './QrScanModal'
import { QrDisplayModal } from './QrDisplayModal'
import { issueQrToken } from './api'

/** Daftar titik lokasi QR presensi + terbitkan token QR dinamis. */
export function QrPointsTab({ active }: { active: boolean }) {
  const { message } = App.useApp()
  const { token } = theme.useToken()
  const screens = Grid.useBreakpoint()
  const { canWrite, canDelete } = usePermissions()

  const pointsQuery = useQrPoints()
  const createMutation = useCreateQrPoint()
  const updateMutation = useUpdateQrPoint()
  const deleteMutation = useDeleteQrPoint()

  const [search, setSearch] = useUrlFilter('qrSearch')
  const [open, setOpen] = useState(false)
  const [scanOpen, setScanOpen] = useState(false)
  const [editing, setEditing] = useState<QrPoint | null>(null)
  const [tokens, setTokens] = useState<Record<string, { token: string; expiresAt: string }>>({})
  const [qrPoint, setQrPoint] = useState<QrPoint | null>(null)

  const rows = useMemo(
    () => filterByName(pointsQuery.data ?? [], search, (p) => `${p.name} ${QR_CATEGORY_LABEL[p.category]}`),
    [pointsQuery.data, search],
  )

  const openCreate = () => {
    setEditing(null)
    setOpen(true)
  }

  const submit = (values: QrPointFormValues) => {
    const onError = (err: Error) => message.error(err.message || 'Gagal menyimpan titik QR')
    if (editing) {
      updateMutation.mutate(
        { id: editing.id, values },
        { onSuccess: () => { message.success('Titik QR diperbarui'); setOpen(false) }, onError },
      )
    } else {
      createMutation.mutate(values, {
        onSuccess: () => { message.success('Titik QR ditambahkan'); setOpen(false) },
        onError,
      })
    }
  }

  const generateToken = async (point: QrPoint) => {
    try {
      const result = await issueQrToken(point.id)
      setTokens((prev) => ({
        ...prev,
        [point.id]: { token: result.token, expiresAt: result.expires_at },
      }))
      // Tampilkan QR layar penuh agar bisa langsung dipindai kamera.
      setQrPoint(point)
    } catch (err) {
      message.error(err instanceof Error ? err.message : 'Gagal menerbitkan token')
    }
  }

  const columns: TableColumnsType<QrPoint> = [
    {
      title: 'Nama Lokasi',
      dataIndex: 'name',
      key: 'name',
      render: (v: string) => <span style={{ fontWeight: 600 }}>{v}</span>,
    },
    {
      title: 'Kategori',
      dataIndex: 'category',
      key: 'category',
      width: 120,
      render: (v: QrPoint['category']) => <Tag>{QR_CATEGORY_LABEL[v]}</Tag>,
    },
    {
      title: 'Radius (m)',
      dataIndex: 'radius_m',
      key: 'radius',
      width: 100,
      align: 'center',
      responsive: ['md'],
    },
    {
      title: 'Jeda Scan',
      dataIndex: 'min_return_minutes',
      key: 'min',
      width: 110,
      align: 'center',
      responsive: ['md'],
      render: (v: number) => (v > 0 ? `${v} mnt` : '—'),
    },
    {
      title: 'Status',
      dataIndex: 'is_active',
      key: 'active',
      width: 100,
      align: 'center',
      render: (v: boolean) => (v ? <Tag color="success">Aktif</Tag> : <Tag>Nonaktif</Tag>),
    },
    {
      title: 'QR',
      key: 'qr',
      width: 200,
      render: (_, r) => (
        <Space size={6} align="center">
          <Button size="small" icon={<QrcodeOutlined />} onClick={() => void generateToken(r)}>
            Tampilkan QR
          </Button>
          {tokens[r.id] && (
            <Tag color="processing" style={{ marginInlineEnd: 0 }}>
              {new Date(tokens[r.id].expiresAt).toLocaleTimeString('id-ID', {
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
              })}
            </Tag>
          )}
        </Space>
      ),
    },
    {
      title: 'Aksi',
      key: 'actions',
      width: 100,
      align: 'right',
      render: (_, r) => (
        <Space size={2}>
          {canWrite && (
            <Button
              type="text"
              size="small"
              icon={<EditOutlined />}
              onClick={() => { setEditing(r); setOpen(true) }}
            />
          )}
          {canDelete && (
            <Popconfirm
              title="Hapus titik QR ini?"
              okText="Hapus"
              cancelText="Batal"
              onConfirm={() =>
                deleteMutation.mutate(r.id, {
                  onSuccess: () => message.success('Titik QR dihapus'),
                  onError: (err: Error) => message.error(err.message || 'Gagal menghapus'),
                })
              }
            >
              <Button type="text" size="small" danger icon={<DeleteOutlined />} />
            </Popconfirm>
          )}
        </Space>
      ),
    },
  ]

  // `active` wajib: semua panel sub-tab tetap ter-mount (`hidden`), jadi tanpa
  // gerbang ini tombol tiap sub-tab menumpuk di host aksi yang sama.
  const tabActions = useTabActions(
    active,
    <Space wrap>
      <Button icon={<ScanOutlined />} onClick={() => setScanOpen(true)}>
        Scan Presensi
      </Button>
      {canWrite && (
        <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
          Tambah Titik
        </Button>
      )}
    </Space>,
  )

  return (
    <div style={{ display: 'grid', gap: 14 }}>
      {tabActions}

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        <StatChip
          icon={<QrcodeOutlined />}
          label="Total Titik"
          value={rows.length}
          color="indigo"
          loading={pointsQuery.isPending}
        />
      </div>

      <Card style={{ borderColor: token.colorBorderSecondary }}>
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 12,
            alignItems: 'center',
            paddingBottom: 14,
            marginBottom: 14,
            borderBottom: `1px dashed ${token.colorBorderSecondary}`,
          }}
        >
          <Input
            allowClear
            prefix={<SearchOutlined style={{ color: token.colorTextTertiary }} />}
            placeholder="Cari lokasi…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ flex: '1 1 220px', minWidth: 180 }}
          />
        </div>

        {pointsQuery.isError ? (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 10,
              padding: '32px 0',
              borderRadius: 10,
              background: token.colorErrorBg,
            }}
          >
            <span style={{ color: token.colorErrorText, fontSize: 13 }}>
              Gagal memuat titik QR. Periksa koneksi lalu coba lagi.
            </span>
            <Button onClick={() => void pointsQuery.refetch()}>Coba lagi</Button>
          </div>
        ) : screens.md === false ? (
          <div style={{ display: 'grid', gap: 10 }}>
            {rows.map((r) => (
              <Card key={r.id} size="small" style={{ borderColor: token.colorBorderSecondary }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                  <div style={{ fontWeight: 600 }}>{r.name}</div>
                  <Tag>{QR_CATEGORY_LABEL[r.category]}</Tag>
                </div>
                <div style={{ fontSize: 12.5, color: token.colorTextSecondary, marginTop: 6 }}>
                  Radius {r.radius_m} m · Jeda scan {r.min_return_minutes > 0 ? `${r.min_return_minutes} mnt` : 'nonaktif'}
                </div>
                <Space size={8} style={{ marginTop: 10 }} wrap>
                  <Button size="small" icon={<QrcodeOutlined />} onClick={() => void generateToken(r)}>
                    Tampilkan QR
                  </Button>
                  <Button size="small" icon={<ScanOutlined />} onClick={() => setScanOpen(true)}>
                    Scan Presensi
                  </Button>
                  {canWrite && (
                    <Button size="small" icon={<EditOutlined />} onClick={() => { setEditing(r); setOpen(true) }}>
                      Edit
                    </Button>
                  )}
                </Space>
              </Card>
            ))}
            {rows.length === 0 && !pointsQuery.isPending && (
              <Empty
                description="Belum ada titik QR presensi"
                image={Empty.PRESENTED_IMAGE_SIMPLE}
              >
                {canWrite && (
                  <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
                    Tambah Titik Pertama
                  </Button>
                )}
              </Empty>
            )}
          </div>
        ) : (
          <Table<QrPoint>
            rowKey="id"
            size="middle"
            columns={columns}
            dataSource={rows}
            loading={pointsQuery.isPending}
            pagination={false}
            scroll={{ x: 'max-content' }}
            locale={{
              emptyText: (
                <Empty
                  image={Empty.PRESENTED_IMAGE_SIMPLE}
                  description={
                    search
                      ? 'Tidak ada titik QR yang cocok dengan pencarian'
                      : 'Belum ada titik QR presensi'
                  }
                >
                  {!search && canWrite && (
                    <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
                      Tambah Titik Pertama
                    </Button>
                  )}
                </Empty>
              ),
            }}
          />
        )}
      </Card>

      {open && (
        <QrPointModal
          open
          point={editing}
          saving={createMutation.isPending || updateMutation.isPending}
          onClose={() => setOpen(false)}
          onSubmit={submit}
        />
      )}

      {scanOpen && <QrScanModal open onClose={() => setScanOpen(false)} />}
      {qrPoint && <QrDisplayModal point={qrPoint} onClose={() => setQrPoint(null)} />}
    </div>
  )
}
