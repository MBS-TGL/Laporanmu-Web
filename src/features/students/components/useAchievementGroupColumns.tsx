import { Button, Space, Tooltip, type TableColumnsType } from 'antd'
import { DeleteOutlined, EditOutlined, InboxOutlined, UndoOutlined } from '@ant-design/icons'
import dayjs from 'dayjs'
import { SortIcon } from '../../../shared/components/SortIcon'
import { achievementLevelRank } from '../achievementMeta'
import { AchievementLevelCell, AchievementTitleCell } from './achievementCells'
import type { AchievementGroup } from '../achievementGroups'

interface AchievementGroupColumnsOptions {
  page: number
  pageSize: number
  canWrite: boolean
  canDelete: boolean
  /** Mode arsip: aksi baris menjadi Pulihkan, bukan Ubah/Arsipkan. */
  archived?: boolean
  onRestore?: (group: AchievementGroup) => void
  /** Hapus permanen seluruh anggota, hanya di mode arsip. */
  onHardDelete?: (group: AchievementGroup) => void
  onEdit: (group: AchievementGroup) => void
  onArchive: (group: AchievementGroup) => void
}

/**
 * Kolom tabel Rekap Prestasi mode per lomba. Lebar mengikuti tabel per santri
 * (No 64, Tingkat 150, Tanggal 130, Aksi 132) supaya kedua mode tidak terasa
 * seperti dua halaman berbeda.
 */
export function useAchievementGroupColumns({
  page,
  pageSize,
  canWrite,
  canDelete,
  archived = false,
  onRestore,
  onHardDelete,
  onEdit,
  onArchive,
}: AchievementGroupColumnsOptions): TableColumnsType<AchievementGroup> {
  // Ikon sorter gaya Esceha.id; antd memanggil sortIcon sebagai fungsi biasa.
  const sortIcon = ({ sortOrder }: { sortOrder?: 'ascend' | 'descend' | null }) => (
    <SortIcon sortOrder={sortOrder} />
  )

  return [
    {
      title: 'No',
      key: 'no',
      width: 64,
      align: 'center',
      render: (_, __, index) => (page - 1) * pageSize + index + 1,
    },
    {
      title: 'Prestasi',
      key: 'title',
      sorter: (a, b) => a.title.localeCompare(b.title),
      sortIcon,
      render: (_, group) => (
        <AchievementTitleCell
          title={group.title}
          category={group.category}
          organizer={group.organizer}
          attachmentUrl={group.attachmentUrl}
        />
      ),
    },
    {
      title: 'Peserta',
      key: 'members',
      // Cukup untuk "12 santri"; nama anggota ada di panel expand. Di bawah xl
      // kolom ini disembunyikan agar judul prestasi tetap terbaca saat sidebar
      // desktop ikut memakan lebar.
      width: 140,
      responsive: ['xl'],
      render: (_, group) => {
        const names = group.rows.map((row) => row.students?.name ?? '—').join(', ')
        return (
          <span
            title={names}
            style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
          >
            {group.rows.length} santri
          </span>
        )
      },
    },
    {
      title: 'Tingkat',
      key: 'level',
      width: 150,
      responsive: ['lg'],
      sorter: (a, b) => achievementLevelRank(a.level) - achievementLevelRank(b.level),
      sortIcon,
      render: (_, group) => <AchievementLevelCell level={group.level} rank={group.rank} />,
    },
    {
      title: 'Tanggal',
      dataIndex: 'achievedAt',
      key: 'date',
      width: 130,
      responsive: ['xl'],
      sorter: (a, b) => a.achievedAt.localeCompare(b.achievedAt),
      sortIcon,
      render: (value: string) => (
        <span style={{ whiteSpace: 'nowrap' }}>{dayjs(value).format('DD MMM YYYY')}</span>
      ),
    },
    {
      title: 'Aksi',
      key: 'actions',
      // Dua tombol ikon 32px + padding sel 32px = 96px; 132px memberi ruang.
      width: 132,
      align: 'right',
      render: (_, group) => (
        <Space size={0}>
          {archived ? (
            <>
              <Tooltip title="Pulihkan lomba">
                <Button
                  type="text"
                  aria-label="Pulihkan lomba"
                  icon={<UndoOutlined />}
                  onClick={() => onRestore?.(group)}
                />
              </Tooltip>
              {canDelete && (
                <Tooltip title="Hapus permanen">
                  <Button
                    type="text"
                    danger
                    aria-label="Hapus permanen lomba"
                    icon={<DeleteOutlined />}
                    onClick={() => onHardDelete?.(group)}
                  />
                </Tooltip>
              )}
            </>
          ) : (
            <>
              {canWrite && (
                <Tooltip title="Ubah data lomba">
                  <Button
                    type="text"
                    aria-label="Ubah data lomba"
                    icon={<EditOutlined />}
                    onClick={() => onEdit(group)}
                  />
                </Tooltip>
              )}
              {canDelete && (
                <Tooltip title="Arsipkan lomba">
                  <Button
                    type="text"
                    aria-label="Arsipkan lomba"
                    icon={<InboxOutlined />}
                    onClick={() => onArchive(group)}
                  />
                </Tooltip>
              )}
            </>
          )}
        </Space>
      ),
    },
  ]
}
