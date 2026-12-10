import { Empty, Input, Pagination, Select, Skeleton, theme } from 'antd'
import { COCURRICULAR_PREDICATES, type CocurricularPredicate } from '../api'

export interface CocurricularStudent {
  id: string
  name: string
  registration_code?: string | null
}

export interface CocurricularDimBrief {
  id: string
  name: string
}

interface CocurricularListMobileProps {
  students: CocurricularStudent[]
  /** Total santri sebelum dipotong per halaman (untuk pagination). */
  total: number
  dims: CocurricularDimBrief[]
  loading: boolean
  canWrite: boolean
  active: boolean
  page: number
  pageSize: number
  onPageChange: (page: number) => void
  cellValue: (
    studentId: string,
    dimId: string,
  ) => { predicate: CocurricularPredicate; description: string } | null
  setCell: (
    studentId: string,
    dimId: string,
    patch: Partial<{ predicate: CocurricularPredicate; description: string }>,
  ) => void
}

/**
 * Input kokurikuler versi ponsel (docs/UI-PATTERN.md §8).
 *
 * Tabelnya grid santri x dimensi dengan kolom `fixed: 'left'` dan dua kontrol
 * (Select + Input) di setiap sel. Di 390px kolom tetap itu menutupi sebagian
 * isi dan setiap sel terlalu sempit untuk dua kontrol bersebelahan. Kartu
 * membalik arahnya: satu santri satu kartu, dimensi ditumpuk vertikal.
 */
export function CocurricularListMobile({
  students,
  total,
  dims,
  loading,
  canWrite,
  active,
  page,
  pageSize,
  onPageChange,
  cellValue,
  setCell,
}: CocurricularListMobileProps) {
  const { token } = theme.useToken()

  if (loading) {
    return (
      <div style={{ display: 'grid', gap: 10 }}>
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} active paragraph={{ rows: 3 }} />
        ))}
      </div>
    )
  }

  if (students.length === 0) {
    return (
      <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Tidak ada santri aktif di kelas ini" />
    )
  }

  return (
    <div>
      <div style={{ display: 'grid', gap: 10 }}>
        {students.map((student) => (
          <div
            key={student.id}
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
              padding: 12,
              border: `1px solid ${token.colorBorderSecondary}`,
              borderRadius: 10,
              background: token.colorBgContainer,
            }}
          >
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 13, fontWeight: 600 }}>{student.name}</div>
              {student.registration_code && (
                <div style={{ fontSize: 11.5, color: token.colorTextTertiary }}>
                  {student.registration_code}
                </div>
              )}
            </div>

            {dims.map((dim) => {
              const value = cellValue(student.id, dim.id)
              return (
                <div key={dim.id} style={{ display: 'grid', gap: 4 }}>
                  <span style={{ fontSize: 11.5, color: token.colorTextSecondary }}>{dim.name}</span>
                  <Select
                    placeholder="Pilih predikat"
                    value={value?.predicate}
                    options={COCURRICULAR_PREDICATES.map((p) => ({ value: p, label: p }))}
                    disabled={!canWrite || !active}
                    onChange={(p) => setCell(student.id, dim.id, { predicate: p })}
                    aria-label={`Predikat ${dim.name} untuk ${student.name}`}
                  />
                  <Input
                    placeholder="Deskripsi (opsional)"
                    value={value?.description ?? ''}
                    disabled={!canWrite || !active}
                    onChange={(e) => setCell(student.id, dim.id, { description: e.target.value })}
                    aria-label={`Deskripsi ${dim.name} untuk ${student.name}`}
                  />
                </div>
              )
            })}
          </div>
        ))}
      </div>

      {total > pageSize && (
        <Pagination
          simple
          current={page}
          pageSize={pageSize}
          total={total}
          onChange={onPageChange}
          style={{ display: 'flex', justifyContent: 'center', marginTop: 14 }}
        />
      )}
    </div>
  )
}
