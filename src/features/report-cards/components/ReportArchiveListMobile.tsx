import { Button, Dropdown, Progress, Tag, theme } from 'antd'
import { DeleteOutlined, EditOutlined, EyeOutlined, LockOutlined, MoreOutlined, PrinterOutlined } from '@ant-design/icons'
import { CardList, CardRow } from '../../../shared/components/CardList'

export interface ReportArchiveCard {
  key: string
  className: string
  periodText: string
  taLabel: string
  musyrif: string | null
  complete: number
  total: number
  final: boolean
}

interface ReportArchiveListMobileProps {
  rows: ReportArchiveCard[]
  loading: boolean
  emptyText: string
  canDelete: boolean
  onOpen: (key: string) => void
  onPrint: (key: string) => void
  onDelete: (key: string) => void
}

/**
 * Arsip rapor versi ponsel (docs/UI-PATTERN.md §8). Tabel arsip punya enam
 * kolom dengan progress bar dan dua aksi per baris; kartu memisahkan
 * identitas, kelengkapan, dan aksi.
 */
export function ReportArchiveListMobile({
  rows,
  loading,
  emptyText,
  canDelete,
  onOpen,
  onPrint,
  onDelete,
}: ReportArchiveListMobileProps) {
  const { token } = theme.useToken()

  return (
    <CardList
      items={rows}
      getKey={(r) => r.key}
      loading={loading}
      flush
      emptyText={emptyText}
      pagination={{ pageSize: 10 }}
      renderRow={(row) => {
        const pct = row.total > 0 ? Math.round((row.complete / row.total) * 100) : 0
        return (
          <CardRow
            title={row.className}
            subtitle={`${row.periodText} · ${row.taLabel}`}
            badge={
              row.final ? (
                <Tag color="success" icon={<LockOutlined />} style={{ marginInlineEnd: 0 }}>
                  Final
                </Tag>
              ) : (
                <Tag icon={<EditOutlined />} style={{ marginInlineEnd: 0 }}>
                  Draft
                </Tag>
              )
            }
            fields={[
              { label: 'Musyrif', value: row.musyrif ?? 'Belum diatur' },
              {
                label: 'Kelengkapan',
                value: (
                  <span style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {row.complete}/{row.total} ({pct}%)
                  </span>
                ),
              },
            ]}
            actions={
              <>
                <Progress
                  percent={pct}
                  size="small"
                  showInfo={false}
                  strokeColor={row.complete >= row.total && row.total > 0 ? token.colorSuccess : token.colorPrimary}
                  style={{ flex: 1, marginBottom: 0 }}
                />
                <Button
                  type="link"
                  icon={row.final ? <EyeOutlined /> : <EditOutlined />}
                  style={{ paddingInline: 6, fontWeight: 600, minHeight: 44 }}
                  onClick={() => onOpen(row.key)}
                >
                  {row.final ? 'Buka' : 'Lanjutkan'}
                </Button>
                <Dropdown
                  trigger={['click']}
                  placement="bottomRight"
                  menu={{
                    items: [
                      { key: 'print', icon: <PrinterOutlined />, label: 'Cetak ulang', onClick: () => onPrint(row.key) },
                      ...(canDelete
                        ? [
                            {
                              key: 'delete',
                              icon: <DeleteOutlined />,
                              label: 'Hapus arsip',
                              danger: true,
                              onClick: () => onDelete(row.key),
                            },
                          ]
                        : []),
                    ],
                  }}
                >
                  <Button
                    type="text"
                    aria-label={`Aksi lain untuk ${row.className} ${row.periodText}`}
                    icon={<MoreOutlined />}
                    style={{ width: 44, height: 44 }}
                  />
                </Dropdown>
              </>
            }
          />
        )
      }}
    />
  )
}
