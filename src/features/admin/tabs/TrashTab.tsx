import { useMemo, useState, type Key } from 'react'
import { App, Alert, Button, Checkbox, Grid, Input, Select, Space, Spin, Table, Tooltip, theme } from 'antd'
import { DeleteOutlined, RestOutlined, SearchOutlined, UndoOutlined } from '@ant-design/icons'
import type { ColumnsType } from 'antd/es/table'
import { useDebounce } from '../../../shared/hooks/useDebounce'
import { useTablePagination } from '../../../shared/hooks/useTablePagination'
import { ActionBar } from '../../../shared/components/ActionBar'
import { useTabActions } from '../../../shared/components/ActionsSlot'
import { StatChip } from '../../../shared/components/StatChip'
import { useRbac } from '../../../shared/rbac/useRbac'
import { Badge, CardList, CardRow, Panel, type BadgeTone } from '../ui'
import { useTrashItems, useRestoreTrash, usePurgeTrash, TRASH_TABLES, type TrashEntry } from '../trash'
import { chunk } from '../../../shared/utils/array'

/** Sisa retensi ≤ 7 hari = kritis, ≤ 14 hari = mendesak. */
function retentionTone(daysLeft: number): BadgeTone {
  if (daysLeft <= 7) return 'error'
  if (daysLeft <= 14) return 'warning'
  return 'neutral'
}

function daysInTrash(deletedAt: string): number {
  return Math.max(0, Math.floor((Date.now() - new Date(deletedAt).getTime()) / 86_400_000))
}

/**
 * Tab Sampah: agregasi seluruh baris soft-deleted lintas modul.
 * Pulihkan = kembalikan deleted_at ke null; Hapus Permanen = hard delete
 * (irreversibel, selalu lewat konfirmasi). File storage tidak masuk sini.
 */
