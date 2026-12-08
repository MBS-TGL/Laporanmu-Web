import { useCallback, useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { supabase } from '../../lib/supabase'
import { useProfile } from '../hooks/useProfile'
import { effectiveRolePermissions } from './permissions'

export interface RolePermissionRow {
  role_key: string
  permission: string
}

/**
 * Baca tabel role_overrides (penanda "role ini sudah dikonfigurasi").
 * Tabel belum ada (migrasi 0120 belum jalan) → return kosong, berlaku
 * perilaku lama (fallback ke default kode).
 */
async function fetchRoleOverrideKeys(): Promise<string[]> {
  const { data, error } = await supabase.from('role_overrides').select('role_key')
  if (error) return []
  return ((data ?? []) as { role_key: string }[]).map((r) => r.role_key)
}

/**
 * Baca seluruh baris role_permissions — OVERRIDE per role.
 * Tabel belum ada (migrasi 0039 belum dijalankan) → return kosong,
 * pemakai fallback ke default kode (fail-open, perilaku tak berubah).
 */
export async function fetchRolePermissionRows(): Promise<RolePermissionRow[]> {
  const { data, error } = await supabase.from('role_permissions').select('role_key, permission')
  if (error) return []
  return (data ?? []) as RolePermissionRow[]
}

export interface RbacState {
  /** Role pengguna saat ini (string mentah profiles.role). */
  role: string | null
  /** Permission efektif role saat ini (override DB ?? default kode). */
  permissions: string[]
  /** Cek permission `<module>:<action>` — satu-satunya gerbang akses UI. */
  can: (perm: string) => boolean
  isLoading: boolean
}

/**
 * Sumber tunggal cek permission di aplikasi (ganti cek role string).
 * Override per role dibaca dari role_permissions; bila role belum punya
 * baris override, ia memakai DEFAULT_ROLES dari kode. `role_overrides`
 * membedakan "belum dikonfigurasi" (pakai default) dari "dikonfigurasi
 * kosong" (NOL izin) — tanpa itu, mencabut semua izin sebuah role diam-diam
 * mengembalikannya ke default.
 */
export function useRbac(): RbacState {
  const { role, isLoading: profileLoading } = useProfile()

  const overridesQuery = useQuery({
    queryKey: ['rbac', 'role-permissions'],
    queryFn: fetchRolePermissionRows,
    staleTime: 5 * 60_000,
    retry: false,
  })

  const overrideKeysQuery = useQuery({
    queryKey: ['rbac', 'role-overrides'],
    queryFn: fetchRoleOverrideKeys,
    staleTime: 5 * 60_000,
    retry: false,
  })

  const permissions = useMemo(
    () => effectiveRolePermissions(role, overridesQuery.data ?? [], overrideKeysQuery.data ?? []),
    [role, overridesQuery.data, overrideKeysQuery.data],
  )

  const permissionSet = useMemo(() => new Set(permissions), [permissions])

  const isLoading = profileLoading || overridesQuery.isPending || overrideKeysQuery.isPending

  const can = useCallback(
    (perm: string) => {
      // Fail-open selama profil/override belum termuat — sidebar & route
      // menampilkan spinner/di-filter setelah data siap, tanpa kedipan menu.
      if (isLoading) return true
      return permissionSet.has(perm)
    },
    [isLoading, permissionSet],
  )

  return {
    role,
    permissions,
    can,
    isLoading,
  }
}
