import { Badge, Button, Input, Segmented, Select, Tooltip, theme } from 'antd'
import {
  CloseOutlined,
  InboxOutlined,
  SearchOutlined,
  SlidersOutlined,
} from '@ant-design/icons'
import { FilterChips, type FilterChip } from '../../../shared/components/FilterChips'
import {
  ACHIEVEMENT_CATEGORY_META,
  ACHIEVEMENT_LEVEL_LABEL,
  ACHIEVEMENT_TYPE_OPTIONS,
} from '../achievementMeta'

const SEMESTER_OPTIONS = [
  { value: 'Odd', label: 'Ganjil' },
  { value: 'Even', label: 'Genap' },
]

const TYPE_OPTIONS = ACHIEVEMENT_TYPE_OPTIONS

const CATEGORY_OPTIONS = Object.entries(ACHIEVEMENT_CATEGORY_META).map(([value, meta]) => ({
  value,
  label: meta.label,
}))

const LEVEL_OPTIONS = Object.entries(ACHIEVEMENT_LEVEL_LABEL).map(([value, label]) => ({
  value,
  label,
}))

interface Option {
  value: string
  label: string
}

export interface AchievementFilterValues {
  search: string
  academicYearId: string
  semester: string
  classId: string
  type: string
  category: string
  level: string
}

interface AchievementToolbarProps {
  filters: AchievementFilterValues
  onSearchChange: (value: string) => void
  onFilterChange: (patch: Partial<AchievementFilterValues>) => void
  onClearFilters: () => void
  years: Option[]
  classes: Option[]
  yearsLoading?: boolean
  classesLoading?: boolean
  showAdvanced: boolean
  onToggleAdvanced: () => void
  /** Tampilan per lomba (satu baris = satu lomba) alih-alih per santri. */
  grouped: boolean
  onToggleGrouped: (grouped: boolean) => void
  /** Menampilkan prestasi terarsip, bukan yang aktif. */
  archived: boolean
  onToggleArchived: (archived: boolean) => void
}

