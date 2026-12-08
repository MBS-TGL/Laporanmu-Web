import { Button, Segmented, Tag } from 'antd'
import { PrinterOutlined } from '@ant-design/icons'
import { CardList, CardRow } from '../../../shared/components/CardList'
import type { YudisiumRequirement } from '../raporUtil'

export interface YudisiumRow {
  key: string
  name: string
  requirements: YudisiumRequirement[]
  passed: boolean
  status: 'pending' | 'lulus' | 'ditahan'
  student: { id: string; name: string }
}

interface YudisiumListMobileProps {
  rows: YudisiumRow[]
  loading: boolean
  canWrite: boolean
  page: number
  pageSize: number
  onPageChange: (page: number) => void
  onDecide: (student: YudisiumRow['student'], requirements: YudisiumRequirement[], status: 'lulus' | 'ditahan') => void
  onPrint: (row: YudisiumRow) => void
}

const STATUS_COLOR: Record<YudisiumRow['status'], string> = {
  lulus: 'success',
  ditahan: 'warning',
  pending: 'default',
}

const STATUS_LABEL: Record<YudisiumRow['status'], string> = {
  lulus: 'Lulus',
  ditahan: 'Ditahan',
  pending: 'Menunggu',
}

/**
 * Yudisium versi ponsel (docs/UI-PATTERN.md §8).
 *
 * Tabelnya memakai kolom `fixed: 'left'` untuk nama santri, dan di 390px kolom
 * tetap itu justru menutupi separuh isi sementara tag syarat berdesakan di
 * belakangnya. Kartu menaruh nama sebagai judul, syarat sebagai tag yang
 * membungkus, lalu keputusan di dasar kartu.
 */
export function YudisiumListMobile({
  rows,
  loading,
  canWrite,
  page,
  pageSize,
  onPageChange,
  onDecide,
  onPrint,
}: YudisiumListMobileProps) {
  return (
    <CardList<YudisiumRow>
      items={rows}
      getKey={(row) => row.key}
      loading={loading}
      emptyText="Tidak ada santri aktif di kelas ini"
      pagination={{ page, pageSize, onPageChange }}
      flush
      renderRow={(row) => (
        <CardRow
          title={row.name}
          badge={
            <Tag color={STATUS_COLOR[row.status]} style={{ marginInlineEnd: 0 }}>
              {STATUS_LABEL[row.status]}
            </Tag>
          }
          fields={row.requirements.map((requirement) => ({
            label: requirement.label,
            value: (
              <Tag
                color={requirement.pass ? 'success' : 'error'}
                style={{ borderRadius: 999, marginInlineEnd: 0 }}
              >
                {requirement.detail}
              </Tag>
            ),
          }))}
          actions={
            <>
              <Segmented
                size="small"
                value={row.status}
                onChange={(value) =>
                  onDecide(row.student, row.requirements, value as 'lulus' | 'ditahan')
                }
                disabled={!canWrite}
                options={[
                  { label: 'Lulus', value: 'lulus' },
                  { label: 'Ditahan', value: 'ditahan' },
                ]}
              />
              <Button
                size="small"
                icon={<PrinterOutlined />}
                onClick={() => onPrint(row)}
                aria-label={`Cetak dokumen ${row.name}`}
                style={{ minWidth: 44, height: 44 }}
              >
                Dokumen
              </Button>
            </>
          }
        />
      )}
    />
  )
}
