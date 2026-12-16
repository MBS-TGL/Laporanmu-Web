import { useState } from 'react'
import { Alert, Button, Empty, Pagination, Skeleton, theme } from 'antd'
import { ArrowLeftOutlined, DownOutlined, RightOutlined } from '@ant-design/icons'
import { useAcademicYearUsageRecords } from '../hooks'
import type { YearUsageItem } from '../yearUsage'
import {
  describeUsageRecord,
  describeUsageRecordDetails,
  emptyUsageLookups,
} from '../yearUsageRecords'
import { YearModuleIcon } from './yearModuleIcon'

const PAGE_SIZE = 20

interface YearUsageRecordsProps {
  yearId: string
  item: YearUsageItem & { module: string }
  onBack: () => void
}

export function YearUsageRecords({ yearId, item, onBack }: YearUsageRecordsProps) {
  const { token } = theme.useToken()
  const [page, setPage] = useState(1)
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const query = useAcademicYearUsageRecords(yearId, item.table, page, true)
  const rows = query.data?.rows ?? []
  const total = query.data?.total ?? item.count
  const lookups = query.data?.lookups ?? emptyUsageLookups()
  const start = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1
  const end = Math.min(page * PAGE_SIZE, total)

  return (
    <div>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginBottom: 10 }}>
        <Button
          type="text"
          size="small"
          icon={<ArrowLeftOutlined />}
          onClick={onBack}
          style={{ paddingInline: 4 }}
        >
          Kembali ke rekap
        </Button>
        <span style={{ flex: 1 }} />
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            fontSize: 12,
            color: token.colorTextSecondary,
          }}
        >
          <YearModuleIcon module={item.module} />
          {item.module}
        </span>
      </div>

      <div style={{ marginBottom: 12 }}>
        <div style={{ fontSize: 15, fontWeight: 700 }}>{item.label}</div>
        <div style={{ fontSize: 12, color: token.colorTextSecondary, marginTop: 2 }}>
          {total.toLocaleString('id-ID')} baris terhubung ke tahun ajaran ini
        </div>
      </div>

      {query.isPending ? (
        <Skeleton active paragraph={{ rows: 6 }} />
      ) : query.isError ? (
        <Alert
          type="error"
          showIcon
          message="Gagal memuat data terkait"
          description={(query.error as Error)?.message}
          action={
            <Button size="small" onClick={() => void query.refetch()}>
              Coba lagi
            </Button>
          }
        />
      ) : rows.length === 0 ? (
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description="Tidak ada baris untuk tahun ajaran ini"
        />
      ) : (
        <>
          <div style={{ fontSize: 12, color: token.colorTextTertiary, marginBottom: 6 }}>
            Menampilkan {start}-{end} dari {total.toLocaleString('id-ID')} baris. Klik baris untuk
            melihat rincian.
          </div>

          <div
            style={{
              border: `1px solid ${token.colorBorderSecondary}`,
              borderRadius: 10,
              overflow: 'hidden',
            }}
          >
            <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
              {rows.map((row, index) => {
                const key = String(row.id ?? `${page}-${index}`)
                const isExpanded = expandedId === key
                const { title, meta } = describeUsageRecord(item.table, row, lookups, item.label)
                const details = isExpanded ? describeUsageRecordDetails(row, lookups) : []
                return (
                  <li
                    key={key}
                    style={{
                      borderTop: index === 0 ? undefined : `1px solid ${token.colorBorderSecondary}`,
                    }}
                  >
                    <Button
                      type="text"
                      block
                      aria-expanded={isExpanded}
                      onClick={() => setExpandedId(isExpanded ? null : key)}
                      style={{
                        height: 'auto',
                        padding: '10px 12px',
                        borderRadius: 0,
                        textAlign: 'left',
                      }}
                    >
                      <span style={{ display: 'flex', alignItems: 'flex-start', gap: 10, width: '100%' }}>
                        <span style={{ flex: 1, minWidth: 0 }}>
                          <span
                            style={{
                              display: 'block',
                              fontWeight: 600,
                              fontSize: 13,
                              color: token.colorText,
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {title}
                          </span>
                          {meta && (
                            <span
                              style={{
                                display: 'block',
                                fontSize: 12,
                                color: token.colorTextSecondary,
                                marginTop: 2,
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap',
                              }}
                            >
                              {meta}
                            </span>
                          )}
                        </span>
                        {isExpanded ? (
                          <DownOutlined
                            style={{ fontSize: 10, marginTop: 4, color: token.colorTextTertiary }}
                          />
                        ) : (
                          <RightOutlined
                            style={{ fontSize: 10, marginTop: 4, color: token.colorTextQuaternary }}
                          />
                        )}
                      </span>
                    </Button>

                    {isExpanded && (
                      <div style={{ padding: '0 12px 12px 12px', display: 'grid', gap: 4 }}>
                        {details.length === 0 ? (
                          <span style={{ fontSize: 12, color: token.colorTextTertiary }}>
                            Tidak ada rincian kolom.
                          </span>
                        ) : (
                          details.map((detail) => (
                            <div
                              key={detail.label}
                              style={{
                                display: 'grid',
                                gridTemplateColumns: '130px minmax(0, 1fr)',
                                gap: 8,
                                fontSize: 12,
                              }}
                            >
                              <span style={{ color: token.colorTextTertiary }}>{detail.label}</span>
                              <span style={{ color: token.colorText, overflowWrap: 'anywhere' }}>
                                {detail.value}
                              </span>
                            </div>
                          ))
                        )}
                      </div>
                    )}
                  </li>
                )
              })}
            </ul>
          </div>

          {total > PAGE_SIZE && (
            <Pagination
              size="small"
              current={page}
              pageSize={PAGE_SIZE}
              total={total}
              showSizeChanger={false}
              onChange={setPage}
              style={{ display: 'flex', justifyContent: 'center', marginTop: 12 }}
            />
          )}
        </>
      )}
    </div>
  )
}
