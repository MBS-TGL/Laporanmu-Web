import type { RefObject } from 'react'
import { Button, Input, Select, Tooltip, type InputRef } from 'antd'
import { CheckSquareOutlined, CloseOutlined, SearchOutlined } from '@ant-design/icons'
import { FilterChips, type FilterChip } from '../../../shared/components/FilterChips'

interface ArchiveToolbarProps {
  searchInputRef: RefObject<InputRef | null>
  search: string
  onSearch: (value: string) => void
  classId: string | undefined
  onClass: (value: string | undefined) => void
  classOptions: { value: string; label: string }[]
  range: 'all' | '7d' | '30d' | 'old30'
  onRange: (value: 'all' | '7d' | '30d' | 'old30') => void
  rangeOptions: { value: string; label: string }[]
  canWrite: boolean
  allFilteredSelected: boolean
  selectedCount: number
  onToggleAll: () => void
  showReset: boolean
  onReset: () => void
  filterChips: FilterChip[]
}

/** Toolbar filter arsip: pencarian, kelas, periode, seleksi massal, dan chip aktif. */
export function ArchiveToolbar({
  searchInputRef, search, onSearch, classId, onClass, classOptions,
  range, onRange, rangeOptions, canWrite, allFilteredSelected, selectedCount,
  onToggleAll, showReset, onReset, filterChips,
}: ArchiveToolbarProps) {
  return (
    <>
      <div
        style={{
          display: 'flex', flexWrap: 'wrap', gap: 12, marginBottom: 14,
          paddingBottom: 14, borderBottom: '1px dashed var(--ant-color-border-secondary)',
        }}
      >
        <Input
          ref={searchInputRef}
          placeholder="Cari nama / kode / NISN"
          prefix={<SearchOutlined />}
          allowClear
          value={search}
          onChange={(e) => onSearch(e.target.value)}
          style={{ flex: '1 1 200px', minWidth: 180, maxWidth: 360 }}
        />
        <Select
          placeholder="Kelas"
          allowClear
          showSearch
          optionFilterProp="label"
          style={{ minWidth: 160 }}
          value={classId}
          options={classOptions}
          onChange={onClass}
        />
        <Select
          placeholder="Periode diarsipkan"
          style={{ minWidth: 180 }}
          value={range}
          options={rangeOptions}
          onChange={onRange}
        />
        {canWrite && (
          <Tooltip title="Pilih semua hasil filter / batal">
            <Button
              icon={<CheckSquareOutlined />}
              type={allFilteredSelected ? 'primary' : 'default'}
              onClick={onToggleAll}
            >
              {selectedCount > 0 ? `${selectedCount} Terpilih` : 'Pilih'}
            </Button>
          </Tooltip>
        )}
        {showReset && <Button icon={<CloseOutlined />} onClick={onReset}>Reset</Button>}
      </div>
      <FilterChips chips={filterChips} />
    </>
  )
}
