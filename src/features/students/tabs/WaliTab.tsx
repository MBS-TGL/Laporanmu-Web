import { useMemo, useRef, useState, type Key } from 'react'
import {
  Alert,
  App,
  Button,
  Card,
  Empty,
  Grid,
  Input,
  Segmented,
  Space,
  Table,
  Tag,
  Tooltip,
  theme,
  type InputRef,
  type TableColumnsType,
} from 'antd'
import {
  CopyOutlined,
  ExclamationCircleOutlined,
  ExportOutlined,
  MessageOutlined,
  ReloadOutlined,
  SearchOutlined,
  SyncOutlined,
  ThunderboltOutlined,
  UserOutlined,
  QuestionCircleOutlined,
} from '@ant-design/icons'
import { useQuery } from '@tanstack/react-query'
import { ActionBar } from '../../../shared/components/ActionBar'
import { FilterChips } from '../../../shared/components/FilterChips'
import { SortIcon } from '../../../shared/components/SortIcon'
import { StatChip } from '../../../shared/components/StatChip'
import { StudentName } from '../../../shared/components/StudentName'
import { ClassChip } from '../../../shared/components/ClassChip'
import { WhatsAppButton } from '../../../shared/components/WhatsAppButton'
import { ExportModal, type ExportColumn } from '../../../shared/export/ExportModal'
import { WaliCards } from '../components/WaliCards'
import { ShortcutsModal } from '../../../shared/components/ShortcutsModal'
import { useTabActions } from '../../../shared/components/ActionsSlot'
import { useShortcuts, type ShortcutItem } from '../../../shared/hooks/useShortcuts'
import { useDebounce } from '../../../shared/hooks/useDebounce'
import { useUrlFilter } from '../../../shared/hooks/useUrlFilter'
import { useTablePagination } from '../../../shared/hooks/useTablePagination'
import { formatDisplayName } from '../../../shared/utils/displayName'
import { useStudentDetail } from '../useStudentDetail'
import { fetchGuardianFamilies } from '../api'
import { groupGuardianFamilies, type FamilyGroup } from '../guardianFamilies'
import type { GuardianRelation } from '../types'

const RELATION_LABEL: Record<GuardianRelation, string> = {
  father: 'Ayah',
  mother: 'Ibu',
  guardian: 'Wali',
}

const RELATION_COLOR: Record<GuardianRelation, string> = {
  father: 'blue',
  mother: 'magenta',
  guardian: 'purple',
}

const DATA_FILTER_OPTIONS = [
  { label: 'Semua', value: '' },
  { label: 'Tanpa No. HP', value: 'no-phone' },
]

