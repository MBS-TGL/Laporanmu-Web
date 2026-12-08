import { Button, Dropdown, Tag } from 'antd'
import {
  DeleteOutlined,
  EditOutlined,
  EyeOutlined,
  MoreOutlined,
} from '@ant-design/icons'
import { CardList, CardRow } from '../../../shared/components/CardList'
import type { CbtExam } from '../types'

const EXAM_TYPE_LABEL: Record<string, string> = {
  pts: 'PTS',
  pas: 'PAS',
  formatif: 'Formatif',
  sumatif: 'Sumatif',
}

interface ExamsListMobileProps {
  rows: CbtExam[]
  loading: boolean
  canWrite: boolean
  labelOf: (classSubjectId: string) => string
  page: number
  pageSize: number
  onPageChange: (page: number) => void
  onDetail: (exam: CbtExam) => void
  onEdit: (exam: CbtExam) => void
  onDelete: (exam: CbtExam) => void
}

/**
 * Daftar sesi ujian versi ponsel (docs/UI-PATTERN.md §8).
 *
 * Tabelnya enam kolom dengan tiga ikon aksi per baris. Di 390px hanya judul
 * ujian yang terbaca; kelas, jenis, dan status terdorong ke luar layar. Kartu
 * menaruh judul sebagai identitas, kelas-mapel sebagai keterangan, lalu jenis,
 * durasi, dan status sebagai field.
 */
export function ExamsListMobile({
  rows,
  loading,
  canWrite,
  labelOf,
  page,
  pageSize,
  onPageChange,
  onDetail,
  onEdit,
  onDelete,
}: ExamsListMobileProps) {
  return (
    <CardList<CbtExam>
      items={rows}
      getKey={(exam) => exam.id}
      loading={loading}
      emptyText="Belum ada sesi ujian. Buat ujian, lalu terbitkan token untuk santri."
      pagination={{ page, pageSize, onPageChange }}
      renderRow={(exam) => (
        <CardRow
          title={exam.title}
          subtitle={labelOf(exam.class_subject_id) || 'Kelas · mapel belum diisi'}
          badge={
            exam.is_published ? (
              <Tag color="green" style={{ marginInlineEnd: 0 }}>
                Terbit
              </Tag>
            ) : (
              <Tag style={{ marginInlineEnd: 0 }}>Draft</Tag>
            )
          }
          fields={[
            { label: 'Jenis', value: EXAM_TYPE_LABEL[exam.exam_type] ?? exam.exam_type },
            { label: 'Durasi', value: `${exam.duration_minutes} mnt` },
            { label: 'Soal', value: exam.question_count ? `${exam.question_count} acak` : 'Semua' },
          ]}
          onClick={() => onDetail(exam)}
          actions={
            <>
              <Button
                icon={<EyeOutlined />}
                onClick={() => onDetail(exam)}
                style={{ minWidth: 44, height: 44 }}
              >
                Detail
              </Button>
              {canWrite && (
                <Dropdown
                  trigger={['click']}
                  placement="bottomRight"
                  menu={{
                    items: [
                      {
                        key: 'edit',
                        icon: <EditOutlined />,
                        label: 'Ubah ujian',
                        onClick: () => onEdit(exam),
                      },
                      {
                        key: 'delete',
                        icon: <DeleteOutlined />,
                        label: 'Arsipkan ujian',
                        danger: true,
                        onClick: () => onDelete(exam),
                      },
                    ],
                  }}
                >
                  <Button
                    type="text"
                    icon={<MoreOutlined />}
                    aria-label={`Aksi lain untuk ujian ${exam.title}`}
                    style={{ minWidth: 44, height: 44 }}
                  />
                </Dropdown>
              )}
            </>
          }
        />
      )}
    />
  )
}
