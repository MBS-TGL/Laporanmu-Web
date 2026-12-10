import { Avatar, Button, Input, Select, Space, Tooltip, type TableColumnsType } from 'antd'
import { DisconnectOutlined, LinkOutlined, MailOutlined } from '@ant-design/icons'
import dayjs from 'dayjs'
import { StatusTag } from '../../../shared/components/StatusTag'
import { Badge } from '../ui'
import { roleMetaOf, type UserRoleMeta } from '../usersMeta'
import type { AdminProfile } from '../types'
import type { EmployeeLinkBrief } from '../api'

/** Subset token tema yang dipakai kolom — dikirim pemanggil, bukan hook. */
export interface UserColumnsToken {
  colorPrimary: string
  colorPrimaryBg: string
  colorText: string
  colorTextSecondary: string
  colorTextTertiary: string
}

export interface UserColumnsCtx {
  /** Token tema dari `theme.useToken()` di komponen pemanggil. */
  token: UserColumnsToken
  canManage: boolean
  myId: string | undefined
  editingId: string | null
  editName: string
  editRole: string | undefined
  setEditName: (value: string) => void
  setEditRole: (value: string | undefined) => void
  setEditingId: (id: string | null) => void
  setDetailProfile: (profile: AdminProfile) => void
  lastLogins: Record<string, string> | undefined
  roleMetas: UserRoleMeta[]
  employeeByProfileId: Map<string, EmployeeLinkBrief>
  disp: (email: string) => string
  saving: boolean
  onSave: (profile: AdminProfile) => void
  onResetPassword: (profile: AdminProfile) => void
  onUnlink: (profile: AdminProfile) => void
  onLink: (profile: AdminProfile) => void
}

/**
 * Kolom tabel Pengguna. Diekstrak dari `UsersTab` agar file tab tetap ramping
 * (AGENTS.md aturan 7) dan pola kolom seragam dengan `StudentColumns`.
 */
export function buildUserColumns(ctx: UserColumnsCtx): TableColumnsType<AdminProfile> {
  const {
    token,
    canManage,
    myId,
    editingId,
    editName,
    editRole,
    setEditName,
    setEditRole,
    setEditingId,
    setDetailProfile,
    lastLogins,
    roleMetas,
    employeeByProfileId,
    disp,
    saving,
    onSave,
    onResetPassword,
    onUnlink,
    onLink,
  } = ctx

  const startEdit = (profile: AdminProfile) => {
    setEditingId(profile.id)
    setEditName(profile.name)
    setEditRole(undefined)
  }

  return [
    {
      title: 'Pengguna',
      key: 'name',
      sorter: (a, b) => (a.name || '').localeCompare(b.name || ''),
      render: (_, p) => {
        const isEditing = editingId === p.id
        return isEditing ? (
          <Input value={editName} onChange={(e) => setEditName(e.target.value)} maxLength={80} />
        ) : (
          <Space size={10}>
            <Avatar style={{ background: token.colorPrimaryBg, color: token.colorPrimary, fontWeight: 700 }}>
              {(p.name || '?').charAt(0).toUpperCase()}
            </Avatar>
            <div>
              <Space size={6} align="center">
                <Button
                  type="link"
                  style={{ padding: 0, height: 'auto', fontWeight: 600 }}
                  onClick={() => setDetailProfile(p)}
                >
                  {p.name}
                </Button>
                {p.id === myId && <Badge tone="warning">Anda</Badge>}
              </Space>
              <div style={{ fontSize: 12, color: token.colorTextSecondary }}>
                {disp(p.email)}
                {p.created_at && (
                  <span style={{ color: token.colorTextTertiary }}>
                    {' '}·{' '}
                    {new Date(p.created_at).toLocaleDateString('id-ID', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </span>
                )}
              </div>
              <div style={{ fontSize: 12, marginTop: 2 }}>
                {employeeByProfileId.has(p.id) ? (
                  <span style={{ color: token.colorTextSecondary }}>
                    Guru: <span style={{ color: token.colorText }}>{employeeByProfileId.get(p.id)?.name}</span>
                  </span>
                ) : (
                  <Badge tone="warning">Belum terhubung</Badge>
                )}
              </div>
            </div>
          </Space>
        )
      },
    },
    {
      title: 'Role',
      dataIndex: 'role',
      key: 'role',
      width: 150,
      sorter: (a, b) => (a.role || '').localeCompare(b.role || ''),
      render: (_, p) => {
        const isEditing = editingId === p.id
        const isSelf = p.id === myId
        const meta = roleMetaOf(p.role, roleMetas)
        return isEditing ? (
          <Tooltip title={isSelf ? 'Role akun sendiri terkunci agar tidak terkunci dari sistem' : undefined}>
            <Select
              style={{ width: '100%' }}
              value={editRole ?? p.role}
              onChange={setEditRole}
              disabled={isSelf}
              options={roleMetas.map((r) => ({ value: r.value, label: r.label }))}
            />
          </Tooltip>
        ) : (
          <StatusTag color={meta.color} icon={meta.icon}>
            {meta.label}
          </StatusTag>
        )
      },
    },
    {
      title: 'Login Terakhir',
      key: 'last_login',
      width: 150,
      sorter: (a, b) => (lastLogins?.[a.id] ?? '').localeCompare(lastLogins?.[b.id] ?? ''),
      render: (_, p) => {
        const ts = lastLogins?.[p.id]
        return ts ? (
          <span style={{ fontSize: 12.5, fontVariantNumeric: 'tabular-nums' }}>
            {dayjs(ts).format('DD MMM YYYY HH:mm')}
          </span>
        ) : (
          <span style={{ fontSize: 12.5, color: token.colorTextTertiary }}>Belum pernah</span>
        )
      },
    },
    {
      title: 'Aksi',
      key: 'actions',
      width: canManage ? 170 : 120,
      align: 'right',
      render: (_, p) => {
        const isEditing = editingId === p.id
        if (!canManage) return <span style={{ color: token.colorTextTertiary }}>—</span>
        if (isEditing) {
          return (
            <Space size="small">
              <Button type="primary" size="small" loading={saving} onClick={() => onSave(p)}>
                Simpan
              </Button>
              <Button size="small" onClick={() => setEditingId(null)}>
                Batal
              </Button>
            </Space>
          )
        }
        return (
          <Space size={0} wrap={false}>
            <Tooltip title="Kirim email pemulihan password">
              <Button type="text" size="small" icon={<MailOutlined />} onClick={() => onResetPassword(p)} />
            </Tooltip>
            {employeeByProfileId.has(p.id) ? (
              <Tooltip title="Lepas link guru">
                <Button type="text" size="small" icon={<DisconnectOutlined />} onClick={() => onUnlink(p)} />
              </Tooltip>
            ) : (
              <Tooltip title="Hubungkan ke data guru">
                <Button type="text" size="small" icon={<LinkOutlined />} onClick={() => onLink(p)} />
              </Tooltip>
            )}
            <Button size="small" type="text" onClick={() => startEdit(p)}>
              Edit
            </Button>
          </Space>
        )
      },
    },
  ]
}
