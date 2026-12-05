import { useMemo, useRef, useState } from 'react'
import {
  Button,
  Card,
  Grid,
  Input,
  Select,
  Space,
  Tooltip,
  type InputRef,
  type TableProps,
} from 'antd'
import {
  CalendarOutlined,
  MailOutlined,
  QuestionCircleOutlined,
  ReloadOutlined,
  TeamOutlined,
  TrophyOutlined,
} from '@ant-design/icons'
import { StatChip } from '../../shared/components/StatChip'
import { FilterChips, type FilterChip } from '../../shared/components/FilterChips'
import { useTabActions } from '../../shared/components/ActionsSlot'
import { ShortcutsModal } from '../../shared/components/ShortcutsModal'
import { useShortcuts, type ShortcutItem } from '../../shared/hooks/useShortcuts'
import { useDebounce } from '../../shared/hooks/useDebounce'
import { useTablePagination } from '../../shared/hooks/useTablePagination'
import { usePermissions } from '../../shared/hooks/useProfile'
import { useAlumni } from './hooks'
import {
  useAlumniProfiles,
  useTracerCampaigns,
  useTracerSummary,
} from './tracerHooks'
import { ALUMNI_STATUS_OPTIONS, type AlumniProfile, type AlumniStatus, type ProfileRow } from './tracerTypes'
import { ProfileTab } from './tabs/ProfileTab'
import { ProfileModal } from './components/ProfileModal'
import { CampaignModal } from './components/CampaignModal'
import { CampaignsDrawer } from './components/CampaignsDrawer'

type YearFilter = number | undefined
type StatusFilter = AlumniStatus | undefined

/**
 * Tab Tracer Alumni: satu daftar alumni dengan kolom kegiatan setelah lulus,
 * persis pola tab lain di halaman Santri (toolbar + tabel, aksi di tab bar).
 *
 * Rekap per angkatan TIDAK dirender sebagai tabel kedua: angkanya masuk ke
 * opsi filter angkatan, sehingga tidak ada dua daftar yang saling menjelaskan
 * hal yang sama. Daftar kampanye angket ada di drawer, bukan di badan tab.
 */
