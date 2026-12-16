import { Select } from 'antd'
import type { CSSProperties } from 'react'
import type { AcademicYearOption } from '../hooks/useActiveYear'
import { academicPeriodLabel } from '../utils/academicPeriod'

interface YearSelectProps {
  years: AcademicYearOption[]
  value?: string
  onChange: (id: string | undefined) => void
  placeholder?: string
  style?: CSSProperties
}

/**
 * Pemilih tahun ajaran untuk halaman modul. Nilai disimpan di URL `?ay=`
 * oleh `useActiveYear`, jadi tautan/refresh tetap pada periode yang sama.
 */
export function YearSelect({ years, value, onChange, placeholder, style }: YearSelectProps) {
  return (
    <Select
      allowClear
      placeholder={placeholder ?? 'Tahun ajaran'}
      style={{ minWidth: 190, ...style }}
      value={value}
      onChange={(v) => onChange(v ?? undefined)}
      options={years.map((y) => ({ value: y.id, label: academicPeriodLabel(y) }))}
    />
  )
}
