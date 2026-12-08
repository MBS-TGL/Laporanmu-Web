import { useEffect, useRef, useState } from 'react'
import { App, Input, Space, Tag, theme } from 'antd'
import { CheckCircleFilled, CloseCircleFilled, ScanOutlined } from '@ant-design/icons'
import { AppModal } from '../../../shared/components/AppModal'
import { ModalFooter } from '../../../shared/components/ModalFooter'
import { ScanCamera } from '../../../shared/scan/ScanCamera'
import { scannerBeep, scannerBeepFail } from '../../../shared/scan/useQrScanner'
import { fetchStudentByCode } from '../../students/api'
import { issueQrToken, scanAttendanceQr } from './api'

interface QrScanModalProps {
  open: boolean
  onClose: () => void
}

interface LogEntry {
  key: number
  name: string
  ok: boolean
  detail: string
}

/**
 * Token berbentuk base64 dari `point_id|exp|signature`. Ambil point id agar
 * token bisa diterbitkan ulang saat kedaluwarsa tanpa memindai ulang.
 */
function decodePointId(token: string): string | null {
  try {
    const decoded = atob(token.trim())
    const payload = decoded.split('.')[0] ?? ''
    const id = payload.split('|')[0] ?? ''
    return /^[0-9a-f-]{36}$/i.test(id) ? id : null
  } catch {
    return null
  }
}

function extractCode(raw: string): string {
  const text = raw.trim()
  if (!text) return ''
  if (text.includes('/check') || /^https?:\/\//i.test(text)) {
    try {
      return new URL(text).searchParams.get('code') ?? text
    } catch {
      return text
    }
  }
  return text
}

/**
 * Alur presensi QR dua langkah: pindai token titik (QR dinamis yang
 * ditampilkan petugas), lalu pindai kartu santri. Token, radius, dan shift
 * divalidasi di RPC `scan_attendance_qr`.
 */
