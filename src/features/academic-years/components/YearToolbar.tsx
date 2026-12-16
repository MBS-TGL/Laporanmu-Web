import type { RefObject } from 'react'
import { Badge, Button, Input, Select, theme, type InputRef } from 'antd'
import { CloseOutlined, SearchOutlined, SlidersOutlined } from '@ant-design/icons'
import { FilterChips, type FilterChip } from '../../../shared/components/FilterChips'
import type { YearSort } from '../types'
import { YEAR_SORT_OPTIONS } from '../types'

const CURRICULUM_OPTIONS = [
  { value: 'Merdeka', label: 'Merdeka' },
  { value: 'K-13', label: 'K-13' },
]

interface YearToolbarProps {
  search: string
  onSearchChange: (value: string) => void
  searchInputRef: RefObject<InputRef | null>
  showAdvanced: boolean
  onToggleAdvanced: () => void
  advancedCount: number
  curriculum: string | undefined
  onCurriculumChange: (value: string | undefined) => void
  sortBy: YearSort | undefined
  onSortChange: (value: YearSort | undefined) => void
  onReset: () => void
  chips: FilterChip[]
}

export function YearToolbar({
  search,
  onSearchChange,
  searchInputRef,
  showAdvanced,
  onToggleAdvanced,
  advancedCount,
  curriculum,
  onCurriculumChange,
  sortBy,
  onSortChange,
  onReset,
  chips,
}: YearToolbarProps) {
  const { token } = theme.useToken()

  return (
    <>
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: 16,
          marginBottom: 14,
          paddingBottom: 14,
          borderBottom: `1px dashed ${token.colorBorderSecondary}`,
        }}
      >
        <Input
          ref={searchInputRef}
          placeholder="Cari nama periode / semester / kurikulum..."
          prefix={<SearchOutlined />}
          allowClear
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          style={{ flex: '1 1 240px', minWidth: 220 }}
        />
        <Badge count={advancedCount} size="small" offset={[-6, 6]}>
          <Button
            icon={<SlidersOutlined />}
            type={showAdvanced ? 'primary' : 'default'}
            onClick={onToggleAdvanced}
          >
            Lainnya
          </Button>
        </Badge>
      </div>

      {showAdvanced && (
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: 8,
            marginTop: 12,
            marginBottom: 12,
          }}
        >
          <Select
            placeholder="Kurikulum"
            allowClear
            style={{ flex: '1 1 0', minWidth: 140 }}
            value={curriculum}
            onChange={onCurriculumChange}
            options={CURRICULUM_OPTIONS}
          />
          <Select
            placeholder="Urutkan"
            allowClear
            style={{ flex: '1 1 0', minWidth: 140 }}
            value={sortBy}
            onChange={onSortChange}
            options={YEAR_SORT_OPTIONS}
          />
          <Button icon={<CloseOutlined />} onClick={onReset} style={{ marginLeft: 'auto' }}>
            Reset
          </Button>
        </div>
      )}

      <FilterChips chips={chips} marginTop={showAdvanced ? 0 : 12} />
    </>
  )
}
