import { useState } from 'react'
import { App, Select, Typography, theme } from 'antd'
import { TeamOutlined } from '@ant-design/icons'
import { AppModal } from '../../../shared/components/AppModal'
import { ModalNotice } from '../../../shared/components/ModalNotice'
import { formatDisplayName } from '../../../shared/utils/displayName'
import { useSetDormRoles } from '../hooks'
import { DORM_ROLE_LABEL, DORM_ROLE_OPTIONS } from '../meta'
import type { Dorm, DormRole, Placement } from '../types'

interface LeadersModalProps {
  open: boolean
  dorm: Dorm | null
  residents: Placement[]
  onClose: () => void
}

const ROLE_OPTIONS = [{ value: '', label: 'Bukan pengurus' }, ...DORM_ROLE_OPTIONS]

/**
 * Atur ketua kamar / mudabbir dari daftar penghuni. Peran disimpan di baris
 * santri (`students.dorm_role`, migrasi 0163) dan boleh lebih dari satu orang.
 */
export function LeadersModal({ open, dorm, residents, onClose }: LeadersModalProps) {
  const { message } = App.useApp()
  const { token } = theme.useToken()
  const mutation = useSetDormRoles()
  const [roles, setRoles] = useState<Record<string, DormRole | null>>({})

  // Muat ulang nilai setiap kali modal dibuka atau daftar penghuni berubah.
  const key = open && dorm ? `${dorm.id}:${residents.map((r) => `${r.id}:${r.dorm_role ?? ''}`).join(',')}` : ''
  const [prevKey, setPrevKey] = useState('')
  if (key !== prevKey) {
    setPrevKey(key)
    if (open) {
      setRoles(Object.fromEntries(residents.map((r) => [r.id, r.dorm_role ?? null])))
    }
  }

  const changes = residents
    .filter((r) => (roles[r.id] ?? null) !== (r.dorm_role ?? null))
    .map((r) => ({ id: r.id, role: roles[r.id] ?? null }))

  const handleSave = () => {
    if (!dorm || changes.length === 0) return
    mutation.mutate(
      { dormId: dorm.id, changes },
      {
        onSuccess: () => {
          message.success('Pengurus kamar diperbarui')
          onClose()
        },
        onError: (err: Error) => message.error(err.message || 'Gagal menyimpan pengurus kamar'),
      },
    )
  }

  return (
    <AppModal
      open={open}
      onCancel={onClose}
      onOk={handleSave}
      size="md"
      icon={<TeamOutlined />}
      title="Pengurus Kamar"
      subtitle={dorm ? formatDisplayName(dorm.name) : undefined}
      okText="Simpan"
      okButtonProps={{ disabled: changes.length === 0 }}
      confirmLoading={mutation.isPending}
      destroyOnHidden
    >
      {residents.length === 0 ? (
        <ModalNotice tone="info" title="Belum ada penghuni">
          Tempatkan santri ke kamar ini dulu, lalu atur ketua kamar atau mudabbir-nya.
        </ModalNotice>
      ) : (
        <>
          <Typography.Paragraph type="secondary" style={{ fontSize: 12.5, marginBottom: 12 }}>
            Pilih santri penghuni yang menjadi ketua kamar atau mudabbir. Boleh lebih dari satu orang.
          </Typography.Paragraph>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {residents.map((r) => {
              const current = roles[r.id] ?? null
              return (
                <div
                  key={r.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 12,
                    padding: '8px 12px',
                    border: `1px solid ${token.colorBorderSecondary}`,
                    borderRadius: 10,
                  }}
                >
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div
                      style={{
                        fontSize: 13,
                        fontWeight: 500,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                      title={formatDisplayName(r.name)}
                    >
                      {formatDisplayName(r.name)}
                    </div>
                    <div style={{ fontSize: 12, color: token.colorTextSecondary }}>
                      {r.classes?.name ?? '-'}
                      {current ? ` · ${DORM_ROLE_LABEL[current]}` : ''}
                    </div>
                  </div>
                  <Select
                    size="small"
                    style={{ width: 150, flexShrink: 0 }}
                    aria-label={`Peran ${formatDisplayName(r.name)}`}
                    value={current ?? ''}
                    options={ROLE_OPTIONS}
                    onChange={(value) =>
                      setRoles((prev) => ({ ...prev, [r.id]: value === '' ? null : (value as DormRole) }))
                    }
                  />
                </div>
              )
            })}
          </div>
        </>
      )}
    </AppModal>
  )
}
