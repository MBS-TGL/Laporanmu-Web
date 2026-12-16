export type SchoolLevel = 'SMP' | 'SMA'

export const SCHOOL_LEVEL_OPTIONS: { value: SchoolLevel; label: string }[] = [
  { value: 'SMP', label: 'SMP' },
  { value: 'SMA', label: 'SMA' },
]

/**
 * Jenjang dari grade/nama kelas. Angka 7-9 = SMP, 10-12 = SMA.
 * Mengembalikan null bila tidak ada petunjuk yang cukup, bukan menebak SMP.
 */
export function classLevelOf(
  grade?: string | null,
  name?: string | null,
): SchoolLevel | null {
  const gradeText = String(grade ?? '').trim().toLowerCase()
  if (['7', '8', '9', 'vii', 'viii', 'ix'].includes(gradeText)) return 'SMP'
  if (['10', '11', '12', 'x', 'xi', 'xii'].includes(gradeText)) return 'SMA'

  const gradeNumber = Number((gradeText.match(/^(\d{1,2})/) ?? [])[1])
  if (gradeNumber >= 7 && gradeNumber <= 9) return 'SMP'
  if (gradeNumber >= 10 && gradeNumber <= 12) return 'SMA'

  const nameText = String(name ?? '').trim().toLowerCase()
  if (/(^|[^a-z])(sma|aliyah|ulya)([^a-z]|$)/.test(nameText)) return 'SMA'
  if (/(^|[^a-z])(smp|mts|tsanawiyah)([^a-z]|$)/.test(nameText)) return 'SMP'

  const nameNumber = Number((nameText.match(/(?:^|\s)(7|8|9|10|11|12)(?:[^0-9]|$)/) ?? [])[1])
  if (nameNumber >= 7 && nameNumber <= 9) return 'SMP'
  if (nameNumber >= 10 && nameNumber <= 12) return 'SMA'
  return null
}

export function studentSchoolLevel(student: {
  last_class?: { grade?: string | null; name?: string | null } | null
  classes?: { grade?: string | null; name?: string | null } | null
}): SchoolLevel | null {
  const grade = student.last_class?.grade ?? student.classes?.grade
  const name = student.last_class?.name ?? student.classes?.name
  return classLevelOf(grade, name)
}
