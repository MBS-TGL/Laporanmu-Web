import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  archiveAchievements,
  createAchievement,
  createAchievements,
  createKaihItem,
  deleteAchievement,
  deleteCareJournal,
  deleteKaihItem,
  deleteMassReturn,
  fetchAchievements,
  fetchAchievementRecap,
  fetchCareJournals,
  fetchKaihDetail,
  fetchKaihHabits,
  fetchKaihItems,
  fetchKaihRecap,
  fetchMassReturns,
  fetchMutabaah,
  fetchMutabaahDay,
  fetchTahfidzTargets,
  hardDeleteAchievements,
  restoreAchievements,
  saveCareJournal,
  saveMassReturn,
  saveTahfidzTarget,
  updateAchievement,
  updateAchievements,
  updateKaihItem,
  upsertMutabaah,
  type AchievementSharedPatch,
  type AchievementUpsert,
  type AchievementRecapFilters,
  type CareJournalUpsert,
  type KaihItemUpsert,
  type MassReturnUpsert,
  type MutabaahUpsert,
  type TahfidzTargetUpsert,
} from './api'

/** Lima fitur tab (0103). Semua mutasi meng-invalidate key-nya sendiri. */

const KEY = {
  mutabaah: (from: string, to: string, studentId?: string) =>
    ['mutabaah', from, to, studentId ?? 'all'] as const,
  kaihHabits: ['kaih-habits'] as const,
  kaihItems: ['kaih-items'] as const,
  kaihRecap: (from: string, to: string, classId?: string | null, search?: string | null) =>
    ['kaih-recap', from, to, classId ?? 'all', search ?? ''] as const,
  kaihDetail: (studentId: string, from: string, to: string) =>
    ['kaih-detail', studentId, from, to] as const,
  targets: (year: string) => ['tahfidz-targets', year] as const,
  achievements: (studentId: string) => ['achievements', studentId] as const,
  massReturns: ['mass-returns'] as const,
  careJournals: (from: string, to: string, studentId?: string) =>
    ['care-journals', from, to, studentId ?? 'all'] as const,
}

// ─── Mutabaah ──────────────────────────────────────────────────────────────

export function useMutabaah(from: string, to: string, studentId?: string, enabled = true) {
  return useQuery({
    queryKey: KEY.mutabaah(from, to, studentId),
    queryFn: () => fetchMutabaah({ from, to, studentId }),
    enabled,
    staleTime: 30_000,
  })
}

export function useSaveMutabaah() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (value: MutabaahUpsert) => upsertMutabaah(value),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['mutabaah'] })
      void qc.invalidateQueries({ queryKey: ['mutabaah-day'] })
      void qc.invalidateQueries({ queryKey: ['kaih-recap'] })
      void qc.invalidateQueries({ queryKey: ['kaih-detail'] })
      void qc.invalidateQueries({ queryKey: ['dashboard'] })
    },
  })
}

/** Baris KAIH yang sudah tersimpan untuk satu santri pada satu tanggal. */
export function useMutabaahDay(studentId: string | undefined, logDate: string, enabled = true) {
  return useQuery({
    queryKey: ['mutabaah-day', studentId ?? '', logDate] as const,
    queryFn: () => fetchMutabaahDay(studentId as string, logDate),
    enabled: Boolean(studentId) && enabled,
    staleTime: 0,
  })
}

// ─── 7 KAIH (0108) ────────────────────────────────────────────────────────

export function useKaihHabits() {
  return useQuery({
    queryKey: KEY.kaihHabits,
    queryFn: fetchKaihHabits,
    staleTime: 5 * 60_000,
  })
}

export function useKaihItems(enabled = true) {
  return useQuery({
    queryKey: KEY.kaihItems,
    queryFn: fetchKaihItems,
    enabled,
    staleTime: 60_000,
  })
}

export function useKaihRecap(params: {
  from: string
  to: string
  classId?: string | null
  search?: string | null
}, enabled = true) {
  return useQuery({
    queryKey: KEY.kaihRecap(params.from, params.to, params.classId, params.search),
    queryFn: () => fetchKaihRecap(params),
    enabled,
    staleTime: 30_000,
  })
}

export function useKaihDetail(studentId: string | undefined, from: string, to: string, enabled = true) {
  return useQuery({
    queryKey: KEY.kaihDetail(studentId ?? '', from, to),
    queryFn: () => fetchKaihDetail(studentId as string, from, to),
    enabled: Boolean(studentId) && enabled,
    staleTime: 30_000,
  })
}

export function useCreateKaihItem() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (value: KaihItemUpsert) => createKaihItem(value),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: KEY.kaihItems })
      void qc.invalidateQueries({ queryKey: ['kaih-detail'] })
    },
  })
}

export function useUpdateKaihItem() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, value }: { id: string; value: KaihItemUpsert }) => updateKaihItem(id, value),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: KEY.kaihItems })
      void qc.invalidateQueries({ queryKey: ['kaih-detail'] })
    },
  })
}

export function useDeleteKaihItem() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => deleteKaihItem(id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: KEY.kaihItems })
      void qc.invalidateQueries({ queryKey: ['kaih-detail'] })
    },
  })
}

// ─── Target tahfidz ────────────────────────────────────────────────────────

