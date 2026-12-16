import { useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { supabase } from '../../lib/supabase'

export interface AcademicYearOption {
  id: string
  name: string
  semester?: string | null
  start_date?: string | null
  is_active: boolean | null
  is_locked: boolean | null
}

/**
 * Daftar tahun ajaran untuk pemilih periode di halaman modul.
 * Satu sumber: academic_years (belasan baris), cache 5 menit.
 */
export function useAcademicYearOptions() {
  return useQuery({
    queryKey: ['academic-years', 'options'],
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('academic_years')
        .select('id, name, semester, start_date, is_active, is_locked')
        .is('deleted_at', null)
        .order('name', { ascending: false })
      if (error) throw error
      return (data ?? []) as AcademicYearOption[]
    },
  })
}

/**
 * Tahun ajaran aktif untuk halaman berperiode.
 *
 * Urutan sumber: `?ay=` di URL → tahun `is_active` → tahun terbaru.
 * `setYear` menulis ke URL (bukan state), konsisten dengan pola `useUrlTab`,
 * sehingga refresh / tautan bersama tetap melihat periode yang sama.
 */
export function useActiveYear() {
  const [params, setParams] = useSearchParams()
  const query = useAcademicYearOptions()
  const years = useMemo(() => query.data ?? [], [query.data])

  const urlId = params.get('ay')
  const year =
    years.find((y) => y.id === urlId) ??
    years.find((y) => y.is_active) ??
    years[0] ??
    null

  const setYear = (id: string | undefined) => {
    const next = new URLSearchParams(params)
    if (id) next.set('ay', id)
    else next.delete('ay')
    setParams(next, { replace: true })
  }

  return {
    year,
    years,
    setYear,
    isLoading: query.isPending,
    isLocked: Boolean(year?.is_locked),
  }
}