export function QrScanModal({ open, onClose }: QrScanModalProps) {
  const { message } = App.useApp()
  const { token: themeToken } = theme.useToken()

  const [pointToken, setPointToken] = useState('')
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null)
  const [log, setLog] = useState<LogEntry[]>([])
  const [saving, setSaving] = useState(false)
  const logKey = useRef(0)
  const cooldown = useRef(new Map<string, number>())

  useEffect(() => {
    if (!navigator.geolocation) return
    navigator.geolocation.getCurrentPosition(
      (pos) => setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      (err) => message.warning(`Lokasi tidak terbaca: ${err.message}`),
      { enableHighAccuracy: true, timeout: 10_000 },
    )
  }, [message])

  if (!open) return null

  const pushLog = (entry: Omit<LogEntry, 'key'>) => {
    logKey.current += 1
    setLog((prev) => [{ key: logKey.current, ...entry }, ...prev].slice(0, 10))
  }

  const handleStudentCode = async (raw: string) => {
    if (!pointToken.trim()) {
      message.warning('Pindai QR titik lokasi dulu')
      return
    }
    const code = extractCode(raw).toUpperCase()
    if (!code) return

    // Kunci cooldown per kode kartu, bukan per id (id baru diketahui setelah
    // lookup). Ini juga yang mencegah kartu yang sama menembak DB dua kali.
    const now = Date.now()
    const last = cooldown.current.get(code)
    if (last && now - last < 1500) return
    cooldown.current.set(code, now)

    // Lookup server-side: daftar santri bisa >1000 baris, jadi mencocokkan di
    // klien akan melewatkan santri di luar halaman pertama.
    let student: { id: string; name: string } | null
    try {
      student = await fetchStudentByCode(code)
    } catch (err) {
      scannerBeepFail()
      pushLog({
        name: code || 'Tidak dikenal',
        ok: false,
        detail: err instanceof Error ? err.message : 'Gagal mencari santri',
      })
      return
    }
    if (!student) {
      scannerBeepFail()
      pushLog({ name: code || 'Tidak dikenal', ok: false, detail: 'Kode santri tidak ditemukan' })
      return
    }

    setSaving(true)
    try {
      // Token titik berumur pendek. Bila sudah kedaluwarsa, terbitkan ulang
      // dari titik yang sama supaya antrean santri tidak gagal di tengah.
      let activeToken = pointToken.trim()
      let result
      try {
        result = await scanAttendanceQr({
          token: activeToken,
          latitude: coords?.lat ?? null,
          longitude: coords?.lng ?? null,
          studentId: student.id,
        })
      } catch (err) {
        const msg = err instanceof Error ? err.message : ''
        const pointId = decodePointId(activeToken)
        if (/kedaluwarsa/i.test(msg) && pointId) {
          const refreshed = await issueQrToken(pointId)
          activeToken = refreshed.token
          setPointToken(activeToken)
          result = await scanAttendanceQr({
            token: activeToken,
            latitude: coords?.lat ?? null,
            longitude: coords?.lng ?? null,
            studentId: student.id,
          })
        } else {
          throw err
        }
      }
      scannerBeep()
      const attNote =
        result.attendance === 'marked'
          ? 'tercatat H'
          : result.attendance === 'kept'
            ? 'absensi sudah diisi guru'
            : 'santri tanpa kelas'
      const statusNote = result.status === 'late' ? 'Telat' : result.status === 'early_leave' ? 'Pulang awal' : 'Hadir'
      pushLog({
        name: student.name,
        ok: true,
        detail: `${result.direction === 'out' ? 'Pulang' : 'Masuk'} · ${statusNote}, ${attNote}`,
      })
    } catch (err) {
      scannerBeepFail()
      pushLog({
        name: student.name,
        ok: false,
        detail: err instanceof Error ? err.message : 'Gagal mencatat presensi',
      })
    } finally {
      setSaving(false)
    }
  }

  return (
    <AppModal
      title="Scan Presensi QR"
      subtitle="Pindai QR titik lokasi, lalu kartu santri"
      icon={<ScanOutlined />}
      open
      onCancel={onClose}
      width={560}
      footer={<ModalFooter onCancel={onClose} cancelText="Tutup" />}
      destroyOnHidden
    >
      <Space direction="vertical" size={12} style={{ width: '100%' }}>
        <div>
          <div style={{ fontWeight: 600, marginBottom: 6 }}>1. Token titik lokasi</div>
          <Input
            placeholder="Pindai QR titik atau tempel token di sini"
            value={pointToken}
            onChange={(e) => setPointToken(e.target.value)}
            allowClear
          />
          <div style={{ fontSize: 12, color: themeToken.colorTextTertiary, marginTop: 4 }}>
            {coords ? `Lokasi perangkat: ${coords.lat.toFixed(6)}, ${coords.lng.toFixed(6)}` : 'Menunggu lokasi perangkat…'}
          </div>
        </div>

        {!pointToken && (
          <ScanCamera active onCode={(raw) => setPointToken(raw.trim())} />
        )}

        <div>
          <div style={{ fontWeight: 600, marginBottom: 6 }}>2. Kartu santri</div>
          {pointToken ? (
            <ScanCamera active={!saving} onCode={(raw) => void handleStudentCode(raw)} />
          ) : (
            <div style={{ fontSize: 12.5, color: themeToken.colorTextTertiary }}>
              Scan kartu aktif setelah token titik terisi.
            </div>
          )}
        </div>

        <div
          style={{
            border: `1px solid ${themeToken.colorBorderSecondary}`,
            borderRadius: 10,
            padding: 10,
            background: themeToken.colorFillQuaternary,
          }}
        >
          <div style={{ fontWeight: 600, fontSize: 13, marginBottom: 8 }}>Hasil scan sesi ini</div>
          {log.length === 0 ? (
            <div style={{ fontSize: 12.5, color: themeToken.colorTextTertiary }}>Belum ada kartu discan.</div>
          ) : (
            <div style={{ display: 'grid', gap: 6 }}>
              {log.map((e) => (
                <div key={e.key} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
                  {e.ok ? (
                    <CheckCircleFilled style={{ color: themeToken.colorSuccess }} />
                  ) : (
                    <CloseCircleFilled style={{ color: themeToken.colorError }} />
                  )}
                  <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {e.name}
                  </span>
                  <Tag color={e.ok ? 'success' : 'error'} style={{ marginInlineEnd: 0 }}>
                    {e.detail}
                  </Tag>
                </div>
              ))}
            </div>
          )}
        </div>
      </Space>
    </AppModal>
  )
}
