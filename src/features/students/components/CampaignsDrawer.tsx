import { Button, Drawer, Empty, Grid, Popconfirm, Tag, Tooltip, Typography, theme } from 'antd'
import { DeleteOutlined, MailOutlined, PlusOutlined } from '@ant-design/icons'
import type { TracerCampaign } from '../tracerTypes'
import { useDeleteTracerCampaign, useTracerCampaigns } from '../tracerHooks'

interface CampaignsDrawerProps {
  open: boolean
  onClose: () => void
  onCreate: () => void
  canDelete: boolean
}

const fmtDate = (value: string | null) =>
  value
    ? new Date(value).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })
    : null

/**
 * Daftar kampanye angket dalam drawer, bukan tabel kedua di badan tab.
 * Drawer dipakai karena kampanye adalah konfigurasi sesekali, bukan isi
 * utama yang perlu selalu terlihat bersama daftar alumni.
 */
export function CampaignsDrawer({ open, onClose, onCreate, canDelete }: CampaignsDrawerProps) {
  const { token } = theme.useToken()
  const screens = Grid.useBreakpoint()
  const campaignsQuery = useTracerCampaigns()
  const remove = useDeleteTracerCampaign()

  const campaigns = campaignsQuery.data ?? []
  const isMobile = screens.md === false

  const body = (
    <div style={{ display: 'grid', gap: 10 }}>
      {campaignsQuery.isError ? (
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description="Gagal memuat kampanye. Periksa koneksi atau hak akses"
        />
      ) : campaigns.length === 0 && !campaignsQuery.isPending ? (
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description={
            <div>
              <div>Belum ada kampanye angket</div>
              <div style={{ fontSize: 12.5, color: token.colorTextTertiary, marginTop: 4 }}>
                Buat kampanye untuk mendapat tautan yang dibagikan ke alumni
              </div>
            </div>
          }
        >
          <Button type="primary" icon={<PlusOutlined />} onClick={onCreate}>
            Kampanye Baru
          </Button>
        </Empty>
      ) : (
        campaigns.map((c: TracerCampaign) => (
          <div
            key={c.id}
            style={{
              padding: 12,
              border: `1px solid ${token.colorBorderSecondary}`,
              borderRadius: 10,
              background: token.colorBgContainer,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
              <div style={{ minWidth: 0, flex: 1 }}>
                <Typography.Text strong style={{ fontSize: 14, display: 'block' }}>
                  {c.title}
                </Typography.Text>
                <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                  Angkatan {c.graduation_year}
                  {c.level ? ` · ${c.level}` : ' · Semua jenjang'}
                  {c.questions.length > 0 ? ` · ${c.questions.length} pertanyaan` : ''}
                </Typography.Text>
              </div>
              {canDelete && (
                <Popconfirm
                  title="Hapus kampanye ini?"
                  description="Tautan angket berhenti bekerja. Hasil yang sudah masuk tetap tersimpan."
                  okText="Hapus"
                  cancelText="Batal"
                  okButtonProps={{ danger: true }}
                  onConfirm={() => remove.mutate(c.id)}
                >
                  <Tooltip title="Hapus kampanye">
                    <Button
                      type="text"
                      danger
                      aria-label={`Hapus kampanye ${c.title}`}
                      icon={<DeleteOutlined />}
                      loading={remove.isPending && remove.variables === c.id}
                      style={{ minWidth: 44, height: 44 }}
                    />
                  </Tooltip>
                </Popconfirm>
              )}
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', marginTop: 8 }}>
              {c.is_published ? <Tag color="green">Aktif</Tag> : <Tag>Ditutup</Tag>}
              {fmtDate(c.token_expires_at) && (
                <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                  berlaku sampai {fmtDate(c.token_expires_at)}
                </Typography.Text>
              )}
            </div>
          </div>
        ))
      )}
    </div>
  )

  return (
    <Drawer
      open={open}
      onClose={onClose}
      placement={isMobile ? 'bottom' : 'right'}
      width={isMobile ? undefined : 420}
      height={isMobile ? '70dvh' : undefined}
      title={
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={{ display: 'grid', placeItems: 'center', width: 32, height: 32, borderRadius: 9, background: token.colorPrimaryBg, color: token.colorPrimary }}>
            <MailOutlined aria-hidden="true" />
          </span>
          <div>
            <div style={{ fontWeight: 600, lineHeight: 1.3 }}>Kampanye angket</div>
            <Typography.Text type="secondary" style={{ fontSize: 12.5, fontWeight: 400 }}>
              Tautan tracer per angkatan dan jenjang
            </Typography.Text>
          </div>
        </div>
      }
      styles={{
        header: { borderBottom: `1px solid ${token.colorBorderSecondary}`, paddingBottom: 12 },
        body: { paddingTop: 12 },
      }}
      extra={
        <Tooltip title="Buat kampanye baru">
          <Button type="primary" icon={<PlusOutlined />} onClick={onCreate}>
            {isMobile ? null : 'Baru'}
          </Button>
        </Tooltip>
      }
    >
      {body}
    </Drawer>
  )
}
