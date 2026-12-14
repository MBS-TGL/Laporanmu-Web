import { Button, Space, Tag, Tooltip, theme, type TableColumnsType } from 'antd'
import {
  EditOutlined,
  EyeOutlined,
  InboxOutlined,
  PaperClipOutlined,
} from '@ant-design/icons'
import dayjs from 'dayjs'
import { SortIcon } from '../../../shared/components/SortIcon'
import { ACHIEVEMENT_CATEGORY_META, ACHIEVEMENT_LEVEL_LABEL } from '../achievementMeta'
import type { Achievement } from '../../extras/api'

interface AchievementColumnsOptions {
  page: number
  pageSize: number
  canWrite: boolean
  canDelete: boolean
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
  onDetail,
  onEdit,
  onArchive,
}: AchievementColumnsOptions): TableColumnsType<Achievement> {
  const { token } = theme.useToken()

  // Ikon sorter gaya Esceha.id; antd memanggil sortIcon sebagai fungsi biasa.
  const sortIcon = ({ sortOrder }: { sortOrder?: 'ascend' | 'descend' | null }) => (
    <SortIcon sortOrder={sortOrder} />
  )
  const levelRank = (level: string | null) => {
    if (!level) return 0
    const index = Object.keys(ACHIEVEMENT_LEVEL_LABEL).indexOf(level)
    return index < 0 ? Object.keys(ACHIEVEMENT_LEVEL_LABEL).length + 1 : index + 1
  }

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
      render: (_, r) => {
        const meta = ACHIEVEMENT_CATEGORY_META[r.category] ?? ACHIEVEMENT_CATEGORY_META.lainnya
        return (
          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
              <span
                title={r.title}
                style={{
                  flex: '1 1 auto',
                  minWidth: 0,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {r.title}
              </span>
              {r.attachment_url && (
                <Tooltip title="Buka lampiran">
                  <a
                    href={r.attachment_url}
                    target="_blank"
                    rel="noreferrer"
                    aria-label="Buka lampiran prestasi"
                    style={{ flexShrink: 0 }}
                  >
                    <PaperClipOutlined />
                  </a>
                </Tooltip>
              )}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0, marginTop: 2 }}>
              <Tag
                color={meta.color}
                style={{
                  marginInlineEnd: 0,
                  flexShrink: 0,
                  fontSize: 11,
                  lineHeight: '16px',
                  paddingInline: 6,
                }}
              >
                {meta.label}
              </Tag>
              {r.organizer && (
                <span
                  title={r.organizer}
                  style={{
                    flex: '1 1 auto',
                    minWidth: 0,
                    fontSize: 12,
                    color: token.colorTextTertiary,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {r.organizer}
                </span>
              )}
            </div>
          </div>
        )
      },
    },
    {
      title: 'Tingkat',
      key: 'level',
      // 150px memberi 118px isi: "Kabupaten/Kota" dan "Juara Harapan 1" utuh.
      width: 150,
      responsive: ['lg'],
      sorter: (a, b) => levelRank(a.level) - levelRank(b.level),
      sortIcon,
      render: (_, r) => (
        <div style={{ minWidth: 0 }}>
          <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {r.level ? ACHIEVEMENT_LEVEL_LABEL[r.level] ?? r.level : '—'}
          </div>
          {r.rank && (
            <div
              title={r.rank}
              style={{
                fontSize: 12,
                color: token.colorTextTertiary,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {r.rank}
            </div>
          )}
        </div>
      ),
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
        </Space>
      ),
    },
  ]
}
