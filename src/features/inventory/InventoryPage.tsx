import { useCallback, useMemo, useRef, useState } from 'react'
import {
  App,
  Button,
  Card,
  Empty,
  Grid,
  Input,
  Pagination,
  Popconfirm,
  Select,
  Space,
  Table,
  Tag,
  Tooltip,
  type InputRef,
  type TableColumnsType,
} from 'antd'
import {
  DeleteOutlined,
  DownloadOutlined,
  EditOutlined,
  HistoryOutlined,
  InboxOutlined,
  PlusOutlined,
  QuestionCircleOutlined,
  SearchOutlined,
  SwapOutlined,
  SyncOutlined,
  UndoOutlined,
  WarningOutlined,
} from '@ant-design/icons'
import dayjs from 'dayjs'
import Papa from 'papaparse'
import { PageHeader } from '../../shared/components/PageHeader'
import { TabBar } from '../../shared/components/TabBar'
import { ShortcutsModal } from '../../shared/components/ShortcutsModal'
import { StatChip } from '../../shared/components/StatChip'
import { StatusTag } from '../../shared/components/StatusTag'
import { useDebounce } from '../../shared/hooks/useDebounce'
import { useUrlTab } from '../../shared/hooks/useUrlTab'
import { useShortcuts, type ShortcutItem } from '../../shared/hooks/useShortcuts'
import { usePermissions } from '../../shared/hooks/useProfile'
import { useTablePagination } from '../../shared/hooks/useTablePagination'
import { useUrlView, useSearchField } from '../../shared/view/useUrlView'
import { INVENTORY_CODEC, INVENTORY_VIEW_PARAMS } from './inventoryView'
import { useCreateItem, useDeleteItem, useItems, useUpdateItem } from './hooks'
import { ItemForm } from './components/ItemForm'
import { CONDITION_COLORS, CONDITION_OPTIONS } from './ConditionOptions'
import { InventoryListMobile } from './components/InventoryListMobile'
import { MovementDrawer, MovementModal } from './components/MovementModal'
import { MovementsTab } from './components/MovementsTab'
import { TicketsTab } from './components/TicketsTab'
import { AssetLoansTab } from './components/AssetLoansTab'
import { ProcurementTab } from './components/ProcurementTab'
import { MaintenanceTab } from './components/MaintenanceTab'
import type { InventoryItem, ItemCondition, ItemFormValues } from './types'

const INVENTORY_TAB_ITEMS = [
  { key: 'items', label: 'Barang' },
  { key: 'movements', label: 'Riwayat Mutasi' },
  { key: 'asset-loans', label: 'Peminjaman Aset' },
  { key: 'procurement', label: 'Pengadaan' },
  { key: 'tickets', label: 'Tiket Kerusakan' },
  { key: 'maintenance', label: 'Perawatan' },
]

const INVENTORY_GROUPS: { key: string; label: string; subs: string[] }[] = [
  { key: 'assets', label: 'Aset', subs: ['items', 'movements'] },
  { key: 'services', label: 'Layanan', subs: ['asset-loans', 'procurement'] },
  { key: 'upkeep', label: 'Pemeliharaan', subs: ['tickets', 'maintenance'] },
]

const INVENTORY_TAB_META: Record<string, string> = {
  items: 'Aset dan barang milik sekolah beserta kondisi',
  movements: 'Riwayat mutasi stok barang masuk, keluar, dan rusak',
  'asset-loans': 'Barang inventaris yang dipinjam sampai ditandai kembali',
  procurement: 'Usulan pengadaan barang dan proses persetujuannya',
  tickets: 'Laporan kerusakan barang dan antrean perbaikannya',
  maintenance: 'Jadwal perawatan barang dan status pengerjaannya',
}