/** Toolbar Rekap Prestasi: filter utama, filter lanjutan, dan chip filter aktif. */
export function AchievementToolbar({
  filters,
  onSearchChange,
  onFilterChange,
  onClearFilters,
  years,
  classes,
  yearsLoading,
  classesLoading,
  showAdvanced,
  onToggleAdvanced,
  grouped,
  onToggleGrouped,
  archived,
  onToggleArchived,
}: AchievementToolbarProps) {
  const { token } = theme.useToken()

  const activeFilterCount = [
    filters.search.trim(),
    filters.academicYearId,
    filters.semester,
    filters.classId,
    filters.type,
    filters.category,
    filters.level,
  ].filter(Boolean).length

  const advancedFilterCount = [
    filters.classId,
    filters.type,
    filters.category,
    filters.level,
  ].filter(Boolean).length

  const labelOf = (options: Option[], value: string) =>
    options.find((option) => option.value === value)?.label ?? 'dipilih'

  const filterChips: FilterChip[] = []
  if (filters.academicYearId) {
    filterChips.push({
      key: 'academicYearId',
      label: `Tahun ajaran: ${labelOf(years, filters.academicYearId)}`,
      onClear: () => onFilterChange({ academicYearId: '' }),
    })
  }
  if (filters.semester) {
    filterChips.push({
      key: 'semester',
      label: `Semester: ${labelOf(SEMESTER_OPTIONS, filters.semester)}`,
      onClear: () => onFilterChange({ semester: '' }),
    })
  }
  if (filters.classId) {
    filterChips.push({
      key: 'classId',
      label: `Kelas: ${labelOf(classes, filters.classId)}`,
      onClear: () => onFilterChange({ classId: '' }),
    })
  }
  if (filters.type) {
    filterChips.push({
      key: 'type',
      label: `Jenis: ${labelOf(TYPE_OPTIONS, filters.type)}`,
      onClear: () => onFilterChange({ type: '' }),
    })
  }
  if (filters.category) {
    filterChips.push({
      key: 'category',
      label: `Kategori: ${labelOf(CATEGORY_OPTIONS, filters.category)}`,
      onClear: () => onFilterChange({ category: '' }),
    })
  }
  if (filters.level) {
    filterChips.push({
      key: 'level',
      label: `Tingkat: ${labelOf(LEVEL_OPTIONS, filters.level)}`,
      onClear: () => onFilterChange({ level: '' }),
    })
  }

  return (
    <>
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: 8,
          alignItems: 'center',
          paddingBottom: 14,
          marginBottom: 14,
          borderBottom: `1px dashed ${token.colorBorderSecondary}`,
        }}
      >
        <Select
          aria-label="Filter tahun ajaran"
          placeholder="Tahun ajaran"
          allowClear
          showSearch
          optionFilterProp="label"
          style={{ minWidth: 160 }}
          value={filters.academicYearId || undefined}
          loading={yearsLoading}
          onChange={(value) => onFilterChange({ academicYearId: value ?? '' })}
          options={years}
        />
        <Select
          aria-label="Filter semester"
          placeholder="Semester"
          allowClear
          style={{ minWidth: 130 }}
          value={filters.semester || undefined}
          onChange={(value) => onFilterChange({ semester: value ?? '' })}
          options={SEMESTER_OPTIONS}
        />
        <Input
          aria-label="Cari prestasi"
          allowClear
          prefix={<SearchOutlined style={{ color: token.colorTextTertiary }} />}
          placeholder="Cari nama, NIS, prestasi, penyelenggara…"
          value={filters.search}
          onChange={(event) => onSearchChange(event.target.value)}
          style={{ flex: '1 1 220px', minWidth: 180 }}
        />
        <Segmented
          aria-label="Tampilan rekap prestasi"
          value={grouped ? 'lomba' : 'santri'}
          onChange={(value) => onToggleGrouped(value === 'lomba')}
          options={[
            { value: 'santri', label: 'Per santri' },
            { value: 'lomba', label: 'Per lomba' },
          ]}
        />
        <Tooltip
          title={archived ? 'Kembali ke prestasi aktif' : 'Tampilkan prestasi terarsip'}
        >
          <Button
            icon={<InboxOutlined />}
            type={archived ? 'primary' : 'default'}
            aria-pressed={archived}
            onClick={() => onToggleArchived(!archived)}
          >
            Arsip
          </Button>
        </Tooltip>
        <Badge count={advancedFilterCount} size="small" offset={[-6, 6]}>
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
            marginBottom: 12,
          }}
        >
          <Select
            aria-label="Filter kelas"
            placeholder="Kelas"
            allowClear
            showSearch
            optionFilterProp="label"
            style={{ flex: '1 1 0', minWidth: 110 }}
            value={filters.classId || undefined}
            loading={classesLoading}
            onChange={(value) => onFilterChange({ classId: value ?? '' })}
            options={classes}
          />
          <Select
            aria-label="Filter jenis prestasi"
            placeholder="Jenis"
            allowClear
            style={{ flex: '1 1 0', minWidth: 110 }}
            value={filters.type || undefined}
            onChange={(value) => onFilterChange({ type: value ?? '' })}
            options={TYPE_OPTIONS}
          />
          <Select
            aria-label="Filter kategori prestasi"
            placeholder="Kategori"
            allowClear
            style={{ flex: '1 1 0', minWidth: 110 }}
            value={filters.category || undefined}
            onChange={(value) => onFilterChange({ category: value ?? '' })}
            options={CATEGORY_OPTIONS}
          />
          <Select
            aria-label="Filter tingkat prestasi"
            placeholder="Tingkat"
            allowClear
            style={{ flex: '1 1 0', minWidth: 110 }}
            value={filters.level || undefined}
            onChange={(value) => onFilterChange({ level: value ?? '' })}
            options={LEVEL_OPTIONS}
          />
          <Button
            icon={<CloseOutlined />}
            onClick={onClearFilters}
            disabled={activeFilterCount === 0}
            style={{ marginLeft: 'auto' }}
          >
            Reset
          </Button>
        </div>
      )}

      <FilterChips
        chips={filterChips}
        marginTop={showAdvanced ? 0 : 12}
        onClearAll={activeFilterCount > 0 ? onClearFilters : undefined}
      />
    </>
  )
}
