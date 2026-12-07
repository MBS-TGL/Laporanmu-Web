import { useQuery } from '@tanstack/react-query'
import { fetchChapters, fetchSurah } from './api'

/**
 * Satu surah: Arab + terjemahan + transliterasi. `staleTime` panjang karena
 * teks Al-Qur'an tidak berubah — cukup sekali ambil per sesi, hemat kuota API
 * publik.
 */
export function useSurah(surah: number | null) {
  return useQuery({
    queryKey: ['quran', 'surah', surah],
    queryFn: ({ signal }) => fetchSurah(surah as number, signal),
    enabled: typeof surah === 'number' && surah >= 1 && surah <= 114,
    staleTime: 24 * 60 * 60 * 1000,
    gcTime: 24 * 60 * 60 * 1000,
    retry: 1,
  })
}

/**
 * Arti nama + rentang juz. Kegagalan TIDAK di-retry agresif dan tidak boleh
 * memblokir halaman: tanpa arti nama, surah tetap terbaca.
 */
export function useChapters() {
  return useQuery({
    queryKey: ['quran', 'chapters'],
    queryFn: ({ signal }) => fetchChapters(signal),
    staleTime: 24 * 60 * 60 * 1000,
    gcTime: 24 * 60 * 60 * 1000,
    retry: 1,
  })
}
