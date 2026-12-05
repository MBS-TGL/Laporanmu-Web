import { useEffect, useMemo, useRef, useState } from 'react'
import { App, Button, Grid, Tooltip } from 'antd'
import {
  DownloadOutlined,
  FileSearchOutlined,
  HistoryOutlined,
  ReloadOutlined,
  ThunderboltOutlined,
} from '@ant-design/icons'
import { useSearchParams } from 'react-router-dom'
import dayjs from 'dayjs'
import { useAuditLogs, useProfiles } from '../hooks'
import { fetchAuditLogsForExport } from '../api'
import { logAudit } from '../../../shared/utils/auditLogger'
import { useDebounce } from '../../../shared/hooks/useDebounce'
import { useShortcuts, type ShortcutItem } from '../../../shared/hooks/useShortcuts'
import { downloadCsv } from '../../../shared/utils/csv'
import { ShortcutsModal } from '../../../shared/components/ShortcutsModal'
import { StatChip } from '../../../shared/components/StatChip'
import { useTabActions } from '../../../shared/components/ActionsSlot'
import { AuditPanel, type AuditFilterValues } from '../components/AuditPanel'

const PAGE_SIZE = 20

const ACTION_OPTIONS = [
  { value: 'INSERT', label: 'Tambah' },
  { value: 'UPDATE', label: 'Ubah' },
  { value: 'DELETE', label: 'Hapus' },
  { value: 'SYNC', label: 'Sinkron' },
  { value: 'EXPORT', label: 'Ekspor' },
]

/** Nilai tersering dalam satu daftar; dipakai chip ringkasan. */
function topOf(values: string[]): { label: string; count: number } | null {
  const counts = new Map<string, number>()
  for (const value of values) {
    if (!value) continue
    counts.set(value, (counts.get(value) ?? 0) + 1)
  }
  let best: { label: string; count: number } | null = null
  for (const [label, count] of counts) {
    if (!best || count > best.count) best = { label, count }
  }
  return best
}

/**
 * Jejak audit: saring, telusuri, dan ekspor perubahan data.
 *
 * Shell ini hanya mengurus URL, query, dan aksi halaman. Tabel, daftar kartu
 * ponsel, dan detail forensik tinggal di `components/AuditPanel*` agar file tab
 * tetap ramping (AGENTS.md aturan 7). Rentang tanggal (`from`/`to`) hanya dibaca
 * dari URL karena dibuka oleh tautan lintas halaman, bukan dipilih di sini.
 */
