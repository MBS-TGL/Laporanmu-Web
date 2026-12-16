import { lazy, Suspense, useMemo, useState, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Spin } from 'antd'
import { StudentDetailContext } from './useStudentDetail'

// Lazy: DetailDrawer menarik recharts (~370 KB) — jangan ikut graph eager
// MainLayout agar tidak masuk first load (lihat audit performa 2026-11-14).
const DetailDrawer = lazy(() =>
  import('./components/DetailDrawer').then((m) => ({ default: m.DetailDrawer })),
)

/**
 * Provider drawer detail siswa — dipasang SEKALI di MainLayout.
 * Modul lain (gate, tahfidz, halaqah, ekskul, tabungan, perpustakaan)
 * tinggal `useStudentDetail().open(id)` pada nama santri (hook ada di
 * useStudentDetail.ts). Halaman yang butuh aksi Edit (mis. StudentsPage)
 * tetap memakai instance DetailDrawer sendiri dengan onEdit.
 */
export function DetailProvider({ children }: { children: ReactNode }) {
  const [studentId, setStudentId] = useState<string | null>(null)
  // Chunk DetailDrawer (recharts) baru diunduh saat drawer pertama dibuka.
  const [drawerMounted, setDrawerMounted] = useState(false)

  const studentQuery = useQuery({
    queryKey: ['students', 'detail', studentId],
    // Dinamis: `students/api.ts` (~1250 baris) tidak boleh ikut entry chunk
    // melalui MainLayout → DetailProvider. Baru dimuat saat drawer dibuka.
    queryFn: async () => {
      const { fetchStudentById } = await import('./api')
      return fetchStudentById(studentId!)
    },
    enabled: !!studentId,
    staleTime: 1000 * 60 * 60, // 1 jam, rincian jarang berubah mendadak
  })

  const value = useMemo(
    () => ({
      open: (id: string) => {
        setDrawerMounted(true)
        setStudentId(id)
      },
      close: () => setStudentId(null),
    }),
    [],
  )

  return (
    <StudentDetailContext.Provider value={value}>
      {children}
      {drawerMounted && (
        <Suspense fallback={<Spin />}>
          <DetailDrawer
            open={studentId !== null}
            student={studentQuery.data ?? null}
            onClose={() => setStudentId(null)}
          />
        </Suspense>
      )}
    </StudentDetailContext.Provider>
  )
}