export function useTahfidzTargets(academicYearId: string | undefined) {
  return useQuery({
    queryKey: KEY.targets(academicYearId ?? ''),
    queryFn: () => fetchTahfidzTargets(academicYearId as string),
    enabled: Boolean(academicYearId),
  })
}

export function useSaveTahfidzTarget() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (value: TahfidzTargetUpsert) => saveTahfidzTarget(value),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['tahfidz-targets'] })
    },
  })
}

// ─── Prestasi ──────────────────────────────────────────────────────────────

export function useAchievements(studentId: string | undefined) {
  return useQuery({
    queryKey: KEY.achievements(studentId ?? ''),
    queryFn: () => fetchAchievements(studentId as string),
    enabled: Boolean(studentId),
  })
}

export function useAchievementRecap(
  filters: AchievementRecapFilters,
  enabled = true,
) {
  return useQuery({
    queryKey: [
      'achievement-recap',
      filters.academicYearId ?? 'all',
      filters.semester ?? 'all',
      filters.classId ?? 'all',
      filters.achievementType ?? 'all',
      filters.category ?? 'all',
      filters.level ?? 'all',
      filters.archived ? 'arsip' : 'aktif',
    ] as const,
    queryFn: () => fetchAchievementRecap(filters),
    enabled,
    staleTime: 30_000,
  })
}

export function useSaveAchievement(studentId: string | undefined) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, value }: { id?: string; value: AchievementUpsert }) =>
      id ? updateAchievement(id, value) : createAchievement(value),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['achievements', studentId ?? ''] })
      void qc.invalidateQueries({ queryKey: ['achievement-recap'] })
    },
  })
}

/** Catat satu prestasi untuk banyak santri sekaligus (lomba beregu/kelompok). */
export function useSaveAchievements() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (values: AchievementUpsert[]) => createAchievements(values),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['achievements'] })
      void qc.invalidateQueries({ queryKey: ['achievement-recap'] })
    },
  })
}

/** Arsip prestasi dari rekap lintas santri; invalidasi drawer santri sekaligus. */
export function useDeleteAchievement() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => deleteAchievement(id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['achievements'] })
      void qc.invalidateQueries({ queryKey: ['achievement-recap'] })
    },
  })
}

/**
 * Arsip banyak prestasi (satu baris per santri). Pemanggil memecah id per
 * tahun ajaran: `guard_year` menolak update baris dari tahun terkunci.
 */
export function useArchiveAchievements() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (ids: string[]) => archiveAchievements(ids),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['achievements'] })
      void qc.invalidateQueries({ queryKey: ['achievement-recap'] })
      void qc.invalidateQueries({ queryKey: ['dashboard'] })
    },
  })
}

/**
 * Pulihkan prestasi terarsip. Pemanggil memecah id per tahun ajaran karena
 * `guard_year` juga menolak update pada tahun terkunci.
 */
export function useRestoreAchievements() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (ids: string[]) => restoreAchievements(ids),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['achievements'] })
      void qc.invalidateQueries({ queryKey: ['achievement-recap'] })
      void qc.invalidateQueries({ queryKey: ['dashboard'] })
    },
  })
}

/** Hapus permanen prestasi terarsip. Gate `canDelete` ada di UI. */
export function useHardDeleteAchievements() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (ids: string[]) => hardDeleteAchievements(ids),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['achievements'] })
      void qc.invalidateQueries({ queryKey: ['achievement-recap'] })
      void qc.invalidateQueries({ queryKey: ['dashboard'] })
    },
  })
}

/** Ubah field bersama banyak prestasi sekaligus (payload sudah dibersihkan pemanggil). */
export function useUpdateAchievements() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ ids, patch }: { ids: string[]; patch: AchievementSharedPatch }) =>
      updateAchievements(ids, patch),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['achievements'] })
      void qc.invalidateQueries({ queryKey: ['achievement-recap'] })
      void qc.invalidateQueries({ queryKey: ['dashboard'] })
    },
  })
}

// ─── Kepulangan massal ─────────────────────────────────────────────────────

export function useMassReturns() {
  return useQuery({ queryKey: KEY.massReturns, queryFn: fetchMassReturns })
}

export function useSaveMassReturn() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, value }: { id?: string; value: MassReturnUpsert }) =>
      saveMassReturn(value, id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: KEY.massReturns })
      void qc.invalidateQueries({ queryKey: ['nav-badges'] })
    },
  })
}

export function useDeleteMassReturn() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => deleteMassReturn(id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: KEY.massReturns })
      void qc.invalidateQueries({ queryKey: ['nav-badges'] })
    },
  })
}

// ─── Jurnal pengasuhan ─────────────────────────────────────────────────────

export function useCareJournals(from: string, to: string, studentId?: string, enabled = true) {
  return useQuery({
    queryKey: KEY.careJournals(from, to, studentId),
    queryFn: () => fetchCareJournals({ from, to, studentId }),
    enabled,
    staleTime: 30_000,
  })
}

export function useSaveCareJournal() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, value }: { id?: string; value: CareJournalUpsert }) =>
      saveCareJournal(value, id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['care-journals'] })
    },
  })
}

export function useDeleteCareJournal() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => deleteCareJournal(id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['care-journals'] })
    },
  })
}
