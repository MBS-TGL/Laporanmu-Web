import { Button, Space, Tooltip, theme, type TableColumnsType } from 'antd'
import {
  DeleteOutlined,
  EditOutlined,
  EyeOutlined,
  InboxOutlined,
  UndoOutlined,
} from '@ant-design/icons'
import dayjs from 'dayjs'
import { SortIcon } from '../../../shared/components/SortIcon'
import { achievementLevelRank } from '../achievementMeta'
import { AchievementLevelCell, AchievementTitleCell } from './achievementCells'
import type { Achievement } from '../../extras/api'

interface AchievementColumnsOptions {
  page: number
  pageSize: number
  canWrite: boolean
  canDelete: boolean
  /** Mode arsip: aksi baris menjadi Pulihkan, bukan Edit/Arsipkan. */
  archived?: boolean
  onRestore?: (row: Achievement) => void
  /** Hapus permanen, hanya ditawarkan di mode arsip. */
  onHardDelete?: (row: Achievement) => void
  onDetail: (row: Achievement) => void
  onEdit: (row: Achievement) => void
  onArchive: (row: Achievement) => void
}

/** Kolom tabel Rekap Prestasi, dipisah agar halaman tetap ramping. */
export function useAchievementColumns({
  page,
  pageSize,
  canWrite,
  canDelete,
  archived = false,
  onRestore,
  onHardDelete,
  onDetail,
  onEdit,
  onArchive,
}: AchievementColumnsOptions): TableColumnsType<Achievement> {
  const { token } = theme.useToken()

  // Ikon sorter gaya Esceha.id; antd memanggil sortIcon sebagai fungsi biasa.
  const sortIcon = ({ sortOrder }: { sortOrder?: 'ascend' | 'descend' | null }) => (
    <SortIcon sortOrder={sortOrder} />
  )

  return [
    {
      title: 'No',
      key: 'no',
      // Padding sel 16px per sisi menyisakan 32px isi; di bawah 64px header
      // "NO" pecah jadi dua baris.
      width: 64,
      align: 'center',
      render: (_, __, index) => (page - 1) * pageSize + index + 1,
    },
    {
      title: 'Santri',
      key: 'name',
      sorter: (a, b) => (a.students?.name ?? '').localeCompare(b.students?.name ?? ''),
      sortIcon,
      render: (_, r) => (
        <div style={{ minWidth: 0 }}>
          <div
            title={r.students?.name ?? undefined}
            style={{
              fontWeight: 600,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {r.students?.name ?? '—'}
          </div>
          <div
            style={{
              fontSize: 12,
              color: token.colorTextTertiary,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {[r.students?.nis, r.students?.classes?.name].filter(Boolean).join(' · ') || '—'}
          </div>
        </div>
      ),
    },
    {
      title: 'Prestasi',
      key: 'title',
      sorter: (a, b) => a.title.localeCompare(b.title),
      sortIcon,
      render: (_, r) => (
        <AchievementTitleCell
          title={r.title}
          category={r.category}
          organizer={r.organizer}
          attachmentUrl={r.attachment_url}
        />
      ),
    },
    {
      title: 'Tingkat',
      key: 'level',
      // 150px memberi 118px isi: "Kabupaten/Kota" dan "Juara Harapan 1" utuh.
      width: 150,
      responsive: ['lg'],
      sorter: (a, b) => achievementLevelRank(a.level) - achievementLevelRank(b.level),
      sortIcon,
      render: (_, r) => <AchievementLevelCell level={r.level} rank={r.rank} />,
    },
    {
      title: 'Tanggal',
      dataIndex: 'achieved_at',
      key: 'date',
      // 130px memberi 98px isi: "22 Nov 2026" muat satu baris.
      width: 130,
      responsive: ['xl'],
      sorter: (a, b) => a.achieved_at.localeCompare(b.achieved_at),
      sortIcon,
      render: (v: string) => (
        <span style={{ whiteSpace: 'nowrap' }}>{dayjs(v).format('DD MMM YYYY')}</span>
      ),
    },
    {
      title: 'Aksi',
      key: 'actions',
      // Tiga tombol ikon 32px + padding sel 16px kiri-kanan = 128px. Lebih
      // sempit dari ini membuat isi sel meluber ke kanan melewati kartu.
      width: 132,
      align: 'right',
      render: (_, r) => (
        <Space size={0}>
          <Tooltip title="Lihat detail">
            <Button
              type="text"
              aria-label="Lihat detail prestasi"
              icon={<EyeOutlined />}
              onClick={() => onDetail(r)}
            />
          </Tooltip>
          {archived ? (
            <>
              <Tooltip title="Pulihkan prestasi">
                <Button
                  type="text"
                  aria-label="Pulihkan prestasi"
                  icon={<UndoOutlined />}
                  onClick={() => onRestore?.(r)}
                />
              </Tooltip>
              {canDelete && (
                <Tooltip title="Hapus permanen">
                  <Button
                    type="text"
                    danger
                    aria-label="Hapus permanen prestasi"
                    icon={<DeleteOutlined />}
                    onClick={() => onHardDelete?.(r)}
                  />
                </Tooltip>
              )}
            </>
          ) : (
            <>
              {canWrite && (
                <Tooltip title="Edit prestasi">
                  <Button
                    type="text"
                    aria-label="Edit prestasi"
                    icon={<EditOutlined />}
                    onClick={() => onEdit(r)}
                  />
                </Tooltip>
              )}
              {canDelete && (
                <Tooltip title="Arsipkan prestasi">
                  <Button
                    type="text"
                    aria-label="Arsipkan prestasi"
                    icon={<InboxOutlined />}
                    onClick={() => onArchive(r)}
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
