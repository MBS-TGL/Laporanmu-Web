import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { supabase } from '../../../lib/supabase'
import { useIntegrityIssues, useTableStats } from '../hooks'

export interface SetupStep {
  label: string
  done: boolean
  /** Rute yang memperbaiki langkah ini. Hanya dipakai bila belum selesai. */
  href: string
}

/**
 * Data checklist onboarding: 5 langkah dasar yang harus lengkap sebelum
 * aplikasi dipakai operasional. Statusnya dihitung dari Supabase nyata,
 * bukan ditandai manual.
 *
 * Komponen ini hanya mengembalikan data; yang tampil adalah pemanggilnya.
 * Ringkasan dulu merender panel checklist tersendiri, padahal panel itu hanya
 * berisi 2 baris yang belum selesai di samping panel lain yang juga berisi
 * daftar tindakan. Sekarang keduanya satu daftar.
 */
export function useSetupSteps(): { steps: SetupStep[]; loading: boolean } {
  const statsQuery = useTableStats()
  const integrityQuery = useIntegrityIssues()

  // school_settings = tabel single-row (id = true), head count = ada/tidak
  const profileQuery = useQuery({
    queryKey: ['admin', 'setup-school-profile'],
    queryFn: async () => {
      const { count, error } = await supabase
        .from('school_settings')
        .select('*', { count: 'exact', head: true })
        .eq('id', true)
      if (error) throw error
      return (count ?? 0) > 0
    },
    staleTime: 60_000,
  })

  const activeYearsQuery = useQuery({
    queryKey: ['admin', 'setup-active-years'],
    queryFn: async () => {
      const { count, error } = await supabase
        .from('academic_years')
        .select('*', { count: 'exact', head: true })
        .eq('is_active', true)
      if (error) throw error
      return count ?? 0
    },
    staleTime: 60_000,
  })

  const steps = useMemo<SetupStep[]>(() => {
    const statOf = (key: string) => statsQuery.data?.find((t) => t.key === key)
    const classStat = statOf('classes')
    const employeeStat = statOf('employees')
    const homeroomIssue = integrityQuery.data?.find((i) => i.id === 'classes_no_homeroom')
    return [
      { label: 'Profil sekolah terisi', done: profileQuery.data === true, href: '/school' },
      { label: 'Kelas terdaftar', done: (classStat?.total ?? 0) > 0, href: '/classes' },
      { label: 'Guru terdaftar', done: (employeeStat?.total ?? 0) > 0, href: '/employees' },
      {
        label: 'Tahun akademik aktif',
        done: (activeYearsQuery.data ?? 0) >= 1,
        href: '/academic-years',
      },
      {
        label: 'Wali kelas lengkap',
        done: (classStat?.total ?? 0) > 0 && (homeroomIssue?.count ?? 0) === 0,
        href: '/classes',
      },
    ]
  }, [statsQuery.data, integrityQuery.data, profileQuery.data, activeYearsQuery.data])

  const loading =
    statsQuery.isPending || integrityQuery.isPending || profileQuery.isPending || activeYearsQuery.isPending

  return { steps, loading }
}
