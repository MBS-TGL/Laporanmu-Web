import { Button, Tag } from 'antd'
import { EditOutlined, WarningOutlined } from '@ant-design/icons'
import { CardList, CardRow } from '../../../shared/components/CardList'

export interface TeacherLoadCard {
  teacherId: string
  teacherName: string
  subjectName: string | null
  assignments: { className: string; subjectName: string; weeklyHours: number }[]
  totalHours: number
  classCount: number
}

export interface ClassCoverageCard {
  classId: string
  className: string
  grade: string | null
  subjects: { subjectName: string; teacherName: string | null }[]
  missingTeacherCount: number
  totalHours: number
}

interface LoadListMobileProps {
  mode: 'teacher' | 'class'
  teacherRows: TeacherLoadCard[]
  classRows: ClassCoverageCard[]
  loading: boolean
  canWrite: boolean
  pagination: {
    page: number
    pageSize: number
  }
  onPageChange: (page: number) => void
  onAssign?: (teacherId: string) => void
}

/**
 * Beban mengajar versi ponsel (docs/UI-PATTERN.md §8). Dua tabel matriks di
 * sini tidak terbaca di 390px; kartu memisahkan identitas, daftar penugasan,
 * dan total JP ke baris sendiri.
 */
export function LoadListMobile({
  mode,
  teacherRows,
  classRows,
  loading,
  canWrite,
  pagination,
  onPageChange,
  onAssign,
}: LoadListMobileProps) {
  if (mode === 'teacher') {
    return (
      <CardList
        items={teacherRows}
        getKey={(r) => r.teacherId}
        loading={loading}
        flush
        emptyText="Tidak ada data beban mengajar"
        pagination={{ ...pagination, onPageChange }}
        renderRow={(row) => (
          <CardRow
            title={row.teacherName}
            subtitle={row.subjectName ? `Mapel: ${row.subjectName}` : undefined}
            meta={
              <span style={{ fontWeight: 700 }}>{row.totalHours > 0 ? `${row.totalHours} JP` : '0 JP'}</span>
            }
            badge={
              <>
                <Tag style={{ marginInlineEnd: 0 }}>{row.classCount} kelas</Tag>
                {row.totalHours === 0 && (
                  <Tag color="warning" style={{ marginInlineEnd: 0 }}>
                    Belum ada jam
                  </Tag>
                )}
              </>
            }
            fields={
              row.assignments.length > 0
                ? row.assignments.map((a) => ({
                    label: a.subjectName,
                    value: `${a.className} (${a.weeklyHours} JP)`,
                  }))
                : [{ label: 'Beban', value: 'Belum ada jam mengajar' }]
            }
            actions={
              canWrite && onAssign ? (
                <Button
                  size="small"
                  icon={<EditOutlined />}
                  onClick={() => onAssign(row.teacherId)}
                >
                  Atur
                </Button>
              ) : undefined
            }
          />
        )}
      />
    )
  }

  return (
    <CardList
      items={classRows}
      getKey={(r) => r.classId}
      loading={loading}
      flush
      emptyText="Tidak ada kelas pada tahun ajaran ini"
      pagination={{ ...pagination, onPageChange }}
      renderRow={(row) => (
        <CardRow
          title={row.className}
          subtitle={row.grade ? `Tingkat ${row.grade}` : undefined}
          meta={<span style={{ fontWeight: 700 }}>{row.totalHours} JP</span>}
          badge={
            row.missingTeacherCount === 0 ? (
              <Tag color="success" style={{ marginInlineEnd: 0 }}>
                Lengkap
              </Tag>
            ) : (
              <Tag color="warning" icon={<WarningOutlined />} style={{ marginInlineEnd: 0 }}>
                {row.missingTeacherCount} belum ada guru
              </Tag>
            )
          }
          fields={row.subjects.map((s) => ({
            label: s.subjectName,
            value: s.teacherName ?? 'Belum ada guru',
          }))}
        />
      )}
    />
  )
}
