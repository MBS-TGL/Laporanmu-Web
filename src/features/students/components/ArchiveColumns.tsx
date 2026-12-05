import { Button, Space, Tooltip, type TableProps } from 'antd'
import { DeleteOutlined, ReloadOutlined } from '@ant-design/icons'
import dayjs from 'dayjs'
import { SortIcon } from '../../../shared/components/SortIcon'
import { StudentName } from '../../../shared/components/StudentName'
import { ClassChip } from '../../../shared/components/ClassChip'
import { columnSortOrder } from '../../../shared/utils/tableSort'
import { formatDisplayName } from '../../../shared/utils/displayName'
import type { Student } from '../types'

interface ArchiveColumnsParams {
  sortBy: string
  sortPairs: Record<string, readonly [string, string]>
  onDetail: (student: Student) => void
  onRestore: (student: Student) => void
  onHardDelete: (student: Student) => void
  restorePendingId: string | null
  hardDeletePendingId: string | null
  canDelete: boolean
  archiveDays: (deletedAt: string | null) => number | null
  textSecondary: string
  textTertiary: string
}

/** Kolom tabel arsip: sort lokal, lama arsip, dan aksi pulihkan/hapus permanen. */
export function buildArchiveColumns({
  sortBy, sortPairs, onDetail, onRestore, onHardDelete,
  restorePendingId, hardDeletePendingId, canDelete, archiveDays, textSecondary, textTertiary,
}: ArchiveColumnsParams): TableProps<Student>['columns'] {
  const sortIcon = ({ sortOrder }: { sortOrder?: 'ascend' | 'descend' | null }) => (
    <SortIcon sortOrder={sortOrder} />
  )
  return [
    {
      title: 'Santri',
      key: 'name',
      sorter: true,
      sortOrder: columnSortOrder(sortBy, 'name', sortPairs),
      sortIcon,
      render: (_, row) => (
        <div>
          <StudentName name={row.name} size={13.5} onClick={() => onDetail(row)} />
          <div style={{ fontSize: 12, color: textTertiary }}>{row.registration_code}</div>
        </div>
      ),
    },
    {
      title: 'Kelas',
      key: 'class',
      render: (_, row) => (row.classes?.name ? <ClassChip name={row.classes.name} /> : '-'),
    },
    {
      title: 'Diarsipkan',
      dataIndex: 'deleted_at',
      key: 'deleted_at',
      width: 170,
      sorter: true,
      sortOrder: columnSortOrder(sortBy, 'deleted_at', sortPairs),
      sortIcon,
      render: (v: string | null) => (v ? dayjs(v).format('DD MMM YYYY HH:mm') : '-'),
    },
    {
      title: 'Lama Arsip',
      key: 'age',
      width: 110,
      render: (_, row) => {
        const days = archiveDays(row.deleted_at)
        return (
          <span style={{ fontVariantNumeric: 'tabular-nums', color: textSecondary }}>
            {days == null ? '-' : `${days} hari`}
          </span>
        )
      },
    },
    {
      title: '',
      key: 'action',
      width: 110,
      align: 'right',
      render: (_, row) => (
        <Space size={4}>
          <Tooltip title="Pulihkan">
            <Button
              type="text"
              aria-label={`Pulihkan ${formatDisplayName(row.name)}`}
              icon={<ReloadOutlined />}
              loading={restorePendingId === row.id}
              onClick={() => onRestore(row)}
            />
          </Tooltip>
          {canDelete && (
            <Tooltip title="Hapus permanen">
              <Button
                type="text"
                danger
                icon={<DeleteOutlined />}
                aria-label={`Hapus permanen ${formatDisplayName(row.name)}`}
                loading={hardDeletePendingId === row.id}
                onClick={() => onHardDelete(row)}
              />
            </Tooltip>
          )}
        </Space>
      ),
    },
  ]
}
