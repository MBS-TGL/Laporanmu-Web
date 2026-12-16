import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { logAudit } from '../../shared/utils/auditLogger'
import {
  createTracerCampaign,
  deleteTracerCampaign,
  fetchAlumniProfiles,
  fetchTracerCampaigns,
  fetchTracerSummary,
  generateTracerToken,
  upsertAlumniProfile,
  type CampaignPayload,
} from './tracerApi'
import type { AlumniProfileFormValues } from './tracerTypes'

export function useAlumniProfiles() {
  return useQuery({
    queryKey: ['alumni-profiles'],
    queryFn: fetchAlumniProfiles,
    staleTime: 60_000,
  })
}

export function useTracerCampaigns() {
  return useQuery({
    queryKey: ['tracer-campaigns'],
    queryFn: fetchTracerCampaigns,
    staleTime: 60_000,
  })
}

export function useTracerSummary() {
  return useQuery({
    queryKey: ['tracer-summary'],
    queryFn: fetchTracerSummary,
    staleTime: 60_000,
  })
}

export function useSaveAlumniProfile() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ studentId, values }: { studentId: string; values: AlumniProfileFormValues }) =>
      upsertAlumniProfile(studentId, values),
    onSuccess: (saved) => {
      void qc.invalidateQueries({ queryKey: ['alumni-profiles'] })
      void qc.invalidateQueries({ queryKey: ['tracer-summary'] })
      void logAudit({
        action: 'UPDATE',
        source: 'OPERATIONAL',
        tableName: 'alumni_profiles',
        recordId: saved.id,
        newData: { current_status: saved.current_status },
      })
    },
  })
}

/** Buat kampanye + token. Mengembalikan token mentah untuk ditampilkan sekali. */
export function useCreateTracerCampaign() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: CampaignPayload) => {
      const token = await generateTracerToken()
      const campaign = await createTracerCampaign(payload, token)
      return { campaign, token: token.display }
    },
    onSuccess: ({ campaign, token }) => {
      void qc.invalidateQueries({ queryKey: ['tracer-campaigns'] })
      void qc.invalidateQueries({ queryKey: ['tracer-summary'] })
      void logAudit({
        action: 'INSERT',
        source: 'OPERATIONAL',
        tableName: 'tracer_campaigns',
        recordId: campaign.id,
        // Token tidak dicatat: nilainya sensitif, cukup prefix.
        newData: {
          title: campaign.title,
          graduation_year: campaign.graduation_year,
          level: campaign.level,
          prefix: token.slice(0, 9),
        },
      })
    },
  })
}

export function useDeleteTracerCampaign() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => deleteTracerCampaign(id),
    onSuccess: (_void, id) => {
      void qc.invalidateQueries({ queryKey: ['tracer-campaigns'] })
      void qc.invalidateQueries({ queryKey: ['tracer-summary'] })
      void logAudit({
        action: 'DELETE',
        source: 'OPERATIONAL',
        tableName: 'tracer_campaigns',
        recordId: id,
      })
    },
  })
}
