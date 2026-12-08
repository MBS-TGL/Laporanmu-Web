import { Tag } from 'antd'
import { CardList, CardRow } from '../../../shared/components/CardList'
import type { InstrumentResponse } from '../types'

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

interface ResultsListMobileProps {
  rows: InstrumentResponse[]
  loading: boolean
  hasFilters: boolean
  page: number
  pageSize: number
  onPageChange: (page: number) => void
  onOpenStudent: (id: string) => void
}

/**
 * Daftar respons angket versi ponsel (docs/UI-PATTERN.md §8).
 *
 * Tabelnya empat kolom dengan `scroll={{ x: 'max-content' }}`. Di 390px hanya
 * nama santri yang terbaca; kelas, status, dan waktu mengisi harus digulir.
 * Nama memakai tautan yang sama dengan tabel (detail santri).
 */
export function ResultsListMobile({
  rows,
  loading,
  hasFilters,
  page,
  pageSize,
  onPageChange,
  onOpenStudent,
}: ResultsListMobileProps) {
  return (
    <CardList<InstrumentResponse>
      items={rows}
      getKey={(row) => row.id}
      loading={loading}
      emptyText={hasFilters ? 'Tidak ada respons pada filter ini' : 'Belum ada respons masuk'}
      pagination={{ page, pageSize, onPageChange }}
      renderRow={(row) => (
        <CardRow
          title={row.student?.name ?? '-'}
          subtitle={row.student?.class?.name ?? 'Kelas belum diisi'}
          badge={
            row.submitted_at ? (
              <Tag color="green" style={{ marginInlineEnd: 0 }}>
                Mengisi
              </Tag>
            ) : (
              <Tag style={{ marginInlineEnd: 0 }}>Belum Mengisi</Tag>
            )
          }
          fields={[
            {
              label: 'Waktu',
              value: row.submitted_at ? formatDateTime(row.submitted_at) : '—',
            },
          ]}
          onClick={row.student ? () => onOpenStudent(row.student!.id) : undefined}
        />
      )}
    />
  )
}
