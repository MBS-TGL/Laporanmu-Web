import { Badge, Button, Dropdown, Typography, theme, type MenuProps } from 'antd'
import { DeleteOutlined, StarOutlined, UnorderedListOutlined } from '@ant-design/icons'
import type { SavedView } from './savedViews'

interface ViewActionsProps {
  savedViews: SavedView[]
  onOpenSave: () => void
  onApply: (query: string) => void
  onRemove: (id: string) => void
  /** Filter aktif tidak menghasilkan baris: menyimpan tampilan kosong tidak berguna. */
  canSave: boolean
  /** Ringkasan isi query tersimpan, mis. memetakan query ke kalimat pendek. */
  describe: (query: string) => string
}

/**
 * Menu "Tampilan" di baris filter: satu tombol memuat simpan tampilan sekarang
 * dan daftar tampilan tersimpan. Aksi ini milik filter, bukan halaman, jadi
 * tempatnya di baris filter, bukan di header bersama tombol utama.
 */
export function ViewActions({
  savedViews,
  onOpenSave,
  onApply,
  onRemove,
  canSave,
  describe,
}: ViewActionsProps) {
  const { token } = theme.useToken()

  const savedItems: MenuProps['items'] = savedViews.map((saved) => ({
    key: saved.id,
    label: (
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, width: 260 }}>
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ fontWeight: 600, fontSize: 13 }}>{saved.name}</div>
          <Typography.Text type="secondary" style={{ fontSize: 11.5 }} ellipsis>
            {describe(saved.query)}
          </Typography.Text>
        </div>
        <Button
          type="text"
          size="small"
          aria-label={`Hapus tampilan ${saved.name}`}
          icon={<DeleteOutlined />}
          onClick={(e) => {
            e.stopPropagation()
            onRemove(saved.id)
          }}
        />
      </div>
    ),
    onClick: () => onApply(saved.query),
  }))

  const items: MenuProps['items'] = [
    {
      key: 'save',
      icon: <StarOutlined />,
      label: 'Simpan tampilan ini',
      disabled: !canSave,
      onClick: onOpenSave,
    },
    ...(savedViews.length > 0
      ? [
          { type: 'divider' as const },
          {
            key: 'saved',
            type: 'group' as const,
            label: `Tampilan tersimpan (${savedViews.length})`,
            children: savedItems,
          },
        ]
      : []),
  ]

  return (
    <Dropdown
      trigger={['click']}
      placement="bottomRight"
      menu={{ items, style: { maxHeight: 360, overflowY: 'auto' } }}
    >
      <Button icon={<UnorderedListOutlined />}>
        Tampilan
        {savedViews.length > 0 && (
          <Badge count={savedViews.length} size="small" color={token.colorPrimary} offset={[8, -4]} />
        )}
      </Button>
    </Dropdown>
  )
}
