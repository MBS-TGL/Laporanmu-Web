import { useState } from 'react'
import {
  App,
  Avatar,
  Button,
  Drawer,
  Empty,
  List,
  Popconfirm,
  Select,
  Tag,
  Tooltip,
  Typography,
  theme,
} from 'antd'
import { DeleteOutlined, DeploymentUnitOutlined, PlusOutlined } from '@ant-design/icons'
import dayjs from 'dayjs'
import { StudentMultiSelect } from '../../../shared/components/StudentSelect'
import {
  useAddHalaqahMembers,
  useHalaqahMembers,
  useRemoveHalaqahMember,
  useUpdateHalaqahMemberRole,
} from '../hooks'
import {
  HALAQAH_ROLE_LABEL,
  type HalaqahGroup,
  type HalaqahMember,
  type HalaqahMemberRole,
} from '../types'
import { WAFA_LEVEL_LABEL } from '../../students/types'
import { useStudentDetail } from '../../students/useStudentDetail'

interface MemberDrawerProps {
  open: boolean
  group: HalaqahGroup | null
  /** Boleh kelola anggota: role writer ATAU musyrif pemegang kelompok (scope guru). */
  canManage?: boolean
  onClose: () => void
}

/** Urutan bagian per peran, mengikuti susunan kelompok di lapangan. */
const SECTIONS: { role: HalaqahMemberRole; hint: string }[] = [
  { role: 'mudabbir', hint: 'Santri senior, membantu menerima setoran' },
  { role: 'munaqosyah', hint: 'Santri yang sudah lulus Munaqosyah Wafa' },
  { role: 'student', hint: 'Anggota kelompok' },
]

const EMPTY_PICKED: Record<HalaqahMemberRole, string[]> = {
  mudabbir: [],
  munaqosyah: [],
  student: [],
}

