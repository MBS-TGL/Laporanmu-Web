import { useEffect, useState } from 'react'
import { Form, Input, InputNumber, Select, Typography } from 'antd'
import { ApartmentOutlined } from '@ant-design/icons'
import { AppModal } from '../../../shared/components/AppModal'
import { formatDisplayName } from '../../../shared/utils/displayName'
import type { Dorm, DormFormValues, DormRole } from '../types'
import { useDormResidents, useMusyrifBrief } from '../hooks'
import { GENDER_OPTIONS, STATUS_OPTIONS } from '../meta'

interface DormFormProps {
  open: boolean
  dorm: Dorm | null
  submitting: boolean
  onCancel: () => void
  /** `leaderChanges` berisi perubahan peran pengurus kamar (ketua/mudabbir). */
  onSubmit: (values: DormFormValues, leaderChanges?: { id: string; role: DormRole | null }[]) => void
}

export function DormForm({ open, dorm, submitting, onCancel, onSubmit }: DormFormProps) {
  const [form] = Form.useForm<DormFormValues>()
  const musyrifQuery = useMusyrifBrief()
  const residentsQuery = useDormResidents(dorm?.id ?? null)
  const residents = residentsQuery.data ?? []

  const [ketuaIds, setKetuaIds] = useState<string[]>([])
  const [mudabbirIds, setMudabbirIds] = useState<string[]>([])

  // Muat peran awal saat daftar penghuni datang/berubah.
  const residentsKey =
    open && dorm ? `${dorm.id}:${residents.map((r) => `${r.id}:${r.dorm_role ?? ''}`).join(',')}` : ''
  const [prevResidentsKey, setPrevResidentsKey] = useState('')
  if (residentsKey !== prevResidentsKey) {
    setPrevResidentsKey(residentsKey)
    setKetuaIds(residents.filter((r) => r.dorm_role === 'ketua').map((r) => r.id))
    setMudabbirIds(residents.filter((r) => r.dorm_role === 'mudabbir').map((r) => r.id))
  }

  useEffect(() => {
    if (!open) return
    if (dorm) {
      form.setFieldsValue({
        name: dorm.name,
        gender: dorm.gender ?? undefined,
        capacity: dorm.capacity,
        musyrif_id: dorm.musyrif_id ?? undefined,
        status: dorm.status ?? 'active',
        building: dorm.building ?? undefined,
        floor: dorm.floor ?? undefined,
      })
    } else {
      form.resetFields()
      form.setFieldsValue({ status: 'active', capacity: 1, gender: undefined })
    }
  }, [open, dorm, form])

  const residentOptions = residents.map((r) => ({
    value: r.id,
    label: r.classes?.name
      ? `${formatDisplayName(r.name)} (${r.classes.name})`
      : formatDisplayName(r.name),
  }))

  const handleFinish = (values: DormFormValues) => {
    const changes: { id: string; role: DormRole | null }[] = []
    if (dorm) {
      for (const r of residents) {
        const next: DormRole | null = ketuaIds.includes(r.id)
          ? 'ketua'
          : mudabbirIds.includes(r.id)
            ? 'mudabbir'
            : null
        if ((r.dorm_role ?? null) !== next) changes.push({ id: r.id, role: next })
      }
    }
    onSubmit(values, dorm ? changes : undefined)
  }

  return (
    <AppModal
      title={dorm ? 'Edit Kamar' : 'Tambah Kamar'}
      subtitle={dorm ? 'Perbarui kamar, musyrif, dan pengurus kamar' : 'Kamar asrama dan plotting santri'}
      icon={<ApartmentOutlined />}
      open={open}
      onCancel={onCancel}
      onOk={() => form.submit()}
      confirmLoading={submitting}
      size="md"
      destroyOnHidden
    >
      <Form<DormFormValues> form={form} layout="vertical" onFinish={handleFinish} disabled={submitting}>
        <Form.Item
          name="name"
          label="Nama Kamar / Gedung"
          rules={[{ required: true, message: 'Nama kamar wajib diisi' }]}
        >
          <Input placeholder="Contoh: Melati A1" maxLength={80} />
        </Form.Item>

        <Form.Item name="gender" label="Gender Penghuni">
          <Select placeholder="Pilih" options={GENDER_OPTIONS} allowClear />
        </Form.Item>

        <Form.Item name="building" label="Gedung (opsional)">
          <Input placeholder="Contoh: Gedung A" maxLength={60} />
        </Form.Item>

        <Form.Item name="floor" label="Lantai (opsional)">
          <Input placeholder="Contoh: 2" maxLength={30} />
        </Form.Item>

        <Form.Item
          name="capacity"
          label="Kapasitas"
          rules={[{ required: true, message: 'Kapasitas wajib diisi' }]}
        >
          <InputNumber style={{ width: '100%' }} min={1} max={100} />
        </Form.Item>

        <Form.Item name="musyrif_id" label="Musyrif Penanggung Jawab">
          <Select
            placeholder="Pilih musyrif (opsional)"
            allowClear
            loading={musyrifQuery.isPending}
            showSearch
            optionFilterProp="label"
            options={(musyrifQuery.data ?? []).map((t) => ({ value: t.id, label: formatDisplayName(t.name) }))}
          />
        </Form.Item>

        {dorm && residents.length > 0 ? (
          <>
            <Form.Item
              label="Ketua Kamar"
              extra="Bisa lebih dari satu orang; pilih dari penghuni kamar."
            >
              <Select
                mode="multiple"
                allowClear
                showSearch
                optionFilterProp="label"
                placeholder="Pilih penghuni"
                value={ketuaIds}
                options={residentOptions}
                onChange={(v: string[]) => {
                  setKetuaIds(v)
                  setMudabbirIds((prev) => prev.filter((id) => !v.includes(id)))
                }}
              />
            </Form.Item>
            <Form.Item label="Mudabbir">
              <Select
                mode="multiple"
                allowClear
                showSearch
                optionFilterProp="label"
                placeholder="Pilih penghuni"
                value={mudabbirIds}
                options={residentOptions}
                onChange={(v: string[]) => {
                  setMudabbirIds(v)
                  setKetuaIds((prev) => prev.filter((id) => !v.includes(id)))
                }}
              />
            </Form.Item>
          </>
        ) : (
          <Typography.Text type="secondary" style={{ fontSize: 12, display: 'block', marginBottom: 12 }}>
            Pengurus kamar (ketua kamar / mudabbir) diatur dari daftar penghuni setelah santri
            ditempatkan di kamar ini.
          </Typography.Text>
        )}

        <Form.Item
          name="status"
          label="Status"
          rules={[{ required: true, message: 'Status wajib dipilih' }]}
        >
          <Select options={STATUS_OPTIONS} />
        </Form.Item>
      </Form>
    </AppModal>
  )
}
