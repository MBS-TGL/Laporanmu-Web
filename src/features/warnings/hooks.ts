import { useQuery } from '@tanstack/react-query'
import {
  fetchRiskTrend,
  fetchStudentWarnings,
  type RiskTrendPoint,
  type StudentWarning,
  type WarningFilters,
} from './api'

export function useStudentWarnings(filters: WarningFilters) {
  return useQuery({
    queryKey: ['warnings', filters.days, filters.classIds.join(',')],
    queryFn: () => fetchStudentWarnings(filters),
    staleTime: 60_000,
  })
}

export function useRiskTrend(filters: WarningFilters, enabled = true) {
  return useQuery<RiskTrendPoint[]>({
    queryKey: ['warnings', 'trend', filters.days, filters.classIds.join(',')],
    queryFn: () => fetchRiskTrend(filters),
    enabled,
    staleTime: 60_000,
  })
}

export type { RiskTrendPoint, StudentWarning }
