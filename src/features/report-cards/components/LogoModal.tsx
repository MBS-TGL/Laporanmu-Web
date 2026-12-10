import { useState } from 'react'
import { App, Button, Empty, Image, Space, Typography } from 'antd'
import { PictureOutlined, UploadOutlined } from '@ant-design/icons'
import { AppModal } from '../../../shared/components/AppModal'
import { UploadDropzone } from '../../../shared/components/UploadDropzone'
import { LOGO_PRESETS, type LogoConfig, type LogoSlot } from '../print/logo'
import { uploadReportLogo } from './logoUpload'

const { Text } = Typography

interface LogoModalProps {
  open: boolean
  onClose: () => void
  slot: LogoSlot
  value: LogoConfig
  onSave: (next: LogoConfig) => void
  /**
   * Sembunyikan mode "Preset lokal".
   *
   * `LOGO_PRESETS` berisi logo SEKOLAH (MBS/SMP/SMA). Saat modal ini dipakai
   * untuk logo LEMBAGA (Dikdasmen/Tut Wuri) di kop kartu, menampilkan preset
   * itu justru membuat logo lembaga terisi logo sekolah — kiri dan kanan
   * menjadi sama. Untuk slot itu hanya unggah/URL dan sembunyikan yang masuk akal.
   */
  hidePresets?: boolean
}

export function LogoModal({ open, onClose, slot, value, onSave, hidePresets = false }: LogoModalProps) {
  const { message } = App.useApp()
  const [mode, setMode] = useState<LogoConfig['mode']>(value.mode === 'local' && hidePresets ? 'url' : value.mode)
  const [preset, setPreset] = useState(value.mode === 'local' ? (value.value ?? '') : '')
  const [currentUrl, setCurrentUrl] = useState(
    value.mode === 'url' ? (value.value ?? '') : '',
  )
  const [file, setFile] = useState<File | null>(null)
  const [uploading, setUploading] = useState(false)

  const activeSrc = mode === 'hidden'
    ? ''
    : mode === 'url'
      ? currentUrl
      : (preset || (slot === 'unit' ? '/logos/logo-smp.png' : '/logos/logo-mbs.png'))

  const availableModes: LogoConfig['mode'][] = hidePresets ? ['url', 'hidden'] : ['local', 'url', 'hidden']

  const handleUpload = async () => {
    if (!file) return
    setUploading(true)
    try {
      const url = await uploadReportLogo(slot, file)
      setCurrentUrl(url)
      setMode('url')
      setFile(null)
      message.success('Logo berhasil diunggah')
    } catch (err) {
      message.error(err instanceof Error ? err.message : 'Gagal mengunggah logo')
    } finally {
      setUploading(false)
    }
  }

  const handleSave = () => {
    if (mode === 'url' && !currentUrl) {
      message.warning('Unggah atau isi URL logo terlebih dahulu')
      return
    }
    onSave({
      mode,
      value: mode === 'hidden' ? undefined : mode === 'local' ? preset : currentUrl,
    })
    onClose()
  }

  return (
    <AppModal
      open={open}
      onCancel={onClose}
      onOk={handleSave}
      confirmLoading={uploading}
      title={`Logo ${slot === 'unit' ? 'Unit (kiri)' : 'Pondok (kanan)'}`}
      subtitle="Pilih preset lokal, unggah gambar, atau sembunyikan logo"
      icon={<PictureOutlined />}
      size="md"
    >
      <Space direction="vertical" size={16} style={{ width: '100%' }}>
        <div>
          <Text type="secondary" style={{ fontSize: 12 }}>Mode</Text>
          <div style={{ marginTop: 6 }}>
            <Button.Group>
              {availableModes.map((item) => (
                <Button
                  key={item}
                  type={mode === item ? 'primary' : 'default'}
                  onClick={() => setMode(item)}
                >
                  {item === 'local' ? 'Preset lokal' : item === 'url' ? 'Upload / URL' : 'Sembunyikan'}
                </Button>
              ))}
            </Button.Group>
          </div>
        </div>

        {mode === 'local' && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
            {LOGO_PRESETS.map((item) => (
              <button
                key={item.src}
                type="button"
                onClick={() => setPreset(item.src)}
                style={{
                  padding: 8,
                  border: `2px solid ${preset === item.src ? '#4f46e5' : '#e2e8f0'}`,
                  borderRadius: 10,
                  background: preset === item.src ? '#eef2ff' : '#fff',
                  cursor: 'pointer',
                  textAlign: 'center',
                }}
              >
                <img src={item.src} alt={item.label} style={{ width: 48, height: 48, objectFit: 'contain' }} />
                <Text style={{ display: 'block', fontSize: 11, marginTop: 4 }}>{item.label}</Text>
              </button>
            ))}
          </div>
        )}

        {mode === 'url' && (
          <Space direction="vertical" size={8} style={{ width: '100%' }}>
            <UploadDropzone
              accept="image/png,image/jpeg,image/webp"
              beforeUpload={(uploaded) => {
                setFile(uploaded)
                return false
              }}
              title="Pilih file logo"
              hint="PNG, JPG, atau WebP. Akan dikompresi otomatis."
            />
            {file && (
              <Button
                type="primary"
                icon={<UploadOutlined />}
                loading={uploading}
                onClick={() => void handleUpload()}
              >
                Unggah & pakai
              </Button>
            )}
            <Text type="secondary" style={{ fontSize: 11 }}>
              Atau tempel URL gambar publik:
            </Text>
            <input
              value={currentUrl}
              onChange={(event) => setCurrentUrl(event.target.value)}
              placeholder="https://..."
              aria-label="URL logo"
              style={{ width: '100%', padding: '7px 9px', border: '1px solid #d9d9d9', borderRadius: 8 }}
            />
          </Space>
        )}

        {mode === 'hidden' && (
          <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Logo tidak akan dicetak" />
        )}

        {activeSrc && mode !== 'hidden' && (
          <div style={{ textAlign: 'center', background: '#f8fafc', borderRadius: 10, padding: 12 }}>
            <Text type="secondary" style={{ fontSize: 11 }}>Pratinjau</Text>
            <div style={{ marginTop: 8 }}>
              <Image
                src={activeSrc}
                alt="Pratinjau logo"
                style={{ maxWidth: 120, maxHeight: 120, objectFit: 'contain' }}
              />
            </div>
          </div>
        )}
      </Space>
    </AppModal>
  )
}
