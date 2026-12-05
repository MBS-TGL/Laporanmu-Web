import { Badge, Button, Dropdown, Typography, theme, type MenuProps } from 'antd'
import { DeleteOutlined, StarOutlined, UnorderedListOutlined } from '@ant-design/icons'
import { describeView, parseListView } from '../listView'
import type { SavedView } from '../savedViews'

interface ViewActionsProps {
  savedViews: SavedView[]
  onOpenSave: () => void
  onApply: (query: string) => void
  onRemove: (id: string) => void
  /** Filter aktif tidak menghasilkan baris: menyimpan tampilan kosong tidak berguna. */
  canSave: boolean
}

/**
 * Menu "Tampilan" di baris chip: satu tombol memuat simpan tampilan sekarang
 * dan daftar tampilan tersimpan. Dulu dua tombol terpisah di header halaman,
 * sehingga aksi atas filter bersaing dengan aksi halaman (Tambah Santri).
 */
export function ViewActions({ savedViews, onOpenSave, onApply, onRemove, canSave }: ViewActionsProps) {
  const { token } = theme.useToken()

  const savedItems: MenuProps['items'] = savedViews.map((saved) => {
    const savedView = parseListView(new URLSearchParams(saved.query))
    return {
      key: saved.id,
      label: (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, width: 260 }}>
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ fontWeight: 600, fontSize: 13 }}>{saved.name}</div>
            <Typography.Text type="secondary" style={{ fontSize: 11.5 }} ellipsis>
              {describeView(savedView)}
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
    }
  })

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
          <Badge
            count={savedViews.length}
            size="small"
            color={token.colorPrimary}
            offset={[8, -4]}
          />
        )}
      </Button>
    </Dropdown>
  )
}
