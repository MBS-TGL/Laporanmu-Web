import { useMemo } from 'react'
import { Button, Empty, Skeleton, Tooltip, Typography, theme } from 'antd'
import {
  EditOutlined,
  InfoCircleOutlined,
  PlusOutlined,
  ReloadOutlined,
  SafetyCertificateOutlined,
} from '@ant-design/icons'
import { POSITION_GROUP_META, POSITION_GROUP_ORDER } from '../types'
import type { PositionAssignment, StaffPosition } from '../types'

/**
 * Panel lokal: bingkai 1px tanpa bayangan, header berlatar tipis.
 * Tidak memakai `admin/ui/Panel` karena kelas `panel-header--tint` hanya
 * didefinisikan di dalam AdminTokens (halaman admin), sehingga header akan
 * kehilangan latar di luar area admin.
 */
function GroupPanel({
  title,
  extra,
  children,
}: {
  title: string
  extra?: React.ReactNode
  children: React.ReactNode
}) {
  const { token } = theme.useToken()
  return (
    <section
      style={{
        border: `1px solid ${token.colorBorderSecondary}`,
        borderRadius: 12,
        background: token.colorBgContainer,
        overflow: 'hidden',
      }}
    >
      <header
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          padding: '8px 14px',
          background: token.colorFillQuaternary,
          borderBottom: `1px solid ${token.colorBorderSecondary}`,
        }}
      >
        <h2
          style={{
            margin: 0,
            fontSize: 11.5,
            fontWeight: 700,
            letterSpacing: '0.06em',
            textTransform: 'uppercase',
            color: token.colorTextSecondary,
          }}
        >
          {title}
        </h2>
        {extra}
      </header>
      {children}
    </section>
  )
}

interface StructureTabProps {
  positions: StaffPosition[]
  assignments: PositionAssignment[]
  academicYearName?: string
  loading: boolean
  error: unknown
  canWrite: boolean
  onRetry: () => void
  onAssign: (position: StaffPosition) => void
  onEdit: (assignment: PositionAssignment) => void
  onAddPosition: () => void
  onEditPosition: (position: StaffPosition) => void
}

/**
 * Direktori jabatan sebagai daftar baris, bukan grid kartu.
 *
 * Alasan: hampir semua jabatan hanya berisi satu nama (atau kosong), sehingga
 * kartu memakan tinggi penuh untuk satu baris teks dan menyisakan ruang mati.
 * Daftar baris menampilkan seluruh jabatan dalam satu layar, dan kolom pemegang
 * sejajar sehingga status "belum ditetapkan" mudah dipindai.
 */