/** Tab "Hub Wali" — wali agregat per keluarga (RLS: developer/admin/pengurus). */
export function WaliTab({ active }: { active: boolean }) {
  const { message } = App.useApp()
  const { token } = theme.useToken()
  const screens = Grid.useBreakpoint()
  // Prefiks `wali` agar tidak bertabrakan dengan filter `q` milik tab Santri
  // Aktif — semua tab berbagi satu query string (UI-PATTERN §11).
  const [search, setSearch] = useUrlFilter('waliSearch')
  // Filter nomor HP ikut URL supaya tautan kerja bisa dibagikan (UI-PATTERN §11).
  const [dataFilter, setDataFilter] = useUrlFilter('waliData')
  const missingPhoneOnly = dataFilter === 'no-phone'
  const debouncedSearch = useDebounce(search, 350)
  const searchInputRef = useRef<InputRef>(null)
  const [exportOpen, setExportOpen] = useState(false)
  const [exportScope, setExportScope] = useState<'filtered' | 'selected'>('filtered')

  const { open: openStudentDetail } = useStudentDetail()
  const familiesQuery = useQuery({
    queryKey: ['guardian-families'],
    queryFn: fetchGuardianFamilies,
    enabled: active,
  })

  const families = useMemo(() => groupGuardianFamilies(familiesQuery.data ?? []), [familiesQuery.data])

  const rows = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase()
    return families.filter((f) => {
      if (missingPhoneOnly && f.issues.length === 0) return false
      if (!q) return true
      return `${f.name} ${f.phone ?? ''} ${f.students.map((s) => `${s.name} ${s.class_name ?? ''}`).join(' ')}`
        .toLowerCase()
        .includes(q)
    })
  }, [families, debouncedSearch, missingPhoneOnly])

  const pg = useTablePagination(rows.length, { label: 'wali' })
  const resetPage = pg.reset

  // Tabel menerima seluruh baris: AntD yang memotong per halaman, jadi sortir
  // lokal mencakup semua hasil filter, bukan hanya sepuluh baris yang terlihat.
  // Pilihan menyimpan scope filter sendiri; berganti filter mengosongkan
  // hitungan tanpa setState di effect (pola Rekap Prestasi).
  const selectionScope = `${debouncedSearch.trim()}|${dataFilter}`
  const [selection, setSelection] = useState<{ scope: string; keys: string[] }>({
    scope: selectionScope,
    keys: [],
  })
  const selectedKeys = useMemo(
    () => (selection.scope === selectionScope ? selection.keys : []),
    [selection, selectionScope],
  )
  const selectedRows = useMemo(
    () => rows.filter((row) => selectedKeys.includes(row.key)),
    [rows, selectedKeys],
  )
  const setSelectedKeys = (next: string[] | ((keys: string[]) => string[])) => {
    setSelection((prev) => {
      const current = prev.scope === selectionScope ? prev.keys : []
      return { scope: selectionScope, keys: typeof next === 'function' ? next(current) : next }
    })
  }

  const withPhoneCount = families.filter((f) => f.phone).length
  const childCount = new Set(families.flatMap((f) => f.students.map((s) => s.id))).size
  const missingPhoneCount = families.filter((f) => f.issues.length > 0).length
  const hasActiveFilters = Boolean(search.trim()) || missingPhoneOnly
  const clearFilters = () => {
    setSearch('')
    setDataFilter('')
  }
  const filterChips = [
    ...(search.trim()
      ? [{ key: 'search', label: `Pencarian: ${search.trim()}`, onClear: () => setSearch('') }]
      : []),
    ...(missingPhoneOnly
      ? [{ key: 'no-phone', label: 'Tanpa No. HP', onClear: () => setDataFilter('') }]
      : []),
  ]
  const emptyNode = (
    <span>
      {hasActiveFilters
        ? 'Tidak ada wali yang cocok dengan filter'
        : 'Belum ada data wali. Isi data ayah, ibu, atau wali di form santri'}
      {hasActiveFilters && (
        <Button type="link" size="small" onClick={clearFilters} style={{ padding: 0, marginLeft: 6 }}>
          Reset filter
        </Button>
      )}
    </span>
  )
  // Hubungan wali bukan baris terpisah: satu keluarga bisa punya ayah dan ibu.
  // Karena itu ekspor memakai satu baris per keluarga, anggota digabung.
  const exportColumns: ExportColumn<FamilyGroup>[] = [
    { header: 'Wali', value: (r) => r.name },
    { header: 'Hubungan', value: (r) => r.relations.map((rel) => RELATION_LABEL[rel]).join(', ') },
    { header: 'No. HP', value: (r) => r.phone ?? '' },
    { header: 'Pekerjaan', value: (r) => r.occupation ?? '' },
    { header: 'Alamat', value: (r) => r.address ?? '' },
    { header: 'Anak', value: (r) => r.students.map((s) => s.name).join('; ') },
    {
      header: 'Kelas',
      value: (r) => r.students.map((s) => s.class_name).filter(Boolean).join('; '),
    },
  ]

  const copyPhone = (phone: string) => {
    void navigator.clipboard
      .writeText(phone)
      .then(() => message.success('Nomor disalin'))
      .catch(() => message.error('Gagal menyalin nomor'))
  }

  // Salin nomor keluarga terpilih sebagai daftar baris baru: siap ditempel ke
  // aplikasi pesan tanpa harus membuka satu per satu tombol WhatsApp.
  const copySelectedPhones = (targets: FamilyGroup[]) => {
    const phones = [...new Set(targets.map((f) => f.phone).filter((p): p is string => Boolean(p)))]
    if (phones.length === 0) {
      message.warning('Pilihan ini belum punya nomor HP')
      return
    }
    void navigator.clipboard
      .writeText(phones.join('\n'))
      .then(() => message.success(`${phones.length} nomor disalin`))
      .catch(() => message.error('Gagal menyalin nomor'))
  }

  const shortcutItems: ShortcutItem[] = [
    {
      keys: ['Ctrl', 'K'],
      label: 'Fokus ke pencarian',
      group: 'Navigasi',
      icon: <SearchOutlined />,
      run: () => searchInputRef.current?.focus(),
    },
    {
      keys: ['R'],
      label: 'Muat ulang data',
      group: 'Tampilan',
      icon: <ReloadOutlined />,
      run: () => void familiesQuery.refetch(),
    },
    {
      keys: ['?'],
      label: 'Buka palet pintasan',
      group: 'Tampilan',
      icon: <ThunderboltOutlined />,
      run: () => shortcuts.toggle(),
    },
  ]

  const shortcuts = useShortcuts({ items: shortcutItems, isBlocked: !active })

  const hasOccupation = families.some((f) => f.occupation)
  const hasAddress = families.some((f) => f.address)

  const occupationColumn: TableColumnsType<FamilyGroup>[number] = {
    title: 'Pekerjaan',
    dataIndex: 'occupation',
    key: 'occupation',
    width: 150,
    responsive: ['lg'],
    render: (v: string | null) => v || '-',
  }

  const addressColumn: TableColumnsType<FamilyGroup>[number] = {
    title: 'Alamat',
    dataIndex: 'address',
    key: 'address',
    width: 220,
    responsive: ['xl'],
    render: (v: string | null) => v || '-',
  }

  const sortIcon = ({ sortOrder }: { sortOrder?: 'ascend' | 'descend' | null }) => (
    <SortIcon sortOrder={sortOrder} />
  )

  const columns: TableColumnsType<FamilyGroup> = [
    {
      title: 'No',
      key: 'no',
      width: 64,
      align: 'center',
      // `render` menerima indeks per halaman, jadi nomor melanjutkan offset
      // halaman agar halaman 2 mulai dari 11, bukan kembali ke 1.
      render: (_value, _row, index) => (pg.page - 1) * pg.pageSize + index + 1,
    },
    {
      title: 'Wali',
      dataIndex: 'name',
      key: 'name',
      sorter: (a, b) => a.name.localeCompare(b.name, 'id'),
      sortIcon,
      render: (_, row) => {
        const issues = row.issues
        return (
          <Space size={6}>
            <StudentName name={row.name} />
            {issues.length > 0 && (
              <Tooltip
                trigger={['hover', 'click']}
                title={issues.join(', ')}
              >
                <ExclamationCircleOutlined
                  aria-label={issues.join(', ')}
                  style={{ color: token.colorWarning, fontSize: 12 }}
                />
              </Tooltip>
            )}
          </Space>
        )
      },
    },
    {
      title: 'Hubungan',
      key: 'relation',
      width: 120,
      render: (_, row) => (
        <Space size={4} wrap>
          {row.relations.map((r) => (
            <Tag key={r} color={RELATION_COLOR[r]} style={{ borderRadius: 6, marginInlineEnd: 0 }}>
              {RELATION_LABEL[r]}
            </Tag>
          ))}
        </Space>
      ),
    },
    {
      title: 'No. HP',
      dataIndex: 'phone',
      key: 'phone',
      width: 200,
      render: (_, row) => {
        return (
          <Space size={0}>
            <span>{row.phone ?? <span style={{ color: token.colorTextQuaternary }}>-</span>}</span>
            {row.phone && (
              <Tooltip title="Salin nomor">
                <Button type="text" size="small" icon={<CopyOutlined />} onClick={() => copyPhone(row.phone!)} />
              </Tooltip>
            )}
            <WhatsAppButton phone={row.phone} size="small" label="Buka WhatsApp" />
          </Space>
        )
      },
    },
    ...(hasOccupation ? [occupationColumn] : []),
    ...(hasAddress ? [addressColumn] : []),
    {
      title: 'Anak',
      key: 'students',
      sorter: (a, b) =>
        (a.students[0]?.name ?? '').localeCompare(b.students[0]?.name ?? '', 'id'),
      sortIcon,
      render: (_, row) =>
        row.students.length > 0 ? (
          <Space size={4} wrap>
            {row.students.map((s) => (
              <Space key={s.id} size={6} wrap>
                <StudentName name={s.name} weight={400} onClick={() => openStudentDetail(s.id)} />
                <ClassChip name={s.class_name} />
              </Space>
            ))}
          </Space>
        ) : (
          <span style={{ color: token.colorTextQuaternary }}>-</span>
        ),
    },
    {
      title: 'Aksi',
      key: 'actions',
      width: 90,
      responsive: ['md'],
      render: (_, row) => {
        const firstStudent = row.students[0]
        if (!firstStudent) return <span style={{ color: token.colorTextQuaternary }}>-</span>
        return (
          <Tooltip title={`Buka detail ${formatDisplayName(firstStudent.name)}`}>
            <Button
              type="text"
              aria-label={`Buka detail ${formatDisplayName(firstStudent.name)}`}
              icon={<UserOutlined />}
              onClick={() => openStudentDetail(firstStudent.id)}
            />
          </Tooltip>
        )
      },
    },
  ]

  const rowSelection = {
    selectedRowKeys: selectedKeys,
    onChange: (keys: Key[]) => setSelectedKeys(keys as string[]),
    selections: [
      {
        key: 'all-filtered',
        text: `Pilih semua hasil filter (${rows.length})`,
        onSelect: () => setSelectedKeys(rows.map((row) => row.key)),
      },
      Table.SELECTION_INVERT,
      { key: 'none', text: 'Kosongkan pilihan', onSelect: () => setSelectedKeys([]) },
    ],
  }

  // Aksi halaman di ujung kanan tab bar — pola sama dengan tab lain (judul & subtitle dirender shell)
  const tabActions = useTabActions(
    active,
    <Space wrap>
      <Tooltip title="Muat ulang (R)">
        <Button
          aria-label="Muat ulang data"
          icon={<SyncOutlined spin={familiesQuery.isFetching} />}
          onClick={() => void familiesQuery.refetch()}
        />
      </Tooltip>
      <Tooltip title="Shortcut keyboard (?)">
        <Button
          aria-label="Shortcut keyboard"
          icon={<QuestionCircleOutlined />}
          onClick={shortcuts.open}
        />
      </Tooltip>
    </Space>,
  )

  return (
    <div>
      {tabActions}

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
        <StatChip
          icon={<UserOutlined />}
          label="Wali Unik"
          value={families.length}
          color="indigo"
          loading={familiesQuery.isPending}
          error={familiesQuery.isError}
          hideIfZero
        />
        <StatChip
          icon={<MessageOutlined />}
          label="Ada No. HP"
          value={withPhoneCount}
          color="emerald"
          loading={familiesQuery.isPending}
          error={familiesQuery.isError}
          hideIfZero
        />
        <StatChip
          icon={<UserOutlined />}
          label="Anak dengan data wali"
          value={childCount}
          color="sky"
          loading={familiesQuery.isPending}
          error={familiesQuery.isError}
          hideIfZero
        />
        <StatChip
          icon={<ExclamationCircleOutlined />}
          label="Tanpa No. HP"
          value={missingPhoneCount}
          color="amber"
          loading={familiesQuery.isPending}
          error={familiesQuery.isError}
          active={missingPhoneOnly}
          hideIfZero
          onClick={() => {
            setDataFilter(missingPhoneOnly ? '' : 'no-phone')
            resetPage()
          }}
        />
      </div>

      <Card>
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: 12,
            paddingBottom: 14,
            marginBottom: 14,
            borderBottom: `1px dashed ${token.colorBorderSecondary}`,
          }}
        >
          <Segmented
            options={DATA_FILTER_OPTIONS}
            value={missingPhoneOnly ? 'no-phone' : ''}
            onChange={(value) => {
              setDataFilter(String(value))
              resetPage()
            }}
          />
          <Input
            ref={searchInputRef}
            placeholder="Cari nama wali / no. HP / nama anak…"
            prefix={<SearchOutlined />}
            allowClear
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              resetPage()
            }}
            style={{ flex: '1 1 220px', minWidth: 180 }}
          />
          <Button
            icon={<ExportOutlined />}
            onClick={() => {
              setExportScope('filtered')
              setExportOpen(true)
            }}
            disabled={rows.length === 0}
            style={{ marginLeft: 'auto' }}
          >
            Ekspor
          </Button>
        </div>

        <FilterChips
          chips={filterChips}
          marginTop={0}
          onClearAll={filterChips.length > 1 ? clearFilters : undefined}
        />

        {familiesQuery.isError && (
          <Alert
            type="error"
            showIcon
            style={{ marginBottom: 12, borderRadius: 10 }}
            title="Gagal memuat data wali"
            description={
              familiesQuery.error instanceof Error
                ? familiesQuery.error.message
                : 'Periksa koneksi atau hak akses, lalu coba lagi.'
            }
            action={
              <Button size="small" danger onClick={() => void familiesQuery.refetch()}>
                Coba lagi
              </Button>
            }
          />
        )}

        {!(familiesQuery.isError && families.length === 0) &&
          (screens.md === false ? (
            <WaliCards
              rows={rows}
              loading={familiesQuery.isPending}
              page={pg.page}
              pageSize={pg.pageSize}
              onPageChange={pg.setPage}
              emptyText={emptyNode}
              selectedKeys={selectedKeys}
              onToggleSelect={(key) =>
                setSelectedKeys((keys) =>
                  keys.includes(key) ? keys.filter((item) => item !== key) : [...keys, key],
                )
              }
              onDetail={openStudentDetail}
              onCopyPhone={copyPhone}
            />
          ) : (
            <Table<FamilyGroup>
              rowKey="key"
              className="students-table"
              columns={columns}
              dataSource={rows}
              loading={familiesQuery.isPending}
              rowSelection={rowSelection}
              showSorterTooltip={false}
              tableLayout="fixed"
              onChange={(_pagination, _filters, _sorter, extra) => {
                if (extra.action === 'sort') resetPage()
              }}
              locale={{
                emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={emptyNode} />,
              }}
              pagination={pg.pagination}
              scroll={{ x: true }}
            />
          ))}
      </Card>

      <ActionBar
        count={selectedRows.length}
        onClear={() => setSelectedKeys([])}
        actions={[
          {
            key: 'copy',
            label: 'Salin nomor',
            icon: <CopyOutlined />,
            onClick: () => copySelectedPhones(selectedRows),
          },
          {
            key: 'export',
            label: 'Ekspor',
            icon: <ExportOutlined />,
            onClick: () => {
              setExportScope('selected')
              setExportOpen(true)
            },
          },
        ]}
      />

      <ExportModal<FamilyGroup>
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        title="Ekspor Hub Wali"
        filename="Hub Wali"
        sheetName="Wali"
        columns={exportColumns}
        defaultScopeKey={exportScope}
        scopes={[
          {
            key: 'filtered',
            label: `Hasil filter (${rows.length})`,
            getRows: async () => rows,
          },
          {
            key: 'selected',
            label: `Terpilih (${selectedRows.length})`,
            disabled: selectedRows.length === 0,
            getRows: async () => selectedRows,
          },
        ]}
        auditTable="student_guardians"
        auditSource="OPERATIONAL"
      />

      <ShortcutsModal open={shortcuts.isOpen} onClose={shortcuts.close} sections={shortcuts.sections} />
    </div>
  )
}
