import { useQuery } from '@tanstack/react-query'
import { fetchClassReportSummary } from './api'
import type { ReportFilters } from './types'

export function useClassReportSummary(filters: ReportFilters) {
  return useQuery({
    queryKey: ['reports', 'summary', filters.from, filters.to, filters.classIds.join(',')],
    queryFn: () => fetchClassReportSummary(filters),
    staleTime: 60_000,
  })
}
