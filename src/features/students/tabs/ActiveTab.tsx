import type { Dispatch, RefObject, SetStateAction } from 'react'
import {
  Alert,
  Badge,
  Button,
  Card,
  Dropdown,
  Empty,
  Grid,
  Input,
  Segmented,
  Select,
  Space,
  Table,
  Tooltip,
  theme,
  type InputRef,
  type MenuProps,
  type TableColumnsType,
  type TableProps,
} from 'antd'
import {
  CheckSquareOutlined,
  CloseOutlined,
  EyeInvisibleOutlined,
  EyeOutlined,
  ExportOutlined,
  FileExcelOutlined,
  IdcardOutlined,
  InboxOutlined,
  ManOutlined,
  MoreOutlined,
  PlusOutlined,
  QrcodeOutlined,
  QuestionCircleOutlined,
  SafetyCertificateOutlined,
  SearchOutlined,
  SlidersOutlined,
  SwapOutlined,
  SyncOutlined,
  TagsOutlined,
  WhatsAppOutlined,
  WomanOutlined,
} from '@ant-design/icons'
import { ActionBar } from '../../../shared/components/ActionBar'
import { FilterChips, type FilterChip } from '../../../shared/components/FilterChips'
import { useTabActions } from '../../../shared/components/ActionsSlot'
import { RISK_THRESHOLD } from '../api'
import { StatsRow } from '../components/StatsRow'
import { ViewActions } from '../components/ViewActions'
import { ActiveCards } from '../components/ActiveCards'
import type { ListView } from '../listView'
import type { SavedView } from '../savedViews'
import type { useShortcuts } from '../../../shared/hooks/useShortcuts'
import { SORT_OPTIONS, MISSING_OPTIONS, POINT_OPTIONS } from './StudentOptions'
import type {
  useClassesBrief,
  useDormsBrief,
  useBulkDeleteStudents,
  useGenerateStudentPins,
  useStudents,
} from '../hooks'
import type {
  Gender,
  MissingField,
  PointMode,
  SortOption,
  Student,
  StudentStats,
  StudentStatus,
  WafaMode,
} from '../types'
import { WAFA_OPTIONS } from '../types'

// Alumni (graduated) tidak termasuk — dikelola di AlumniPage; tab Arsip punya pintunya sendiri
const STATUS_OPTIONS = [
  { label: 'Aktif', value: 'active' },
  { label: 'Pindah', value: 'transferred' },
  { label: 'Keluar', value: 'left' },
]

const GENDER_TABS = [
  { label: 'Semua', value: '' },
  { label: 'Putra', value: 'L', icon: <ManOutlined /> },
  { label: 'Putri', value: 'P', icon: <WomanOutlined /> },
]

