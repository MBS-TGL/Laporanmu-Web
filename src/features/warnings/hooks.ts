import { useQuery } from '@tanstack/react-query'
import { fetchStudentWarnings, type WarningFilters } from './api'

export function useStudentWarnings(filters: WarningFilters) {
  return useQuery({
    queryKey: ['warnings', filters.days, filters.classIds.join(',')],
    queryFn: () => fetchStudentWarnings(filters),
    staleTime: 60_000,
  })
}
