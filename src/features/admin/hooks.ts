import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  createStaffUser,
  deleteStorageFiles,
  fetchAutomationRuns,
  fetchAuditActivity,
  fetchAuditLogs,
  fetchBuckets,
  fetchIntegrityIssues,
  fetchLargestFiles,
  fetchLastLogins,
  fetchOrphanFiles,
  fetchEmployeesForLinking,
  fetchProfiles,
  fetchTableStats,
  importAutomationRuns,
  moveStorageFilesToTrash,
  previewRotateAuditLogs,
  runDetachRefs,
  sendPasswordResetEmail,
  setEmployeeProfileLink,
  updateProfile,
  updateProfilesRole,
  type AuditFilters,
} from './api'
import { logAudit } from '../../shared/utils/auditLogger'

export function useProfiles() {
  return useQuery({
    queryKey: ['admin', 'profiles'],
    queryFn: fetchProfiles,
  })
}

export function useUpdateProfile() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, updates }: { id: string; updates: { name?: string; role?: string } }) =>
      updateProfile(id, updates),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin'] })
      void qc.invalidateQueries({ queryKey: ['profile'] })
    },
  })
}

export function useUpdateProfilesRole() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ ids, role }: { ids: string[]; role: string }) => updateProfilesRole(ids, role),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin', 'profiles'] })
      void qc.invalidateQueries({ queryKey: ['profile'] })
    },
  })
}

// ------------------------------------------------------------
// Link guru ↔ akun & reset password
// ------------------------------------------------------------
export function useEmployeesForLinking() {
  return useQuery({
    queryKey: ['admin', 'teachers-for-linking'],
    queryFn: fetchEmployeesForLinking,
    staleTime: 60_000,
  })
}

export function useSetTeacherLink() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ employeeId, profileId }: { employeeId: string; profileId: string | null }) =>
      setEmployeeProfileLink(employeeId, profileId),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin', 'teachers-for-linking'] })
      void qc.invalidateQueries({ queryKey: ['admin', 'integrity'] })
      void qc.invalidateQueries({ queryKey: ['employees'] })
    },
  })
}

export function useSendPasswordReset() {
  return useMutation({
    mutationFn: (email: string) => sendPasswordResetEmail(email),
  })
}

export function useCreateStaffUser() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: createStaffUser,
    // Akun baru muncul di daftar profil & status link guru berubah
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin', 'profiles'] })
      void qc.invalidateQueries({ queryKey: ['admin', 'teachers-for-linking'] })
    },
  })
}

export function useAuditLogs(filters: AuditFilters) {
  return useQuery({
    queryKey: ['admin', 'audit', filters],
    queryFn: () => fetchAuditLogs(filters),
  })
}

/** Login terakhir per akun — map user_id → ISO timestamp (untuk kolom Pengguna). */
export function useLastLogins() {
  return useQuery({
    queryKey: ['admin', 'last-logins'],
    queryFn: fetchLastLogins,
    staleTime: 60_000,
  })
}

// ------------------------------------------------------------
// Riwayat eksekusi otomasi (server-side, tabel task_runs)
// ------------------------------------------------------------
export function useAutomationRuns(opts?: { enabled?: boolean }) {
  return useQuery({
    queryKey: ['admin', 'automation-runs'],
    queryFn: fetchAutomationRuns,
    staleTime: 30_000,
    enabled: opts?.enabled,
  })
}

/** Impor sekali riwayat localStorage lama ke server, lalu invalidate. */
export function useImportAutomationRuns() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: importAutomationRuns,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin', 'automation-runs'] })
    },
  })
}

/** Dry-run rotasi audit log — aktif hanya saat modal konfirmasi terbuka. */
export function useRotationPreview(days: number, enabled: boolean) {
  return useQuery({
    queryKey: ['admin', 'rotation-preview', days],
    queryFn: () => previewRotateAuditLogs(days),
    enabled,
    staleTime: 15_000,
  })
}

// ------------------------------------------------------------
// Kesehatan database
// ------------------------------------------------------------
export function useTableStats(opts?: { refetchInterval?: number | false }) {
  return useQuery({
    queryKey: ['admin', 'table-stats'],
    queryFn: fetchTableStats,
    // RPC agregat (1 call, migrasi 0062) tapi count tetap berat di server —
    // anggap segar 1 menit
    staleTime: 60_000,
    refetchInterval: opts?.refetchInterval,
  })
}

export function useIntegrityIssues(opts?: { refetchInterval?: number | false }) {
  return useQuery({
    queryKey: ['admin', 'integrity'],
    queryFn: fetchIntegrityIssues,
    staleTime: 60_000,
    refetchInterval: opts?.refetchInterval,
  })
}

/** Perbaikan referensi mati (relasi kelas/asrama) — dipakai Database & Ringkasan. */
export function useDetachRefs() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: runDetachRefs,
    onSuccess: (result) => {
      void qc.invalidateQueries({ queryKey: ['admin'] })
      void logAudit({
        action: 'EXECUTE',
        source: 'SYSTEM',
        tableName: 'students',
        newData: { aksi: 'perbaikan_integritas', ...result },
      })
    },
  })
}

export function useAuditActivity(days = 7) {
  return useQuery({
    queryKey: ['admin', 'audit-activity', days],
    queryFn: () => fetchAuditActivity(days),
    staleTime: 60_000,
  })
}

// ------------------------------------------------------------
// Storage
// ------------------------------------------------------------
export function useBuckets() {
  return useQuery({
    queryKey: ['admin', 'buckets'],
    queryFn: fetchBuckets,
    staleTime: 5 * 60_000,
  })
}

export function useLargestFiles() {
  return useQuery({
    queryKey: ['admin', 'storage-largest'],
    queryFn: () => fetchLargestFiles(),
    staleTime: 60_000,
  })
}

// Scan orphan mahal — tidak otomatis, dijalankan manual lewat refetch()
export function useOrphanScan() {
  return useQuery({
    queryKey: ['admin', 'storage-orphan'],
    queryFn: fetchOrphanFiles,
    enabled: false,
  })
}

export function useDeleteStorageFiles() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ bucket, names }: { bucket: string; names: string[] }) =>
      deleteStorageFiles(bucket, names),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin', 'storage-largest'] })
      void qc.invalidateQueries({ queryKey: ['admin', 'storage-orphan'] })
      void qc.invalidateQueries({ queryKey: ['admin', 'buckets'] })
    },
  })
}

export function useMoveStorageFiles() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ bucket, names }: { bucket: string; names: string[] }) =>
      moveStorageFilesToTrash(bucket, names),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin', 'storage-largest'] })
      void qc.invalidateQueries({ queryKey: ['admin', 'storage-orphan'] })
    },
  })
}
