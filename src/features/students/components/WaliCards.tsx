import { Button, Empty, Space, Tag, theme } from 'antd'
import { CopyOutlined } from '@ant-design/icons'
import { ClassChip } from '../../../shared/components/ClassChip'
import { StudentName } from '../../../shared/components/StudentName'
import { WhatsAppButton } from '../../../shared/components/WhatsAppButton'

interface FamilyCard {
  key: string
  name: string
  relations: string[]
  phone: string | null
  students: { id: string; name: string; class_name: string | null }[]
}

interface WaliCardsProps {
  rows: FamilyCard[]
  loading: boolean
  isError: boolean
  onDetail: (studentId: string) => void
  onCopyPhone: (phone: string) => void
}

/** Hub Wali versi ponsel: satu kartu per keluarga, nomor dan anak mudah dipetok. */
export function WaliCards({ rows, loading, isError, onDetail, onCopyPhone }: WaliCardsProps) {
  const { token } = theme.useToken()

  if (!loading && rows.length === 0) {
    const description = isError
      ? 'Gagal memuat data wali. Periksa koneksi atau hak akses, lalu muat ulang'
      : 'Belum ada data wali. Isi data ayah, ibu, atau wali di form santri'
    return <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={description} />
  }

  return (
    <div style={{ display: 'grid', gap: 10 }}>
      {rows.map((row) => (
        <div
          key={row.key}
          style={{
            padding: 12,
            border: `1px solid ${token.colorBorderSecondary}`,
            borderRadius: 10,
            background: token.colorBgContainer,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', minHeight: 44 }}>
            <StudentName name={row.name} style={{ fontSize: 15 }} />
            {row.relations.map((relation) => (
              <Tag key={relation} style={{ borderRadius: 6, marginInlineEnd: 0 }}>
                {relation}
              </Tag>
            ))}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginTop: 4 }}>
            <span style={{ flex: 1, minWidth: 0, fontSize: 13, color: token.colorTextSecondary }}>
              {row.phone ?? 'Nomor HP belum diisi'}
            </span>
            {row.phone && (
              <>
                <Button
                  type="text"
                  icon={<CopyOutlined />}
                  aria-label={`Salin nomor ${row.name}`}
                  onClick={() => onCopyPhone(row.phone!)}
                  style={{ minWidth: 44, height: 44 }}
                />
                <span style={{ display: 'grid', placeItems: 'center', width: 44, height: 44 }}>
                  <WhatsAppButton phone={row.phone} style={{ minWidth: 44, height: 44 }} />
                </span>
              </>
            )}
          </div>
          {row.students.length > 0 && (
            <div style={{ marginTop: 8, display: 'grid', gap: 2 }}>
              {row.students.map((student) => (
                <Space key={student.id} size={6} wrap>
                  <StudentName
                    name={student.name}
                    weight={400}
                    onClick={() => onDetail(student.id)}
                    style={{ minHeight: 44, display: 'inline-flex', alignItems: 'center' }}
                  />
                  <ClassChip name={student.class_name} />
                </Space>
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  )
}
