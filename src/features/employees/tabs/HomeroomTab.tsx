import { useMemo, useState } from 'react'
import {
  App,
  Button,
  Card,
  Empty,
  Grid,
  Input,
  Segmented,
  Select,
  Space,
  Table,
  Tag,
  Tooltip,
  theme,
  type TableColumnsType,
  type TableProps,
} from 'antd'
import {
  CheckCircleOutlined,
  CloseOutlined,
  ExclamationCircleOutlined,
  SearchOutlined,
  SyncOutlined,
  UserDeleteOutlined,
  UserOutlined,
} from '@ant-design/icons'
import { CardList, CardRow } from '../../../shared/components/CardList'
import { FilterChips, type FilterChip } from '../../../shared/components/FilterChips'
import { SortIcon } from '../../../shared/components/SortIcon'
import { StatChip } from '../../../shared/components/StatChip'
import { StatusTag } from '../../../shared/components/StatusTag'
import { WhatsAppButton } from '../../../shared/components/WhatsAppButton'
import { useTabActions } from '../../../shared/components/ActionsSlot'
import { usePermissions } from '../../../shared/hooks/useProfile'
import { useTablePagination } from '../../../shared/hooks/useTablePagination'
import { formatDisplayName } from '../../../shared/utils/displayName'
import { useAllClasses, useClassGenderCounts, useSetClassesHomeroomBulk } from '../../classes/hooks'
import { useEmployeesBrief } from '../hooks'

interface ClassRow {
  id: string
  name: string
  grade?: string | null
  major?: string | null
  academic_year_id?: string | null
  homeroom_employee_id: string | null
  homeroom_employee?: { name: string } | null
  academic_year?: { name: string } | null
  program?: { name: string } | null
}

type ViewMode = 'all' | 'filled' | 'without'
type SortKey = 'name' | 'grade' | 'students' | 'homeroom' | 'status'

const UNKNOWN_GRADE = 999

const ROMAN_GRADE: Record<string, number> = {
  I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6, VII: 7, VIII: 8, IX: 9, X: 10, XI: 11, XII: 12,
}

/** Tingkat dibaca dari kolom grade, atau dari awal nama kelas ("10A Boarding Putra", "VII A"). */
function gradeOf(c: ClassRow): number {
  const src = (c.grade || c.name || '').trim()
  const digits = src.match(/^(\d{1,2})/)
  if (digits) return Number(digits[1])
  const roman = src.match(/^(XII|XI|IX|VIII|VII|VI|IV|III|II|X|V|I)(?![a-z])/)
  if (roman) return ROMAN_GRADE[roman[1]]
  return UNKNOWN_GRADE
}

const gradeLabel = (g: number) => (g === UNKNOWN_GRADE ? 'Lainnya' : `Kelas ${g}`)

const VIEW_OPTIONS = [
  { label: 'Semua', value: 'all' },
  { label: 'Sudah ada wali', value: 'filled' },
  { label: 'Tanpa wali', value: 'without' },
]

/**
 * Tab Wali Kelas di halaman Pegawai. Wali dipilih langsung di baris kelasnya
 * dan tersimpan saat dipilih. Susunannya mengikuti tab Data Pegawai: aksi di
 * header, ringkasan chip, satu kartu berisi toolbar + tabel (kartu di ponsel).
 */
