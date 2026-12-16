import { useMemo, useState } from 'react'
import { App, Select, Typography, theme } from 'antd'
import { SwapOutlined } from '@ant-design/icons'
import { AppModal } from '../../../shared/components/AppModal'
import { formatDisplayName } from '../../../shared/utils/displayName'
import { usePlacementOptions, useSwapDorm } from '../hooks'

interface SwapModalProps {
  open: boolean
  onClose: () => void
}

/** Tukar kamar dua santri sekaligus (trigger riwayat mencatat dua perpindahan). */
export function SwapModal({ open, onClose }: SwapModalProps) {
  const { message } = App.useApp()
  const { token } = theme.useToken()
  const optionsQuery = usePlacementOptions()
  const swapMutation = useSwapDorm()
  const [a, setA] = useState<string | undefined>()
  const [b, setB] = useState<string | undefined>()

  const students = useMemo(() => optionsQuery.data ?? [], [optionsQuery.data])
  const options = useMemo(
    () =>
      students.map((s) => ({
        value: s.id,
        label: `${formatDisplayName(s.name)} · ${s.dorms?.name ? formatDisplayName(s.dorms.name) : 'Belum ditempatkan'}`,
      })),
    [students],
  )
  const studentA = students.find((s) => s.id === a)
  const studentB = students.find((s) => s.id === b)
  const sameRoom = Boolean(studentA && studentB && (studentA.dorm_id ?? null) === (studentB.dorm_id ?? null))
  const canSubmit = Boolean(studentA && studentB && a !== b && !sameRoom)

  const handleClose = () => {
    setA(undefined)
    setB(undefined)
    onClose()
  }

  const handleOk = () => {
    if (!a || !b) return
    swapMutation.mutate(
      { a, b },
      {
        onSuccess: () => {
          message.success('Kamar kedua santri ditukar')
          handleClose()
        },
        onError: (err: Error) => message.error(err.message || 'Gagal menukar kamar'),
      },
    )
  }

  return (
    <AppModal
      open={open}
      onCancel={handleClose}
      onOk={handleOk}
      size="md"
      icon={<SwapOutlined />}
      title="Tukar Kamar"
      subtitle="Pilih dua santri untuk bertukar kamar"
      okText="Tukar Kamar"
      okButtonProps={{ disabled: !canSubmit }}
      confirmLoading={swapMutation.isPending}
      destroyOnHidden
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div>
          <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 4 }}>Santri A</div>
          <Select
            style={{ width: '100%' }}
            placeholder="Cari nama santri"
            showSearch
            allowClear
            optionFilterProp="label"
            loading={optionsQuery.isPending}
            options={options.filter((o) => o.value !== b)}
            value={a}
            onChange={(v) => setA(v)}
          />
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            Kamar sekarang: {studentA?.dorms?.name ? formatDisplayName(studentA.dorms.name) : 'Belum ditempatkan'}
          </Typography.Text>
        </div>
        <div>
          <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 4 }}>Santri B</div>
          <Select
            style={{ width: '100%' }}
            placeholder="Cari nama santri"
            showSearch
            allowClear
            optionFilterProp="label"
            loading={optionsQuery.isPending}
            options={options.filter((o) => o.value !== a)}
            value={b}
            onChange={(v) => setB(v)}
          />
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            Kamar sekarang: {studentB?.dorms?.name ? formatDisplayName(studentB.dorms.name) : 'Belum ditempatkan'}
          </Typography.Text>
        </div>
        {sameRoom && (
          <Typography.Text type="warning" style={{ fontSize: 12 }}>
            Kedua santri sudah berada di kamar yang sama.
          </Typography.Text>
        )}
        {canSubmit && (
          <div
            style={{
              padding: '8px 12px',
              borderRadius: 10,
              background: token.colorFillQuaternary,
              fontSize: 12.5,
            }}
          >
            {formatDisplayName(studentA?.name)} akan pindah ke{' '}
            {studentB?.dorms?.name ? formatDisplayName(studentB.dorms.name) : 'tanpa kamar'}, dan{' '}
            {formatDisplayName(studentB?.name)} ke{' '}
            {studentA?.dorms?.name ? formatDisplayName(studentA.dorms.name) : 'tanpa kamar'}.
          </div>
        )}
      </div>
    </AppModal>
  )
}
