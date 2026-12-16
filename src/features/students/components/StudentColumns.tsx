import { useMemo } from 'react'
import { Avatar, Grid, Tag, Tooltip, Typography, theme, type TableColumnsType } from 'antd'
import { FallOutlined, ManOutlined, RiseOutlined, WomanOutlined } from '@ant-design/icons'
import { StatusTag } from '../../../shared/components/StatusTag'
import { SortIcon } from '../../../shared/components/SortIcon'
import { StudentName } from '../../../shared/components/StudentName'
import { ClassChip } from '../../../shared/components/ClassChip'
import { StudentActions } from './StudentActions'
import { columnSortOrder } from '../../../shared/utils/tableSort'
import { formatDisplayName } from '../../../shared/utils/displayName'
import { photoThumb } from '../../../shared/utils/photoThumb'
import { STUDENT_STATUS_META, GENDER_LABEL } from '../status'
import { WAFA_LEVEL_LABEL } from '../types'
import type { SortOption, Student, WafaLevel } from '../types'

const MASK = '••••••'

// Pasangan [asc, desc] per kolom — dipakai header tabel, dropdown "Urutkan", dan onChange sorter
export const SORT_PAIRS = {
  name: ['name_asc', 'name_desc'],
  class: ['class_asc', 'class_desc'],
  status: ['status_asc', 'status_desc'],
  total_points: ['points_asc', 'points_desc'],
} as const

function initials(name: string): string {
  return name.charAt(0).toUpperCase()
}

interface StudentColumnsDeps {
  privacy: boolean
  photos: Record<string, string>
  sortBy: SortOption | undefined
  canWrite: boolean
  canDelete: boolean
  onDetail: (student: Student) => void
  onCard: (student: Student) => void
  onEdit: (student: Student) => void
  onDelete: (id: string) => void
  /** klik chip tag pada kolom Siswa → set filter tag */
  onTagClick: (tag: string) => void
  /**
   * Tampilkan kolom Status hanya bila daftar memuat lebih dari satu status.
   * Tab Santri selalu difilter satu status (Segmented di toolbar), jadi kolom
   * itu biasanya hanya mengulang nilai yang sama di semua baris.
   */
  showStatus: boolean
}