export function StructureTab({
  positions,
  assignments,
  academicYearName,
  loading,
  error,
  canWrite,
  onRetry,
  onAssign,
  onEdit,
  onAddPosition,
  onEditPosition,
}: StructureTabProps) {
  const { token } = theme.useToken()

  const byPosition = useMemo(() => {
    const map = new Map<string, PositionAssignment[]>()
    for (const row of assignments) {
      const list = map.get(row.position_id) ?? []
      list.push(row)
      map.set(row.position_id, list)
    }
    return map
  }, [assignments])

  const grouped = useMemo(
    () =>
      POSITION_GROUP_ORDER.map((group) => ({
        group,
        meta: POSITION_GROUP_META[group],
        items: positions
          .filter((p) => p.group_key === group)
          .sort((a, b) => a.sort_order - b.sort_order || a.label.localeCompare(b.label, 'id')),
      })).filter((section) => section.items.length > 0),
    [positions],
  )

  if (error) {
    return (
      <GroupPanel title="Struktur organisasi gagal dimuat">
        <div style={{ padding: 14 }}>
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description={(error as Error)?.message ?? 'Periksa koneksi lalu coba lagi.'}
          >
            <Button icon={<ReloadOutlined />} onClick={onRetry}>
              Coba lagi
            </Button>
          </Empty>
        </div>
      </GroupPanel>
    )
  }

  if (loading) {
    return (
      <GroupPanel title="Struktur organisasi">
        <div style={{ padding: 14 }}>
          <Skeleton active paragraph={{ rows: 8 }} />
        </div>
      </GroupPanel>
    )
  }

  if (grouped.length === 0) {
    return (
      <GroupPanel title="Struktur organisasi">
        <div style={{ padding: 14 }}>
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description="Belum ada jabatan pada lembaga ini."
          >
            {canWrite && (
              <Button type="primary" icon={<PlusOutlined />} onClick={onAddPosition}>
                Tambah Jabatan
              </Button>
            )}
          </Empty>
        </div>
      </GroupPanel>
    )
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {!academicYearName && (
        <div
          style={{
            borderRadius: 10,
            border: `1px solid ${token.colorWarningBorder}`,
            background: token.colorWarningBg,
            padding: '8px 12px',
            fontSize: 12.5,
          }}
        >
          Tahun ajaran aktif belum ditetapkan, sehingga daftar pemegang jabatan kosong. Tetapkan
          tahun ajaran di halaman Tahun Akademik.
        </div>
      )}

      {grouped.map((section) => (
        <GroupPanel
          key={section.group}
          title={section.meta.label}
          extra={
            canWrite ? (
              <Tooltip title="Tambah jabatan baru">
                <Button
                  type="text"
                  size="small"
                  icon={<PlusOutlined />}
                  aria-label="Tambah jabatan baru"
                  onClick={onAddPosition}
                />
              </Tooltip>
            ) : null
          }
        >
          {section.items.map((position) => {
            const holders = byPosition.get(position.id) ?? []
            const primary = holders.find((h) => h.is_primary)
            const others = holders.filter((h) => !h.is_primary)

            return (
              <div
                key={position.id}
                className="org-row"
                style={{
                  display: 'grid',
                  padding: '9px 14px',
                  borderBottom: `1px solid ${token.colorBorderSecondary}`,
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                    <span style={{ fontSize: 13.5, fontWeight: 600, lineHeight: 1.35 }}>
                      {position.label}
                    </span>
                    {position.is_signing && (
                      <Tooltip title="Berwenang menandatangani dokumen resmi">
                        <SafetyCertificateOutlined
                          aria-label="Berwenang menandatangani"
                          style={{ color: token.colorPrimary, fontSize: 11.5 }}
                        />
                      </Tooltip>
                    )}
                    {canWrite && (
                      <Tooltip title="Ubah jabatan">
                        <Button
                          type="text"
                          size="small"
                          icon={<EditOutlined />}
                          aria-label={`Ubah jabatan ${position.label}`}
                          onClick={() => onEditPosition(position)}
                          style={{ opacity: 0.5, flexShrink: 0 }}
                        />
                      </Tooltip>
                    )}
                  </div>
                  {position.description && (
                    <Typography.Text
                      type="secondary"
                      title={position.description}
                      style={{ fontSize: 11.5, lineHeight: 1.4, display: 'block' }}
                      ellipsis
                    >
                      {position.description}
                    </Typography.Text>
                  )}
                </div>

                <div style={{ minWidth: 0 }}>
                  {primary ? (
                    <>
                      {canWrite ? (
                        <Typography.Link
                          onClick={() => onEdit(primary)}
                          style={{ fontSize: 13.5, fontWeight: 600 }}
                        >
                          {primary.teachers?.name ?? 'Nama tidak terbaca'}
                        </Typography.Link>
                      ) : (
                        <span style={{ fontSize: 13.5, fontWeight: 600 }}>
                          {primary.teachers?.name ?? 'Nama tidak terbaca'}
                        </span>
                      )}
                      {(primary.decree_no || primary.started_at) && (
                        <Typography.Text type="secondary" style={{ fontSize: 11.5, marginLeft: 8 }}>
                          {primary.decree_no ? `SK ${primary.decree_no}` : ''}
                          {primary.decree_no && primary.started_at ? ' · ' : ''}
                          {primary.started_at ? `sejak ${formatDate(primary.started_at)}` : ''}
                        </Typography.Text>
                      )}
                      {others.length > 0 && (
                        <Typography.Text
                          type="secondary"
                          style={{ fontSize: 11.5, display: 'block' }}
                          ellipsis
                        >
                          Pendamping: {others.map((h) => h.teachers?.name ?? '-').join(', ')}
                        </Typography.Text>
                      )}
                    </>
                  ) : others.length > 0 ? (
                    <>
                      <Typography.Text style={{ fontSize: 13, fontWeight: 600 }}>
                        {others[0].teachers?.name ?? '-'}
                      </Typography.Text>
                      <Typography.Text
                        type="secondary"
                        style={{ fontSize: 11.5, display: 'block' }}
                        ellipsis
                      >
                        Belum ada pemegang utama
                        {others.length > 1
                          ? ` · Pendamping: ${others.slice(1).map((h) => h.teachers?.name ?? '-').join(', ')}`
                          : ''}
                      </Typography.Text>
                    </>
                  ) : (
                    <Typography.Text type="secondary" style={{ fontSize: 12.5 }}>
                      Belum ditetapkan
                    </Typography.Text>
                  )}
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                  {canWrite &&
                    (primary || others.length > 0 ? (
                      <Tooltip title="Tambah pemegang lain untuk jabatan ini">
                        <Button
                          size="small"
                          type="text"
                          icon={<PlusOutlined />}
                          onClick={() => onAssign(position)}
                        >
                          Pemegang
                        </Button>
                      </Tooltip>
                    ) : (
                      <Button size="small" onClick={() => onAssign(position)}>
                        Tetapkan
                      </Button>
                    ))}
                </div>
              </div>
            )
          })}
        </GroupPanel>
      ))}

      <Typography.Text type="secondary" style={{ fontSize: 11.5, lineHeight: 1.5 }}>
        <InfoCircleOutlined aria-hidden="true" /> Nama pemegang utama bertanda{' '}
        <SafetyCertificateOutlined aria-label="berwenang menandatangani" /> dipakai sebagai
        penanda tangan rapor dan surat resmi
        {academicYearName ? ` TA ${academicYearName}` : ''}.
      </Typography.Text>
    </div>
  )
}

function formatDate(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })
}
