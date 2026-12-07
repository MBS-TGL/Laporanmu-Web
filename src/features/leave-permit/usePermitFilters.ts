import { useCallback, useMemo, useRef } from 'react'
import dayjs, { type Dayjs } from 'dayjs'
import type { InputRef } from 'antd'
import { useClassesBrief } from '../students/hooks'
import type { FilterChip } from '../../shared/components/FilterChips'
import { useUrlView, useSearchField } from '../../shared/view/useUrlView'
import { PERMIT_CODEC, PERMIT_VIEW_PARAMS } from './permitView'
import { filterPermits, STATUS_META, type PermitFilters } from './permitUtils'
import type { LeavePermit, PermitStatus } from './types'

/**
 * Seluruh state filter halaman izin: pencarian (debounced), rentang tanggal,
 * kelas, status (tersinkron ke URL ?status=), chips filter aktif, dan
 * hasil filter in-memory. Dipakai PermitPage.
 */
export function usePermitFilters(permits: LeavePermit[]) {
  const { view: permitView, setView: setPermitView, clearView: clearPermitView } = useUrlView(
    PERMIT_CODEC,
    { persistKey: 'permit_view', ownedParams: PERMIT_VIEW_PARAMS },
  )

  const statusFilter = permitView.status
  // useSearchField menahan tulisan ke URL selama pengguna mengetik (delay
  // bawaan 250ms), jadi input tetap responsif tanpa menulis URL tiap huruf.
  // Yang jadi sumber filter adalah nilai di URL, bukan nilai input.
  const { search, setSearch } = useSearchField(permitView.search, setPermitView)
  const debouncedSearch = permitView.search
  const dateRange = useMemo<[Dayjs, Dayjs] | null>(
    () => (permitView.from && permitView.to ? [dayjs(permitView.from), dayjs(permitView.to)] : null),
    [permitView.from, permitView.to],
  )
  const classId = permitView.classId || undefined
  const searchInputRef = useRef<InputRef | null>(null)

  const classesQuery = useClassesBrief()

  const filters = useMemo<PermitFilters>(
    () => ({
      search: debouncedSearch,
      status: statusFilter,
      classId,
      from: dateRange?.[0]?.format('YYYY-MM-DD'),
      to: dateRange?.[1]?.format('YYYY-MM-DD'),
    }),
    [debouncedSearch, statusFilter, classId, dateRange],
  )

  const filtered = useMemo(() => filterPermits(permits, filters), [permits, filters])

  const setClassId = useCallback(
    (next: string | undefined) => setPermitView({ classId: next ?? '' }),
    [setPermitView],
  )
  const setDateRange = useCallback(
    (next: [Dayjs, Dayjs] | null) =>
      setPermitView({
        from: next ? next[0].format('YYYY-MM-DD') : '',
        to: next ? next[1].format('YYYY-MM-DD') : '',
      }),
    [setPermitView],
  )

  /** Ganti status; ikut tersimpan di URL untuk deep-link. */
  const changeStatus = useCallback(
    (next: PermitStatus | '') => setPermitView({ status: next }),
    [setPermitView],
  )

  const chips = useMemo<FilterChip[]>(() => {
    const list: FilterChip[] = []
    if (statusFilter)
      list.push({ key: 'status', label: `Status: ${STATUS_META[statusFilter].label}`, onClear: () => changeStatus('') })
    if (debouncedSearch) list.push({ key: 'search', label: `Cari: ${debouncedSearch}`, onClear: () => setSearch('') })
    if (classId) {
      const name = classesQuery.data?.find((c) => c.id === classId)?.name ?? classId
      list.push({ key: 'class', label: `Kelas: ${name}`, onClear: () => setClassId(undefined) })
    }
    if (dateRange) {
      list.push({
        key: 'date',
        label: `Tanggal: ${dateRange[0].format('DD MMM')} – ${dateRange[1].format('DD MMM')}`,
        onClear: () => setDateRange(null),
      })
    }
    if (list.length > 1) {
      list.push({ key: 'reset-all', label: 'Hapus semua filter', onClear: clearPermitView })
    }
    return list
  }, [
    statusFilter,
    debouncedSearch,
    classId,
    dateRange,
    classesQuery.data,
    changeStatus,
    setSearch,
    setClassId,
    setDateRange,
    clearPermitView,
  ])

  return {
    search,
    setSearch,
    debouncedSearch,
    searchInputRef,
    dateRange,
    setDateRange,
    classId,
    setClassId,
    statusFilter,
    changeStatus,
    classesQuery,
    chips,
    filters,
    filtered,
  }
}
