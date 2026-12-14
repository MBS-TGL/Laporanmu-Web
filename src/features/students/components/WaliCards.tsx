import { Button, Checkbox, Tag, Tooltip } from 'antd'
import { CopyOutlined, ExclamationCircleOutlined } from '@ant-design/icons'
import { CardList, CardRow } from '../../../shared/components/CardList'
import { ClassChip } from '../../../shared/components/ClassChip'
import { StudentName } from '../../../shared/components/StudentName'
import { WhatsAppButton } from '../../../shared/components/WhatsAppButton'

interface FamilyCard {
  key: string
  name: string
  relations: string[]
  phone: string | null
  occupation: string | null
  address: string | null
  issues: string[]
  students: { id: string; name: string; class_name: string | null }[]
}

interface WaliCardsProps {
  rows: FamilyCard[]
  loading: boolean
  page: number
  pageSize: number
  onPageChange: (page: number) => void
  emptyText: React.ReactNode
  selectedKeys: string[]
  onToggleSelect: (key: string) => void
  onDetail: (studentId: string) => void
  onCopyPhone: (phone: string) => void
}

/**
 * Hub Wali versi ponsel: satu kartu per keluarga, nomor dan anak mudah dipetok.
 * Paginasi dibawa `CardList`; kartu tidak bisa mengandalkan paginasi tabel
 * internal karena tabelnya tidak dirender di layar ini (UI-PATTERN §8).
 */
export function WaliCards({
  rows,
  loading,
  page,
  pageSize,
  onPageChange,
  emptyText,
  selectedKeys,
  onToggleSelect,
  onDetail,
  onCopyPhone,
}: WaliCardsProps) {
  return (
    <CardList
      flush
      items={rows}
      getKey={(row) => row.key}
      loading={loading}
      emptyText={emptyText}
      pagination={{ page, pageSize, onPageChange }}
      renderRow={(row) => (
        <CardRow
          title={<StudentName name={row.name} />}
          subtitle={row.phone ?? 'Nomor HP belum diisi'}
          badge={
            <>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  minWidth: 44,
                  minHeight: 44,
                  marginLeft: -11,
                }}
              >
                <Checkbox
                  checked={selectedKeys.includes(row.key)}
                  onChange={() => onToggleSelect(row.key)}
                  aria-label={`Pilih ${row.name}`}
                />
              </span>
              {row.relations.map((relation) => (
                <Tag key={relation} style={{ borderRadius: 6, marginInlineEnd: 0 }}>
                  {relation}
                </Tag>
              ))}
              {row.issues.length > 0 && (
                <Tooltip title={row.issues.join(', ')}>
                  <Tag
                    color="warning"
                    icon={<ExclamationCircleOutlined />}
                    style={{ borderRadius: 6, marginInlineEnd: 0 }}
                  >
                    Tanpa No. HP
                  </Tag>
                </Tooltip>
              )}
            </>
          }
          fields={[
            ...(row.occupation ? [{ label: 'Pekerjaan', value: row.occupation }] : []),
            ...(row.address ? [{ label: 'Alamat', value: row.address }] : []),
            {
              label: 'Anak',
              value:
                row.students.length > 0 ? (
                  <span style={{ display: 'inline-grid', gap: 0 }}>
                    {row.students.map((student) => (
                      <span
                        key={student.id}
                        style={{ display: 'inline-flex', alignItems: 'center', gap: 6, minHeight: 44 }}
                      >
                        <StudentName name={student.name} weight={400} onClick={() => onDetail(student.id)} />
                        <ClassChip name={student.class_name} />
                      </span>
                    ))}
                  </span>
                ) : (
                  '-'
                ),
            },
          ]}
          actions={
            row.phone ? (
              <>
                <Button
                  type="text"
                  icon={<CopyOutlined />}
                  aria-label={`Salin nomor ${row.name}`}
                  onClick={() => onCopyPhone(row.phone!)}
                  style={{ minWidth: 44, height: 44 }}
                />
                <WhatsAppButton
                  phone={row.phone}
                  label={`WhatsApp ${row.name}`}
                  style={{ minWidth: 44, height: 44 }}
                />
              </>
            ) : undefined
          }
        />
      )}
    />
  )
}
