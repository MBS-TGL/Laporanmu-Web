import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { fetchDailyActivities, upsertDailyActivities } from './api'
import type { DailyActivityUpsert } from './types'

export function useDailyActivities(classId: string | undefined, date: string) {
  return useQuery({
    queryKey: ['student-daily-activities', classId, date],
    queryFn: () => fetchDailyActivities(classId as string, date),
    enabled: Boolean(classId),
  })
}

export function useSaveDailyActivities() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (payload: DailyActivityUpsert[]) => upsertDailyActivities(payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['student-daily-activities'] })
    },
  })
}
