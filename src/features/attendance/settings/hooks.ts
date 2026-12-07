import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  createConsent,
  createQrPoint,
  createShift,
  deleteQrPoint,
  deleteShift,
  fetchAttendanceMonitor,
  fetchAttendanceSettings,
  fetchBiometricRetention,
  fetchConsents,
  fetchFaceTemplates,
  fetchQrPoints,
  fetchShifts,
  revokeConsent,
  saveAttendanceSettings,
  saveBiometricRetention,
  syncAttendanceEvents,
  updateQrPoint,
  updateShift,
} from './api'
import type { AttendanceShiftFormValues, QrPointFormValues } from './types'

const SETTINGS_KEY = ['attendance-settings'] as const
const QR_KEY = ['attendance-qr-points'] as const
const SHIFT_KEY = ['attendance-shifts'] as const

export function useAttendanceSettings() {
  return useQuery({
    queryKey: SETTINGS_KEY,
    queryFn: fetchAttendanceSettings,
    staleTime: 60_000,
  })
}

export function useSaveAttendanceSettings() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({
      values,
      entityId,
    }: {
      values: {
        face_enabled: boolean
        qr_enabled: boolean
        face_mode: 'fast' | 'secure'
        qr_ttl_seconds: number
      }
      entityId: string
    }) => saveAttendanceSettings(values, entityId),
    onSuccess: () => void qc.invalidateQueries({ queryKey: SETTINGS_KEY }),
  })
}

export function useQrPoints() {
  return useQuery({ queryKey: QR_KEY, queryFn: fetchQrPoints, staleTime: 60_000 })
}

export function useCreateQrPoint() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (values: QrPointFormValues) => createQrPoint(values),
    onSuccess: () => void qc.invalidateQueries({ queryKey: QR_KEY }),
  })
}

export function useUpdateQrPoint() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, values }: { id: string; values: QrPointFormValues }) => updateQrPoint(id, values),
    onSuccess: () => void qc.invalidateQueries({ queryKey: QR_KEY }),
  })
}

export function useDeleteQrPoint() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => deleteQrPoint(id),
    onSuccess: () => void qc.invalidateQueries({ queryKey: QR_KEY }),
  })
}

export function useShifts() {
  return useQuery({ queryKey: SHIFT_KEY, queryFn: fetchShifts, staleTime: 60_000 })
}

export function useCreateShift() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (values: AttendanceShiftFormValues) => createShift(values),
    onSuccess: () => void qc.invalidateQueries({ queryKey: SHIFT_KEY }),
  })
}

export function useUpdateShift() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, values }: { id: string; values: AttendanceShiftFormValues }) =>
      updateShift(id, values),
    onSuccess: () => void qc.invalidateQueries({ queryKey: SHIFT_KEY }),
  })
}

export function useDeleteShift() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => deleteShift(id),
    onSuccess: () => void qc.invalidateQueries({ queryKey: SHIFT_KEY }),
  })
}

export function useAttendanceMonitor(
  params: { from: string; to: string; classId?: string | null },
  enabled = true,
) {
  return useQuery({
    queryKey: ['attendance-monitor', params.from, params.to, params.classId ?? 'all'] as const,
    queryFn: () => fetchAttendanceMonitor(params),
    enabled,
    staleTime: 30_000,
  })
}

/** Sapu ulang: isi sel absensi kosong dari event QR pada satu tanggal. */
export function useSyncAttendanceEvents() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (date: string) => syncAttendanceEvents(date),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['attendance-monitor'] })
      void qc.invalidateQueries({ queryKey: ['attendance'] })
      void qc.invalidateQueries({ queryKey: ['dashboard'] })
    },
  })
}

// ─── Biometrik ─────────────────────────────────────────────────────────────

export function useConsents(enabled = true) {
  return useQuery({
    queryKey: ['biometric-consents'],
    queryFn: fetchConsents,
    enabled,
    staleTime: 30_000,
  })
}

export function useFaceTemplates(enabled = true) {
  return useQuery({
    queryKey: ['face-templates'],
    queryFn: fetchFaceTemplates,
    enabled,
    staleTime: 30_000,
  })
}

export function useCreateConsent() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: createConsent,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['biometric-consents'] })
      void qc.invalidateQueries({ queryKey: ['face-templates'] })
    },
  })
}

export function useRevokeConsent() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => revokeConsent(id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['biometric-consents'] })
      void qc.invalidateQueries({ queryKey: ['face-templates'] })
    },
  })
}

export function useBiometricRetention(enabled = true) {
  return useQuery({
    queryKey: ['biometric-retention'],
    queryFn: fetchBiometricRetention,
    enabled,
    staleTime: 60_000,
  })
}

export function useSaveBiometricRetention() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ entityId, days }: { entityId: string; days: number }) =>
      saveBiometricRetention(entityId, days),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['biometric-retention'] }),
  })
}