interface ActiveTabProps {
  /** true saat tab ini aktif — wajib untuk gate portal aksi tab bar */
  active: boolean
  studentsQuery: ReturnType<typeof useStudents>
  stats: StudentStats | undefined
  statsPending: boolean
  statsError: boolean
  onRetryStats: () => void
  isRefreshing: boolean
  shortcuts: ReturnType<typeof useShortcuts>
  headerMenu: MenuProps
  columns: TableColumnsType<Student>
  classesQuery: ReturnType<typeof useClassesBrief>
  dormsQuery: ReturnType<typeof useDormsBrief>
  pagination: TableProps<Student>['pagination']
  privacy: boolean
  searchInputRef: RefObject<InputRef | null>
  allStudents: Student[]
  rows: Student[]
  paginatedRows: Student[]
  totalActive: number
  isTruncated: boolean
  canWrite: boolean
  canDelete: boolean
  noPinCount: number
  noWafaCount: number
  setCardStudents: Dispatch<SetStateAction<Student[] | null>>
  setMoveOpen: Dispatch<SetStateAction<boolean>>
  setGraduateOpen: Dispatch<SetStateAction<boolean>>
  setWaOpen: Dispatch<SetStateAction<boolean>>
  setScanOpen: Dispatch<SetStateAction<boolean>>
  bulkDeleteMutation: ReturnType<typeof useBulkDeleteStudents>
  generatePinsMutation: ReturnType<typeof useGenerateStudentPins>
  filters: {
    // Setter menerima nilai langsung: filter hidup di URL, bukan di useState dengan updater.
    search: string; setSearch: (v: string) => void
    status: StudentStatus | ''; setStatus: (v: StudentStatus | '') => void
    gender: Gender | undefined; setGender: (v: Gender | undefined) => void
    classId: string | undefined; setClassId: (v: string | undefined) => void
    dormId: string | undefined; setDormId: (v: string | undefined) => void
    tag: string | undefined; setTag: (v: string | undefined) => void
    sortBy: SortOption | undefined; setSortBy: (v: SortOption | undefined) => void
    missing: MissingField | undefined; setMissing: (v: MissingField | undefined) => void
    pointMode: PointMode | undefined; setPointMode: (v: PointMode | undefined) => void
    wafaMode: WafaMode | undefined; setWafaMode: (v: WafaMode | undefined) => void
    showAdvanced: boolean; setShowAdvanced: Dispatch<SetStateAction<boolean>>
    clearAllFilters: () => void
    advFilterCount: number; filterChips: FilterChip[]; tagOptions: { value: string; label: string }[]
  }
  /** Tampilan daftar berbasis URL + tampilan tersimpan milik pengguna. */
  views: {
    view: ListView
    savedViews: SavedView[]
    setSaveViewOpen: Dispatch<SetStateAction<boolean>>
    applyQuery: (query: string) => void
    removeView: (id: string) => void
  }
  selection: {
    selectedIds: string[]; setSelectedIds: Dispatch<SetStateAction<string[]>>
    selectedStudents: Student[]; selectedIdSet: Set<string>; alreadyPinned: number
    toggleSelectAll: () => void; allFilteredSelected: boolean
  }
  actions: {
    togglePrivacy: () => void; toggleGender: (g: Gender) => void; togglePointMode: (m: PointMode) => void
    toggleMissing: (m: MissingField) => void; toggleWafa: (m: WafaMode) => void
    handleWorstClass: (id: string) => void; handleWorstCompleteness: (id: string) => void
    handleRefresh: () => void; handleTableChange: TableProps<Student>['onChange']
    openCreate: () => void; openImport: () => void; openExport: (scope: 'filtered' | 'selected') => void
    bulkArchive: (ids: string[]) => void; bulkGeneratePins: (ids: string[]) => void
    openLabel: () => void
    cardActions: { onDetail: (s: Student) => void; onCard: (s: Student) => void; onEdit: (s: Student) => void; onDelete: (id: string) => void }
  }
}

