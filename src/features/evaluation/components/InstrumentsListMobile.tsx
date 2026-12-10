import { Button, Checkbox, Dropdown, Tag, theme } from 'antd'
import {
  DeleteOutlined,
  EditOutlined,
  KeyOutlined,
  MoreOutlined,
  StopOutlined,
} from '@ant-design/icons'
import { CardList, CardRow } from '../../../shared/components/CardList'
import { isPublished } from '../instrumentMeta'
import { INSTRUMENT_KIND_LABEL, type Instrument } from '../types'

interface InstrumentsListMobileProps {
  rows: Instrument[]
  loading: boolean
  canWrite: boolean
  hasFilters: boolean
  page: number
  pageSize: number
  onPageChange: (page: number) => void
  selectedKeys: string[]
  onSelectChange: (keys: string[]) => void
  onActivate: (instrument: Instrument) => void
  onRevoke: (instrument: Instrument) => void
  onEditQuestions: (instrument: Instrument) => void
  onArchive: (instrument: Instrument) => void
}

/**
 * Daftar angket versi ponsel (docs/UI-PATTERN.md §8).
 *
 * Tabelnya tujuh kolom dengan `scroll: 'max-content'` dan empat aksi per baris.
 * Checkbox seleksi WAJIB ikut: `ActionBar` (arsip massal) hanya muncul saat ada
 * baris terpilih, jadi tanpa checkbox fitur itu hilang seluruhnya di ponsel
 * (gotcha `EmployeeListMobile`).
 */
export function InstrumentsListMobile({
  rows,
  loading,
  canWrite,
  hasFilters,
  page,
  pageSize,
  onPageChange,
  selectedKeys,
  onSelectChange,
  onActivate,
  onRevoke,
  onEditQuestions,
  onArchive,
}: InstrumentsListMobileProps) {
  const { token } = theme.useToken()
  const selected = new Set(selectedKeys)

  return (
    <CardList<Instrument>
      items={rows}
      getKey={(item) => item.id}
      loading={loading}
      emptyText={
        hasFilters
          ? 'Tidak ada angket yang cocok dengan filter'
          : 'Belum ada angket. Buat dari template AKPD/Sosiometri/MBTI/EDOM.'
      }
      pagination={{ page, pageSize, onPageChange }}
      renderRow={(instrument) => {
        const terbit = isPublished(instrument)
        const checked = selected.has(instrument.id)

        return (
          <CardRow
            title={
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                {canWrite && (
                  <Checkbox
                    checked={checked}
                    aria-label={`Pilih angket ${instrument.title}`}
                    onChange={(e) =>
                      onSelectChange(
                        e.target.checked
                          ? [...selectedKeys, instrument.id]
                          : selectedKeys.filter((key) => key !== instrument.id),
                      )
                    }
                  />
                )}
                <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {instrument.title}
                </span>
              </div>
            }
            subtitle={instrument.description ?? instrument.class?.name ?? undefined}
            badge={
              <>
                <Tag color="geekblue" style={{ marginInlineEnd: 0 }}>
                  {INSTRUMENT_KIND_LABEL[instrument.kind]}
                </Tag>
                {terbit ? (
                  <Tag color="green" style={{ marginInlineEnd: 0 }}>
                    Terbit
                  </Tag>
                ) : (
                  <Tag style={{ marginInlineEnd: 0 }}>Draft</Tag>
                )}
              </>
            }
            fields={[
              { label: 'Kelas', value: instrument.class?.name ?? '—' },
              {
                label: 'Token berlaku',
                value: instrument.token_expires_at
                  ? new Date(instrument.token_expires_at).toLocaleDateString('id-ID')
                  : '—',
              },
              { label: 'Pertanyaan', value: instrument.questions.length },
            ]}
            actions={
              canWrite ? (
                <>
                  <Button
                    icon={terbit ? <StopOutlined /> : <KeyOutlined />}
                    onClick={() => (terbit ? onRevoke(instrument) : onActivate(instrument))}
                    style={{ minHeight: 44 }}
                  >
                    {terbit ? 'Cabut token' : 'Terbitkan'}
                  </Button>
                  <Dropdown
                    trigger={['click']}
                    placement="bottomRight"
                    menu={{
                      items: [
                        {
                          key: 'questions',
                          icon: <EditOutlined />,
                          label: 'Sunting pertanyaan',
                          onClick: () => onEditQuestions(instrument),
                        },
                        {
                          key: 'archive',
                          icon: <DeleteOutlined />,
                          label: 'Arsipkan angket',
                          danger: true,
                          onClick: () => onArchive(instrument),
                        },
                      ],
                    }}
                  >
                    <Button
                      type="text"
                      icon={<MoreOutlined />}
                      aria-label={`Aksi lain untuk angket ${instrument.title}`}
                      style={{ minWidth: 44, height: 44, color: token.colorTextSecondary }}
                    />
                  </Dropdown>
                </>
              ) : undefined
            }
          />
        )
      }}
    />
  )
}
