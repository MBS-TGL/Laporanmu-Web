import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { logAudit } from '../../../shared/utils/auditLogger'
import { copyYearConfiguration, fetchYearReadiness, previewYearConfiguration } from './api'
import type { CopyKey, CopyOptions, CopyResult } from './types'

const TABLE_BY_KEY: Record<CopyKey, string> = {
  slots: 'time_slots',
  classes: 'classes',
  classSubjects: 'class_subjects',
  assignments: 'position_assignments',
  gradeConfig: 'grade_configs',
}

export function useYearReadiness(yearId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: ['academic-years', 'readiness', yearId],
    queryFn: () => fetchYearReadiness(yearId as string),
    enabled: enabled && Boolean(yearId),
  })
}

export function useCopyYearConfiguration() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (args: { sourceYearId: string; targetYearId: string; options: CopyOptions }) =>
      copyYearConfiguration(args),
    onSuccess: (result: CopyResult, args) => {
      void qc.invalidateQueries({ queryKey: ['academic-years'] })
      void qc.invalidateQueries({ queryKey: ['time-slots'] })
      void qc.invalidateQueries({ queryKey: ['classes'] })
      void qc.invalidateQueries({ queryKey: ['class-subjects'] })
      void qc.invalidateQueries({ queryKey: ['grade-config'] })
      void qc.invalidateQueries({ queryKey: ['grades'] })
      void qc.invalidateQueries({ queryKey: ['position-assignments'] })
      void qc.invalidateQueries({ queryKey: ['signer'] })
      for (const [key, part] of Object.entries(result) as [CopyKey, CopyResult[CopyKey]][]) {
        if (!part || part.copied === 0) continue
        void logAudit({
          action: 'INSERT',
          source: 'MASTER',
          tableName: TABLE_BY_KEY[key],
          recordId: null,
          newData: {
            copied_from: args.sourceYearId,
            copied_to: args.targetYearId,
            copied: part.copied,
            skipped: part.skipped,
          },
        })
      }
    },
  })
}

export function usePreviewYearConfiguration() {
  return useMutation({
    mutationFn: (args: { sourceYearId: string; targetYearId: string; options: CopyOptions }) =>
      previewYearConfiguration(args),
  })
}
