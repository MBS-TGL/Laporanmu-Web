import { Button, Checkbox, Popconfirm, Tag, theme } from 'antd'
import { DeleteOutlined, EditOutlined } from '@ant-design/icons'
import { CardList, CardRow } from '../../../shared/components/CardList'
import { answerKeyLabel } from '../questionMeta'
import { QUESTION_TYPE_LABEL, type CbtQuestion, type QuestionType } from '../types'

interface QuestionsListMobileProps {
  rows: CbtQuestion[]
  loading: boolean
  canWrite: boolean
  hasFilters: boolean
  emptyText: string
  page: number
  pageSize: number
  onPageChange: (page: number) => void
  selected: string[]
  onSelectChange: (keys: string[]) => void
  onEdit: (question: CbtQuestion) => void
  onArchive: (question: CbtQuestion) => void
}

/**
 * Bank soal versi ponsel (docs/UI-PATTERN.md §8).
 *
 * Tabelnya tujuh kolom dengan `scroll: 'max-content'`; teks soal dipotong 420px
 * dan sisanya harus digulir. Checkbox seleksi ikut karena `ActionBar`
 * (ekspor/arsip massal) hanya muncul saat ada baris terpilih.
 */
export function QuestionsListMobile({
  rows,
  loading,
  canWrite,
  hasFilters,
  emptyText,
  page,
  pageSize,
  onPageChange,
  selected,
  onSelectChange,
  onEdit,
  onArchive,
}: QuestionsListMobileProps) {
  const { token } = theme.useToken()
  const selectedSet = new Set(selected)

  return (
    <CardList<CbtQuestion>
      items={rows}
      getKey={(question) => question.id}
      loading={loading}
      emptyText={hasFilters ? 'Tidak ada soal yang cocok dengan filter' : emptyText}
      pagination={{ page, pageSize, onPageChange }}
      renderRow={(question) => {
        const type = (question.type ?? 'pg') as QuestionType
        const checked = selectedSet.has(question.id)

        return (
          <CardRow
            title={
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8, minWidth: 0 }}>
                {canWrite && (
                  <Checkbox
                    checked={checked}
                    aria-label={`Pilih soal`}
                    onChange={(e) =>
                      onSelectChange(
                        e.target.checked
                          ? [...selected, question.id]
                          : selected.filter((id) => id !== question.id),
                      )
                    }
                  />
                )}
                <span
                  style={{
                    minWidth: 0,
                    whiteSpace: 'normal',
                    lineHeight: 1.4,
                  }}
                >
                  {question.question}
                </span>
              </div>
            }
            subtitle={[question.class_subject?.class?.name, question.class_subject?.subject?.name]
              .filter(Boolean)
              .join(' · ')}
            badge={
              <Tag
                color={type === 'essay' ? 'purple' : type === 'pg' ? 'geekblue' : 'cyan'}
                style={{ marginInlineEnd: 0 }}
              >
                {QUESTION_TYPE_LABEL[type]}
              </Tag>
            }
            fields={[
              { label: 'Kunci', value: answerKeyLabel(question) },
              { label: 'Poin', value: question.points },
            ]}
            actions={
              canWrite ? (
                <>
                  <Button
                    icon={<EditOutlined />}
                    aria-label="Ubah soal"
                    onClick={() => onEdit(question)}
                    style={{ minHeight: 44 }}
                  >
                    Ubah
                  </Button>
                  <Popconfirm
                    title="Arsipkan soal ini?"
                    okText="Ya, Arsipkan"
                    cancelText="Batal"
                    onConfirm={() => onArchive(question)}
                  >
                    <Button
                      type="text"
                      danger
                      icon={<DeleteOutlined />}
                      aria-label="Arsipkan soal"
                      style={{ minWidth: 44, height: 44, color: token.colorTextSecondary }}
                    />
                  </Popconfirm>
                </>
              ) : undefined
            }
          />
        )
      }}
    />
  )
}
