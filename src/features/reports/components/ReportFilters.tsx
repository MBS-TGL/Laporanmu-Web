import { Col, DatePicker, Row, Select, Typography } from 'antd'
import dayjs, { type Dayjs } from 'dayjs'
import type { ReportFilters } from '../types'

const { RangePicker } = DatePicker

const PRESETS = [
  { value: 'this-month', label: 'Bulan ini' },
  { value: 'last-month', label: 'Bulan lalu' },
  { value: 'semester', label: 'Enam bulan terakhir' },
]

function presetRange(preset: string): { from: string; to: string } {
  const base = dayjs()
  if (preset === 'last-month') {
    const month = base.subtract(1, 'month')
    return {
      from: month.startOf('month').format('YYYY-MM-DD'),
      to: month.endOf('month').format('YYYY-MM-DD'),
    }
  }
  if (preset === 'semester') {
    return {
      from: base.subtract(5, 'month').startOf('month').format('YYYY-MM-DD'),
      to: base.endOf('month').format('YYYY-MM-DD'),
    }
  }
  return {
    from: base.startOf('month').format('YYYY-MM-DD'),
    to: base.endOf('month').format('YYYY-MM-DD'),
  }
}

function currentPreset(filters: ReportFilters): string {
  const match = PRESETS.find((preset) => {
    const range = presetRange(preset.value)
    return range.from === filters.from && range.to === filters.to
  })
  return match?.value ?? 'custom'
}

interface ReportFiltersProps {
  filters: ReportFilters
  classOptions: { value: string; label: string }[]
  onChange: (next: ReportFilters) => void
}

export function ReportFiltersBar({ filters, classOptions, onChange }: ReportFiltersProps) {
  const onRange = (dates: null | [Dayjs | null, Dayjs | null]) => {
    if (!dates?.[0] || !dates[1]) return
    onChange({
      ...filters,
      from: dates[0].format('YYYY-MM-DD'),
      to: dates[1].format('YYYY-MM-DD'),
    })
  }

  const onPreset = (preset: string) => {
    if (preset === 'custom') return
    onChange({ ...filters, ...presetRange(preset) })
  }

  return (
    <Row gutter={[10, 10]} style={{ marginBottom: 16 }}>
      <Col xs={24} md={6}>
        <Typography.Text strong style={{ display: 'block', marginBottom: 6, fontSize: 12 }}>
          Periode
        </Typography.Text>
        <Select
          value={currentPreset(filters)}
          onChange={onPreset}
          options={[...PRESETS, { value: 'custom', label: 'Rentang khusus', disabled: true }]}
          style={{ width: '100%' }}
          aria-label="Pilih periode laporan"
        />
      </Col>
      <Col xs={24} md={10}>
        <Typography.Text strong style={{ display: 'block', marginBottom: 6, fontSize: 12 }}>
          Rentang tanggal
        </Typography.Text>
        <RangePicker
          value={[dayjs(filters.from), dayjs(filters.to)]}
          onChange={(dates) => onRange(dates as [Dayjs | null, Dayjs | null])}
          allowClear={false}
          style={{ width: '100%' }}
        />
      </Col>
      <Col xs={24} md={8}>
        <Typography.Text strong style={{ display: 'block', marginBottom: 6, fontSize: 12 }}>
          Kelas
        </Typography.Text>
        <Select
          mode="multiple"
          allowClear
          value={filters.classIds}
          onChange={(value) => onChange({ ...filters, classIds: value })}
          options={classOptions}
          placeholder="Semua kelas"
          style={{ width: '100%' }}
          maxTagCount="responsive"
          aria-label="Pilih kelas"
        />
      </Col>
    </Row>
  )
}