/** Toolbar, chip statistik, tabel, dan bar aksi massal tab Santri Aktif — state & query tetap di StudentsPage */
export function ActiveTab({
  active, studentsQuery, stats, statsPending, statsError, onRetryStats, isRefreshing, shortcuts,
  headerMenu, columns,
  classesQuery, dormsQuery, pagination, privacy, searchInputRef, allStudents, rows, paginatedRows,
  totalActive, isTruncated, canWrite, canDelete, noPinCount, noWafaCount, setCardStudents,
  setMoveOpen, setGraduateOpen, setWaOpen, setScanOpen, bulkDeleteMutation, generatePinsMutation,
  filters, selection, actions, views,
}: ActiveTabProps) {
  const {
    search, setSearch, status, setStatus, gender, setGender, classId, setClassId, dormId, setDormId,
    tag, setTag, sortBy, setSortBy, missing, setMissing, pointMode, setPointMode, wafaMode, setWafaMode,
    showAdvanced, setShowAdvanced, clearAllFilters, advFilterCount, filterChips, tagOptions,
  } = filters
  const { savedViews, setSaveViewOpen, applyQuery, removeView } = views
  const {
    selectedIds, setSelectedIds, selectedStudents, selectedIdSet, alreadyPinned, toggleSelectAll, allFilteredSelected,
  } = selection
  const {
    togglePrivacy, toggleGender, togglePointMode, toggleMissing, toggleWafa, handleWorstClass,
    handleWorstCompleteness, handleRefresh, handleTableChange, openCreate, openImport, openExport,
    bulkArchive, bulkGeneratePins, openLabel, cardActions,
  } = actions
  const { token } = theme.useToken()
  const screens = Grid.useBreakpoint()

  // Aksi halaman di ujung kanan tab bar (judul & subtitle ada di shell, di atas tab bar)
  const tabActions = useTabActions(
    active,
    <Space wrap>
      <Tooltip title="Muat ulang (R)">
        <Button
          aria-label="Muat ulang data"
          icon={<SyncOutlined spin={isRefreshing} />}
          onClick={handleRefresh}
        />
      </Tooltip>
      <Dropdown
        menu={headerMenu}
        trigger={['click']}
        placement="bottomRight"
        overlayStyle={{ minWidth: 300 }}
      >
        <Tooltip title="Menu lainnya">
          <Button aria-label="Menu lainnya" icon={<MoreOutlined />} />
        </Tooltip>
      </Dropdown>
      <Tooltip title="Scan QR kartu (S)">
        <Button
          aria-label="Scan QR kartu santri"
          icon={<QrcodeOutlined />}
          onClick={() => setScanOpen(true)}
        />
      </Tooltip>
      <Tooltip title="Shortcut keyboard (?)">
        <Button aria-label="Shortcut keyboard" icon={<QuestionCircleOutlined />} onClick={shortcuts.open} />
      </Tooltip>
      <Tooltip title="Mode privasi (P)">
        <Button
          aria-label="Ubah mode privasi"
          icon={privacy ? <EyeInvisibleOutlined /> : <EyeOutlined />}
          onClick={togglePrivacy}
          style={
            privacy
              ? {
                  background: token.colorWarningBg,
                  borderColor: token.colorWarningBorder,
                  color: token.colorWarningTextActive,
                }
              : undefined
          }
        />
      </Tooltip>
      {canWrite && (
        <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
          Tambah Santri
        </Button>
      )}
    </Space>,
  )

  return (
    <div>
      {tabActions}
      <StatsRow
        stats={stats}
        loading={statsPending}
        error={statsError}
        onRetry={onRetryStats}
        gender={gender}
        pointMode={pointMode}
        missing={missing}
        wafaMode={wafaMode}
        noPinCount={noPinCount}
        noWafaCount={noWafaCount}
        onGenderToggle={toggleGender}
        onPointMode={togglePointMode}
        onMissing={toggleMissing}
        onWafaMode={toggleWafa}
        onWorstClass={handleWorstClass}
        onWorstCompleteness={handleWorstCompleteness}
      />

      <Card>
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 12,
            marginBottom: 14,
            paddingBottom: 14,
            borderBottom: `1px dashed ${token.colorBorderSecondary}`,
          }}
        >
          <Segmented
            options={STATUS_OPTIONS}
            value={status}
            onChange={(v) => setStatus(v as StudentStatus | '')}
          />
          <Segmented
            options={GENDER_TABS}
            value={gender ?? ''}
            onChange={(v) => setGender(v === '' ? undefined : (v as Gender))}
          />
          <Input
            ref={searchInputRef}
            placeholder="Cari nama / kode / NISN / wali / telepon…"
            prefix={<SearchOutlined />}
            allowClear
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ flex: '1 1 160px', minWidth: 150 }}
          />
          <Tooltip title="Pilih semua hasil filter atau batal (Ctrl+A)">
            <Button icon={<CheckSquareOutlined />} type={allFilteredSelected ? 'primary' : 'default'} onClick={toggleSelectAll}>
              {selectedIds.length > 0 ? `${selectedIds.length} Terpilih` : 'Pilih'}
            </Button>
          </Tooltip>
          <Badge count={advFilterCount} size="small" offset={[-6, 6]}>
            <Button
              icon={<SlidersOutlined />}
              type={showAdvanced ? 'primary' : 'default'}
              onClick={() => setShowAdvanced((v) => !v)}
            >
              Lainnya
            </Button>
          </Badge>
          {/* Aksi atas filter, bukan aksi halaman: karena itu duduk di baris filter,
              bukan di header bersama "Tambah Santri". */}
          <ViewActions
            savedViews={savedViews}
            onOpenSave={() => setSaveViewOpen(true)}
            onApply={applyQuery}
            onRemove={removeView}
            canSave={rows.length > 0}
          />
        </div>

        {showAdvanced && (
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              gap: 8,
              marginTop: 12,
              marginBottom: 12,
            }}
          >
            <Select
              placeholder="Kelas"
              allowClear
              style={{ flex: '1 1 0', minWidth: 110 }}
              value={classId}
              onChange={setClassId}
              loading={classesQuery.isPending}
              options={(classesQuery.data ?? []).map((c) => ({ value: c.id, label: c.name }))}
            />
            <Select
              placeholder="Asrama"
              allowClear
              showSearch
              style={{ flex: '1 1 0', minWidth: 110 }}
              value={dormId}
              onChange={setDormId}
              loading={dormsQuery.isPending}
              options={(dormsQuery.data ?? []).map((d) => ({ value: d.id, label: d.name }))}
            />
            <Select
              placeholder="Urutkan"
              allowClear
              style={{ flex: '1 1 0', minWidth: 110 }}
              value={sortBy}
              onChange={setSortBy}
              options={SORT_OPTIONS}
            />
            <Select
              placeholder="Kelengkapan data"
              allowClear
              style={{ flex: '1 1 0', minWidth: 110 }}
              value={missing}
              onChange={setMissing}
              options={MISSING_OPTIONS}
            />
            <Select
              placeholder="Label / Tag"
              allowClear
              showSearch
              style={{ flex: '1 1 0', minWidth: 110 }}
              value={tag}
              onChange={setTag}
              options={tagOptions}
            />
            <Select
              placeholder="Filter poin"
              allowClear
              style={{ flex: '1 1 0', minWidth: 110 }}
              value={pointMode}
              onChange={setPointMode}
              options={POINT_OPTIONS}
            />
            <Select
              placeholder="Status Wafa"
              allowClear
              style={{ flex: '1 1 0', minWidth: 110 }}
              value={wafaMode}
              onChange={setWafaMode}
              options={WAFA_OPTIONS}
            />
            {/* Reset menempel di ujung baris yang sama, bukan terlempar ke baris baru */}
            <Button icon={<CloseOutlined />} onClick={clearAllFilters} style={{ marginLeft: 'auto' }}>
              Reset
            </Button>
          </div>
        )}

        <FilterChips chips={filterChips} marginTop={showAdvanced ? 0 : 12} />

        {studentsQuery.isError && (
          <Alert
            type="error"
            showIcon
            style={{ marginBottom: 12, borderRadius: 10 }}
            message="Gagal memuat data santri"
            description={studentsQuery.error?.message}
            action={
              <Button size="small" danger onClick={() => void studentsQuery.refetch()}>
                Coba lagi
              </Button>
            }
          />
        )}

        {isTruncated && (
          <Alert
            type="warning"
            showIcon
            style={{ marginBottom: 12, borderRadius: 10 }}
            message={`Menampilkan ${allStudents.length.toLocaleString('id')} dari ${totalActive.toLocaleString('id')} santri`}
            description="Daftar dibatasi 1.000 santri. Gunakan filter atau pencarian untuk melihat santri lainnya. Ekspor tetap mencakup seluruh data yang cocok."
          />
        )}

        {screens.md === false ? <ActiveCards rows={paginatedRows} loading={studentsQuery.isPending} error={studentsQuery.isError} privacy={privacy} selectedIds={selectedIds} setSelectedIds={setSelectedIds} canWrite={canWrite} canDelete={canDelete} actions={cardActions} /> : (
        <Table<Student>
          rowKey="id"
          className="students-table"
          columns={columns}
          dataSource={paginatedRows}
          loading={studentsQuery.isPending}
          onChange={handleTableChange}
          showSorterTooltip={false}
          rowClassName={(row) => (row.total_points <= RISK_THRESHOLD ? 'student-row-risk' : '')}
          locale={{
            emptyText: (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description={
                  studentsQuery.isError
                    ? 'Data santri gagal dimuat'
                    : allStudents.length > 0
                      ? 'Tidak ada santri yang cocok dengan filter'
                      : 'Belum ada santri'
                }
              >
                {!studentsQuery.isError && allStudents.length === 0 && !studentsQuery.isPending && (
                  <Space>
                    <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
                      Tambah Santri
                    </Button>
                    <Button icon={<FileExcelOutlined />} onClick={openImport}>
                      Impor Data
                    </Button>
                  </Space>
                )}
              </Empty>
            ),
          }}
          rowSelection={
            canWrite
              ? {
                  selectedRowKeys: selectedIds,
                  onChange: (keys) => setSelectedIds(keys as string[]),
                  selections: [
                    {
                      key: 'all-filtered',
                      text: `Pilih semua hasil filter (${rows.length} santri)`,
                      onSelect: () => setSelectedIds(rows.map((r) => r.id)),
                    },
                    Table.SELECTION_INVERT,
                    {
                      key: 'none',
                      text: 'Kosongkan pilihan',
                      onSelect: () => setSelectedIds([]),
                    },
                  ],
                }
              : undefined
          }
          pagination={pagination}
          scroll={{ x: true }}
        />
        )}
      </Card>

      {/* Bar aksi massal — muncul saat ada siswa yang dipilih */}
      <ActionBar
        count={selectedIds.length}
        onClear={() => setSelectedIds([])}
        actions={[
          { key: 'export', label: 'Ekspor', icon: <ExportOutlined />, onClick: () => openExport('selected') },
          { key: 'card', label: 'Kartu', icon: <IdcardOutlined />, onClick: () => setCardStudents(selectedStudents) },
          { key: 'label', label: 'Label', icon: <TagsOutlined />, hidden: !canWrite, onClick: openLabel },
          {
            key: 'pin',
            label: 'Buat PIN',
            icon: <QuestionCircleOutlined />,
            hidden: !canWrite,
            loading: generatePinsMutation.isPending,
            confirm: {
              title: `Buat PIN untuk ${selectedIds.length} santri terpilih?`,
              description:
                alreadyPinned > 0
                  ? `PIN 6 digit akan dibuat otomatis. ${alreadyPinned} santri yang sudah punya PIN akan diganti, kartu yang sudah tercetak harus dicetak ulang.`
                  : 'PIN 6 digit akan dibuat otomatis untuk masuk portal wali.',
              okText: 'Ya, Buat PIN',
            },
            onClick: () => bulkGeneratePins([...selectedIdSet]),
          },
          { key: 'move', label: 'Kelas', icon: <SwapOutlined />, hidden: !canWrite, onClick: () => setMoveOpen(true) },
          { key: 'graduate', label: 'Luluskan', icon: <SafetyCertificateOutlined />, hidden: !canWrite, onClick: () => setGraduateOpen(true) },
          { key: 'wa', label: 'WA', icon: <WhatsAppOutlined />, hidden: !canWrite, onClick: () => setWaOpen(true) },
          {
            key: 'archive',
            label: 'Arsipkan',
            icon: <InboxOutlined />,
            hidden: !canWrite,
            loading: bulkDeleteMutation.isPending,
            confirm: {
              title: `Arsipkan ${selectedIds.length} santri terpilih?`,
              description: 'Data akan dipindah ke tab Arsip dan bisa dipulihkan kapan saja.',
              okText: 'Ya, Arsipkan',
            },
            onClick: () => bulkArchive(selectedIds),
          },
        ]}
      />
    </div>
  )
}