export function InventoryPage() {
  const { message } = App.useApp()
  // Enam bagian inventaris: daftar barang, mutasi, tiket, pinjaman,
  // pengadaan, dan perawatan. Daftar kunci harus ikut agar `?tab=` baru
  // tidak jatuh kembali ke 'items'.
  const { tab, setTab } = useUrlTab('items', {
    keys: INVENTORY_TAB_ITEMS.map((item) => item.key),
  })
  const group = INVENTORY_GROUPS.find((item) => item.subs.includes(tab)) ?? INVENTORY_GROUPS[0]
  const [visited, setVisited] = useState<string[]>([tab])
  if (!visited.includes(tab)) setVisited([...visited, tab])
  const panelId = (key: string) => `inventory-panel-${key}`
  const screens = Grid.useBreakpoint()
  const isMobile = !screens.md
  const { canWrite, canDelete } = usePermissions()

  // Filter hidup di URL: refresh dan tautan yang dibagikan membuka daftar yang sama.
  const { view: invView, setView: setInvView, clearView: clearInvView } = useUrlView(INVENTORY_CODEC, {
    persistKey: 'inventory_view',
    ownedParams: INVENTORY_VIEW_PARAMS,
  })
  const { search, setSearch } = useSearchField(invView.search, setInvView)
  const debouncedSearch = useDebounce(search, 300)
  const category = invView.category || undefined
  const setCategory = (next: string | undefined) => setInvView({ category: next ?? '' })
  const condition = invView.condition
  const setCondition = (next: ItemCondition | '') => setInvView({ condition: next })
  const lowOnly = invView.lowOnly
  const setLowOnly = (next: boolean) => setInvView({ lowOnly: next })

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<InventoryItem | null>(null)
  const [movementItem, setMovementItem] = useState<InventoryItem | null>(null)
  const [historyItem, setHistoryItem] = useState<InventoryItem | null>(null)
  const [exporting, setExporting] = useState(false)
  const searchRef = useRef<InputRef>(null)

  const itemsQuery = useItems()
  const createMutation = useCreateItem()
  const updateMutation = useUpdateItem()
  const deleteMutation = useDeleteItem()
  const allItems = useMemo(() => itemsQuery.data ?? [], [itemsQuery.data])
  const isRefreshing = itemsQuery.isFetching

  const isLow = (item: InventoryItem) =>
    item.min_quantity > 0 && item.quantity <= item.min_quantity

  const rows = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase()
    return allItems.filter((it) => {
      if (
        q &&
        !`${it.name} ${it.code ?? ''} ${it.category ?? ''} ${it.location ?? ''}`
          .toLowerCase()
          .includes(q)
      )
        return false
      if (category && it.category !== category) return false
      if (condition && it.condition !== condition) return false
      if (lowOnly && !isLow(it)) return false
      return true
    })
  }, [allItems, debouncedSearch, category, condition, lowOnly])

  const pg = useTablePagination(rows.length, { label: 'barang' })

  const paginatedRows = useMemo(
    () => rows.slice((pg.page - 1) * pg.pageSize, pg.page * pg.pageSize),
    [rows, pg.page, pg.pageSize],
  )

  const { setPage } = pg
  const resetFilters = useCallback(() => {
    // Satu tulisan ke URL; empat setter berturut-turut saling menimpa
    // (lihat catatan di useUrlView).
    clearInvView()
    setPage(1)
  }, [clearInvView, setPage])

  const hasActiveFilters = Boolean(debouncedSearch || category || condition || lowOnly)

  const stats = useMemo(() => {
    const units = allItems.reduce((s, it) => s + (it.quantity || 0), 0)
    const damaged = allItems.filter((it) => it.condition === 'light_damaged' || it.condition === 'heavy_damaged').length
    const low = allItems.filter(isLow).length
    const value = allItems.reduce((s, it) => s + (it.price ?? 0) * (it.quantity || 0), 0)
    return { total: allItems.length, units, damaged, low, value }
  }, [allItems])

  const categoryOptions = useMemo(() => {
    const set = new Set<string>()
    for (const it of allItems) if (it.category) set.add(it.category)
    return [...set].sort().map((c) => ({ value: c, label: c }))
  }, [allItems])

  const openCreate = () => {
    setEditing(null)
    setFormOpen(true)
  }

  const openEdit = (item: InventoryItem) => {
    setEditing(item)
    setFormOpen(true)
  }

  const handleSubmit = (values: ItemFormValues) => {
    const onError = (err: Error) => message.error(err.message || 'Gagal menyimpan barang')
    if (editing) {
      updateMutation.mutate(
        { id: editing.id, values },
        {
          onSuccess: () => {
            message.success('Barang diperbarui')
            setFormOpen(false)
          },
          onError,
        },
      )
    } else {
      createMutation.mutate(values, {
        onSuccess: () => {
          message.success('Barang ditambahkan')
          setFormOpen(false)
        },
        onError,
      })
    }
  }

  const handleDelete = (id: string) => {
    deleteMutation.mutate(id, {
      onSuccess: () => message.success('Barang dihapus'),
      onError: (err: Error) => message.error(err.message || 'Gagal menghapus barang'),
    })
  }

  const handleExport = async () => {
    setExporting(true)
    try {
      const csv = Papa.unparse({
        fields: ['Kode', 'Nama', 'Kategori', 'Jumlah', 'Satuan', 'Kondisi', 'Lokasi', 'Stok Min', 'Perolehan', 'Nilai', 'Sumber'],
        data: rows.map((it) => [
          it.code ?? '',
          it.name,
          it.category ?? '',
          it.quantity,
          it.unit ?? '',
          CONDITION_OPTIONS.find((c) => c.value === it.condition)?.label ?? it.condition,
          it.location ?? '',
          it.min_quantity,
          it.acquired_at ? dayjs(it.acquired_at).format('DD/MM/YYYY') : '',
          it.price ?? '',
          it.source ?? '',
        ]),
      })
      const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `inventaris-${dayjs().format('YYYY-MM-DD')}.csv`
      link.click()
      URL.revokeObjectURL(url)
      message.success(`${rows.length} barang diekspor`)
    } catch (err) {
      message.error(err instanceof Error ? err.message : 'Gagal mengekspor CSV')
    } finally {
      setExporting(false)
    }
  }

  const shortcutItems = useMemo<ShortcutItem[]>(
    () => [
      {
        keys: ['N'],
        label: 'Tambah barang',
        group: 'Aksi',
        icon: <PlusOutlined />,
        run: openCreate,
        when: canWrite,
      },
      {
        keys: ['Ctrl', 'K'],
        label: 'Fokus pencarian',
        group: 'Navigasi',
        icon: <SearchOutlined />,
        run: () => searchRef.current?.focus(),
      },
      {
        keys: ['Esc'],
        label: 'Reset semua filter',
        group: 'Navigasi',
        icon: <UndoOutlined />,
        run: resetFilters,
        when: hasActiveFilters,
      },
    ],
    [canWrite, hasActiveFilters, resetFilters],
  )

  const shortcuts = useShortcuts({
    items: [
      ...shortcutItems,
      {
        keys: ['?'],
        label: 'Palet shortcut',
        group: 'Bantuan',
        icon: <QuestionCircleOutlined />,
        run: () => shortcuts.toggle(),
      },
    ],
    isBlocked: formOpen,
  })

  const columns: TableColumnsType<InventoryItem> = [
    {
      title: 'Barang',
      dataIndex: 'name',
      key: 'name',
      render: (_, row) => (
        <div>
          <span style={{ fontWeight: 500 }}>{row.name}</span>
          {row.code && <Tag style={{ marginLeft: 8, borderRadius: 6, fontSize: 11 }}>{row.code}</Tag>}
          {isLow(row) && (
            <Tooltip title={`Stok minimum ${row.min_quantity}`}>
              <Tag color="red" style={{ marginLeft: 4, borderRadius: 6, fontSize: 11 }}>
                <WarningOutlined /> Stok Rendah
              </Tag>
            </Tooltip>
          )}
          <div style={{ fontSize: 12, color: 'rgba(0,0,0,0.45)' }}>
            {[row.category, row.location].filter(Boolean).join(' · ')}
          </div>
        </div>
      ),
    },
    {
      title: 'Jumlah',
      key: 'quantity',
      width: 110,
      align: 'center',
      render: (_, row) => (
        <span style={{ fontWeight: 600 }}>
          {row.quantity}
          {row.unit ? <span style={{ color: 'rgba(0,0,0,0.45)', fontWeight: 400 }}> {row.unit}</span> : null}
        </span>
      ),
    },
    {
      title: 'Kondisi',
      dataIndex: 'condition',
      key: 'condition',
      width: 130,
      render: (v: ItemCondition) => (
        <StatusTag color={CONDITION_COLORS[v]}>
          {CONDITION_OPTIONS.find((c) => c.value === v)?.label ?? v}
        </StatusTag>
      ),
      responsive: ['md'],
    },
    {
      title: 'Perolehan',
      dataIndex: 'acquired_at',
      key: 'acquired_at',
      width: 120,
      render: (v: string | null) => (v ? dayjs(v).format('DD MMM YYYY') : '-'),
      responsive: ['lg'],
    },
    {
      title: 'Nilai',
      dataIndex: 'price',
      key: 'price',
      width: 120,
      align: 'right',
      render: (v: number | null) =>
        v ? new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(v) : '-',
      responsive: ['lg'],
    },
    {
      title: 'Aksi',
      key: 'actions',
      width: 150,
      render: (_, row) =>
        canWrite || canDelete ? (
          <Space size="small">
            {canWrite && (
              <>
                <Tooltip title="Mutasi stok (masuk/keluar/rusak)">
                  <Button type="text" icon={<SwapOutlined />} onClick={() => setMovementItem(row)} aria-label="Mutasi stok" />
                </Tooltip>
                <Tooltip title="Edit">
                  <Button type="text" icon={<EditOutlined />} onClick={() => openEdit(row)} aria-label="Edit barang" />
                </Tooltip>
              </>
            )}
            <Tooltip title="Riwayat mutasi">
              <Button type="text" icon={<HistoryOutlined />} onClick={() => setHistoryItem(row)} aria-label="Riwayat mutasi" />
            </Tooltip>
            {canDelete && (
              <Popconfirm
                title="Hapus barang ini?"
                onConfirm={() => handleDelete(row.id)}
                okText="Hapus"
                cancelText="Batal"
              >
                <Tooltip title="Hapus">
                  <Button type="text" danger icon={<DeleteOutlined />} aria-label="Hapus barang" />
                </Tooltip>
              </Popconfirm>
            )}
          </Space>
        ) : (
          <span style={{ color: '#bbb' }}>—</span>
        ),
    },
  ]

  return (
    <div>
      <PageHeader
        title="Inventaris"
        subtitle={INVENTORY_TAB_META[tab] ?? INVENTORY_TAB_META.items}
        extra={
          tab === 'items' ? (
            <Space wrap>
              <Tooltip title="Muat ulang (R)">
                <Button icon={<SyncOutlined spin={isRefreshing} />} onClick={() => void itemsQuery.refetch()} />
              </Tooltip>
              <Tooltip title="Ekspor data barang (CSV)">
                <Button icon={<DownloadOutlined />} loading={exporting} onClick={handleExport} />
              </Tooltip>
              <Tooltip title="Palet shortcut (?)">
                <Button icon={<QuestionCircleOutlined />} onClick={shortcuts.open} />
              </Tooltip>
              {canWrite && (
                <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
                  Tambah Barang
                </Button>
              )}
            </Space>
          ) : undefined
        }
      />

      <TabBar
        variant="underline"
        idPrefix="inventory"
        label="Bagian inventaris"
        items={INVENTORY_GROUPS.map((item) => ({
          key: item.key,
          label: item.label,
          panelId: panelId(item.subs[0]),
        }))}
        value={group.key}
        onChange={(groupKey) => {
          const target = INVENTORY_GROUPS.find((item) => item.key === groupKey)
          if (target) setTab(target.subs[0])
        }}
      />
      {group.subs.length > 1 && (
        <TabBar
          variant="pill"
          idPrefix={`inventory-${group.key}`}
          label={`Bagian ${group.label}`}
          items={group.subs.map((key) => ({
            key,
            label: INVENTORY_TAB_ITEMS.find((item) => item.key === key)?.label ?? key,
            panelId: panelId(key),
          }))}
          value={tab}
          onChange={setTab}
        />
      )}

      {group.subs.filter((key) => key === tab || visited.includes(key)).map((key) => (
        <div
          key={key}
          role="tabpanel"
          id={panelId(key)}
          aria-labelledby={
            group.subs.length > 1 ? `inventory-${group.key}-tab-${key}` : `inventory-tab-${group.key}`
          }
          hidden={key !== tab}
          tabIndex={0}
        >
          {key === 'movements' ? (
            <MovementsTab active={tab === 'movements'} />
          ) : key === 'tickets' ? (
            <TicketsTab />
          ) : key === 'asset-loans' ? (
            <AssetLoansTab />
          ) : key === 'procurement' ? (
            <ProcurementTab />
          ) : key === 'maintenance' ? (
            <MaintenanceTab />
          ) : (
            <>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
        <StatChip
          icon={<InboxOutlined />}
          label="Jenis Barang"
          value={stats.total}
          color="indigo"
          loading={itemsQuery.isPending}
          active={!lowOnly}
          onClick={() => {
            setLowOnly(false)
            pg.setPage(1)
          }}
        />
        <StatChip
          icon={<InboxOutlined />}
          label="Total Unit"
          value={stats.units}
          color="sky"
          loading={itemsQuery.isPending}
        />
        <StatChip
          icon={<WarningOutlined />}
          label="Stok Rendah"
          value={stats.low}
          color="amber"
          loading={itemsQuery.isPending}
          active={lowOnly}
          hideIfZero
          onClick={() => {
            setLowOnly(!lowOnly)
            pg.setPage(1)
          }}
        />
        <StatChip
          icon={<WarningOutlined />}
          label="Rusak"
          value={stats.damaged}
          color="rose"
          loading={itemsQuery.isPending}
          active={condition === 'light_damaged' || condition === 'heavy_damaged'}
          hideIfZero
          onClick={() => {
            setCondition(condition ? '' : 'light_damaged')
            pg.setPage(1)
          }}
        />
      </div>

      <Card style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
          <Input
            ref={searchRef}
            placeholder="Cari nama, kode, kategori, atau lokasi"
            prefix={<SearchOutlined />}
            allowClear
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              pg.setPage(1)
            }}
            style={{ flex: '1 1 240px', minWidth: 220 }}
          />
          <Select
            placeholder="Kategori"
            allowClear
            options={categoryOptions}
            value={category}
            onChange={(v) => {
              setCategory(v)
              pg.setPage(1)
            }}
            style={{ minWidth: 140 }}
          />
          <Select
            placeholder="Kondisi"
            allowClear
            options={CONDITION_OPTIONS}
            value={condition || undefined}
            onChange={(v) => {
              setCondition(v ?? '')
              pg.setPage(1)
            }}
            style={{ minWidth: 140 }}
          />
          {hasActiveFilters && (
            <Button icon={<UndoOutlined />} onClick={resetFilters}>
              Reset
            </Button>
          )}
        </div>
      </Card>

      <Card>
        {isMobile ? (
          <>
            <InventoryListMobile
              rows={paginatedRows}
              loading={itemsQuery.isPending}
              canWrite={canWrite}
              canDelete={canDelete}
              hasFilters={hasActiveFilters}
              isLow={isLow}
              onMovement={(item) => setMovementItem(item)}
              onHistory={(item) => setHistoryItem(item)}
              onEdit={openEdit}
              onDelete={handleDelete}
            />
            {rows.length > pg.pageSize && (
              <Pagination
                simple
                current={pg.page}
                pageSize={pg.pageSize}
                total={rows.length}
                onChange={pg.setPage}
                style={{ display: 'flex', justifyContent: 'center', marginTop: 14 }}
              />
            )}
          </>
        ) : (
        <Table<InventoryItem>
          rowKey="id"
          columns={columns}
          dataSource={paginatedRows}
          loading={itemsQuery.isPending}
          rowClassName={(row) => (isLow(row) ? 'student-row-risk' : '')}
          locale={{
            emptyText: (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description={hasActiveFilters ? 'Tidak ada barang yang cocok dengan filter' : 'Belum ada barang inventaris'}
              />
            ),
          }}
          pagination={pg.pagination}
          scroll={{ x: true }}
        />
        )}
      </Card>
            </>
          )}
        </div>
      ))}

      <ItemForm
        open={formOpen}
        item={editing}
        submitting={createMutation.isPending || updateMutation.isPending}
        usedCategories={Array.from(
          new Set(
            (itemsQuery.data ?? [])
              .map((i) => i.category?.trim())
              .filter((c): c is string => Boolean(c)),
          ),
        )}
        onCancel={() => setFormOpen(false)}
        onSubmit={handleSubmit}
      />

      <MovementModal open={movementItem !== null} item={movementItem} onClose={() => setMovementItem(null)} />
      <MovementDrawer item={historyItem} onClose={() => setHistoryItem(null)} />

      <ShortcutsModal open={shortcuts.isOpen} onClose={shortcuts.close} sections={shortcuts.sections} />
    </div>
  )
}
