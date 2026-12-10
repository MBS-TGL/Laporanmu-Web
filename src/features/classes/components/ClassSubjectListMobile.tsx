import { Button, InputNumber, Popconfirm, Select, Tag, theme } from 'antd'
import { DeleteOutlined } from '@ant-design/icons'
import { CardList, CardRow } from '../../../shared/components/CardList'

export interface ClassSubjectCard {
  key: string
  subject_id: string
  subject_name: string
  subject_code: string | null
  subject_kkm: number | null
  weekly_hours: number
  employee_id: string | null
  kkm_override: number | null
  isNew?: boolean
}

interface ClassSubjectListMobileProps {
  rows: ClassSubjectCard[]
  loading: boolean
  canWrite: boolean
  teacherOptions: { value: string; label: string }[]
  teachersLoading: boolean
  onTeacherChange: (subjectId: string, teacherId: string | null) => void
  onKkmChange: (subjectId: string, kkm: number | null) => void
  onRemove: (subjectId: string) => void
}

/**
 * Mapel per kelas versi ponsel (docs/UI-PATTERN.md §8). Di tabel desktop guru
 * dan KKM diubah langsung lewat kontrol inline; di kartu kontrol yang sama
 * diberikan label supaya jelas apa yang sedang diubah.
 */
export function ClassSubjectListMobile({
  rows,
  loading,
  canWrite,
  teacherOptions,
  teachersLoading,
  onTeacherChange,
  onKkmChange,
  onRemove,
}: ClassSubjectListMobileProps) {
  const { token } = theme.useToken()

  return (
    <CardList
      items={rows}
      getKey={(r) => r.key}
      loading={loading}
      flush
      emptyText="Belum ada mapel di kelas ini"
      renderRow={(row) => (
        <CardRow
          title={row.subject_name}
          subtitle={row.subject_code ? `Kode ${row.subject_code}` : undefined}
          meta={<span style={{ fontWeight: 600 }}>{row.weekly_hours} JP</span>}
          badge={
            row.isNew ? (
              <Tag color="success" style={{ marginInlineEnd: 0 }}>
                Baru
              </Tag>
            ) : undefined
          }
          fields={[
            {
              label: 'KKM',
              value: row.kkm_override ?? row.subject_kkm ?? 50,
            },
            {
              label: 'Guru',
              value:
                teacherOptions.find((t) => t.value === row.employee_id)?.label ?? 'Belum ditentukan',
            },
          ]}
          actions={
            canWrite ? (
              <>
                <Select
                  size="small"
                  allowClear
                  showSearch
                  optionFilterProp="label"
                  placeholder="Guru pengampu"
                  style={{ minWidth: 160, flex: '1 1 160px' }}
                  options={teacherOptions}
                  loading={teachersLoading}
                  value={row.employee_id ?? undefined}
                  onChange={(v) => onTeacherChange(row.subject_id, v ?? null)}
                  aria-label={`Guru pengampu ${row.subject_name}`}
                />
                <InputNumber
                  size="small"
                  min={0}
                  max={100}
                  precision={0}
                  placeholder={String(row.subject_kkm ?? 50)}
                  value={row.kkm_override}
                  onChange={(v) => onKkmChange(row.subject_id, v)}
                  style={{ width: 80 }}
                  aria-label={`KKM ${row.subject_name}`}
                />
                <Popconfirm
                  title="Hapus mapel dari kelas ini?"
                  onConfirm={() => onRemove(row.subject_id)}
                  okText="Hapus"
                  cancelText="Batal"
                >
                  <Button
                    type="text"
                    icon={<DeleteOutlined />}
                    aria-label={`Hapus mapel ${row.subject_name}`}
                    style={{ minWidth: 44, height: 44, color: token.colorError }}
                  />
                </Popconfirm>
              </>
            ) : undefined
          }
        />
      )}
    />
  )
}
