import { useRef } from 'react'
import { App, Typography, theme } from 'antd'
import { PrinterOutlined, QrcodeOutlined } from '@ant-design/icons'
import { QRCodeCanvas } from 'qrcode.react'
import { AppModal } from '../../../shared/components/AppModal'
import { ModalFooter } from '../../../shared/components/ModalFooter'
import { formatDisplayName } from '../../../shared/utils/displayName'
import { DORM_ROLE_LABEL, GENDER_LABEL } from '../meta'
import type { Dorm, Placement } from '../types'

interface RoomCardModalProps {
  open: boolean
  dorm: Dorm | null
  occupied: number
  residents: Placement[]
  onClose: () => void
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

/** Kartu kamar ber-QR untuk ditempel di pintu kamar; QR membuka detail kamar di aplikasi. */
export function RoomCardModal({ open, dorm, occupied, residents, onClose }: RoomCardModalProps) {
  const { message } = App.useApp()
  const { token } = theme.useToken()
  const cardRef = useRef<HTMLDivElement>(null)

  if (!dorm) return null

  const url = `${window.location.origin}/dorms?room=${dorm.id}`
  const dormName = formatDisplayName(dorm.name)
  const musyrifName = dorm.musyrif?.name ? formatDisplayName(dorm.musyrif.name) : '-'
  const ketua = residents
    .filter((s) => s.dorm_role === 'ketua')
    .map((s) => formatDisplayName(s.name))
  const mudabbir = residents
    .filter((s) => s.dorm_role === 'mudabbir')
    .map((s) => formatDisplayName(s.name))
  const location = [dorm.building, dorm.floor ? `Lantai ${dorm.floor}` : null]
    .filter(Boolean)
    .join(' · ')

  const handlePrint = () => {
    const canvas = cardRef.current?.querySelector('canvas')
    const qrData = canvas?.toDataURL('image/png')
    if (!qrData) {
      message.error('QR belum siap, coba lagi')
      return
    }
    const win = window.open('', '_blank', 'width=720,height=640')
    if (!win) {
      message.error('Izinkan pop-up untuk mencetak kartu kamar')
      return
    }
    const pengurus = [
      ketua.length > 0 ? `${DORM_ROLE_LABEL.ketua}: ${ketua.join(', ')}` : null,
      mudabbir.length > 0 ? `${DORM_ROLE_LABEL.mudabbir}: ${mudabbir.join(', ')}` : null,
    ]
      .filter(Boolean)
      .join('<br/>')

    win.document.write(`<!doctype html>
<html lang="id"><head><meta charset="utf-8"><title>Kartu Kamar ${escapeHtml(dormName)}</title>
<style>
  @page { size: A6; margin: 8mm; }
  body { font-family: -apple-system, 'Segoe UI', Roboto, sans-serif; color: #0f172a; margin: 0; padding: 16px; }
  .card { border: 2px solid #0f172a; border-radius: 10px; padding: 16px; display: flex; gap: 16px; align-items: center; }
  .info { flex: 1; min-width: 0; }
  .label { font-size: 10px; letter-spacing: .08em; text-transform: uppercase; color: #64748b; }
  .name { font-size: 24px; font-weight: 800; margin: 2px 0 6px; }
  .meta { font-size: 11.5px; line-height: 1.55; color: #334155; }
  .qr { text-align: center; }
  .qr img { width: 120px; height: 120px; display: block; }
  .qr-caption { font-size: 9px; color: #64748b; margin-top: 4px; max-width: 120px; }
</style></head><body>
  <div class="card">
    <div class="info">
      <div class="label">Kartu Kamar Asrama</div>
      <div class="name">${escapeHtml(dormName)}</div>
      <div class="meta">
        ${location ? `${escapeHtml(location)}<br/>` : ''}
        ${dorm.gender ? `${escapeHtml(GENDER_LABEL[dorm.gender] ?? dorm.gender)} · ` : ''}Okupansi ${occupied}/${dorm.capacity}<br/>
        Musyrif: ${escapeHtml(musyrifName)}
        ${pengurus ? `<br/>${pengurus}` : ''}
      </div>
    </div>
    <div class="qr">
      <img src="${qrData}" alt="" />
      <div class="qr-caption">Pindai untuk membuka detail kamar</div>
    </div>
  </div>
</body></html>`)
    win.document.close()
    win.focus()
    win.setTimeout(() => win.print(), 200)
  }

  return (
    <AppModal
      open={open}
      onCancel={onClose}
      size="md"
      icon={<QrcodeOutlined />}
      title="Kartu Kamar"
      subtitle="Kartu ber-QR untuk ditempel di pintu kamar"
      footer={
        <ModalFooter
          onCancel={onClose}
          cancelText="Tutup"
          onOk={handlePrint}
          okText="Cetak Kartu"
          okIcon={<PrinterOutlined />}
        />
      }
      destroyOnHidden
    >
      <div
        ref={cardRef}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 16,
          padding: 16,
          border: `2px solid ${token.colorText}`,
          borderRadius: 10,
          background: token.colorBgContainer,
        }}
      >
        <div style={{ flex: 1, minWidth: 0 }}>
          <div
            style={{
              fontSize: 10,
              letterSpacing: '0.08em',
              textTransform: 'uppercase',
              color: token.colorTextTertiary,
            }}
          >
            Kartu Kamar Asrama
          </div>
          <div style={{ fontSize: 22, fontWeight: 800, lineHeight: 1.2, marginTop: 2 }}>{dormName}</div>
          <Typography.Text type="secondary" style={{ fontSize: 12.5, display: 'block', marginTop: 6 }}>
            {location && <>{location}<br /></>}
            {dorm.gender ? `${GENDER_LABEL[dorm.gender] ?? dorm.gender} · ` : ''}
            Okupansi {occupied}/{dorm.capacity}
            <br />
            Musyrif: {musyrifName}
            {ketua.length > 0 && (
              <>
                <br />
                {DORM_ROLE_LABEL.ketua}: {ketua.join(', ')}
              </>
            )}
            {mudabbir.length > 0 && (
              <>
                <br />
                {DORM_ROLE_LABEL.mudabbir}: {mudabbir.join(', ')}
              </>
            )}
          </Typography.Text>
        </div>
        <div style={{ textAlign: 'center', flexShrink: 0 }}>
          <QRCodeCanvas value={url} size={112} level="M" marginSize={1} />
          <div style={{ fontSize: 10, color: token.colorTextTertiary, marginTop: 4, maxWidth: 112 }}>
            Pindai untuk membuka detail kamar
          </div>
        </div>
      </div>
    </AppModal>
  )
}
