import { Button, Card, Popconfirm, Tag, theme } from 'antd'
import { DeleteOutlined, EditOutlined } from '@ant-design/icons'
import dayjs from 'dayjs'
import { StatusTag } from '../../../shared/components/StatusTag'
import { StudentName } from '../../../shared/components/StudentName'
import { KIND_META, QUALITY_META, type TahfidzRecord } from '../types'

interface RecordListProps {
  rows: TahfidzRecord[]
  canWrite: boolean
  canDelete: boolean
  /** id baris yang sedang dihapus — tombolnya menampilkan spinner. */
  deletingId?: string | null
  onOpenStudent: (studentId: string) => void
  onEdit: (row: TahfidzRecord) => void
  onDelete: (row: TahfidzRecord) => void
}

/**
 * Versi ponsel tab Setoran: satu kartu per setoran, bukan tabel 7 kolom yang
 * dipaksa scroll (R-03). Tombol aksi diberi label + tinggi 44px karena di
 * layar sentuh ikon kecil sulit dipatok.
 */
export function RecordList({
  rows,
  canWrite,
  canDelete,
  deletingId,
  onOpenStudent,
  onEdit,
  onDelete,
}: RecordListProps) {
  const { token } = theme.useToken()

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {rows.map((row) => {
        const studentId = row.student?.id
        const ayat = row.from_ayat
          ? ` : ${row.from_ayat}${row.to_ayat && row.to_ayat !== row.from_ayat ? `–${row.to_ayat}` : ''}`
          : ''
        return (
          <Card key={row.id} size="small" styles={{ body: { padding: 12 } }}>
            <StudentName
              name={row.student?.name}
              onClick={studentId ? () => onOpenStudent(studentId) : undefined}
              size={14.5}
              weight={600}
            />
            <div style={{ fontSize: 12, color: token.colorTextTertiary, marginTop: 2 }}>
              {row.student?.registration_code} · {dayjs(row.recorded_at).format('DD MMM YYYY')}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
              <Tag color={KIND_META[row.kind]?.color} style={{ margin: 0, borderRadius: 6 }}>
                {KIND_META[row.kind]?.label ?? row.kind}
              </Tag>
              <span style={{ fontSize: 13.5, fontWeight: 600 }}>
                {row.surah}
                {ayat}
              </span>
              {row.quality ? (
                <StatusTag color={QUALITY_META[row.quality]?.color ?? 'default'}>
                  {QUALITY_META[row.quality]?.label ?? row.quality}
                </StatusTag>
              ) : null}
            </div>

            <div style={{ fontSize: 12, color: token.colorTextSecondary, marginTop: 8, lineHeight: 1.5 }}>
              Musyrif {row.teacher?.name ?? '-'}
              {row.note ? ` · ${row.note}` : ''}
            </div>

            {canWrite || canDelete ? (
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 10 }}>
                {canWrite ? (
                  <Button
                    size="small"
                    icon={<EditOutlined />}
                    style={{ height: 44, paddingInline: 14 }}
                    onClick={() => onEdit(row)}
                  >
                    Edit
                  </Button>
                ) : null}
                {canDelete ? (
                  <Popconfirm
                    title="Hapus setoran ini?"
                    description="Data tetap bisa dipulihkan lewat Arsip."
                    onConfirm={() => onDelete(row)}
                    okText="Ya, Hapus"
                    cancelText="Batal"
                  >
                    <Button
                      size="small"
                      danger
                      icon={<DeleteOutlined />}
                      style={{ height: 44, paddingInline: 14 }}
                      loading={deletingId === row.id}
                    >
                      Hapus
                    </Button>
                  </Popconfirm>
                ) : null}
              </div>
            ) : null}
          </Card>
        )
      })}
    </div>
  )
}
