import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { logAudit } from '../utils/auditLogger'
import {
  fetchWaSettingsStatus,
  sendWaBroadcast,
  updateWaSettings,
  type WaRecipient,
} from '../api/wa'

export function useWaSettingsStatus() {
  return useQuery({
    queryKey: ['wa-settings', 'status'],
    queryFn: fetchWaSettingsStatus,
  })
}

export interface WaSettingsUpdateInput {
  token: string
  senderName: string
  autoViolation?: boolean
  autoBk?: boolean
  autoSavings?: boolean
  autoSpp?: boolean
  autoCbt?: boolean
  autoAbsenMapel?: boolean
  autoRohani?: boolean
}

export function useUpdateWaSettings() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({
      token,
      senderName,
      autoViolation,
      autoBk,
      autoSavings,
      autoSpp,
      autoCbt,
      autoAbsenMapel,
      autoRohani,
    }: WaSettingsUpdateInput) =>
      updateWaSettings(
        token,
        senderName,
        autoViolation,
        autoBk,
        autoSavings,
        autoSpp,
        autoCbt,
        autoAbsenMapel,
        autoRohani,
      ),
    onSuccess: () => {
      // Token tidak di-log, kredensial akun Fonnte
      void logAudit({
        action: 'UPDATE',
        source: 'MASTER',
        tableName: 'wa_settings',
        newData: { updated: true },
      })
      void qc.invalidateQueries({ queryKey: ['wa-settings'] })
    },
  })
}

export function useSendWaBroadcast() {
  return useMutation({
    mutationFn: (recipients: WaRecipient[]) => sendWaBroadcast(recipients),
    onSuccess: (result, recipients) => {
      if (result.ok) {
        void logAudit({
          action: 'BROADCAST',
          source: 'OPERATIONAL',
          tableName: 'students',
          newData: { broadcast_wa: recipients.length, via: 'fonnte' },
        })
      }
    },
  })
}
