export interface YearReadiness {
  classesCount: number
  classSubjectsCount: number
  classesWithoutSubjects: number
  classesWithoutGrades: number
  finalReportClasses: number
  assignmentsCount: number
  slotsCount: number
  hasGradeConfig: boolean
}

export type CopyKey = 'slots' | 'classes' | 'classSubjects' | 'assignments' | 'gradeConfig'

export interface CopyOptions {
  slots: boolean
  classes: boolean
  classSubjects: boolean
  assignments: boolean
  gradeConfig: boolean
}

export interface CopyPartResult {
  copied: number
  skipped: number
  message?: string
}

export type CopyResult = Partial<Record<CopyKey, CopyPartResult>>

export interface CopyPreviewPart {
  toCopy: number
  skipped: number
  message?: string
}

export type CopyPreview = Partial<Record<CopyKey, CopyPreviewPart>>
