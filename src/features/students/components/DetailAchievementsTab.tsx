import { useState } from 'react'
import { Button, Spin, Table, Tag, theme, type TableColumnsType } from 'antd'
import { PlusOutlined, ReloadOutlined } from '@ant-design/icons'
import dayjs from 'dayjs'
import { TabEmpty } from './DetailBehaviorTab'
import { AchievementModal } from './AchievementModal'
import { ACHIEVEMENT_CATEGORY_META, ACHIEVEMENT_LEVEL_LABEL } from '../achievementMeta'
import { useAchievements, useSaveAchievement } from '../../extras/hooks'
import type { Achievement } from '../../extras/api'

interface Props {
  studentId: string
  canWrite: boolean
}

/**
 * Prestasi & penghargaan santri, BUKAN prestasi tahfizh (itu di Buku
 * Prestasi halaqah). Di sini: lomba, beasiswa, kepengurusan organisasi.
 */
export function DetailAchievementsTab({ studentId, canWrite }: Props) {
  const { token } = theme.useToken()
  const query = useAchievements(studentId)
  const save = useSaveAchievement(studentId)
  const [open, setOpen] = useState(false)

  const columns: TableColumnsType<Achievement> = [
    {
      title: 'Tanggal',
      dataIndex: 'achieved_at',
      width: 110,
      render: (v: string) => dayjs(v).format('DD MMM YYYY'),
    },
    { title: 'Prestasi', dataIndex: 'title', ellipsis: true },
    {
      title: 'Kategori',
      dataIndex: 'category',
      width: 110,
      render: (v: string) => {
        const meta = ACHIEVEMENT_CATEGORY_META[v] ?? ACHIEVEMENT_CATEGORY_META.lainnya
        return <Tag color={meta.color}>{meta.label}</Tag>
      },
    },
    {
      title: 'Tingkat',
      dataIndex: 'level',
      width: 130,
      responsive: ['md'],
      render: (v: string | null) => (v ? (ACHIEVEMENT_LEVEL_LABEL[v] ?? v) : '—'),
    },
    {
      title: 'Peringkat',
      dataIndex: 'rank',
      width: 110,
      responsive: ['lg'],
      render: (v: string | null) => v || '—',
    },
    {
      title: 'Lampiran',
      dataIndex: 'attachment_url',
      width: 90,
      align: 'center',
      responsive: ['lg'],
      render: (v: string | null) =>
        v ? (
          <a href={v} target="_blank" rel="noreferrer">
            Buka
          </a>
        ) : (
          '—'
        ),
    },
  ]

  const rows = query.data ?? []

  return (
    <div>
      {rows.length > 0 && !query.isError && (
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: 12,
            gap: 8,
            flexWrap: 'wrap',
          }}
        >
          <span style={{ fontSize: 13, color: token.colorTextSecondary }}>
            Lomba, beasiswa, dan kepengurusan organisasi
          </span>
          {canWrite && (
            <Button size="small" type="primary" icon={<PlusOutlined />} onClick={() => setOpen(true)}>
              Tambah
            </Button>
          )}
        </div>
      )}

      {query.isError ? (
        <TabEmpty
          title="Gagal memuat prestasi"
          description="Data prestasi tidak bisa diambil saat ini. Periksa koneksi lalu coba lagi."
          actionLabel="Coba lagi"
          actionIcon={<ReloadOutlined />}
          onAction={() => void query.refetch()}
        />
      ) : query.isPending ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: '48px 0' }}>
          <Spin />
        </div>
      ) : rows.length === 0 ? (
        <TabEmpty
          title="Belum ada prestasi"
          description="Lomba, beasiswa, dan kepengurusan organisasi santri akan tercatat di sini."
          actionLabel={canWrite ? 'Tambah prestasi' : undefined}
          actionIcon={<PlusOutlined />}
          onAction={canWrite ? () => setOpen(true) : undefined}
        />
      ) : (
        <Table<Achievement>
          rowKey="id"
          size="small"
          columns={columns}
          dataSource={rows}
          pagination={false}
          scroll={{ x: 'max-content' }}
        />
      )}

      {open && (
        <AchievementModal
          saving={save.isPending}
          onClose={() => setOpen(false)}
          onSubmit={(value) =>
            save.mutate(
              {
                value: {
                  ...value,
                  student_id: studentId,
                  academic_year_id: null,
                  semester: null,
                },
              },
              { onSuccess: () => setOpen(false) },
            )
          }
        />
      )}
    </div>
  )
}