export function TrashTab({ active }: { active: boolean }) {
  const { message, modal } = App.useApp()
  const { token } = theme.useToken()
  const screens = Grid.useBreakpoint()
  const isMobile = !screens.md
  const { can } = useRbac()
  const canRestore = can('trash:restore')
  const canPurge = can('trash:purge')

  const trashQuery = useTrashItems()
  const restoreMutation = useRestoreTrash()
  const purgeMutation = usePurgeTrash()

  const [search, setSearch] = useState('')
  const debouncedSearch = useDebounce(search, 300)
  const [moduleFilter, setModuleFilter] = useState<string | undefined>()
  const [selectedKeys, setSelectedKeys] = useState<Key[]>([])

  const entries = useMemo(() => trashQuery.data ?? [], [trashQuery.data])

  const filtered = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase()
    return entries.filter((e) => {
      if (moduleFilter && e.table !== moduleFilter) return false
      if (q && !e.title.toLowerCase().includes(q)) return false
      return true
    })
  }, [entries, debouncedSearch, moduleFilter])

  const pg = useTablePagination(filtered.length, { label: 'item', showSizeChanger: false, defaultPageSize: 15 })

  // Batch dijalankan paralel per chunk 8 (bukan satu per satu) supaya puluhan
  // item selesai jauh lebih cepat tanpa menabrak rate limit.
  const restore = async (targets: TrashEntry[]) => {
    const failures: string[] = []
    for (const group of chunk(targets, 8)) {
      await Promise.all(
        group.map(async (t) => {
          try {
            await restoreMutation.mutateAsync({ table: t.table, id: t.id })
          } catch {
            failures.push(t.title)
          }
        }),
      )
    }
    if (failures.length === 0) {
      message.success(
        targets.length === 1 ? `"${targets[0].title}" dipulihkan` : `${targets.length} item dipulihkan`,
      )
    } else {
      message.warning(`${targets.length - failures.length} dipulihkan, ${failures.length} gagal`)
    }
    setSelectedKeys([])
  }

  const purge = async (targets: TrashEntry[]) => {
    const failures: string[] = []
    for (const group of chunk(targets, 8)) {
      await Promise.all(
        group.map(async (t) => {
          try {
            await purgeMutation.mutateAsync({ table: t.table, id: t.id })
          } catch {
            failures.push(t.title)
          }
        }),
      )
    }
    if (failures.length === 0) {
      message.success(`${targets.length} item dihapus permanen`)
    } else {
      message.warning(
        `${targets.length - failures.length} dihapus, ${failures.length} gagal (masih dipakai data lain atau ditolak RLS)`,
      )
    }
    setSelectedKeys([])
  }

  const confirmPurge = (targets: TrashEntry[]) => {
    modal.confirm({
      title: targets.length === 1 ? `Hapus permanen "${targets[0].title}"?` : `Hapus permanen ${targets.length} item?`,
      content: 'Data dihapus dari database dan tidak bisa dikembalikan. Pastikan tidak lagi dirujuk data lain.',
      okText: 'Hapus Permanen',
      okButtonProps: { danger: true },
      cancelText: 'Batal',
      onOk: () => purge(targets),
    })
  }

  // Kosongkan seluruh sampah. Konfirmasi menyebut jumlah dan menegaskan bahwa
  // ini tidak bisa dibatalkan; hard delete tidak punya undo.
  const confirmEmpty = () => {
    modal.confirm({
      title: `Kosongkan sampah? ${entries.length} item akan dihapus permanen.`,
      content:
        'Semua item di sampah dihapus dari database sekaligus. Tindakan ini tidak bisa dibatalkan dan tidak menyediakan pemulihan.',
      okText: 'Hapus Semua Permanen',
      okButtonProps: { danger: true },
      cancelText: 'Batal',
      onOk: () => purge(entries),
    })
  }

  const actions = useTabActions(
    active,
    <>
      <Tooltip title="Muat ulang daftar sampah">
        <Button
          icon={<RestOutlined />}
          loading={trashQuery.isFetching}
          aria-label="Muat ulang daftar sampah"
          onClick={() => trashQuery.refetch()}
          style={isMobile ? { width: 44, height: 44 } : undefined}
        >
          {isMobile ? null : 'Muat Ulang'}
        </Button>
      </Tooltip>
      {canPurge && entries.length > 0 && (
        <Button
          danger
          icon={<DeleteOutlined />}
          onClick={confirmEmpty}
          loading={purgeMutation.isPending}
          style={isMobile ? { width: 44, height: 44 } : undefined}
        >
          {isMobile ? null : 'Kosongkan Sampah'}
        </Button>
      )}
    </>,
  )

  const columns: ColumnsType<TrashEntry> = [
    {
      title: 'Item',
      dataIndex: 'title',
      key: 'title',
      render: (_, e) => (
        <div style={{ minWidth: 0 }}>
          <div style={{ fontWeight: 600, color: token.colorText }}>{e.title}</div>
          <div style={{ fontSize: 12, color: token.colorTextSecondary }}>{e.label}</div>
        </div>
      ),
    },
    {
      title: 'Modul',
      dataIndex: 'label',
      key: 'label',
      width: 150,
      filters: TRASH_TABLES.map((t) => ({ text: t.label, value: t.table })),
      onFilter: (value, e) => e.table === value,
      // Netral, bukan 19 warna per modul: nama modul sudah membedakan, dan
      // palet semodul itu tidak menambah informasi apa pun (R-01, R-29).
      render: (_, e) => <Badge variant="outline">{e.label}</Badge>,
    },
    {
      title: 'Dihapus',
      dataIndex: 'deletedAt',
      key: 'deletedAt',
      width: 150,
      sorter: (a, b) => a.deletedAt.localeCompare(b.deletedAt),
      defaultSortOrder: 'descend',
      render: (deletedAt: string) => (
        <span style={{ fontSize: 12.5, fontVariantNumeric: 'tabular-nums', color: token.colorTextSecondary }}>
          {new Date(deletedAt).toLocaleString('id-ID', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
          })}
        </span>
      ),
    },
    {
      title: 'Retensi',
      dataIndex: 'daysLeft',
      key: 'daysLeft',
      width: 130,
      sorter: (a, b) => a.daysLeft - b.daysLeft,
      render: (daysLeft: number) => (
        <Badge tone={retentionTone(daysLeft)} mono>
          {daysLeft > 0 ? `sisa ${daysLeft} hari` : `lewat ${Math.abs(daysLeft)} hari`}
        </Badge>
      ),
    },
    {
      title: 'Aksi',
      key: 'actions',
      width: 180,
      align: 'right',
      render: (_, e) => (
        <Space size="small">
          {canRestore && (
            <Button size="small" icon={<UndoOutlined />} loading={restoreMutation.isPending} onClick={() => restore([e])}>
              Pulihkan
            </Button>
          )}
          {canPurge && (
            <Button size="small" type="text" danger icon={<DeleteOutlined />} onClick={() => confirmPurge([e])}>
              Hapus
            </Button>
          )}
        </Space>
      ),
    },
  ]

  const moduleCounts = useMemo(() => {
    const counts = new Map<string, number>()
    for (const e of entries) counts.set(e.table, (counts.get(e.table) ?? 0) + 1)
    return counts
  }, [entries])

  const oldest = entries.length > 0 ? entries[entries.length - 1] : null

  return (
    <div>
      {actions}

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
        <StatChip
          icon={<DeleteOutlined />}
          label="Item di Sampah"
          value={entries.length}
          color={entries.length > 0 ? 'rose' : 'emerald'}
          loading={trashQuery.isPending}
        />
        <StatChip
          icon={<RestOutlined />}
          label="Modul Terdampak"
          value={moduleCounts.size}
          color="indigo"
          loading={trashQuery.isPending}
        />
        <StatChip
          icon={<UndoOutlined />}
          label="Terlama di Sampah"
          value={oldest ? `${daysInTrash(oldest.deletedAt)} hari` : 'Kosong'}
          color="slate"
          loading={trashQuery.isPending}
        />
      </div>

      <Panel
        title="Data Terhapus"
        description="Pulihkan atau hapus permanen. Retensi dijaga sebelum item hilang."
        flush
      >
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: 8,
            padding: '8px 16px',
            borderBottom: `1px dashed ${token.colorBorderSecondary}`,
          }}
        >
          <Input
            placeholder="Cari judul item…"
            allowClear
            prefix={<SearchOutlined style={{ color: token.colorTextTertiary }} />}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Cari judul item"
            style={{ flex: '1 1 200px', minWidth: 0, maxWidth: isMobile ? '100%' : 260 }}
          />
          <Select
            placeholder="Semua Modul"
            allowClear
            style={{ minWidth: 170, maxWidth: '100%' }}
            value={moduleFilter}
            onChange={(v) => setModuleFilter(v)}
            aria-label="Filter modul"
            options={TRASH_TABLES.map((t) => ({
              value: t.table,
              label: `${t.label} (${moduleCounts.get(t.table) ?? 0})`,
            }))}
          />
          <span
            style={{
              marginLeft: 'auto',
              fontSize: 12,
              color: token.colorTextSecondary,
              whiteSpace: 'nowrap',
            }}
          >
            Otomatis terhapus setelah 30 hari
          </span>
        </div>

        {trashQuery.isError ? (
          <div style={{ padding: 16 }}>
            <Alert
              type="error"
              showIcon
              message="Gagal memuat data sampah"
              description={
                trashQuery.error instanceof Error
                  ? trashQuery.error.message
                  : 'RPC admin_trash_items tidak bisa diakses. Pastikan migrasi 0062 sudah diterapkan.'
              }
              action={
                <Button size="small" icon={<RestOutlined />} onClick={() => void trashQuery.refetch()}>
                  Coba lagi
                </Button>
              }
            />
          </div>
        ) : entries.length === 0 && !trashQuery.isPending ? (
          <div style={{ padding: 16 }}>
            <Alert
              type="success"
              showIcon
              message="Sampah kosong"
              description="Tidak ada data terhapus di seluruh modul. Item yang di-soft-delete dari halaman mana pun akan berkumpul di sini."
            />
          </div>
        ) : trashQuery.isPending ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: 48 }}>
            <Spin />
          </div>
        ) : isMobile ? (
          <CardList<TrashEntry>
            items={filtered}
            getKey={(e) => `${e.table}:${e.id}`}
            emptyText="Tidak ada item yang cocok dengan filter."
            pagination={{ pageSize: pg.pageSize, page: pg.page, onPageChange: pg.setPage }}
            renderRow={(e) => {
              const key = `${e.table}:${e.id}`
              const selectable = canPurge || canRestore
              return (
                <CardRow
                  title={e.title}
                  subtitle={e.label}
                  meta={`${new Date(e.deletedAt).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' })}`}
                  badge={
                    <>
                      <Badge tone={retentionTone(e.daysLeft)} mono>
                        {e.daysLeft > 0 ? `sisa ${e.daysLeft} hari` : `lewat ${Math.abs(e.daysLeft)} hari`}
                      </Badge>
                      {selectable && (
                        <Checkbox
                          checked={selectedKeys.includes(key)}
                          onChange={(ev) =>
                            setSelectedKeys(
                              ev.target.checked
                                ? [...selectedKeys, key]
                                : selectedKeys.filter((k) => k !== key),
                            )
                          }
                          aria-label={`Pilih ${e.title}`}
                        >
                          <span style={{ fontSize: 11.5 }}>Pilih</span>
                        </Checkbox>
                      )}
                    </>
                  }
                  actions={
                    <>
                      {canRestore && (
                        <Button size="small" icon={<UndoOutlined />} loading={restoreMutation.isPending} onClick={() => restore([e])}>
                          Pulihkan
                        </Button>
                      )}
                      {canPurge && (
                        <Button size="small" type="text" danger icon={<DeleteOutlined />} onClick={() => confirmPurge([e])}>
                          Hapus
                        </Button>
                      )}
                    </>
                  }
                />
              )
            }}
          />
        ) : (
          <Table
            rowKey={(e) => `${e.table}:${e.id}`}
            columns={columns}
            dataSource={filtered}
            rowSelection={
              canPurge || canRestore
                ? { selectedRowKeys: selectedKeys, onChange: setSelectedKeys }
                : undefined
            }
            pagination={pg.pagination}
            size="middle"
            scroll={{ x: 760 }}
            locale={{ emptyText: 'Tidak ada item yang cocok dengan filter.' }}
          />
        )}
      </Panel>

      <ActionBar
        count={selectedKeys.length}
        onClear={() => setSelectedKeys([])}
        actions={[
          ...(canRestore
            ? [
                {
                  key: 'restore',
                  label: 'Pulihkan',
                  icon: <UndoOutlined />,
                  confirm: { title: `Pulihkan ${selectedKeys.length} item?`, okText: 'Pulihkan' },
                  onClick: () => restore(filtered.filter((e) => selectedKeys.includes(`${e.table}:${e.id}`))),
                },
              ]
            : []),
          ...(canPurge
            ? [
                {
                  key: 'purge',
                  label: 'Hapus Permanen',
                  icon: <DeleteOutlined />,
                  variant: 'danger' as const,
                  onClick: () => confirmPurge(filtered.filter((e) => selectedKeys.includes(`${e.table}:${e.id}`))),
                },
              ]
            : []),
        ]}
      />
    </div>
  )
}
