import { App, Button, Checkbox, Dropdown, Tag } from 'antd'
import {
  BarChartOutlined,
  CheckCircleOutlined,
  DeleteOutlined,
  EditOutlined,
  LockOutlined,
  MoreOutlined,
  UnlockOutlined,
} from '@ant-design/icons'
import { CardList, CardRow } from '../../../shared/components/CardList'
import { YEAR_SORT_OPTIONS } from '../types'
import type { AcademicYear, YearSort } from '../types'
import { formatYearDate, semesterLabel } from '../yearMeta'

interface YearsListMobileProps {
  rows: AcademicYear[]
  loading: boolean
  canWrite: boolean
  canDelete: boolean
  hasFilters: boolean
  classCounts: Map<string, number>
  sortBy: YearSort | undefined
  onSortChange: (key: YearSort | undefined) => void
  page: number
  pageSize: number
  total: number
  onPageChange: (page: number) => void
  selectedIds: string[]
  onToggleSelect: (id: string, checked: boolean) => void
  numbers: Map<string, number>
  onRecap: (row: AcademicYear) => void
  onSetActive: (id: string) => void
  onLock: (row: AcademicYear) => void
  onUnlock: (row: AcademicYear) => void
  onEdit: (row: AcademicYear) => void
  onDelete: (row: AcademicYear) => void
  pendingSetActive?: string | null
  pendingLock?: string | null
  pendingUnlock?: string | null
  deleting?: boolean
}

/**
 * Daftar tahun ajaran versi ponsel (docs/UI-PATTERN.md §8).
 * Kartu menampilkan status sebagai badge, periode dan pemakaian kelas sebagai
 * field, checkbox pilih untuk aksi massal, lalu semua aksi di satu menu.
 */
export function YearsListMobile({
  rows,
  loading,
  canWrite,
  canDelete,
  hasFilters,
  classCounts,
  sortBy,
  onSortChange,
  page,
  pageSize,
  onPageChange,
  selectedIds,
  onToggleSelect,
  numbers,
  onRecap,
  onSetActive,
  onLock,
  onUnlock,
  onEdit,
  onDelete,
  pendingSetActive,
  pendingLock,
  pendingUnlock,
  deleting,
}: YearsListMobileProps) {
  const { modal } = App.useApp()

  const sortItems = [
    ...YEAR_SORT_OPTIONS.map((option) => ({
      key: option.value,
      label: option.label,
    })),
    { type: 'divider' as const },
    { key: 'clear', label: 'Tanpa urutan', disabled: !sortBy },
  ]

  return (
    <>
      <div
        style={{
          display: 'flex',
          justifyContent: 'flex-end',
          marginBottom: 10,
        }}
      >
        <Dropdown
          trigger={['click']}
          placement="bottomRight"
          menu={{
            selectable: true,
            selectedKeys: sortBy ? [sortBy] : [],
            onClick: ({ key }) => onSortChange(key === 'clear' ? undefined : (key as YearSort)),
            items: sortItems,
          }}
        >
          <Button size="small" icon={<MoreOutlined />}>
            Urutkan
          </Button>
        </Dropdown>
      </div>

      <CardList<AcademicYear>
        items={rows}
        getKey={(row) => row.id}
        loading={loading}
        emptyText={
          hasFilters ? 'Tidak ada periode yang cocok dengan filter' : 'Belum ada tahun akademik'
        }
        pagination={{ page, pageSize, onPageChange }}
        renderRow={(row) => {
          const used = classCounts.get(row.id) ?? 0
          const number = numbers.get(row.id)
          const checked = selectedIds.includes(row.id)
          const confirmDelete = () => {
            if (used > 0) {
              onDelete(row)
              return
            }
            modal.confirm({
              title: `Hapus "${row.name}"?`,
              content: 'Data akan ditandai terhapus (soft delete).',
              okText: 'Ya, Hapus',
              okButtonProps: { danger: true },
              cancelText: 'Batal',
              onOk: () => onDelete(row),
            })
          }
          return (
            <CardRow
              title={row.name}
              meta={number !== undefined ? `#${number}` : undefined}
              badge={
                <>
                  {row.is_active && (
                    <Tag color="green" icon={<CheckCircleOutlined />} style={{ borderRadius: 6 }}>
                      Aktif
                    </Tag>
                  )}
                  {row.is_locked && (
                    <Tag icon={<LockOutlined />} style={{ borderRadius: 6 }}>
                      Terkunci
                    </Tag>
                  )}
                </>
              }
              fields={[
                { label: 'Semester', value: semesterLabel(row.semester) },
                {
                  label: 'Periode',
                  value: `${formatYearDate(row.start_date)} sampai ${formatYearDate(row.end_date)}`,
                },
                { label: 'Kurikulum', value: row.curriculum || '-' },
                { label: 'Dipakai', value: used > 0 ? `${used} kelas` : '-' },
              ]}
              actions={
                <>
                  {canWrite && (
                    <Checkbox
                      checked={checked}
                      onChange={(e) => onToggleSelect(row.id, e.target.checked)}
                      aria-label={`Pilih periode ${row.name}`}
                      style={{ minWidth: 44, height: 44, display: 'grid', placeItems: 'center' }}
                    />
                  )}
                  <Dropdown
                    trigger={['click']}
                    placement="bottomRight"
                    menu={{
                      items: [
                        {
                          key: 'recap',
                          icon: <BarChartOutlined />,
                          label: 'Lihat rekap data terkait',
                          onClick: () => onRecap(row),
                        },
                        { type: 'divider' as const },
                        ...(canWrite && !row.is_active && !row.is_locked
                          ? [
                              {
                                key: 'activate',
                                icon: <CheckCircleOutlined />,
                                label: `Jadikan ${row.name} periode aktif`,
                                onClick: () => onSetActive(row.id),
                              },
                            ]
                          : []),
                        ...(canDelete && !row.is_locked
                          ? [
                              {
                                key: 'lock',
                                icon: <LockOutlined />,
                                label: 'Kunci periode (arsip)',
                                onClick: () => onLock(row),
                              },
                            ]
                          : []),
                        ...(canDelete && row.is_locked
                          ? [
                              {
                                key: 'unlock',
                                icon: <UnlockOutlined />,
                                label: 'Buka kunci periode',
                                onClick: () => onUnlock(row),
                              },
                            ]
                          : []),
                        ...(canWrite
                          ? [
                              {
                                key: 'edit',
                                icon: <EditOutlined />,
                                label: 'Edit periode',
                                onClick: () => onEdit(row),
                              },
                            ]
                          : []),
                        ...(canDelete
                          ? [
                              {
                                key: 'delete',
                                icon: <DeleteOutlined />,
                                label: 'Hapus periode',
                                danger: true,
                                onClick: confirmDelete,
                              },
                            ]
                          : []),
                      ],
                    }}
                  >
                    <Button
                      type="text"
                      icon={<MoreOutlined />}
                      aria-label={`Aksi untuk periode ${row.name}`}
                      loading={
                        pendingSetActive === row.id ||
                        pendingLock === row.id ||
                        pendingUnlock === row.id ||
                        Boolean(deleting)
                      }
                      style={{ minWidth: 44, height: 44 }}
                    />
                  </Dropdown>
                </>
              }
            />
          )
        }}
      />
    </>
  )
}
