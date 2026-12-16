import type { YearReadiness } from './types'

export interface ReadinessItem {
  key: 'classes' | 'grades' | 'reports' | 'assignments'
  label: string
  detail: string
  status: string
  complete: boolean
}

export function buildReadinessItems(r: YearReadiness): ReadinessItem[] {
  const classesComplete =
    r.classesCount > 0 && r.classSubjectsCount > 0 && r.classesWithoutSubjects === 0
  const gradesComplete =
    r.classesCount > 0 && r.classSubjectsCount > 0 && r.classesWithoutGrades === 0
  const reportsMissing = Math.max(0, r.classesCount - r.finalReportClasses)
  const reportsComplete = r.classesCount > 0 && reportsMissing === 0
  const assignmentsComplete = r.assignmentsCount > 0

  return [
    {
      key: 'classes',
      label: 'Rombel & Mapel per Kelas',
      detail: `${r.classesCount} kelas · ${r.classSubjectsCount} mapel terpasang`,
      status: classesComplete
        ? 'Lengkap'
        : r.classesCount === 0
          ? 'Belum ada kelas'
          : r.classSubjectsCount === 0
            ? 'Belum ada mapel'
            : `${r.classesWithoutSubjects} kelas belum punya mapel`,
      complete: classesComplete,
    },
    {
      key: 'grades',
      label: 'Nilai & Leger Ujian',
      detail: gradesComplete
        ? `${r.classesCount} kelas sudah lengkap penilaian`
        : `${r.classesWithoutGrades} kelas belum lengkap penilaian`,
      status: gradesComplete
        ? 'Lengkap'
        : r.classSubjectsCount === 0
          ? 'Belum ada mapel'
          : 'Belum selesai',
      complete: gradesComplete,
    },
    {
      key: 'reports',
      label: 'Rapor Semester',
      detail: `${r.finalReportClasses} / ${r.classesCount} kelas sudah terbit`,
      status: reportsComplete ? 'Lengkap' : `${reportsMissing} kelas tersisa`,
      complete: reportsComplete,
    },
    {
      key: 'assignments',
      label: 'Penugasan Jabatan',
      detail: `${r.assignmentsCount} penugasan aktif tercatat`,
      status: assignmentsComplete ? 'Lengkap' : 'Belum ada',
      complete: assignmentsComplete,
    },
  ]
}

export function canLockYear(readiness: YearReadiness): boolean {
  return buildReadinessItems(readiness).every((item) => item.complete)
}

export function pickDefaultTargetYear<
  T extends { id: string; start_date: string | null },
>(years: T[], currentId: string | undefined): T | undefined {
  if (!currentId) return undefined
  const current = years.find((year) => year.id === currentId)
  if (!current) return undefined
  const others = years
    .filter((year) => year.id !== currentId)
    .sort((a, b) => (a.start_date ?? '').localeCompare(b.start_date ?? ''))
  return others.find((year) => (year.start_date ?? '') > (current.start_date ?? ''))
}
