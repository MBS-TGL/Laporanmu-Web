import { useMemo, useState, type Key, type ReactNode } from 'react'
import { App, Button, Card, Dropdown, Grid, Input, Popconfirm, Select, Space, Table, Tag, Typography, theme, type TableColumnsType } from 'antd'
import { CheckCircleOutlined, ClearOutlined, DownloadOutlined, FileExcelOutlined, FileTextOutlined, QuestionCircleOutlined, SearchOutlined, SwapOutlined, TeamOutlined, UserDeleteOutlined } from '@ant-design/icons'
import dayjs from 'dayjs'
import { StatChip } from '../../../shared/components/StatChip'
import { FilterChips, type FilterChip } from '../../../shared/components/FilterChips'
import { downloadCsv } from '../../../shared/utils/csv'
import { formatDisplayName } from '../../../shared/utils/displayName'
import { useDebounce } from '../../../shared/hooks/useDebounce'
import { usePermissions } from '../../../shared/hooks/useProfile'
import { useTablePagination } from '../../../shared/hooks/useTablePagination'
import { downloadPlacementsXlsx } from '../api'
import { useClassesBrief, usePlacementCounts, usePlacements, usePlacementsExport } from '../hooks'
import { PlacementsListMobile } from './PlacementsListMobile'
import { SwapModal } from './SwapModal'
import type { Placement } from '../types'

const GENDER_LABEL: Record<string, string> = { L: 'Laki-laki', P: 'Perempuan' }
const GENDER_COLOR: Record<string, string> = { L: 'geekblue', P: 'magenta' }

type PlacementStatus = 'all' | 'unassigned' | 'assigned'

interface TabPlacementsProps {
  /** Buka modal penempatan untuk beberapa santri (bulk bar) */
  onAssign: (studentIds: string[]) => void
  /** Buka modal penempatan untuk satu santri (preset kamar asal) */
  onMoveOne: (studentId: string) => void
  /** Kosongkan penempatan satu/berapa santri */
  onEvict: (studentIds: string[]) => void
  /** Buka modal penempatan via teks (tempel daftar) */
  onOpenTextPlace?: () => void
}

