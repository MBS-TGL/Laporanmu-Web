import { Avatar, Button, Checkbox, Popconfirm, Select, Tag, theme } from 'antd'
import { DeleteOutlined, UserOutlined } from '@ant-design/icons'
import dayjs from 'dayjs'
import { photoThumb } from '../../../shared/utils/photoThumb'
import type { ActivityMember } from '../types'

const ROLE_OPTIONS = ['Anggota', 'Ketua', 'Wakil Ketua', 'Sekretaris', 'Bendahara']

interface MemberRowProps {
  member: ActivityMember
  checked: boolean
  compact: boolean
  roleSaving: boolean
  removing: boolean
  onToggle: (checked: boolean) => void
  onRoleChange: (role: string) => void
  onRemove: () => void
  onOpenStudent: () => void
}

export function MemberRow({
  member,
  checked,
  compact,
  roleSaving,
  removing,
  onToggle,
  onRoleChange,
  onRemove,
  onOpenStudent,
}: MemberRowProps) {
  const { token } = theme.useToken()
  const student = member.students
  const name = student?.name ?? '-'

  const roleSelect = (
    <Select
      value={member.role || 'Anggota'}
      loading={roleSaving}
      onChange={onRoleChange}
      options={ROLE_OPTIONS.map((role) => ({ value: role, label: role }))}
      aria-label={`Peran ${name}`}
      style={{ width: compact ? 148 : 136, flexShrink: 0 }}
      popupMatchSelectWidth={false}
    />
  )

  const removeButton = (
    <Popconfirm
      title={`Keluarkan ${name} dari kegiatan?`}
      okText="Keluarkan"
      cancelText="Batal"
      onConfirm={onRemove}
    >
      <Button
        type="text"
        danger
        icon={<DeleteOutlined />}
        aria-label={`Keluarkan ${name} dari kegiatan`}
        loading={removing}
        style={{ width: 40, height: 40 }}
      />
    </Popconfirm>
  )

  return (
    <div
      className="member-row"
      data-selected={checked ? 'true' : 'false'}
      style={{
        display: 'flex',
        alignItems: compact ? 'flex-start' : 'center',
        gap: 12,
        padding: compact ? '12px 14px' : '12px 16px',
        borderTop: `1px solid ${token.colorBorderSecondary}`,
      }}
    >
      <Checkbox
        checked={checked}
        onChange={(e) => onToggle(e.target.checked)}
        aria-label={`Pilih ${name}`}
        style={{ marginTop: compact ? 8 : 0 }}
      />
      <Avatar
        size={36}
        src={photoThumb(student?.photo_url, 96)}
        icon={<UserOutlined />}
        alt={name}
        style={{
          background: token.colorPrimaryBg,
          color: token.colorPrimary,
          flexShrink: 0,
          border: `1px solid ${token.colorBorderSecondary}`,
        }}
      />
      <div style={{ minWidth: 0, flex: 1 }}>
        <button
          type="button"
          className="member-name"
          title={name}
          onClick={() => student && onOpenStudent()}
          style={{
            background: 'none',
            border: 'none',
            padding: 0,
            cursor: student ? 'pointer' : 'default',
            display: 'block',
            maxWidth: '100%',
            fontWeight: 600,
            fontSize: 14,
            lineHeight: 1.4,
            textAlign: 'left',
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
        >
          {name}
        </button>
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: '2px 8px',
            marginTop: 2,
          }}
        >
          <span
            style={{
              fontSize: 12,
              color: token.colorTextTertiary,
              whiteSpace: 'nowrap',
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {student?.registration_code ?? '-'}
          </span>
          {student?.classes?.name && (
            <Tag
              style={{
                borderRadius: 6,
                fontSize: 11,
                marginInlineEnd: 0,
                whiteSpace: 'nowrap',
              }}
            >
              {student.classes.name}
            </Tag>
          )}
          <span style={{ fontSize: 12, color: token.colorTextTertiary, whiteSpace: 'nowrap' }}>
            Sejak {dayjs(member.joined_at).format('DD MMM YYYY')}
          </span>
        </div>
        {compact && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 8 }}>
            {roleSelect}
            {removeButton}
          </div>
        )}
      </div>
      {!compact && roleSelect}
      {!compact && removeButton}
    </div>
  )
}
