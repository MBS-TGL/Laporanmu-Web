import { Button, Tag } from 'antd'
import { CardList, CardRow } from '../../../shared/components/CardList'
import { StatusTag } from '../../../shared/components/StatusTag'
import { STATUS_META } from '../meta'
import type { Suspension } from '../types'

interface SuspensionCardsProps {
  rows: Suspension[]
  loading: boolean
  emptyText: string
  page: number
  pageSize: number
  onPageChange: (page: number) => void
  onDetail: (id: string) => void
}

function fmtDate(value: string): string {
  return new Date(value).toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

/**
 * Daftar skorsing sebagai kartu ponsel (docs/UI-PATTERN.md §8).
 *
 * Tabelnya enam kolom dengan periode dua tanggal selebar 230px. Di 390px
 * hanya nama santri yang terbaca, sementara yang menentukan tindakan adalah
 * sampai kapan skorsing berlaku dan statusnya.
 *
 * Periode dibuat satu baris ringkas (mulai s.d. selesai) karena dua tanggal
 * terpisah memakan dua baris tanpa menambah informasi.
 */
export function SuspensionCards({
  rows,
  loading,
  emptyText,
  page,
  pageSize,
  onPageChange,
  onDetail,
}: SuspensionCardsProps) {
  return (
    <CardList<Suspension>
      items={rows}
      getKey={(row) => row.id}
      loading={loading}
      emptyText={emptyText}
      pagination={{ page, pageSize, onPageChange }}
      renderRow={(s) => (
        <CardRow
          title={
            <Button
              type="link"
              onClick={() => onDetail(s.id)}
              style={{ padding: 0, height: 'auto', fontWeight: 600, fontSize: 13.5 }}
            >
              {s.student?.name ?? '—'}
            </Button>
          }
          badge={
            <>
              <Tag style={{ marginInlineEnd: 0 }}>{s.level}</Tag>
              <StatusTag color={STATUS_META[s.status].color}>{STATUS_META[s.status].label}</StatusTag>
            </>
          }
          fields={[
            { label: 'Periode', value: `${fmtDate(s.start_date)} s.d. ${fmtDate(s.end_date)}` },
            { label: 'Alasan', value: s.reason_summary || '—' },
          ]}
          actions={
            <Button size="small" onClick={() => onDetail(s.id)} style={{ height: 44 }}>
              Detail
            </Button>
          }
        />
      )}
    />
  )
}