export function TabPlacements({ onAssign, onMoveOne, onEvict, onOpenTextPlace }: TabPlacementsProps) {
  const { message } = App.useApp()
  const { token } = theme.useToken()
  const { canWrite } = usePermissions()
  const screens = Grid.useBreakpoint()
  const [search, setSearch] = useState('')
  // Pencarian di-debounce sebelum jadi query server (tabel ini server-paginated)
  const debouncedSearch = useDebounce(search, 300)
  const [gender, setGender] = useState<'L' | 'P' | undefined>()
  const [classId, setClassId] = useState<string | undefined>()
  const [status, setStatus] = useState<PlacementStatus>('all')
  // Tabel server-paginated: total asli dari query, di-override di prop Table.
  const pg = useTablePagination(0, { label: 'santri' })
  const [selectedKeys, setSelectedKeys] = useState<Key[]>([])
  const [swapOpen, setSwapOpen] = useState(false)

  const filters = useMemo(
    () => ({ search: debouncedSearch || undefined, gender, classId, placement: status, page: pg.page, pageSize: pg.pageSize }),
    [debouncedSearch, gender, classId, status, pg.page, pg.pageSize],
  )

  const query = usePlacements(filters)
  const countsQuery = usePlacementCounts()
  const classesQuery = useClassesBrief()

  const counts = countsQuery.data
  const total = (counts?.assigned ?? 0) + (counts?.unassigned ?? 0)

  const resetPage = () => pg.setPage(1)

  const filterChips = useMemo<FilterChip[]>(() => {
    const chips: FilterChip[] = []
    if (search)
      chips.push({
        key: 'search',
        label: `Cari: "${search}"`,
        onClear: () => {
          setSearch('')
          pg.setPage(1)
        },
      })
    if (classId) {
      const name = (classesQuery.data ?? []).find((c) => c.id === classId)?.name ?? classId
      chips.push({
        key: 'class',
        label: `Kelas: ${name}`,
        onClear: () => {
          setClassId(undefined)
          pg.setPage(1)
        },
      })
    }
    if (gender) {
      chips.push({
        key: 'gender',
        label: `Gender: ${GENDER_LABEL[gender]}`,
        onClear: () => {
          setGender(undefined)
          pg.setPage(1)
        },
      })
    }
    if (status !== 'all') {
      chips.push({
        key: 'status',
        label: status === 'assigned' ? 'Sudah ditempatkan' : 'Belum ditempatkan',
        onClear: () => {
          setStatus('all')
          pg.setPage(1)
        },
      })
    }
    return chips
  }, [search, classId, gender, status, classesQuery.data, pg])

  const statusChip = (
    key: PlacementStatus,
    label: string,
    value: number,
    color: 'indigo' | 'amber' | 'emerald',
    icon: ReactNode,
  ) => (
    <StatChip
      icon={icon}
      label={label}
      value={value}
      color={color}
      loading={countsQuery.isLoading}
      active={status === key}
      onClick={() => {
        setStatus((prev) => (prev === key ? 'all' : key))
        pg.setPage(1)
      }}
    />
  )

  // ------------------------------------------------------------
  // Export penempatan — CSV & Excel, mengikuti filter aktif di tab ini
  // ------------------------------------------------------------
  const exportMutation = usePlacementsExport()
  const handleExport = (format: 'csv' | 'xlsx') => {
    exportMutation.mutate(
      { search: debouncedSearch || undefined, gender, classId, placement: status },
      {
        onSuccess: (data) => {
          if (data.length === 0) {
            message.warning('Tidak ada data penempatan untuk diekspor')
            return
          }
          if (format === 'xlsx') {
            void downloadPlacementsXlsx(data)
          } else {
            downloadCsv(
              `penempatan-santri-${dayjs().format('YYYY-MM-DD')}.csv`,
              ['Nama Santri', 'Kelas', 'Gender', 'Asrama'],
              data.map((p) => [
                p.name,
                p.classes?.name ?? '',
                p.gender ? (GENDER_LABEL[p.gender] ?? p.gender) : '',
                p.dorms?.name ?? '',
              ]),
            )
          }
          message.success(`${data.length} baris penempatan diekspor`)
        },
        onError: (err: Error) => message.error(err.message || 'Gagal mengekspor penempatan'),
      },
    )
  }

  const columns: TableColumnsType<Placement> = useMemo(() => [
    {
      title: 'Nama Santri',
      dataIndex: 'name',
      key: 'name',
      render: (_, row) => <span style={{ fontWeight: 500 }}>{formatDisplayName(row.name)}</span>,
    },
    {
      title: 'Kelas',
      key: 'class',
      render: (_, row) => row.classes?.name ?? '-',
      responsive: ['md'],
    },
    {
      title: 'Gender',
      dataIndex: 'gender',
      key: 'gender',
      width: 110,
      render: (v: string | null) =>
        v ? <Tag color={GENDER_COLOR[v]}>{GENDER_LABEL[v] ?? v}</Tag> : '-',
      responsive: ['md'],
    },
    {
      title: 'Asrama',
      key: 'dorm',
      render: (_, row) =>
        row.dorms?.name ? (
          <Tag color="green">{formatDisplayName(row.dorms.name)}</Tag>
        ) : (
          <Tag>Belum ditempatkan</Tag>
        ),
    },
    {
      title: 'Aksi',
      key: 'actions',
      width: 150,
      render: (_, row) =>
        canWrite ? (
          <Space size="small">
            <Button type="text" size="small" icon={<SwapOutlined />} onClick={() => onMoveOne(row.id)}>
              {row.dorm_id ? 'Pindah' : 'Tempatkan'}
            </Button>
            {row.dorm_id && (
              <Popconfirm
                title="Kosongkan penempatan santri ini?"
                onConfirm={() => {
                  onEvict([row.id])
                  setSelectedKeys((prev) => prev.filter((k) => k !== row.id))
                }}
                okText="Kosongkan"
                cancelText="Batal"
              >
                <Button type="text" size="small" danger icon={<UserDeleteOutlined />} />
              </Popconfirm>
            )}
          </Space>
        ) : (
          <span style={{ color: '#bbb' }}>—</span>
        ),
    },
  ], [canWrite, onEvict, onMoveOne, setSelectedKeys])

  return (
    <div>
      <Space wrap style={{ marginBottom: 16 }}>
        {statusChip('all', 'Total Santri', total, 'indigo', <TeamOutlined />)}
        {statusChip('unassigned', 'Belum Ditempatkan', counts?.unassigned ?? 0, 'amber', <QuestionCircleOutlined />)}
        {statusChip('assigned', 'Sudah Ditempatkan', counts?.assigned ?? 0, 'emerald', <CheckCircleOutlined />)}
      </Space>

      <Card>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            flexWrap: 'wrap',
            marginBottom: 14,
            paddingBottom: 14,
            borderBottom: `1px dashed ${token.colorBorderSecondary}`,
          }}
        >
          <Input
            placeholder="Cari nama santri…"
            prefix={<SearchOutlined />}
            allowClear
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              resetPage()
            }}
            style={{ flex: '1 1 160px', minWidth: 150 }}
          />
          <Select
            placeholder="Kelas"
            allowClear
            showSearch
            optionFilterProp="label"
            style={{ flex: '1 1 0', minWidth: 110 }}
            value={classId}
            onChange={(v) => {
              setClassId(v)
              resetPage()
            }}
            loading={classesQuery.isLoading}
            options={(classesQuery.data ?? []).map((c) => ({ value: c.id, label: c.name }))}
          />
          <Select
            placeholder="Gender"
            allowClear
            style={{ flex: '1 1 0', minWidth: 110 }}
            value={gender}
            onChange={(v) => {
              setGender(v)
              resetPage()
            }}
            options={[
              { value: 'L', label: 'Laki-laki' },
              { value: 'P', label: 'Perempuan' },
            ]}
          />
          <div style={{ display: 'flex', gap: 8, marginInlineStart: 'auto' }}>
            {canWrite && (
              <Button icon={<SwapOutlined />} onClick={() => setSwapOpen(true)}>
                Tukar Kamar
              </Button>
            )}
            {canWrite && onOpenTextPlace && (
              <Button icon={<FileTextOutlined />} onClick={onOpenTextPlace}>
                Tempel Teks
              </Button>
            )}
            <Dropdown
              menu={{
                items: [
                  { key: 'csv', icon: <FileTextOutlined />, label: 'Export CSV' },
                  { key: 'xlsx', icon: <FileExcelOutlined />, label: 'Export Excel' },
                ],
                onClick: ({ key }) => handleExport(key as 'csv' | 'xlsx'),
              }}
            >
              <Button icon={<DownloadOutlined />} loading={exportMutation.isPending}>
                Export
              </Button>
            </Dropdown>
          </div>
        </div>
        <FilterChips chips={filterChips} marginTop={0} />

        {selectedKeys.length > 0 && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              flexWrap: 'wrap',
              padding: '8px 12px',
              marginBottom: 12,
              borderRadius: 10,
              background: token.colorPrimaryBg,
              border: `1px solid ${token.colorPrimaryBorder}`,
            }}
          >
            <Typography.Text strong style={{ fontSize: 12.5 }}>
              {selectedKeys.length} santri dipilih
            </Typography.Text>
            {canWrite && (
              <>
                <Button
                  type="primary"
                  size="small"
                  onClick={() => onAssign(selectedKeys.map(String))}
                >
                  Tempatkan
                </Button>
                <Popconfirm
                  title={`Kosongkan penempatan ${selectedKeys.length} santri?`}
                  onConfirm={() => {
                    onEvict(selectedKeys.map(String))
                    setSelectedKeys([])
                  }}
                  okText="Kosongkan"
                  cancelText="Batal"
                >
                  <Button size="small" icon={<UserDeleteOutlined />}>
                    Kosongkan
                  </Button>
                </Popconfirm>
              </>
            )}
            <Button type="text" size="small" icon={<ClearOutlined />} onClick={() => setSelectedKeys([])}>
              Bersihkan
            </Button>
          </div>
        )}

        {screens.md === false ? (
          <PlacementsListMobile
            rows={query.data?.data ?? []}
            loading={query.isPending}
            canWrite={canWrite}
            selectedKeys={selectedKeys}
            onSelectChange={setSelectedKeys}
            page={pg.page}
            pageSize={pg.pageSize}
            total={query.data?.total ?? 0}
            onPageChange={(page, pageSize) => {
              pg.setPage(page)
              pg.setPageSize(pageSize)
              setSelectedKeys([])
            }}
            onMoveOne={onMoveOne}
            onEvict={onEvict}
          />
        ) : (
          <Table<Placement>
            rowKey="id"
            columns={columns}
            dataSource={query.data?.data ?? []}
            loading={query.isPending}
            rowSelection={{ selectedRowKeys: selectedKeys, onChange: setSelectedKeys }}
            pagination={{ ...pg.pagination, total: query.data?.total ?? 0, onChange: (p, ps) => {
              pg.setPage(p)
              pg.setPageSize(ps)
              setSelectedKeys([])
            } }}
            scroll={{ x: true }}
          />
        )}
      </Card>

      <SwapModal open={swapOpen} onClose={() => setSwapOpen(false)} />
    </div>
  )
}