export function HomeroomTab({ active }: { active: boolean }) {
  const { message } = App.useApp()
  const { token } = theme.useToken()
  const screens = Grid.useBreakpoint()
  const isMobile = !screens.md
  const { canWrite } = usePermissions()

  const classesQuery = useAllClasses()
  const teachersQuery = useEmployeesBrief()
  const countsQuery = useClassGenderCounts()
  const homeroomMutation = useSetClassesHomeroomBulk()

  const [search, setSearch] = useState('')
  const [view, setView] = useState<ViewMode>('all')
  const [gradeFilter, setGradeFilter] = useState<string>('all')
  const [savingId, setSavingId] = useState<string | null>(null)
  const [sort, setSort] = useState<{ key: SortKey; order: 'ascend' | 'descend' }>({
    key: 'grade',
    order: 'ascend',
  })

  const counts = useMemo(
    () =>
      countsQuery.data ??
      new Map<string, { total: number; male: number; female: number }>(),
    [countsQuery.data],
  )
  const allClasses = useMemo(() => (classesQuery.data ?? []) as ClassRow[], [classesQuery.data])

  const withoutCount = useMemo(
    () => allClasses.filter((c) => !c.homeroom_employee_id).length,
    [allClasses],
  )
  const filledCount = allClasses.length - withoutCount

  const gradeOptions = useMemo(() => {
    const grades = Array.from(new Set(allClasses.map(gradeOf))).sort((a, b) => a - b)
    return grades.map((g) => ({ label: gradeLabel(g), value: String(g) }))
  }, [allClasses])

  // Guru yang sudah menjadi wali di kelas lain, dipakai sebagai petunjuk di daftar pilihan
  const teacherClasses = useMemo(() => {
    const map = new Map<string, { classId: string; name: string }[]>()
    for (const c of allClasses) {
      if (!c.homeroom_employee_id) continue
      const list = map.get(c.homeroom_employee_id) ?? []
      list.push({ classId: c.id, name: c.name })
      map.set(c.homeroom_employee_id, list)
    }
    return map
  }, [allClasses])

  const teacherById = useMemo(
    () => new Map((teachersQuery.data ?? []).map((t) => [t.id, t])),
    [teachersQuery.data],
  )

  const teacherOptions = useMemo(
    () =>
      (teachersQuery.data ?? [])
        .map((t) => ({ value: t.id, label: formatDisplayName(t.name) }))
        .sort((a, b) => a.label.localeCompare(b.label, 'id')),
    [teachersQuery.data],
  )

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase()
    const filtered = allClasses.filter((c) => {
      if (view === 'without' && c.homeroom_employee_id) return false
      if (view === 'filled' && !c.homeroom_employee_id) return false
      if (gradeFilter !== 'all' && String(gradeOf(c)) !== gradeFilter) return false
      return !q || `${c.name} ${c.homeroom_employee?.name ?? ''}`.toLowerCase().includes(q)
    })

    const cmpName = (a: ClassRow, b: ClassRow) => a.name.localeCompare(b.name, 'id', { numeric: true })
    const cmpWali = (a: ClassRow, b: ClassRow) =>
      (a.homeroom_employee?.name ?? '').localeCompare(b.homeroom_employee?.name ?? '', 'id')

    const dir = sort.order === 'descend' ? -1 : 1
    return [...filtered].sort((a, b) => {
      let result: number
      if (sort.key === 'name') result = cmpName(a, b)
      else if (sort.key === 'grade') result = gradeOf(a) - gradeOf(b)
      else if (sort.key === 'students')
        result = (counts.get(a.id)?.total ?? 0) - (counts.get(b.id)?.total ?? 0)
      else if (sort.key === 'status')
        result = Number(!!a.homeroom_employee_id) - Number(!!b.homeroom_employee_id)
      else result = cmpWali(a, b)
      return result * dir || cmpName(a, b)
    })
  }, [allClasses, search, view, gradeFilter, sort, counts])

  const pg = useTablePagination(rows.length, {
    label: 'kelas',
    defaultPageSize: 10,
    storageKey: 'homeroom_page_size',
  })
  const paginatedRows = useMemo(
    () => rows.slice((pg.page - 1) * pg.pageSize, pg.page * pg.pageSize),
    [rows, pg.page, pg.pageSize],
  )

  const hasFilters = Boolean(search.trim()) || view !== 'all' || gradeFilter !== 'all'

  const changeSearch = (value: string) => {
    setSearch(value)
    pg.reset()
  }
  const changeView = (value: ViewMode) => {
    setView(value)
    pg.reset()
  }
  const changeGrade = (value?: string) => {
    setGradeFilter(value || 'all')
    pg.reset()
  }
  const resetFilters = () => {
    setSearch('')
    setView('all')
    setGradeFilter('all')
    pg.reset()
  }
  const changeSort = (next: { key: SortKey; order: 'ascend' | 'descend' }) => {
    setSort(next)
    pg.reset()
  }

  const assign = (classId: string, teacherId: string | null, className: string) => {
    setSavingId(classId)
    homeroomMutation.mutate(
      { ids: [classId], teacherId },
      {
        onSuccess: () =>
          message.success(
            teacherId
              ? `Wali kelas ${className} diperbarui`
              : `Wali kelas ${className} dikosongkan`,
          ),
        onError: (err: Error) => message.error(err.message || 'Gagal menyimpan wali kelas'),
        onSettled: () => setSavingId(null),
      },
    )
  }

  const filterChips: FilterChip[] = []
  if (search.trim())
    filterChips.push({
      key: 'search',
      label: `Cari: "${search.trim()}"`,
      onClear: () => changeSearch(''),
    })
  if (view === 'without')
    filterChips.push({ key: 'view', label: 'Tanpa wali', onClear: () => changeView('all') })
  if (view === 'filled')
    filterChips.push({ key: 'view', label: 'Sudah ada wali', onClear: () => changeView('all') })
  if (gradeFilter !== 'all')
    filterChips.push({
      key: 'grade',
      label: `Tingkat: ${gradeLabel(Number(gradeFilter))}`,
      onClear: () => changeGrade(),
    })

  const emptyText = hasFilters
    ? 'Tidak ada kelas yang cocok dengan filter ini'
    : 'Belum ada kelas. Tambahkan kelas di menu Kelas.'

  const sortIcon = ({ sortOrder }: { sortOrder?: 'ascend' | 'descend' | null }) => (
    <SortIcon sortOrder={sortOrder} />
  )
  const sortOrderOf = (key: SortKey) => (sort.key === key ? sort.order : null)

  const waliSelect = (row: ClassRow) => (
    <Select
      showSearch
      allowClear
      optionFilterProp="label"
      style={{ width: '100%' }}
      status={row.homeroom_employee_id ? undefined : 'warning'}
      placeholder="Pilih wali kelas"
      value={row.homeroom_employee_id ?? undefined}
      loading={savingId === row.id || teachersQuery.isPending}
      disabled={savingId === row.id}
      options={teacherOptions}
      notFoundContent="Guru tidak ditemukan"
      optionRender={(opt) => {
        const others = (teacherClasses.get(String(opt.value)) ?? []).filter(
          (c) => c.classId !== row.id,
        )
        return (
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
            <span>{opt.label}</span>
            {others.length > 0 && (
              <span style={{ fontSize: 12, color: token.colorTextTertiary }}>
                Wali {others.map((c) => c.name).join(', ')}
              </span>
            )}
          </div>
        )
      }}
      onChange={(value) => assign(row.id, value ?? null, row.name)}
    />
  )

  const waliReadOnly = (row: ClassRow) =>
    row.homeroom_employee ? (
      <span>{formatDisplayName(row.homeroom_employee.name)}</span>
    ) : (
      <Tag color="warning" style={{ marginInlineEnd: 0 }}>
        Belum ada wali
      </Tag>
    )

  const columns: TableColumnsType<ClassRow> = [
    {
      title: 'Kelas',
      dataIndex: 'name',
      key: 'name',
      sorter: true,
      sortIcon,
      sortOrder: sortOrderOf('name'),
      render: (value: string, row) => {
        const meta = [row.academic_year?.name, row.program?.name].filter(Boolean).join(' · ')
        return (
          <div style={{ minWidth: 0 }}>
            <span
              title={value}
              style={{
                display: 'block',
                fontWeight: 600,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {value}
            </span>
            {meta && (
              <div
                title={meta}
                style={{
                  fontSize: 12,
                  color: token.colorTextTertiary,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {meta}
              </div>
            )}
          </div>
        )
      },
    },
    {
      title: 'Tingkat',
      key: 'grade',
      width: 100,
      sorter: true,
      sortIcon,
      sortOrder: sortOrderOf('grade'),
      responsive: ['xl'],
      render: (_, row) => gradeLabel(gradeOf(row)),
    },
    {
      title: 'Santri',
      key: 'students',
      width: 130,
      align: 'right',
      sorter: true,
      sortIcon,
      sortOrder: sortOrderOf('students'),
      render: (_, row) => {
        const count = counts.get(row.id)
        return (
          <div style={{ lineHeight: 1.3 }}>
            <span style={{ fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>
              {count?.total ?? 0}
            </span>
            <div
              style={{
                fontSize: 11.5,
                color: token.colorTextTertiary,
                fontVariantNumeric: 'tabular-nums',
                whiteSpace: 'nowrap',
              }}
            >
              {count?.male ?? 0} L · {count?.female ?? 0} P
            </div>
          </div>
        )
      },
    },
    {
      title: 'Status',
      key: 'status',
      width: 130,
      sorter: true,
      sortIcon,
      sortOrder: sortOrderOf('status'),
      responsive: ['xl'],
      render: (_, row) =>
        row.homeroom_employee_id ? (
          <StatusTag color="green" icon={<CheckCircleOutlined />}>
            Ada wali
          </StatusTag>
        ) : (
          <StatusTag color="orange" icon={<ExclamationCircleOutlined />}>
            Belum ada wali
          </StatusTag>
        ),
    },
    {
      title: 'Wali Kelas',
      key: 'homeroom',
      width: 300,
      sorter: true,
      sortIcon,
      sortOrder: sortOrderOf('homeroom'),
      render: (_, row) => (canWrite ? waliSelect(row) : waliReadOnly(row)),
    },
    {
      title: 'NBM',
      key: 'nbm',
      width: 96,
      responsive: ['xxl'],
      render: (_, row) => {
        const wali = row.homeroom_employee_id ? teacherById.get(row.homeroom_employee_id) : undefined
        return wali?.nbm ? <span style={{ whiteSpace: 'nowrap' }}>{wali.nbm}</span> : '-'
      },
    },
    {
      title: 'Mapel',
      key: 'subject',
      width: 130,
      responsive: ['xxl'],
      render: (_, row) => {
        const wali = row.homeroom_employee_id ? teacherById.get(row.homeroom_employee_id) : undefined
        const subject = wali?.subject ?? ''
        return (
          <span
            title={subject || undefined}
            style={{
              display: 'block',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {subject || '-'}
          </span>
        )
      },
    },
    {
      title: 'Kontak',
      key: 'contact',
      width: 168,
      responsive: ['xxl'],
      render: (_, row) => {
        const wali = row.homeroom_employee_id ? teacherById.get(row.homeroom_employee_id) : undefined
        return (
          <Space size={4} style={{ whiteSpace: 'nowrap' }}>
            <span>{wali?.phone || '-'}</span>
            <WhatsAppButton phone={wali?.phone} size="small" />
          </Space>
        )
      },
    },
  ]

  const handleTableChange: TableProps<ClassRow>['onChange'] = (
    _pagination,
    _filters,
    sorter,
    extra,
  ) => {
    if (extra.action !== 'sort') return
    const s = Array.isArray(sorter) ? sorter[0] : sorter
    if (!s?.order) {
      changeSort({ key: 'grade', order: 'ascend' })
      return
    }
    changeSort({ key: s.columnKey as SortKey, order: s.order })
  }

  const refreshAll = () => {
    void classesQuery.refetch()
    void teachersQuery.refetch()
    void countsQuery.refetch()
  }

  const tabActions = useTabActions(
    active,
    <Space wrap>
      <Tooltip title="Muat ulang">
        <Button
          icon={<SyncOutlined spin={classesQuery.isFetching || teachersQuery.isFetching} />}
          onClick={refreshAll}
        />
      </Tooltip>
    </Space>,
  )

  return (
    <div>
      {tabActions}

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
        <StatChip
          icon={<UserOutlined />}
          label="Total Kelas"
          value={allClasses.length}
          color="indigo"
          loading={classesQuery.isPending}
          active={view === 'all'}
          onClick={() => changeView('all')}
        />
        <StatChip
          icon={<CheckCircleOutlined />}
          label="Sudah Ada Wali"
          value={filledCount}
          color="emerald"
          loading={classesQuery.isPending}
          active={view === 'filled'}
          onClick={() => changeView(view === 'filled' ? 'all' : 'filled')}
        />
        <StatChip
          icon={<UserDeleteOutlined />}
          label="Tanpa Wali"
          value={withoutCount}
          color="amber"
          loading={classesQuery.isPending}
          active={view === 'without'}
          hideIfZero
          onClick={() => changeView(view === 'without' ? 'all' : 'without')}
        />
      </div>

      <Card style={{ borderColor: token.colorBorderSecondary }}>
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 12,
            alignItems: 'center',
            paddingBottom: 14,
            marginBottom: 14,
            borderBottom: `1px dashed ${token.colorBorderSecondary}`,
          }}
        >
          <Segmented
            options={VIEW_OPTIONS}
            value={view}
            onChange={(value) => changeView(value as ViewMode)}
          />
          <Select
            allowClear
            placeholder="Semua tingkat"
            style={{ width: 160 }}
            value={gradeFilter === 'all' ? undefined : gradeFilter}
            onChange={changeGrade}
            options={gradeOptions}
          />
          <Input
            allowClear
            prefix={<SearchOutlined style={{ color: token.colorTextTertiary }} />}
            placeholder="Cari kelas atau wali…"
            value={search}
            onChange={(event) => changeSearch(event.target.value)}
            style={{ flex: '1 1 220px', minWidth: 180 }}
          />
          <Button icon={<CloseOutlined />} onClick={resetFilters} disabled={!hasFilters}>
            Reset
          </Button>
        </div>

        <FilterChips
          chips={filterChips}
          marginTop={0}
          onClearAll={filterChips.length > 1 ? resetFilters : undefined}
        />

        {classesQuery.isError ? (
          <Empty description="Gagal memuat data kelas. Periksa koneksi lalu coba lagi.">
            <Button onClick={() => void classesQuery.refetch()}>Coba lagi</Button>
          </Empty>
        ) : isMobile ? (
          <CardList
            flush
            items={rows}
            loading={classesQuery.isPending}
            getKey={(row) => row.id}
            pagination={{ pageSize: pg.pageSize, page: pg.page, onPageChange: pg.setPage }}
            emptyText={emptyText}
            renderRow={(row) => {
              const count = counts.get(row.id)
              const total = count?.total ?? 0
              const missing = !row.homeroom_employee_id
              const wali = row.homeroom_employee_id
                ? teacherById.get(row.homeroom_employee_id)
                : undefined
              return (
                <CardRow
                  title={row.name}
                  subtitle={`${total} santri · ${count?.male ?? 0} L / ${count?.female ?? 0} P`}
                  badge={
                    <StatusTag
                      color={missing ? 'orange' : 'green'}
                      icon={
                        missing ? <ExclamationCircleOutlined /> : <CheckCircleOutlined />
                      }
                    >
                      {missing ? 'Belum ada wali' : 'Ada wali'}
                    </StatusTag>
                  }
                  fields={[
                    { label: 'Tingkat', value: gradeLabel(gradeOf(row)) },
                    ...(row.academic_year?.name
                      ? [{ label: 'TA', value: row.academic_year.name }]
                      : []),
                    ...(row.program?.name ? [{ label: 'Program', value: row.program.name }] : []),
                    ...(canWrite ? [] : [{ label: 'Wali', value: waliReadOnly(row) }]),
                    ...(wali?.nbm ? [{ label: 'NBM', value: wali.nbm }] : []),
                    ...(wali?.subject ? [{ label: 'Mapel', value: wali.subject }] : []),
                  ]}
                  actions={
                    canWrite || wali?.phone ? (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 4, width: '100%' }}>
                        {canWrite && <div style={{ flex: 1, minWidth: 0 }}>{waliSelect(row)}</div>}
                        <WhatsAppButton phone={wali?.phone} />
                      </div>
                    ) : undefined
                  }
                />
              )
            }}
          />
        ) : (
          <Table<ClassRow>
            rowKey="id"
            columns={columns}
            dataSource={paginatedRows}
            loading={classesQuery.isPending}
            onChange={handleTableChange}
            showSorterTooltip={false}
            pagination={pg.pagination}
            tableLayout="fixed"
            locale={{
              emptyText: (
                <Empty
                  image={Empty.PRESENTED_IMAGE_SIMPLE}
                  description={emptyText}
                >
                  {hasFilters && <Button onClick={resetFilters}>Reset filter</Button>}
                </Empty>
              ),
            }}
          />
        )}
      </Card>
    </div>
  )
}
