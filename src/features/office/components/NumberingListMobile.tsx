import { Button, Empty, Popconfirm, Skeleton, Tag, theme } from 'antd'
import { DeleteOutlined, EditOutlined } from '@ant-design/icons'
import { LETTER_GROUP_META, specFor } from '../letters'
import { formatLetterNumber } from '../letterNumber'
import type { NumberingRule } from '../types'

const RESET_LABEL: Record<NumberingRule['reset_period'], string> = {
  year: 'Tahunan',
  month: 'Bulanan',
  never: 'Tidak pernah',
}

interface NumberingListMobileProps {
  rows: NumberingRule[]
  loading: boolean
  canWrite: boolean
  canDelete: boolean
  onEdit: (rule: NumberingRule) => void
  onDelete: (rule: NumberingRule) => void
}

/**
 * Aturan penomoran versi ponsel (docs/UI-PATTERN.md §8).
 *
 * Kolom Format dan Contoh adalah dua hal yang harus dibaca berpasangan: format
 * mentah dan nomor jadinya. Di 390px keduanya berjauhan karena tabel bergulir,
 * jadi orang tidak bisa memastikan format yang satu menghasilkan contoh yang
 * satunya. Kartu menumpuknya langsung.
 */
export function NumberingListMobile({
  rows,
  loading,
  canWrite,
  canDelete,
  onEdit,
  onDelete,
}: NumberingListMobileProps) {
  const { token } = theme.useToken()

  if (loading) {
    return (
      <div style={{ display: 'grid', gap: 10 }}>
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} active paragraph={{ rows: 2 }} />
        ))}
      </div>
    )
  }

  if (rows.length === 0) {
    return (
      <Empty
        image={Empty.PRESENTED_IMAGE_SIMPLE}
        description="Belum ada aturan penomoran. Surat tidak bisa diterbitkan sebelum aturan dibuat."
      />
    )
  }

  return (
    <div style={{ display: 'grid', gap: 10 }}>
      {rows.map((rule) => {
        const preview = formatLetterNumber(rule.format, {
          seq: 1,
          code: rule.code,
          unit: rule.unit_code,
          month: new Date().getMonth() + 1,
          year: new Date().getFullYear(),
        })

        return (
          <div
            key={rule.id}
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 6,
              padding: 12,
              border: `1px solid ${token.colorBorderSecondary}`,
              borderRadius: 10,
              background: token.colorBgContainer,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, minWidth: 0 }}>
              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{ fontSize: 13, fontWeight: 600 }}>
                  {specFor(rule.letter_type).label}
                </div>
                <div style={{ fontSize: 11.5, color: token.colorTextTertiary }}>
                  {LETTER_GROUP_META[rule.group_key].label}
                </div>
              </div>
              <Tag style={{ marginInlineEnd: 0 }}>{RESET_LABEL[rule.reset_period]}</Tag>
            </div>

            <div style={{ fontSize: 12, color: token.colorTextSecondary }}>
              <span style={{ color: token.colorTextTertiary }}>Format: </span>
              <code style={{ fontSize: 11.5 }}>{rule.format}</code>
            </div>
            <div
              style={{
                fontSize: 12.5,
                fontVariantNumeric: 'tabular-nums',
                color: token.colorText,
              }}
            >
              <span style={{ color: token.colorTextTertiary }}>Contoh: </span>
              {preview}
            </div>

            {(canWrite || canDelete) && (
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 4, marginTop: 2 }}>
                {canWrite && (
                  <Button
                    type="text"
                    icon={<EditOutlined />}
                    aria-label={`Ubah aturan ${specFor(rule.letter_type).label}`}
                    onClick={() => onEdit(rule)}
                    style={{ minWidth: 44, height: 44 }}
                  />
                )}
                {canDelete && (
                  <Popconfirm
                    title="Hapus aturan ini?"
                    description="Nomor yang sudah terpakai tetap tersimpan di riwayat surat, tetapi jenis surat ini tidak bisa diterbitkan sampai aturan baru dibuat."
                    okText="Ya, Hapus"
                    okButtonProps={{ danger: true }}
                    cancelText="Batal"
                    onConfirm={() => onDelete(rule)}
                  >
                    <Button
                      type="text"
                      danger
                      icon={<DeleteOutlined />}
                      aria-label={`Hapus aturan ${specFor(rule.letter_type).label}`}
                      style={{ minWidth: 44, height: 44 }}
                    />
                  </Popconfirm>
                )}
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}
