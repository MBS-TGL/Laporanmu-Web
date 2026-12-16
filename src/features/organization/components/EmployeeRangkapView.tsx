import { useCallback, useEffect, useMemo } from 'react'
import {
  Alert,
  Button,
  Grid,
  Input,
  Table,
  Tag,
  theme,
  type TableColumnsType,
} from 'antd'
import { ReloadOutlined, SearchOutlined } from '@ant-design/icons'
import { CardList as CardListView, CardRow } from '../../../shared/components/CardList'
import { useTablePagination } from '../../../shared/hooks/useTablePagination'
import { useSearchField } from '../../../shared/view/useUrlView'
import { useSearchParams } from 'react-router-dom'
import { EMPLOYEE_SEARCH_PARAM } from '../organizationView'
import {
  filterEmployeeGroups,
  groupAssignmentsByEmployee,
  type EmployeeAssignmentGroup,
} from '../assignmentGroups'
import type { PositionAssignment } from '../types'

interface EmployeeRangkapViewProps {
  assignments: PositionAssignment[]
  loading: boolean
  error: unknown
  onRetry: () => void
  onManage: (employeeName: string) => void
}

export function EmployeeRangkapView({
  assignments,
  loading,
  error,
  onRetry,
  onManage,
}: EmployeeRangkapViewProps) {
  const { token } = theme.useToken()
  const screens = Grid.useBreakpoint()
  const isMobile = !screens.md
  const [searchParams, setSearchParams] = useSearchParams()
  const urlSearch = searchParams.get(EMPLOYEE_SEARCH_PARAM) ?? ''

  const setSearchParam = useCallback(
    (patch: { search: string }) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev)
          if (patch.search) next.set(EMPLOYEE_SEARCH_PARAM, patch.search)
          else next.delete(EMPLOYEE_SEARCH_PARAM)
          return next
        },
        { replace: true, preventScrollReset: true },
      )
    },
    [setSearchParams],
  )
  const { search, setSearch } = useSearchField(urlSearch, setSearchParam)

  const groups = useMemo(() => groupAssignmentsByEmployee(assignments), [assignments])
  const visible = useMemo(() => filterEmployeeGroups(groups, search), [groups, search])
  const pg = useTablePagination(visible.length, { label: 'pegawai' })
  const resetPage = pg.reset
  useEffect(() => {
    resetPage()
  }, [search, resetPage])

  if (error) {
    return (
      <Alert
        type="error"
        showIcon
        message="Data penugasan gagal dimuat"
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

  const columns: TableColumnsType<EmployeeAssignmentGroup> = [
    {
      title: 'Pegawai',
      key: 'name',
      render: (_, group) => (
        <span style={{ fontSize: 14, fontWeight: 600, color: token.colorText }}>{group.name}</span>
      ),
    },
    {
      title: 'Jumlah',
      key: 'count',
      width: 120,
      render: (_, group) => (
        <span
          style={{
            fontWeight: 600,
            fontVariantNumeric: 'tabular-nums',
            color: group.count > 1 ? token.colorWarningText : token.colorText,
          }}
        >
          {group.count}{' '}
          <span style={{ fontWeight: 400, color: token.colorTextSecondary }}>jabatan</span>
        </span>
      ),
    },
    {
      title: 'Jabatan Aktif yang Dipegang',
      key: 'positions',
      render: (_, group) => (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {group.assignments.map((row) => (
            <Tag key={row.id} style={{ marginInlineEnd: 0, borderRadius: 6 }}>
              {row.staff_positions?.label ?? 'Jabatan'}
              {row.is_primary ? ' (Utama)' : ''}
            </Tag>
          ))}
        </div>
      ),
    },
    {
      title: 'Aksi',
      key: 'actions',
      width: 100,
      align: 'right',
      render: (_, group) => (
        <Button
          type="link"
          size="small"
          onClick={() => onManage(group.name)}
          aria-label={`Kelola penugasan ${group.name}`}
        >
          Kelola
        </Button>
      ),
    },
  ]

  const emptyText =
    assignments.length > 0
      ? 'Tidak ada pegawai yang cocok dengan pencarian'
      : 'Belum ada penugasan pada tahun ajaran ini'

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
          placeholder="Cari nama pegawai..."
          prefix={<SearchOutlined />}
          allowClear
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label="Cari nama pegawai"
          style={{ width: 320, maxWidth: '100%', marginLeft: 'auto' }}
        />
      </div>

      {isMobile ? (
        <CardListView<EmployeeAssignmentGroup>
          items={visible}
          getKey={(group) => group.employeeId}
          loading={loading}
          emptyText={emptyText}
          pagination={{ page: pg.page, pageSize: pg.pageSize, onPageChange: pg.setPage }}
          renderRow={(group) => (
            <CardRow
              title={group.name}
              meta={`${group.count} jabatan`}
              badge={
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {group.assignments.map((row) => (
                    <Tag key={row.id} style={{ marginInlineEnd: 0, borderRadius: 6 }}>
                      {row.staff_positions?.label ?? 'Jabatan'}
                      {row.is_primary ? ' (Utama)' : ''}
                    </Tag>
                  ))}
                </div>
              }
              actions={
                <Button
                  type="link"
                  onClick={() => onManage(group.name)}
                  aria-label={`Kelola penugasan ${group.name}`}
                  style={{ minHeight: 44 }}
                >
                  Kelola
                </Button>
              }
            />
          )}
        />
      ) : (
        <Table<EmployeeAssignmentGroup>
          rowKey="employeeId"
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
