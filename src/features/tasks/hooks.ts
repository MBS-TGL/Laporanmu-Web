import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { dismissTask, fetchTaskCenter, fetchTaskDismissals, restoreTask, taskDate } from './api'

export function useTaskCenter() {
  return useQuery({
    queryKey: ['tasks', 'center'],
    queryFn: fetchTaskCenter,
    staleTime: 60_000,
    refetchInterval: 5 * 60_000,
    refetchIntervalInBackground: false,
  })
}

export function useTaskDismissals() {
  return useQuery({
    queryKey: ['tasks', 'dismissals', taskDate()],
    queryFn: fetchTaskDismissals,
    staleTime: 30_000,
  })
}

export function useDismissTask() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: dismissTask,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['tasks', 'dismissals'] })
    },
  })
}

export function useRestoreTask() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: restoreTask,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['tasks', 'dismissals'] })
    },
  })
}
