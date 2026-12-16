import { Button, Popconfirm, Space, Tag, Tooltip, type TableColumnsType } from 'antd'
import {
  BarChartOutlined,
  CheckCircleOutlined,
  DeleteOutlined,
  EditOutlined,
  LockOutlined,
  UnlockOutlined,
} from '@ant-design/icons'
import { SortIcon } from '../../../shared/components/SortIcon'
import { columnSortOrder } from '../../../shared/utils/tableSort'
import type { AcademicYear, YearSort } from '../types'
import { YEAR_SORT_PAIRS, formatYearDate, semesterLabel } from '../yearMeta'

export interface YearColumnActions {
  onRecap: (year: AcademicYear) => void
  onSetActive: (id: string) => void
  onLock: (year: AcademicYear) => void
  onUnlock: (year: AcademicYear) => void
  onEdit: (year: AcademicYear) => void
  onDelete: (year: AcademicYear) => void
}

interface BuildYearColumnsArgs {
  canWrite: boolean
  canDelete: boolean
  sortBy: YearSort | undefined
  classCounts: Map<string, number>
  page: number
  pageSize: number
  actions: YearColumnActions
  pendingSetActive?: string | null
  pendingLock?: string | null
  pendingUnlock?: string | null
  deleting: boolean
  colors: { tertiary: string; quaternary: string }
}

export function buildYearColumns({
  canWrite,
  canDelete,
  sortBy,
  classCounts,
  page,
  pageSize,
  actions,
  pendingSetActive,
  pendingLock,
  pendingUnlock,
  deleting,
  colors,
}: BuildYearColumnsArgs): TableColumnsType<AcademicYear> {
  const sortIcon = ({ sortOrder }: { sortOrder?: 'ascend' | 'descend' | null }) => (
    <SortIcon sortOrder={sortOrder} />
  )
  const noWrapHeader = () => ({ style: { whiteSpace: 'nowrap' as const } })

  return [
    {
      title: 'No',
      key: 'no',
      width: 52,
      align: 'center',
      onHeaderCell: noWrapHeader,
      render: (_, __, index) => (
        <span style={{ fontVariantNumeric: 'tabular-nums', color: colors.tertiary }}>
          {(page - 1) * pageSize + index + 1}
        </span>
      ),
    },
    {
      title: 'Nama',
      dataIndex: 'name',
      key: 'name',
      sorter: true,
      sortIcon,
      sortOrder: columnSortOrder(sortBy, 'name', YEAR_SORT_PAIRS),
      onHeaderCell: noWrapHeader,
      render: (_, row) => {
        const used = classCounts.get(row.id) ?? 0
        const metaParts = [
          semesterLabel(row.semester),
          row.curriculum,
          used > 0 ? `${used} kelas` : null,
          row.description,
        ].filter((part): part is string => Boolean(part && part !== '-'))
        const meta = metaParts.join(' · ')
        return (
          <div style={{ minWidth: 0 }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                minWidth: 0,
                whiteSpace: 'nowrap',
              }}
            >
              <span
                title={row.name}
                style={{
                  fontWeight: 600,
                  minWidth: 0,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {row.name}
              </span>
              {row.is_active && (
                <Tag
                  color="green"
                  icon={<CheckCircleOutlined />}
                  style={{ borderRadius: 6, marginInlineEnd: 0, flexShrink: 0 }}
                >
                  Aktif
                </Tag>
              )}
              {row.is_locked && (
                <Tooltip
                  title={row.locked_at ? `Dikunci ${formatYearDate(row.locked_at)}` : 'Periode terkunci (arsip)'}
                >
                  <Tag
                    color="default"
                    icon={<LockOutlined />}
                    style={{ borderRadius: 6, marginInlineEnd: 0, flexShrink: 0 }}
                  >
                    Terkunci
                  </Tag>
                </Tooltip>
              )}
            </div>
            {meta && (
              <div
                title={meta}
                style={{
                  fontSize: 12,
                  color: colors.tertiary,
                  marginTop: 2,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {meta}
              </div>
            )}
          </div>
        )
      },
    },
    {
      title: 'Periode',
      key: 'period',
      width: 220,
      responsive: ['md'],
      sorter: true,
      sortIcon,
      sortOrder: columnSortOrder(sortBy, 'start_date', YEAR_SORT_PAIRS),
      onHeaderCell: noWrapHeader,
      render: (_, row) => {
        const text = `${formatYearDate(row.start_date)} s.d. ${formatYearDate(row.end_date)}`
        return (
          <span
            title={text}
            style={{
              display: 'block',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {text}
          </span>
        )
      },
    },
    {
      title: 'Aksi',
      key: 'actions',
      width: 210,
      onHeaderCell: noWrapHeader,
      render: (_, row) => (
        <Space size={0}>
          <Tooltip title="Lihat rekap data terkait">
            <Button
              type="text"
              icon={<BarChartOutlined />}
              aria-label={`Lihat rekap data periode ${row.name}`}
              onClick={() => actions.onRecap(row)}
            />
          </Tooltip>
          {canWrite && !row.is_active && !row.is_locked && (
            <Popconfirm
              title={`Jadikan "${row.name}" sebagai periode aktif?`}
              onConfirm={() => actions.onSetActive(row.id)}
              okText="Aktifkan"
              cancelText="Batal"
            >
              <Tooltip title="Set sebagai periode aktif">
                <Button
                  type="text"
                  icon={<CheckCircleOutlined />}
                  aria-label={`Jadikan ${row.name} periode aktif`}
                  loading={pendingSetActive === row.id}
                />
              </Tooltip>
            </Popconfirm>
          )}
          {canDelete && !row.is_locked && (
            <Popconfirm
              title={`Kunci "${row.name}"?`}
              description="Data rapor, absensi, nilai, dan keuangan periode ini tidak dapat diubah sampai dibuka kembali."
              okText="Kunci"
              okButtonProps={{ danger: true, loading: pendingLock === row.id }}
              cancelText="Batal"
              onConfirm={() => actions.onLock(row)}
            >
              <Tooltip title="Kunci periode (arsip)">
                <Button
                  type="text"
                  icon={<LockOutlined />}
                  aria-label={`Kunci periode ${row.name}`}
                />
              </Tooltip>
            </Popconfirm>
          )}
          {canDelete && row.is_locked && (
            <Popconfirm
              title={`Buka kunci "${row.name}"?`}
              description="Periode ini akan bisa diedit lagi."
              okText="Buka Kunci"
              cancelText="Batal"
              onConfirm={() => actions.onUnlock(row)}
            >
              <Tooltip title="Buka kunci periode">
                <Button
                  type="text"
                  icon={<UnlockOutlined />}
                  aria-label={`Buka kunci periode ${row.name}`}
                  loading={pendingUnlock === row.id}
                />
              </Tooltip>
            </Popconfirm>
          )}
          {canWrite && (
            <Tooltip title="Edit">
              <Button
                type="text"
                icon={<EditOutlined />}
                aria-label={`Edit periode ${row.name}`}
                onClick={() => actions.onEdit(row)}
              />
            </Tooltip>
          )}
          {canDelete && (
            <Popconfirm
              title={`Hapus "${row.name}"?`}
              description="Data akan ditandai terhapus (soft delete)."
              okText="Ya, Hapus"
              okButtonProps={{ danger: true, loading: deleting }}
              cancelText="Batal"
              onConfirm={() => actions.onDelete(row)}
            >
              <Button
                type="text"
                danger
                icon={<DeleteOutlined />}
                aria-label={`Hapus periode ${row.name}`}
              />
            </Popconfirm>
          )}
        </Space>
      ),
    },
  ]
}
