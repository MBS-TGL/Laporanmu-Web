import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../../lib/supabase'
import type { AnalyticsOverview } from './analyticsTypes'

export async function fetchAnalyticsOverview(
  academicYearId?: string | null,
): Promise<AnalyticsOverview> {
  const { data, error } = await supabase.rpc('analytics_overview', {
    p_academic_year_id: academicYearId ?? null,
  })
  if (error) throw error
  return data as AnalyticsOverview
}

export function useAnalyticsOverview(academicYearId?: string | null) {
  return useQuery({
    queryKey: ['analytics', 'overview', academicYearId ?? 'active'],
    queryFn: () => fetchAnalyticsOverview(academicYearId),
    staleTime: 60_000,
  })
}

export function useRefreshAnalytics() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.rpc('refresh_analytics')
      if (error) throw error
      return data as string
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['analytics'] })
    },
  })
}
