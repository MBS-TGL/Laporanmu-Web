import { useCallback, useEffect, useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  Alert,
  Button,
  Grid,
  Input,
  Select,
  Table,
  theme,
  type TableColumnsType,
} from 'antd'
import { ReloadOutlined, SearchOutlined } from '@ant-design/icons'
import { CardList, CardRow } from '../../../shared/components/CardList'
import { useTablePagination } from '../../../shared/hooks/useTablePagination'
import { useSearchField } from '../../../shared/view/useUrlView'
import {
  filterAssignmentHistory,
  historyYears,
} from '../assignmentGroups'
import { HISTORY_SEARCH_PARAM, HISTORY_YEAR_PARAM } from '../organizationView'
import type { PositionAssignment } from '../types'

interface HistoryAssignmentsViewProps {
  rows: PositionAssignment[]
  loading: boolean
  error: unknown
  onRetry: () => void
}

export function HistoryAssignmentsView({
  rows,
  loading,
  error,
  onRetry,
}: HistoryAssignmentsViewProps) {
  const { token } = theme.useToken()
  const screens = Grid.useBreakpoint()
  const isMobile = !screens.md
  const [searchParams, setSearchParams] = useSearchParams()
  const urlSearch = searchParams.get(HISTORY_SEARCH_PARAM) ?? ''
  const yearId = searchParams.get(HISTORY_YEAR_PARAM) ?? ''

  const setParam = useCallback(
    (key: string, value: string) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev)
          if (value) next.set(key, value)
          else next.delete(key)
          return next
        },
        { replace: true, preventScrollReset: true },
      )
    },
    [setSearchParams],
  )
  const setSearchParam = useCallback(
    (patch: { search: string }) => setParam(HISTORY_SEARCH_PARAM, patch.search),
    [setParam],
  )
  const { search, setSearch } = useSearchField(urlSearch, setSearchParam)

  const years = useMemo(() => historyYears(rows), [rows])
  const visible = useMemo(
    () => filterAssignmentHistory(rows, { search, yearId }),
    [rows, search, yearId],
  )
  const pg = useTablePagination(visible.length, { label: 'penugasan' })
  const resetPage = pg.reset
  useEffect(() => {
    resetPage()
  }, [search, yearId, resetPage])

  if (error) {
    return (
      <Alert
        type="error"
        showIcon
        message="Riwayat penugasan gagal dimuat"
        description={(error as Error)?.message}
        action={
          <Button icon={<ReloadOutlined />} onClick={onRetry}>
            Coba lagi
          </Button>
        }
        style={{ borderRadius: 10 }}
      />
    )
  }

  const columns: TableColumnsType<PositionAssignment> = [
    {
      title: 'Tahun Ajaran',
      key: 'year',
      width: 140,
      render: (_, row) => (
        <span style={{ whiteSpace: 'nowrap' }}>{row.academic_years?.name ?? '-'}</span>
      ),
    },
    {
      title: 'Jabatan',
      key: 'position',
      width: 230,
      render: (_, row) => (
        <span
          style={{
            display: 'block',
            fontWeight: 600,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
          title={row.staff_positions?.label ?? '-'}
        >
          {row.staff_positions?.label ?? '-'}
        </span>
      ),
    },
    {
      title: 'Pegawai',
      key: 'employee',
      render: (_, row) => (
        <span
          style={{
            display: 'block',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
          title={row.employees?.name ?? '-'}
        >
          {row.employees?.name ?? '-'}
        </span>
      ),
    },
    {
      title: 'Masa Tugas',
      key: 'period',
      width: 210,
      responsive: ['lg'],
      render: (_, row) => {
        if (!row.started_at && !row.ended_at) return '-'
        return (
          <span style={{ whiteSpace: 'nowrap' }}>
            {row.started_at ? formatDate(row.started_at) : '-'} s.d.{' '}
            {row.ended_at ? formatDate(row.ended_at) : 'sekarang'}
          </span>
        )
      },
    },
    {
      title: 'Nomor SK',
      key: 'decree_no',
      width: 150,
      responsive: ['xl'],
      render: (_, row) => row.decree_no || '-',
    },
  ]

  const emptyText =
    rows.length > 0
      ? 'Tidak ada penugasan yang cocok dengan filter'
      : 'Belum ada riwayat penugasan lintas tahun'

  return (
    <div>
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: 12,
          alignItems: 'center',
          paddingBottom: 14,
          marginBottom: 14,
          borderBottom: `1px dashed ${token.colorBorderSecondary}`,
        }}
      >
        <Input
          placeholder="Cari pegawai, jabatan, atau nomor SK"
          prefix={<SearchOutlined />}
          allowClear
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label="Cari riwayat penugasan"
          style={{ flex: '1 1 220px', minWidth: 0, maxWidth: 340 }}
        />
        <Select
          allowClear
          placeholder="Semua tahun"
          value={yearId || undefined}
          onChange={(v) => setParam(HISTORY_YEAR_PARAM, v ?? '')}
          options={years.map((year) => ({ value: year.id, label: year.name }))}
          style={{ width: 170, maxWidth: '100%' }}
          aria-label="Filter tahun ajaran"
        />
      </div>

      {isMobile ? (
        <CardList<PositionAssignment>
          items={visible}
          getKey={(row) => row.id}
          loading={loading}
          emptyText={emptyText}
          pagination={{ page: pg.page, pageSize: pg.pageSize, onPageChange: pg.setPage }}
          renderRow={(row) => (
            <CardRow
              title={row.staff_positions?.label ?? '-'}
              subtitle={row.employees?.name ?? '-'}
              fields={[
                { label: 'Tahun', value: row.academic_years?.name ?? '-' },
                {
                  label: 'Masa tugas',
                  value: `${row.started_at ? formatDate(row.started_at) : '-'} s.d. ${
                    row.ended_at ? formatDate(row.ended_at) : 'sekarang'
                  }`,
                },
                { label: 'SK', value: row.decree_no || '-' },
              ]}
            />
          )}
        />
      ) : (
        <Table<PositionAssignment>
          rowKey="id"
          size="middle"
          tableLayout="fixed"
          columns={columns}
          dataSource={visible}
          loading={loading}
          pagination={pg.pagination}
          locale={{ emptyText }}
        />
      )}
    </div>
  )
}

function formatDate(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })
}
