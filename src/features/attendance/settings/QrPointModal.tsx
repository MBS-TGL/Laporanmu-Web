import { App, Button, Form, Input, InputNumber, Select, Switch } from 'antd'
import { EnvironmentOutlined, QrcodeOutlined } from '@ant-design/icons'
import { AppModal } from '../../../shared/components/AppModal'
import { QR_CATEGORY_LABEL, type QrCategory, type QrPoint, type QrPointFormValues } from './types'

interface QrPointModalProps {
  open: boolean
  point: QrPoint | null
  saving: boolean
  onClose: () => void
  onSubmit: (values: QrPointFormValues) => void
}

interface FormValue {
  name: string
  category: QrCategory
  latitude: number | null
  longitude: number | null
  radius_m: number
  min_return_minutes: number
  is_active: boolean
}

/** Tambah/edit titik lokasi QR. Koordinat bisa diisi manual atau dari lokasi perangkat. */
export function QrPointModal({ open, point, saving, onClose, onSubmit }: QrPointModalProps) {
  const { message } = App.useApp()
  const [form] = Form.useForm<FormValue>()

  if (!open) return null

  const useCurrentLocation = () => {
    if (!navigator.geolocation) {
      message.error('Perangkat ini tidak mendukung lokasi')
      return
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        form.setFieldsValue({
          latitude: Number(pos.coords.latitude.toFixed(7)),
          longitude: Number(pos.coords.longitude.toFixed(7)),
        })
        message.success('Koordinat diambil dari lokasi saat ini')
      },
      (err) => message.error(err.message || 'Gagal mengambil lokasi'),
      { enableHighAccuracy: true, timeout: 10_000 },
    )
  }

  return (
    <AppModal
      open
      title={point ? 'Edit Titik QR' : 'Tambah Titik QR'}
      subtitle="Token QR dinamis diverifikasi bersama radius lokasi oleh server."
      icon={<QrcodeOutlined />}
      onCancel={onClose}
      onOk={() => form.submit()}
      okText="Simpan"
      confirmLoading={saving}
      width={520}
      destroyOnHidden
    >
      <Form<FormValue>
        form={form}
        layout="vertical"
        initialValues={{
          name: point?.name ?? '',
          category: point?.category ?? 'other',
          latitude: point?.latitude ?? null,
          longitude: point?.longitude ?? null,
          radius_m: point?.radius_m ?? 50,
          min_return_minutes: point?.min_return_minutes ?? 15,
          is_active: point?.is_active ?? true,
        }}
        onFinish={(values) =>
          // Nilai lama dipertahankan untuk kolom WA yang belum punya pengirim
          // server-side, agar menyunting titik tidak mengosongkannya.
          onSubmit({
            ...values,
            wa_guardian: point?.wa_guardian ?? false,
            wa_parent: point?.wa_parent ?? false,
          })
        }
      >
        <Form.Item name="name" label="Nama Lokasi" rules={[{ required: true, message: 'Nama wajib diisi' }]}>
          <Input placeholder="Contoh: Asrama Bambu Kuning" maxLength={120} />
        </Form.Item>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <Form.Item name="category" label="Kategori">
            <Select
              options={Object.entries(QR_CATEGORY_LABEL).map(([value, label]) => ({ value, label }))}
            />
          </Form.Item>
          <Form.Item name="radius_m" label="Radius (meter)">
            <InputNumber min={5} max={5000} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="latitude" label="Latitude">
            <InputNumber style={{ width: '100%' }} step={0.0000001} placeholder="-8.1627664" />
          </Form.Item>
          <Form.Item name="longitude" label="Longitude">
            <InputNumber style={{ width: '100%' }} step={0.0000001} placeholder="113.4487792" />
          </Form.Item>
        </div>

        {/* Scan kedua di titik yang sama otomatis tercatat pulang. Jeda mencegah
            scan ganda (santri menempelkan kartu dua kali) dihitung dua arah. */}
        <Form.Item
          name="min_return_minutes"
          label="Jeda antar scan (menit)"
          extra="Scan pertama tercatat masuk, scan berikutnya pulang. 0 = tanpa jeda."
        >
          <InputNumber min={0} max={1440} style={{ width: '100%' }} />
        </Form.Item>

        <Button icon={<EnvironmentOutlined />} onClick={useCurrentLocation} style={{ marginBottom: 12 }}>
          Gunakan lokasi saat ini
        </Button>

        <Form.Item name="is_active" label="Aktif" valuePropName="checked">
          <Switch size="small" />
        </Form.Item>
      </Form>
    </AppModal>
  )
}