export function AuditTab({ active }: { active: boolean }) {
  const { message } = App.useApp()
  const screens = Grid.useBreakpoint()
  const isMobile = !screens.md
  const [searchParams, setSearchParams] = useSearchParams()

  const filters: AuditFilterValues = {
    action: searchParams.get('action') ?? undefined,
    table: searchParams.get('table') ?? undefined,
    user: searchParams.get('user') ?? undefined,
    search: searchParams.get('q') ?? '',
    recordId: searchParams.get('record_id') ?? undefined,
  }
  const fromDate = searchParams.get('from') ?? undefined
  const toDate = searchParams.get('to') ?? undefined
  const page = Number(searchParams.get('p') ?? '1') || 1

  const writeParams = (updates: Record<string, string | undefined>, resetPage = true) => {
    const sp = new URLSearchParams(searchParams)
    for (const [key, value] of Object.entries(updates)) {
      if (!value) sp.delete(key)
      else sp.set(key, value)
    }
    if (resetPage) sp.delete('p')
    setSearchParams(sp, { replace: true })
  }

  const onFilterChange = (updates: Partial<AuditFilterValues>) => {
    const sp: Record<string, string | undefined> = {}
    if ('action' in updates) sp.action = updates.action
    if ('table' in updates) sp.table = updates.table
    if ('user' in updates) sp.user = updates.user
    if ('recordId' in updates) sp.record_id = updates.recordId
    writeParams(sp)
  }

  // Kotak pencarian lokal + debounce. Nilai terbaru ditahan di ref supaya efek
  // debounce tidak berputar saat URL sendiri berubah.
  const [searchInput, setSearchInput] = useState(filters.search)
  const debouncedSearch = useDebounce(searchInput)
  const [prevSearch, setPrevSearch] = useState(filters.search)
  if (filters.search !== prevSearch) {
    setPrevSearch(filters.search)
    setSearchInput(filters.search)
  }
  const latestRef = useRef({ search: filters.search, writeParams })
  useEffect(() => {
    latestRef.current = { search: filters.search, writeParams }
  })
  useEffect(() => {
    if ((debouncedSearch || undefined) !== (latestRef.current.search || undefined)) {
      latestRef.current.writeParams({ q: debouncedSearch || undefined })
    }
  }, [debouncedSearch])

  const profilesQuery = useProfiles()
  const profiles = useMemo(
    () => (profilesQuery.data ?? []).map((p) => ({ value: p.id, label: `${p.name} (${p.email})` })),
    [profilesQuery.data],
  )

  const logsQuery = useAuditLogs({
    action: filters.action,
    tableName: filters.table,
    userId: filters.user,
    recordId: filters.recordId,
    search: filters.search || undefined,
    from: fromDate,
    to: toDate,
    page,
    pageSize: PAGE_SIZE,
  })

  const rows = useMemo(() => logsQuery.data?.data ?? [], [logsQuery.data])
  const total = logsQuery.data?.total ?? 0

  // Chip ringkasan dihitung dari halaman yang sedang tampil, bukan seluruh
  // basis data. Label menyebut cakupannya apa adanya supaya angka tidak
  // terbaca sebagai total sistem.
  const pageToday = useMemo(
    () => rows.filter((log) => dayjs(log.created_at).isSame(dayjs(), 'day')).length,
    [rows],
  )
  const topAction = useMemo(() => topOf(rows.map((log) => log.action)), [rows])
  const hasFilter = Boolean(
    filters.action || filters.table || filters.user || filters.recordId || filters.search || fromDate || toDate,
  )

  const [exporting, setExporting] = useState(false)
  const handleExport = async () => {
    setExporting(true)
    try {
      const exported = await fetchAuditLogsForExport({
        action: filters.action,
        tableName: filters.table,
        userId: filters.user,
        recordId: filters.recordId,
        search: filters.search || undefined,
        from: fromDate,
        to: toDate,
      })
      downloadCsv(
        `audit-log-${dayjs().format('YYYY-MM-DD')}.csv`,
        ['Waktu', 'Aksi', 'Sumber', 'Tabel', 'Record ID', 'Pelaku', 'Role', 'IP', 'URL'],
        exported.map((log) => [
          dayjs(log.created_at).format('DD/MM/YYYY HH:mm'),
          log.action,
          log.source,
          log.table_name ?? '',
          log.record_id,
          log.actor_name,
          log.actor_role,
          log.ip_address,
          log.url,
        ]),
      )
      void logAudit({
        action: 'EXPORT',
        source: 'SECURITY',
        tableName: 'audit_logs',
        newData: { rows: exported.length, format: 'csv' },
      })
      message.success(`${exported.length} entri diekspor ke CSV`)
    } catch (err) {
      message.error(err instanceof Error ? err.message : 'Gagal mengekspor audit log')
    } finally {
      setExporting(false)
    }
  }

  const shortcutItems = useMemo<ShortcutItem[]>(
    () => [
      {
        keys: ['R'],
        label: 'Muat ulang jejak audit',
        group: 'Aksi',
        icon: <ReloadOutlined />,
        run: () => void logsQuery.refetch(),
      },
    ],
    [logsQuery],
  )
  const shortcuts = useShortcuts({ items: shortcutItems })

  const actions = useTabActions(
    active,
    <>
      <Tooltip title="Muat ulang jejak audit (R)">
        <Button
          icon={<ReloadOutlined spin={logsQuery.isFetching} />}
          aria-label="Muat ulang jejak audit"
          onClick={() => void logsQuery.refetch()}
          style={isMobile ? { width: 44, height: 44 } : undefined}
        />
      </Tooltip>
      <Tooltip title="Ekspor hasil filter ke CSV">
        <Button
          type="primary"
          icon={<DownloadOutlined />}
          loading={exporting}
          disabled={total === 0}
          onClick={() => void handleExport()}
          style={isMobile ? { width: 44, height: 44 } : undefined}
        >
          {isMobile ? null : 'Ekspor CSV'}
        </Button>
      </Tooltip>
    </>,
  )

  return (
    <div>
      {actions}

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
        <StatChip
          icon={<FileSearchOutlined />}
          label="Entri Ditemukan"
          value={total.toLocaleString('id-ID')}
          color="indigo"
          loading={logsQuery.isPending}
        />
        <StatChip
          icon={<HistoryOutlined />}
          label="Hari Ini (Halaman Ini)"
          value={pageToday}
          color={pageToday > 0 ? 'emerald' : 'slate'}
          loading={logsQuery.isPending}
        />
        <StatChip
          icon={<ThunderboltOutlined />}
          label="Aksi Terbanyak"
          value={topAction ? `${topAction.label} (${topAction.count})` : '—'}
          color="sky"
          loading={logsQuery.isPending}
        />
      </div>

      <AuditPanel
        rows={rows}
        total={total}
        loading={logsQuery.isPending}
        isError={logsQuery.isError}
        errorMessage={logsQuery.error instanceof Error ? logsQuery.error.message : undefined}
        onRetry={() => void logsQuery.refetch()}
        page={page}
        pageSize={PAGE_SIZE}
        onPageChange={(next) => writeParams({ p: next <= 1 ? undefined : String(next) }, false)}
        renderFooter={
          total === 0
            ? 'Belum ada entri untuk ditampilkan'
            : `Menampilkan ${(page - 1) * PAGE_SIZE + 1}-${Math.min(page * PAGE_SIZE, total)} dari ${total.toLocaleString('id-ID')} entri`
        }
        filters={filters}
        onFilterChange={onFilterChange}
        onSearchInput={setSearchInput}
        searchInput={searchInput}
        actionOptions={ACTION_OPTIONS}
        profiles={profiles}
        profilesLoading={profilesQuery.isLoading}
        filtered={hasFilter}
      />

      <ShortcutsModal open={shortcuts.isOpen} onClose={shortcuts.close} sections={shortcuts.sections} />
    </div>
  )
}