/** Kolom tabel siswa — Santri, Kelas, Poin, Wafa, Wali, Aksi (Status hanya bila campuran) */
export function useStudentColumns({
  privacy,
  photos,
  sortBy,
  canWrite,
  canDelete,
  onDetail,
  onCard,
  onEdit,
  onDelete,
  onTagClick,
  showStatus,
}: StudentColumnsDeps): TableColumnsType<Student> {
  const { token } = theme.useToken()
  const screens = Grid.useBreakpoint()
  const mobile = !screens.md

  return useMemo<TableColumnsType<Student>>(
    () => {
      // Ikon sorter gaya Esceha.id — template di shared/components/SortIcon.
      // Dibungkus fungsi: antd memanggil sortIcon sebagai fungsi biasa, jadi komponen
      // harus dirender sebagai elemen agar hooks-nya legal.
      const sortIcon = ({ sortOrder }: { sortOrder?: 'ascend' | 'descend' | null }) => (
        <SortIcon sortOrder={sortOrder} />
      )

      // Urutan kolom sinkron dengan state sortBy (dipakai juga dropdown "Urutkan")
      const sortOrderOf = (key: keyof typeof SORT_PAIRS) =>
        columnSortOrder(sortBy, key, SORT_PAIRS)

      const statusColumn: TableColumnsType<Student>[number] = {
        title: 'Status',
        dataIndex: 'status',
        key: 'status',
        width: 130,
        sorter: true,
        sortIcon,
        sortOrder: sortOrderOf('status'),
        render: (v: Student['status']) => {
          const meta = STUDENT_STATUS_META[v]
          return (
            <StatusTag color={meta.color} icon={meta.icon}>
              {meta.label}
            </StatusTag>
          )
        },
      }

      const cols: TableColumnsType<Student> = [
        {
          title: 'Santri',
          dataIndex: 'name',
          key: 'name',
          sorter: true,
          sortIcon,
          sortOrder: sortOrderOf('name'),
          render: (_, row) => (
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <Avatar
                size={32}
                src={privacy ? undefined : photoThumb(row.photo_url ?? photos[row.id])}
                style={{ background: token.colorPrimaryBg, color: token.colorPrimaryTextActive, fontWeight: 700, flexShrink: 0 }}
              >
                {privacy ? '*' : initials(row.name)}
              </Avatar>
              <div style={{ minWidth: 0 }}>
                <StudentName name={row.name} masked={privacy} onClick={() => onDetail(row)} />
                <div style={{ fontSize: 12, color: token.colorTextTertiary, display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    {row.gender && (
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 3,
                          color: token.colorTextSecondary,
                        }}
                      >
                        {row.gender === 'L' ? (
                          <ManOutlined aria-hidden="true" style={{ color: token.blue }} />
                        ) : (
                          <WomanOutlined aria-hidden="true" style={{ color: token.magenta }} />
                        )}
                        {GENDER_LABEL[row.gender]}
                      </span>
                    )}
                    {row.gender && <span aria-hidden="true">·</span>}
                    <span>{privacy ? MASK : row.registration_code}</span>
                  </span>
                  {row.tags && row.tags.length > 0 && (
                    <span>
                      {row.tags.slice(0, 2).map((t) => (
                        <Tag
                          key={t}
                          onClick={(e) => {
                            e.stopPropagation()
                            onTagClick(t)
                          }}
                          style={{ borderRadius: 6, fontSize: 11, lineHeight: '16px', paddingInline: 5, cursor: 'pointer' }}
                        >
                          {t}
                        </Tag>
                      ))}
                      {row.tags.length > 2 && (
                        <Tooltip title={row.tags.slice(2).join(', ')}>
                          <Tag style={{ borderRadius: 6, fontSize: 11, lineHeight: '16px', paddingInline: 5 }}>
                            +{row.tags.length - 2}
                          </Tag>
                        </Tooltip>
                      )}
                    </span>
                  )}
                </div>
              </div>
            </div>
          ),
        },
        {
          title: 'Kelas',
          key: 'class',
          sorter: true,
          sortIcon,
          sortOrder: sortOrderOf('class'),
          render: (_, row) => (
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 4 }}>
              {row.classes?.name ? <ClassChip name={row.classes.name} /> : '-'}
              {row.dorms?.name && (
                <Tag
                  style={{
                    borderRadius: 6,
                    fontWeight: 500,
                    background: token.colorFillTertiary,
                    color: token.colorTextSecondary,
                    border: 'none',
                  }}
                >
                  {row.dorms.name}
                </Tag>
              )}
            </div>
          ),
        },
        ...(showStatus ? [statusColumn] : []),
        {
          title: 'Poin',
          dataIndex: 'total_points',
          key: 'total_points',
          width: 100,
          sorter: true,
          sortIcon,
          // Klik pertama = tertinggi (desc) — arah angka yang paling sering dicari
          sortDirections: ['descend', 'ascend'],
          sortOrder: sortOrderOf('total_points'),
          render: (v: number) => {
            const zero = v === 0
            return (
              <Typography.Text
                strong={!zero}
                style={{
                  color: zero
                    ? token.colorTextTertiary
                    : v < 0
                      ? token.colorError
                      : token.colorSuccess,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                }}
              >
                {v < 0 ? <FallOutlined /> : v > 0 ? <RiseOutlined /> : null}
                {v > 0 ? `+${v}` : v}
              </Typography.Text>
            )
          },
          responsive: ['md'],
        },
        {
          title: 'Wafa',
          key: 'wafa',
          width: 104,
          render: (_, row) => {
            if (privacy) return <Typography.Text type="secondary">{MASK}</Typography.Text>
            const level = row.wafa_level as WafaLevel | null | undefined
            if (!level) return <Typography.Text type="secondary">-</Typography.Text>
            return (
              <Tag
                style={{
                  borderRadius: 6,
                  fontWeight: 500,
                  background: token.colorFillTertiary,
                  color: token.colorTextSecondary,
                  border: 'none',
                }}
              >
                {WAFA_LEVEL_LABEL[level]}
              </Tag>
            )
          },
          responsive: ['lg'],
        },
        {
          title: 'Wali',
          key: 'guardian',
          render: (_, row) => {
            if (privacy) return <Typography.Text type="secondary">{MASK}</Typography.Text>
            if (!row.guardian_name) return <Typography.Text type="secondary">-</Typography.Text>
            return (
              <Typography.Text ellipsis style={{ display: 'block', maxWidth: 180 }}>
                {formatDisplayName(row.guardian_name)}
              </Typography.Text>
            )
          },
          responsive: ['xl'],
        },
        {
          title: 'Aksi',
          key: 'actions',
          width: 170,
          render: (_, row) => (
            <StudentActions
              row={row}
              canWrite={canWrite}
              canDelete={canDelete}
              onDetail={onDetail}
              onCard={onCard}
              onEdit={onEdit}
              onDelete={onDelete}
              mobile={mobile}
            />
          ),
        },
      ]
      return cols
    },
    [sortBy, privacy, photos, canWrite, canDelete, token, onDetail, onCard, onEdit, onDelete, onTagClick, showStatus, mobile],
  )
}
