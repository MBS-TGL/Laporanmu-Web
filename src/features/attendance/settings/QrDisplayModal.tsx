import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { App, Button, Space, Tag, theme } from 'antd'
import { QrcodeOutlined, ReloadOutlined } from '@ant-design/icons'
import { QRCodeCanvas } from 'qrcode.react'
import { AppModal } from '../../../shared/components/AppModal'
import { issueQrToken } from './api'
import type { QrPoint } from './types'

interface QrDisplayModalProps {
  point: QrPoint
  onClose: () => void
}

const SANITIZE = /[\\/:*?"<>|]/g

/**
 * Menampilkan token QR titik presensi sebagai gambar yang bisa dipindai.
 *
 * Token berumur pendek (default 30 detik). Modal memakai react-query dengan
 * `refetchInterval` = TTL - 5 detik agar token selalu segar; kalau tidak,
 * petugas memindai QR mati dan hanya melihat error. `refetchInterval` dipilih
 * daripada `useEffect` + interval karena sinkronisasi ke sistem luar memang
 * urusan query, bukan state render.
 */
export function QrDisplayModal({ point, onClose }: QrDisplayModalProps) {
  const { message } = App.useApp()
  const { token: t } = theme.useToken()
  const [ttl, setTtl] = useState(30)

  const tokenQuery = useQuery({
    queryKey: ['qr-token', point.id],
    queryFn: async () => {
      const result = await issueQrToken(point.id)
      setTtl(result.ttl)
      return result
    },
    refetchInterval: Math.max(5000, (ttl - 5) * 1000),
    refetchIntervalInBackground: true,
    staleTime: 0,
    gcTime: 0,
    retry: 1,
  })

  const token = tokenQuery.data?.token ?? null
  // Jam kedaluwarsa faktual lebih jujur daripada hitung mundur yang hanya
  // berubah saat query di-refetch.
  const expiresAt = tokenQuery.data
    ? new Date(tokenQuery.data.expires_at).toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
    : null

  const download = () => {
    const canvas = document.getElementById('qr-point-canvas') as HTMLCanvasElement | null
    if (!canvas) {
      message.warning('QR belum siap diunduh')
      return
    }
    const link = document.createElement('a')
    link.download = `qr-${point.name.replace(SANITIZE, '-')}.png`
    link.href = canvas.toDataURL('image/png')
    link.click()
  }

  return (
    <AppModal
      open
      title={`QR Presensi · ${point.name}`}
      subtitle="Tampilkan di layar perangkat petugas, lalu pindai dari perangkat santri."
      icon={<QrcodeOutlined />}
      onCancel={onClose}
      width={440}
      destroyOnHidden
      footer={
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
          <Button
            icon={<ReloadOutlined />}
            onClick={() => void tokenQuery.refetch()}
            loading={tokenQuery.isFetching}
          >
            Perbarui
          </Button>
          <Space>
            <Button onClick={download} disabled={!token}>
              Unduh PNG
            </Button>
            <Button type="primary" onClick={onClose}>
              Tutup
            </Button>
          </Space>
        </div>
      }
    >
      <div style={{ display: 'grid', placeItems: 'center', gap: 12, padding: '8px 0' }}>
        {tokenQuery.isError ? (
          <div style={{ width: 240, height: 240, display: 'grid', placeItems: 'center', textAlign: 'center' }}>
            <div>
              <div style={{ color: t.colorError, marginBottom: 8 }}>Gagal menerbitkan token.</div>
              {/* Pesan asli server — tanpa ini penyebabnya tak bisa didiagnosis. */}
              {tokenQuery.error instanceof Error && (
                <div style={{ fontSize: 12, color: t.colorTextSecondary, marginBottom: 8 }}>
                  {tokenQuery.error.message}
                </div>
              )}
              <Button size="small" onClick={() => void tokenQuery.refetch()}>
                Coba lagi
              </Button>
            </div>
          </div>
        ) : token ? (
          <div
            style={{
              padding: 16,
              background: '#fff',
              border: `1px solid ${t.colorBorderSecondary}`,
              borderRadius: 12,
            }}
          >
            <QRCodeCanvas id="qr-point-canvas" value={token} size={240} level="M" />
          </div>
        ) : (
          <div style={{ width: 240, height: 240, display: 'grid', placeItems: 'center', color: t.colorTextTertiary }}>
            Menerbitkan token…
          </div>
        )}

        {token && expiresAt && (
          <Tag color={tokenQuery.isFetching ? 'processing' : 'success'} style={{ marginInlineEnd: 0 }}>
            {tokenQuery.isFetching ? 'Memperbarui token…' : `Berlaku sampai ${expiresAt}`}
          </Tag>
        )}

        <div style={{ fontSize: 12, color: t.colorTextTertiary, textAlign: 'center', maxWidth: 320 }}>
          Token diperbarui otomatis sebelum kedaluwarsa. Jangan menutup modal ini selama presensi berlangsung.
        </div>
      </div>
    </AppModal>
  )
}
