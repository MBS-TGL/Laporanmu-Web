import { Button, Dropdown, Tag, theme } from 'antd'
import { DeleteOutlined, InboxOutlined, MoreOutlined, PrinterOutlined } from '@ant-design/icons'
import { CardList, CardRow } from '../../../shared/components/CardList'
import { LETTER_GROUP_META, specFor } from '../letters'
import type { OfficialLetter } from '../types'

const GROUP_COLOR: Record<OfficialLetter['group_key'], string> = {
  bk: 'rose',
  kedinasan: 'blue',
  akademik: 'purple',
  general: 'default',
}

interface LettersListMobileProps {
  rows: OfficialLetter[]
  loading: boolean
  canDelete: boolean
  hasFilters: boolean
  page: number
  pageSize: number
  onPageChange: (page: number) => void
  onPrint: (row: OfficialLetter) => void
  onDelete: (row: OfficialLetter) => void
}

/**
 * Arsip surat versi ponsel (docs/UI-PATTERN.md §8).
 *
 * Tabel surat memakai `scroll={{ x: 'max-content' }}` dengan lima kolom; di
 * 390px nomor surat dan perihalnya berdesakan sementara kolom aksi hanya bisa
 * dijangkau lewat gulir horizontal. Di sini satu surat menjadi satu kartu:
 * nomor + jenis sebagai identitas, penerima dan perihal sebagai field, aksi di
 * dasar kartu.
 */
export function LettersListMobile({
  rows,
  loading,
  canDelete,
  hasFilters,
  page,
  pageSize,
  onPageChange,
  onPrint,
  onDelete,
}: LettersListMobileProps) {
  const { token } = theme.useToken()

  return (
    <CardList<OfficialLetter>
      items={rows}
      getKey={(row) => row.id}
      loading={loading}
      emptyText={
        hasFilters
          ? 'Tidak ada surat yang cocok dengan filter'
          : 'Belum ada surat terbit. Mulai dari Terbitkan Surat.'
      }
      pagination={{ page, pageSize, onPageChange }}
      renderRow={(row) => {
        const student = row.students
        const recipient = student
          ? `${student.name}${student.classes?.name ? ` · ${student.classes.name}` : ''}`
          : row.recipient || '—'

        return (
          <CardRow
            title={
              <span style={{ fontVariantNumeric: 'tabular-nums' }}>{row.letter_no}</span>
            }
            subtitle={`${LETTER_GROUP_META[row.group_key].label} · ${formatDate(row.issued_date)}`}
            badge={
              <>
                <Tag color={GROUP_COLOR[row.group_key]} style={{ marginInlineEnd: 0 }}>
                  {specFor(row.type).label}
                </Tag>
                {row.direction === 'incoming' && (
                  <Tag icon={<InboxOutlined />} style={{ marginInlineEnd: 0 }}>
                    Masuk
                  </Tag>
                )}
              </>
            }
            fields={[
              { label: 'Penerima', value: recipient },
              {
                label: 'Perihal',
                value: (
                  <span style={{ color: token.colorTextSecondary }}>{row.subject}</span>
                ),
              },
            ]}
            actions={
              <>
                <Button
                  icon={<PrinterOutlined />}
                  aria-label={`Cetak surat ${row.letter_no}`}
                  onClick={() => onPrint(row)}
                  style={{ minWidth: 44, height: 44 }}
                >
                  Cetak
                </Button>
                {canDelete && (
                  <Dropdown
                    trigger={['click']}
                    placement="bottomRight"
                    menu={{
                      items: [
                        {
                          key: 'delete',
                          icon: <DeleteOutlined />,
                          label: 'Hapus dari arsip',
                          danger: true,
                          onClick: () => onDelete(row),
                        },
                      ],
                    }}
                  >
                    <Button
                      type="text"
                      icon={<MoreOutlined />}
                      aria-label={`Aksi lain untuk surat ${row.letter_no}`}
                      style={{ minWidth: 44, height: 44 }}
                    />
                  </Dropdown>
                )}
              </>
            }
          />
        )
      }}
    />
  )
}

function formatDate(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })
}
