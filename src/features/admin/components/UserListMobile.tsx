import { Avatar, Button, Checkbox, Empty, List, Pagination, Space, Tag, Typography, theme } from 'antd'
import type { AdminProfile } from '../types'
import { roleMetaOf, type UserRoleMeta } from '../usersMeta'

interface UserListMobileProps {
  users: AdminProfile[]
  loading: boolean
  selectedIds: string[]
  selectableIds: string[]
  page: number
  pageSize: number
  total: number
  roleMetas: UserRoleMeta[]
  showSelection: boolean
  onSelectionChange: (id: string, checked: boolean) => void
  onOpen: (profile: AdminProfile) => void
  onPageChange: (page: number) => void
}

export function UserListMobile({
  users,
  loading,
  selectedIds,
  selectableIds,
  page,
  pageSize,
  total,
  roleMetas,
  showSelection,
  onSelectionChange,
  onOpen,
  onPageChange,
}: UserListMobileProps) {
  const { token } = theme.useToken()
  const selectableSet = new Set(selectableIds)
  return (
    <div style={{ marginTop: 12 }}>
      <List
        loading={loading}
        dataSource={users}
        rowKey="id"
        locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Tidak ada pengguna yang cocok" /> }}
        renderItem={(user) => {
          const meta = roleMetaOf(user.role, roleMetas)
          return (
            <List.Item style={{ padding: '12px 0' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, width: '100%', minWidth: 0 }}>
                {showSelection && (
                  <div style={{ width: 44, height: 44, display: 'grid', placeItems: 'center', flexShrink: 0 }}>
                    <Checkbox
                      checked={selectedIds.includes(user.id)}
                      disabled={!selectableSet.has(user.id)}
                      onChange={(event) => onSelectionChange(user.id, event.target.checked)}
                      aria-label={`Pilih ${user.name}`}
                    />
                  </div>
                )}
                <Avatar style={{ flexShrink: 0, background: token.colorPrimaryBg, color: token.colorPrimary, fontWeight: 700 }}>
                  {(user.name || '?').charAt(0).toUpperCase()}
                </Avatar>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <Button
                    type="link"
                    onClick={() => onOpen(user)}
                    style={{ height: 'auto', padding: 0, fontWeight: 600, textAlign: 'left', whiteSpace: 'normal' }}
                  >
                    {user.name || 'Tanpa nama'}
                  </Button>
                  <Typography.Text type="secondary" ellipsis style={{ display: 'block', fontSize: 12.5 }}>
                    {user.email}
                  </Typography.Text>
                  <Space size={8} wrap style={{ marginTop: 5 }}>
                    <Tag color={meta.color} style={{ marginInlineEnd: 0 }}>{meta.label}</Tag>
                    {user.created_at && (
                      <Typography.Text type="secondary" style={{ fontSize: 11.5 }}>
                        {new Date(user.created_at).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' })}
                      </Typography.Text>
                    )}
                  </Space>
                </div>
              </div>
            </List.Item>
          )
        }}
      />
      {total > pageSize && (
        <Pagination
          current={page}
          pageSize={pageSize}
          total={total}
          onChange={onPageChange}
          showSizeChanger={false}
          responsive
          style={{ display: 'flex', justifyContent: 'center', marginTop: 16 }}
        />
      )}
    </div>
  )
}
