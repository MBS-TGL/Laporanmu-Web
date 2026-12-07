import { useMemo, useState } from 'react'
import { App, Button, Card, Empty, Popconfirm, Switch, Table, Tag, Tooltip, theme, type TableColumnsType } from 'antd'
import { DeleteOutlined, EditOutlined, PlusOutlined } from '@ant-design/icons'
import { KaihItemModal } from './KaihItemModal'
import { useCreateKaihItem, useDeleteKaihItem, useKaihItems, useUpdateKaihItem } from '../hooks'
import { groupKaihItems, KAIH_HABITS } from '../kaih'
import type { KaihHabitRow, KaihItem, KaihItemUpsert } from '../api'

interface KaihMasterTabProps {
  habits: KaihHabitRow[]
  canWrite: boolean
}

/** Master kebiasaan + subkegiatan. Kebiasaan nasional read-only; subkegiatan per entity. */
export function KaihMasterTab({ habits, canWrite }: KaihMasterTabProps) {
  const { message } = App.useApp()
  const { token } = theme.useToken()
  const itemsQuery = useKaihItems()
  const createItem = useCreateKaihItem()
  const updateItem = useUpdateKaihItem()
  const deleteItem = useDeleteKaihItem()

  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<KaihItem | null>(null)
  const [defaultHabitKey, setDefaultHabitKey] = useState<string | undefined>()

  const activeHabits = habits.length > 0 ? habits : KAIH_HABITS
  const items = useMemo(() => itemsQuery.data ?? [], [itemsQuery.data])
  const groups = useMemo(() => groupKaihItems(items, activeHabits), [items, activeHabits])

  const openCreate = (habitKey?: string) => {
    setEditing(null)
    setDefaultHabitKey(habitKey)
    setOpen(true)
  }

  const submit = (value: KaihItemUpsert) => {
    const onError = (err: Error) => message.error(err.message || 'Gagal menyimpan subkegiatan')
    if (editing?.id) {
      updateItem.mutate(
        { id: editing.id, value },
        {
          onSuccess: () => {
            message.success('Subkegiatan diperbarui')
            setOpen(false)
          },
          onError,
        },
      )
    } else {
      createItem.mutate(value, {
        onSuccess: () => {
          message.success('Subkegiatan ditambahkan')
          setOpen(false)
        },
        onError,
      })
    }
  }

  const columns: TableColumnsType<KaihItem> = [
    {
      title: 'Subkegiatan',
      dataIndex: 'label',
      key: 'label',
      render: (v: string, r) => (
        <div>
          <span style={{ fontWeight: 600 }}>{v}</span>
          {r.is_active === false && (
            <Tag style={{ marginLeft: 8 }} color="default">Nonaktif</Tag>
          )}
        </div>
      ),
    },
    {
      title: 'Poin',
      dataIndex: 'points',
      key: 'points',
      width: 80,
      align: 'center',
      render: (v: number) => <span style={{ fontVariantNumeric: 'tabular-nums' }}>{Number(v).toFixed(2)}</span>,
    },
    {
      title: 'Urutan',
      dataIndex: 'sort_order',
      key: 'sort',
      width: 80,
      align: 'center',
      responsive: ['md'],
    },
    {
      title: 'Aktif',
      dataIndex: 'is_active',
      key: 'active',
      width: 90,
      align: 'center',
      render: (v: boolean, r) => (
        <Switch
          size="small"
          checked={v}
          disabled={!canWrite}
          onChange={(checked) =>
            updateItem.mutate(
              {
                id: r.id,
                value: {
                  habit_key: r.habit_key,
                  label: r.label,
                  points: Number(r.points),
                  sort_order: r.sort_order,
                  is_active: checked,
                },
              },
              { onError: (err: Error) => message.error(err.message || 'Gagal mengubah status') },
            )
          }
        />
      ),
    },
    {
      title: 'Aksi',
      key: 'actions',
      width: 110,
      align: 'right',
      render: (_, r) => (
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 2 }}>
          <Tooltip title="Edit">
            <Button
              type="text"
              size="small"
              icon={<EditOutlined />}
              disabled={!canWrite}
              onClick={() => {
                setEditing(r)
                setOpen(true)
              }}
            />
          </Tooltip>
          {canWrite && (
            <Popconfirm
              title="Hapus subkegiatan ini?"
              description="Data KAIH yang sudah diisi tidak ikut terhapus."
              okText="Hapus"
              cancelText="Batal"
              onConfirm={() =>
                deleteItem.mutate(r.id, {
                  onSuccess: () => message.success('Subkegiatan dihapus'),
                  onError: (err: Error) => message.error(err.message || 'Gagal menghapus'),
                })
              }
            >
              <Button type="text" size="small" danger icon={<DeleteOutlined />} />
            </Popconfirm>
          )}
        </div>
      ),
    },
  ]

  return (
    <div style={{ display: 'grid', gap: 14 }}>
      <Card style={{ borderColor: token.colorBorderSecondary }}>
        <div style={{ fontSize: 12.5, color: token.colorTextSecondary }}>
          7 kebiasaan bersifat nasional dan tidak diubah. Sekolah mengatur subkegiatan dan poinnya
          sendiri. Penilaian harian memakai skala 0 sampai 3.
        </div>
      </Card>

      {groups.map(({ habit, items: habitItems }) => (
        <Card
          key={habit.key}
          title={habit.label}
          extra={
            canWrite && (
              <Button size="small" icon={<PlusOutlined />} onClick={() => openCreate(habit.key)}>
                Tambah
              </Button>
            )
          }
          style={{ borderColor: token.colorBorderSecondary }}
        >
          {habitItems.length === 0 ? (
            <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Belum ada subkegiatan" />
          ) : (
            <Table<KaihItem>
              rowKey="id"
              size="small"
              columns={columns}
              dataSource={habitItems}
              loading={itemsQuery.isPending}
              pagination={false}
              scroll={{ x: 'max-content' }}
            />
          )}
        </Card>
      ))}

      {open && (
        <KaihItemModal
          open
          habits={activeHabits}
          editing={editing}
          defaultHabitKey={defaultHabitKey}
          saving={createItem.isPending || updateItem.isPending}
          onClose={() => setOpen(false)}
          onSubmit={submit}
        />
      )}
    </div>
  )
}