export function MemberDrawer({ open, group, canManage = false, onClose }: MemberDrawerProps) {
  const { message } = App.useApp()
  const { token } = theme.useToken()
  const { open: openStudentDetail } = useStudentDetail()
  // Pemilih terpisah per peran agar tidak salah menambah sebagai anggota biasa.
  const [picked, setPicked] = useState<Record<HalaqahMemberRole, string[]>>(EMPTY_PICKED)

  // Reset pilihan saat drawer tutup — pola "adjust state on prop change" (tanpa effect)
  const [prevOpen, setPrevOpen] = useState(open)
  if (open !== prevOpen) {
    setPrevOpen(open)
    if (!open) setPicked(EMPTY_PICKED)
  }

  const membersQuery = useHalaqahMembers(open ? group?.id : undefined)
  const addMutation = useAddHalaqahMembers()
  const removeMutation = useRemoveHalaqahMember()
  const roleMutation = useUpdateHalaqahMemberRole()

  const members = membersQuery.data ?? []
  const byRole = (role: HalaqahMemberRole) => members.filter((m) => (m.role ?? 'student') === role)

  const handleAdd = (role: HalaqahMemberRole) => {
    const ids = picked[role]
    if (!group || ids.length === 0) return
    addMutation.mutate(
      { groupId: group.id, studentIds: ids, role },
      {
        onSuccess: (count) => {
          if (count === 0) {
            message.warning('Semua santri yang dipilih sudah tergabung di halaqah ini')
          } else {
            const label = HALAQAH_ROLE_LABEL[role]
            message.success(count === 1 ? `1 ${label} ditambahkan` : `${count} ${label} ditambahkan`)
          }
          setPicked((prev) => ({ ...prev, [role]: [] }))
        },
        onError: (err: Error) => message.error(err.message || 'Gagal menambah anggota'),
      },
    )
  }

  const handleRoleChange = (member: HalaqahMember, role: HalaqahMemberRole) => {
    if ((member.role ?? 'student') === role) return
    roleMutation.mutate(
      { memberId: member.id, role },
      {
        onSuccess: () =>
          message.success(`${member.students?.name ?? 'Santri'} → ${HALAQAH_ROLE_LABEL[role]}`),
        onError: (err: Error) => message.error(err.message || 'Gagal mengubah peran'),
      },
    )
  }

  const handleRemove = (memberId: string, name?: string) => {
    removeMutation.mutate(memberId, {
      onSuccess: () => message.success(`${name ?? 'Anggota'} dikeluarkan dari halaqah`),
      onError: (err: Error) => message.error(err.message || 'Gagal mengeluarkan anggota'),
    })
  }

  const renderMember = (m: HalaqahMember) => (
    <List.Item
      actions={
        canManage
          ? [
              <Select<HalaqahMemberRole>
                key="role"
                size="small"
                value={(m.role ?? 'student') as HalaqahMemberRole}
                onChange={(role) => handleRoleChange(m, role)}
                loading={roleMutation.isPending}
                aria-label={`Peran ${m.students?.name ?? 'anggota'}`}
                style={{ width: 152 }}
                options={SECTIONS.map((s) => ({ value: s.role, label: HALAQAH_ROLE_LABEL[s.role] }))}
              />,
              <Popconfirm
                key="remove"
                title={`Keluarkan ${m.students?.name ?? 'anggota ini'} dari halaqah?`}
                onConfirm={() => handleRemove(m.id, m.students?.name)}
                okText="Keluarkan"
                cancelText="Batal"
              >
                <Button
                  type="text"
                  danger
                  size="small"
                  icon={<DeleteOutlined />}
                  aria-label={`Keluarkan ${m.students?.name ?? 'anggota'}`}
                  loading={removeMutation.isPending && removeMutation.variables === m.id}
                />
              </Popconfirm>,
            ]
          : []
      }
    >
      <List.Item.Meta
        avatar={
          <Avatar size={32} style={{ background: token.colorPrimaryBg, color: token.colorPrimary }}>
            {(m.students?.name ?? '?').charAt(0).toUpperCase()}
          </Avatar>
        }
        title={
          <button
            type="button"
            style={{
              background: 'none',
              border: 'none',
              padding: 0,
              cursor: 'pointer',
              fontWeight: 600,
              display: 'block',
              maxWidth: '100%',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              textAlign: 'left',
            }}
            onClick={() => m.students && openStudentDetail(m.students.id)}
          >
            {m.students?.name ?? '-'}
          </button>
        }
        description={
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              whiteSpace: 'nowrap',
              minWidth: 0,
            }}
          >
            <Tooltip title={m.students?.registration_code}>
              <span
                style={{
                  fontSize: 12,
                  color: token.colorTextTertiary,
                  minWidth: 0,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  flexShrink: 1,
                }}
              >
                {m.students?.registration_code}
              </span>
            </Tooltip>
            {m.students?.classes?.name && (
              <Tag style={{ borderRadius: 6, fontSize: 11, marginInlineEnd: 0, flexShrink: 0 }}>
                {m.students.classes.name}
              </Tag>
            )}
            {m.students?.wafa_level && (
              <Tag
                color="green"
                style={{ borderRadius: 6, fontSize: 11, marginInlineEnd: 0, flexShrink: 0 }}
              >
                {WAFA_LEVEL_LABEL[m.students.wafa_level]}
              </Tag>
            )}
            <Tooltip title={`Anggota sejak ${dayjs(m.joined_at).format('DD MMMM YYYY')}`}>
              <span style={{ fontSize: 12, color: token.colorTextQuaternary, flexShrink: 0 }}>
                {dayjs(m.joined_at).format('DD MMM YYYY')}
              </span>
            </Tooltip>
          </div>
        }
      />
    </List.Item>
  )

  return (
    <Drawer
      title={
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <DeploymentUnitOutlined style={{ color: token.colorPrimary }} />
          <span>Anggota {group?.name ?? ''}</span>
        </div>
      }
      open={open}
      onClose={onClose}
      size="min(560px, 94vw)"
      destroyOnHidden
    >
      {group?.musyrif_id && (
        <div style={{ marginBottom: 12 }}>
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            Guru Pembimbing
          </Typography.Text>
          <div style={{ fontWeight: 600 }}>{group.teachers?.name ?? '-'}</div>
        </div>
      )}

      {membersQuery.isPending ? (
        <List loading />
      ) : members.length === 0 && !canManage ? (
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Belum ada anggota" />
      ) : null}

      {SECTIONS.map(({ role, hint }) => {
        const list = byRole(role)
        // Bagian mentor disembunyikan bila kosong dan tidak sedang dikelola.
        if (role !== 'student' && list.length === 0 && !canManage) return null
        return (
          <div key={role} style={{ marginBottom: 20 }}>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginBottom: 6 }}>
              <Typography.Text strong style={{ fontSize: 13 }}>
                {HALAQAH_ROLE_LABEL[role]}
              </Typography.Text>
              <Typography.Text type="secondary" style={{ fontSize: 11.5 }}>
                {list.length > 0 ? `${list.length} · ` : ''}
                {hint}
              </Typography.Text>
            </div>

            {canManage && (
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8, marginBottom: 8 }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <StudentMultiSelect
                    value={picked[role]}
                    onChange={(v) => setPicked((prev) => ({ ...prev, [role]: v }))}
                    placeholder={`Cari santri untuk ${HALAQAH_ROLE_LABEL[role].toLowerCase()}…`}
                  />
                </div>
                <Button
                  type="primary"
                  icon={<PlusOutlined />}
                  disabled={picked[role].length === 0}
                  loading={addMutation.isPending}
                  onClick={() => handleAdd(role)}
                  style={{ flexShrink: 0 }}
                >
                  Tambah
                </Button>
              </div>
            )}

            {list.length > 0 ? (
              <List dataSource={list} renderItem={renderMember} size="small" split={false} />
            ) : (
              <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                Belum ada.
              </Typography.Text>
            )}
          </div>
        )
      })}

      {canManage ? (
        <Typography.Text type="secondary" style={{ fontSize: 11.5, display: 'block' }}>
          Semua peran tetap anggota kelompok: ikut presensi dan Buku Prestasi.
        </Typography.Text>
      ) : null}
    </Drawer>
  )
}
