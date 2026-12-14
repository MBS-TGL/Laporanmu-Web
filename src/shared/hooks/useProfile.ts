import { useQuery } from '@tanstack/react-query'
import { useLocation } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { useRbac } from '../rbac/useRbac'
import { moduleOfPath } from '../rbac/sections'

// Role dikenal untuk label/ikon. Role kustom dari tabel `roles` tetap sah;
// gerbang login tidak boleh bergantung pada daftar statis ini.
export type ProfileRole =
  | 'developer'
  | 'admin'
  | 'manager'
  | 'teacher'
  | 'treasurer'
  | 'librarian'
  | 'gatekeeper'
  | 'facilities'
  | 'counselor'
  | 'warden'
  | 'admissions'
  | 'coach'
  | 'pending'

export interface Profile {
  id: string
  email: string
  name: string
  role: string
  phone: string | null
  avatar_url: string | null
  spmb_role?: string | null
}

/**
 * Role apa pun dari tabel `roles` boleh masuk, kecuali `pending` (punya
 * layar tunggu sendiri). Role tanpa izin akan ditahan ProtectedRoute
 * karena permission-nya kosong — bukan karena namanya tidak dikenal.
 */
export function isRoleAllowed(role: string | null | undefined): boolean {
  if (!role) return false
  return role !== 'pending'
}

// Sesuai matrix RLS: tulis = developer|admin|manager, hapus = developer|admin.
// Dipertahankan untuk kode lama, tetapi `usePermissions()` tidak lagi
// memakai daftar ini — ia membaca matriks izin (RBAC).
const WRITE_ROLES: ProfileRole[] = ['developer', 'admin', 'manager']
const DELETE_ROLES: ProfileRole[] = ['developer', 'admin']

export function canWrite(role: string | null | undefined): boolean {
  if (!role) return false
  return WRITE_ROLES.includes(role as ProfileRole)
}

export function canDelete(role: string | null | undefined): boolean {
  if (!role) return false
  return DELETE_ROLES.includes(role as ProfileRole)
}

/**
 * Gating aksi tulis halaman. Modul diturunkan dari route (`/students` →
 * `students`), lalu dicek lewat matriks izin: `canWrite` = `<modul>:create`
 * atau `<modul>:update`, `canDelete` = `<modul>:delete`.
 *
 * Sebelumnya fungsi ini membandingkan string role (manager boleh tulis,
 * admin boleh hapus) di semua halaman, sehingga mencabut izin di tab Peran
 * tidak berpengaruh ke tombol. Route tanpa modul (mis. /account) memakai
 * arti lama: developer/admin/manager boleh tulis, developer/admin hapus.
 */
export function usePermissions() {
  const { role } = useProfile()
  const { can } = useRbac()
  const { pathname } = useLocation()
  const module = moduleOfPath(pathname)

  if (!module) {
    return { canWrite: canWrite(role), canDelete: canDelete(role) }
  }
  return {
    canWrite: can(`${module}:create`) || can(`${module}:update`),
    canDelete: can(`${module}:delete`),
  }
}

export function useSession() {
  return useQuery({
    queryKey: ['session'],
    queryFn: async () => {
      const { data, error } = await supabase.auth.getSession()
      if (error) throw error
      return data.session
    },
    staleTime: 1000 * 60,
  })
}

export function useProfile() {
  const sessionQuery = useSession()
  const userId = sessionQuery.data?.user?.id

  const profileQuery = useQuery({
    queryKey: ['profile', userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId as string)
        .single()
      if (error) throw error
      return data as Profile
    },
  })

  const profile = profileQuery.data ?? null
  const role = profile?.role ?? null

  return {
    session: sessionQuery.data ?? null,
    profile,
    role,
    isAuthenticated: !!sessionQuery.data?.user,
    isLoading: sessionQuery.isPending || (!!userId && profileQuery.isPending),
    isError: sessionQuery.isError || profileQuery.isError,
  }
}