export function TracerPage({ active }: { active: boolean }) {
  const screens = Grid.useBreakpoint()
  const { canWrite } = usePermissions()

  const [search, setSearch] = useState('')
  const debouncedSearch = useDebounce(search, 350)
  const [year, setYear] = useState<YearFilter>(undefined)
  const [status, setStatus] = useState<StatusFilter>(undefined)
  const searchInputRef = useRef<InputRef>(null)

  const [campaignsOpen, setCampaignsOpen] = useState(false)
  const [campaignFormOpen, setCampaignFormOpen] = useState(false)
  const [editing, setEditing] = useState<ProfileRow | null>(null)

  const alumniQuery = useAlumni()
  const profilesQuery = useAlumniProfiles()
  const summaryQuery = useTracerSummary()
  const campaignsQuery = useTracerCampaigns()

  const profilesByStudent = useMemo(() => {
    const map = new Map<string, AlumniProfile>()
    for (const p of profilesQuery.data ?? []) map.set(p.student_id, p)
    return map
  }, [profilesQuery.data])

  const allRows = useMemo<ProfileRow[]>(
    () =>
      (alumniQuery.data?.data ?? []).map((student) => ({
        student,
        profile: profilesByStudent.get(student.id) ?? null,
      })),
    [alumniQuery.data, profilesByStudent],
  )

  // Opsi angkatan membawa angka partisipasinya: satu tempat untuk melihat
  // rekap per angkatan tanpa tabel terpisah.
  const summaryByYear = useMemo(() => {
    const map = new Map<number, { total: number; submitted: number }>()
    for (const row of summaryQuery.data ?? []) {
      if (row.graduation_year == null) continue
      map.set(row.graduation_year, {
        total: Number(row.total_alumni),
        submitted: Number(row.total_submitted),
      })
    }
    return map
  }, [summaryQuery.data])

  const yearOptions = useMemo(() => {
    const years = new Set<number>()
    for (const row of allRows) if (row.student.graduation_year) years.add(row.student.graduation_year)
    return [...years]
      .sort((a, b) => b - a)
      .map((y) => {
        const stat = summaryByYear.get(y)
        return {
          value: y,
          label: stat ? `${y} (${stat.submitted}/${stat.total} mengisi)` : String(y),
        }
      })
  }, [allRows, summaryByYear])

  const rows = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase()
    return allRows.filter(({ student, profile }) => {
      if (year && student.graduation_year !== year) return false
      if (status && (profile?.current_status ?? 'unknown') !== status) return false
      if (!q) return true
      return (
        student.name.toLowerCase().includes(q) ||
        student.registration_code.toLowerCase().includes(q) ||
        (student.nisn ?? '').toLowerCase().includes(q) ||
        (profile?.institution ?? '').toLowerCase().includes(q) ||
        (profile?.city ?? '').toLowerCase().includes(q)
      )
    })
  }, [allRows, debouncedSearch, year, status])

  const pg = useTablePagination(rows.length, { label: 'alumni' })
  const paginatedRows = useMemo(
    () => rows.slice((pg.page - 1) * pg.pageSize, pg.page * pg.pageSize),
    [rows, pg.page, pg.pageSize],
  )

  // Angka chip mengikuti filter angkatan, supaya "partisipasi" selalu berarti
  // partisipasi atas data yang sedang dilihat.
  const stats = useMemo(() => {
    const scoped = year ? allRows.filter((r) => r.student.graduation_year === year) : allRows
    const total = scoped.length
    const filled = scoped.filter(
      (r) => r.profile && r.profile.current_status !== 'unknown',
    ).length
    const angkatan = year ? 1 : yearOptions.length
    return { total, filled, angkatan, rate: total > 0 ? Math.round((filled / total) * 100) : 0 }
  }, [allRows, year, yearOptions.length])

  const resetPage = pg.reset

  const clearAllFilters = () => {
    setSearch('')
    setYear(undefined)
    setStatus(undefined)
    resetPage()
  }

  const filterChips = useMemo<FilterChip[]>(() => {
    const chips: FilterChip[] = []
    if (debouncedSearch.trim())
      chips.push({
        key: 'search',
        label: `Cari: "${debouncedSearch.trim()}"`,
        onClear: () => {
          setSearch('')
          resetPage()
        },
      })
    if (year)
      chips.push({
        key: 'year',
        label: `Angkatan ${year}`,
        onClear: () => {
          setYear(undefined)
          resetPage()
        },
      })
    if (status)
      chips.push({
        key: 'status',
        label: `Kegiatan: ${ALUMNI_STATUS_OPTIONS.find((o) => o.value === status)?.label ?? status}`,
        onClear: () => {
          setStatus(undefined)
          resetPage()
        },
      })
    return chips
  }, [debouncedSearch, year, status, resetPage])

  const shortcutItems: ShortcutItem[] = [
    {
      keys: ['Ctrl', 'K'],
      label: 'Fokus ke pencarian',
      group: 'Navigasi',
      icon: <TeamOutlined />,
      run: () => searchInputRef.current?.focus(),
    },
    {
      keys: ['R'],
      label: 'Muat ulang data',
      group: 'Tampilan',
      icon: <ReloadOutlined />,
      run: () => {
        void alumniQuery.refetch()
        void profilesQuery.refetch()
        void summaryQuery.refetch()
      },
    },
    {
      keys: ['?'],
      label: 'Buka palet pintasan',
      group: 'Tampilan',
      icon: <QuestionCircleOutlined />,
      run: () => shortcuts.toggle(),
    },
  ]

  const shortcuts = useShortcuts({ items: shortcutItems, isBlocked: !active })

  const isRefreshing =
    alumniQuery.isFetching || profilesQuery.isFetching || summaryQuery.isFetching

  const reload = () => {
    void alumniQuery.refetch()
    void profilesQuery.refetch()
    void summaryQuery.refetch()
    void campaignsQuery.refetch()
  }

  // Aksi halaman di ujung kanan tab bar, urutan sama dengan tab lain:
  // utilitas dulu, tombol primary terakhir.
  const tabActions = useTabActions(
    active,
    <Space wrap>
      <Tooltip title="Muat ulang (R)">
        <Button
          aria-label="Muat ulang data"
          icon={<ReloadOutlined spin={isRefreshing} />}
          onClick={reload}
        />
      </Tooltip>
      <Tooltip title="Shortcut keyboard (?)">
        <Button
          aria-label="Shortcut keyboard"
          icon={<QuestionCircleOutlined />}
          onClick={shortcuts.open}
        />
      </Tooltip>
      <Tooltip title="Daftar dan tautan kampanye angket">
        <Button aria-label="Kampanye angket" icon={<MailOutlined />} onClick={() => setCampaignsOpen(true)}>
          Angket
        </Button>
      </Tooltip>
      {canWrite && (
        <Button type="primary" icon={<MailOutlined />} onClick={() => setCampaignFormOpen(true)}>
          Kampanye Baru
        </Button>
      )}
    </Space>,
  )

  const pagination: TableProps<ProfileRow>['pagination'] = {
    ...pg.pagination,
    size: 'small',
  }

  return (
    <div>
      {tabActions}

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
        <StatChip
          icon={<TeamOutlined />}
          label={year ? `Alumni ${year}` : 'Total Alumni'}
          value={stats.total}
          color="indigo"
          loading={alumniQuery.isPending}
        />
        <StatChip
          icon={<TrophyOutlined />}
          label="Sudah Mengisi"
          value={stats.filled}
          color="emerald"
          loading={profilesQuery.isPending}
        />
        <StatChip
          icon={<CalendarOutlined />}
          label="Partisipasi"
          value={`${stats.rate}%`}
          color={stats.rate >= 50 ? 'emerald' : 'amber'}
          loading={alumniQuery.isPending || profilesQuery.isPending}
        />
        {year ? (
          <StatChip
            icon={<TeamOutlined />}
            label="Tampilkan semua angkatan"
            value={stats.angkatan}
            color="sky"
            active
            onClick={() => {
              setYear(undefined)
              resetPage()
            }}
          />
        ) : (
          <StatChip
            icon={<CalendarOutlined />}
            label="Angkatan"
            value={stats.angkatan}
            color="sky"
            loading={alumniQuery.isPending}
          />
        )}
      </div>

      <Card>
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 10,
            marginBottom: 12,
          }}
        >
          <Input
            ref={searchInputRef}
            placeholder="Cari nama / kode / NISN / kampus / kota…"
            prefix={<TeamOutlined />}
            allowClear
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              resetPage()
            }}
            style={{ flex: '1 1 260px', minWidth: 200, maxWidth: 420 }}
          />
          <Select
            placeholder="Semua angkatan"
            allowClear
            value={year}
            onChange={(v) => {
              setYear(v ?? undefined)
              resetPage()
            }}
            options={yearOptions}
            style={{ minWidth: 200 }}
          />
          <Select
            placeholder="Semua kegiatan"
            allowClear
            value={status}
            onChange={(v) => {
              setStatus(v ?? undefined)
              resetPage()
            }}
            options={ALUMNI_STATUS_OPTIONS}
            style={{ minWidth: 180 }}
          />
        </div>

        <FilterChips chips={filterChips} marginTop={0} />

        <ProfileTab
          rows={paginatedRows}
          loading={alumniQuery.isPending || profilesQuery.isPending}
          isError={alumniQuery.isError || profilesQuery.isError}
          errorMessage={
            (alumniQuery.error as Error | null)?.message ??
            (profilesQuery.error as Error | null)?.message
          }
          canWrite={canWrite}
          isMobile={screens.md === false}
          pagination={pagination}
          totalRows={rows.length}
          hasYearFilter={Boolean(year)}
          onEdit={(row) => setEditing(row)}
          onClearFilters={clearAllFilters}
        />
      </Card>

      <CampaignsDrawer
        open={campaignsOpen}
        onClose={() => setCampaignsOpen(false)}
        onCreate={() => {
          setCampaignsOpen(false)
          setCampaignFormOpen(true)
        }}
        canDelete={canWrite}
      />

      <CampaignModal open={campaignFormOpen} onClose={() => setCampaignFormOpen(false)} />

      <ProfileModal
        open={editing !== null}
        onClose={() => setEditing(null)}
        alum={
          editing
            ? {
                id: editing.student.id,
                name: editing.student.name,
                graduation_year: editing.student.graduation_year ?? null,
              }
            : null
        }
        profile={editing?.profile ?? null}
      />

      <ShortcutsModal open={shortcuts.isOpen} onClose={shortcuts.close} sections={shortcuts.sections} />
    </div>
  )
}
