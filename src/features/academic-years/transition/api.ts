import { supabase } from '../../../lib/supabase'
import type {
  CopyOptions,
  CopyPartResult,
  CopyPreview,
  CopyResult,
  YearReadiness,
} from './types'

type Row = Record<string, unknown> & { id: string }

const CLONE_OMIT = [
  'id',
  'academic_year_id',
  'created_at',
  'updated_at',
  'deleted_at',
  'entity_id',
]

function cloneRow(row: Record<string, unknown>, overrides: Record<string, unknown>) {
  const next: Record<string, unknown> = { ...row }
  for (const key of CLONE_OMIT) delete next[key]
  return { ...next, ...overrides }
}

function cloneForTarget(
  row: Record<string, unknown>,
  targetYearId: string,
  targetEntityId: string | null,
  overrides: Record<string, unknown> = {},
) {
  const next = cloneRow(row, { academic_year_id: targetYearId, ...overrides })
  if (targetEntityId) next.entity_id = targetEntityId
  return next
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Gagal menyalin data'
}

function normalizeName(name: unknown): string {
  return String(name ?? '').trim().toLowerCase()
}

function normalizeReadiness(data: unknown): YearReadiness {
  const row = (data ?? {}) as Record<string, unknown>
  return {
    classesCount: Number(row.classesCount) || 0,
    classSubjectsCount: Number(row.classSubjectsCount) || 0,
    classesWithoutSubjects: Number(row.classesWithoutSubjects) || 0,
    classesWithoutGrades: Number(row.classesWithoutGrades) || 0,
    finalReportClasses: Number(row.finalReportClasses) || 0,
    assignmentsCount: Number(row.assignmentsCount) || 0,
    slotsCount: Number(row.slotsCount) || 0,
    hasGradeConfig: Boolean(row.hasGradeConfig),
  }
}

export async function fetchYearReadiness(yearId: string): Promise<YearReadiness> {
  const rpc = await supabase.rpc('academic_year_readiness', { p_year_id: yearId })
  if (!rpc.error && rpc.data) return normalizeReadiness(rpc.data)

  const [
    classesRes,
    subjectsRes,
    assessmentsRes,
    reportsRes,
    assignmentsRes,
    slotsRes,
    gradeConfigRes,
  ] = await Promise.all([
    supabase.from('classes').select('id').eq('academic_year_id', yearId).is('deleted_at', null),
    supabase
      .from('class_subjects')
      .select('id, class_id')
      .eq('academic_year_id', yearId)
      .is('deleted_at', null),
    supabase
      .from('assessments')
      .select('class_subject_id')
      .eq('academic_year_id', yearId)
      .is('deleted_at', null),
    supabase
      .from('student_semester_reports')
      .select('class_id')
      .eq('academic_year_id', yearId)
      .eq('report_type', 'general')
      .not('finalized_at', 'is', null),
    supabase
      .from('position_assignments')
      .select('id', { count: 'exact', head: true })
      .eq('academic_year_id', yearId)
      .is('deleted_at', null),
    supabase
      .from('time_slots')
      .select('id', { count: 'exact', head: true })
      .eq('academic_year_id', yearId)
      .is('deleted_at', null),
    supabase
      .from('grade_configs')
      .select('id', { count: 'exact', head: true })
      .eq('academic_year_id', yearId)
      .is('deleted_at', null),
  ])

  for (const res of [
    classesRes,
    subjectsRes,
    assessmentsRes,
    reportsRes,
    assignmentsRes,
    slotsRes,
    gradeConfigRes,
  ]) {
    if (res.error) throw res.error
  }

  const classes = (classesRes.data ?? []) as { id: string }[]
  const subjects = (subjectsRes.data ?? []) as { id: string; class_id: string }[]
  const assessments = (assessmentsRes.data ?? []) as { class_subject_id: string | null }[]
  const reports = (reportsRes.data ?? []) as { class_id: string | null }[]

  const subjectIdsByClass = new Map<string, string[]>()
  for (const subject of subjects) {
    const list = subjectIdsByClass.get(subject.class_id) ?? []
    list.push(subject.id)
    subjectIdsByClass.set(subject.class_id, list)
  }
  const assessedSubjectIds = new Set(
    assessments.map((item) => item.class_subject_id).filter((id): id is string => Boolean(id)),
  )

  let classesWithoutSubjects = 0
  let classesWithoutGrades = 0
  for (const cls of classes) {
    const ids = subjectIdsByClass.get(cls.id) ?? []
    if (ids.length === 0) {
      classesWithoutSubjects += 1
      continue
    }
    if (ids.some((id) => !assessedSubjectIds.has(id))) classesWithoutGrades += 1
  }

  const finalReportClasses = new Set(
    reports.map((row) => row.class_id).filter((id): id is string => Boolean(id)),
  ).size

  return {
    classesCount: classes.length,
    classSubjectsCount: subjects.length,
    classesWithoutSubjects,
    classesWithoutGrades,
    finalReportClasses,
    assignmentsCount: assignmentsRes.count ?? 0,
    slotsCount: slotsRes.count ?? 0,
    hasGradeConfig: (gradeConfigRes.count ?? 0) > 0,
  }
}

async function assertTarget(sourceYearId: string, targetYearId: string) {
  if (sourceYearId === targetYearId) throw new Error('Periode tujuan harus berbeda dari sumber')
  const { data, error } = await supabase
    .from('academic_years')
    .select('id, name, start_date, is_locked, deleted_at, entity_id')
    .in('id', [sourceYearId, targetYearId])
  if (error) throw error
  const rows = (data ?? []) as {
    id: string
    name: string
    start_date: string | null
    is_locked: boolean | null
    deleted_at: string | null
    entity_id: string | null
  }[]
  const source = rows.find((row) => row.id === sourceYearId)
  const target = rows.find((row) => row.id === targetYearId)
  if (!source || !target || source.deleted_at || target.deleted_at) {
    throw new Error('Tahun ajaran sumber atau tujuan tidak ditemukan')
  }
  if (target.is_locked) throw new Error(`Tahun ajaran tujuan "${target.name}" terkunci`)
  return { source, target }
}

async function copySlots(
  sourceYearId: string,
  targetYearId: string,
  targetEntityId: string | null,
  dryRun = false,
): Promise<CopyPartResult> {
  const { data, error } = await supabase
    .from('time_slots')
    .select('*')
    .eq('academic_year_id', sourceYearId)
    .is('deleted_at', null)
    .order('sort_order')
  if (error) throw error
  const source = (data ?? []) as Row[]
  if (source.length === 0) return { copied: 0, skipped: 0, message: 'Tidak ada slot jam sumber.' }

  const { count, error: countError } = await supabase
    .from('time_slots')
    .select('id', { count: 'exact', head: true })
    .eq('academic_year_id', targetYearId)
    .is('deleted_at', null)
  if (countError) throw countError
  if ((count ?? 0) > 0) {
    return {
      copied: 0,
      skipped: source.length,
      message: `Slot jam tujuan sudah ada (${count}), dilewati.`,
    }
  }

  const rows = source.map((row) => cloneForTarget(row, targetYearId, targetEntityId))
  if (dryRun) return { copied: rows.length, skipped: 0 }
  const { error: insertError } = await supabase.from('time_slots').insert(rows)
  if (insertError) throw insertError
  return { copied: rows.length, skipped: 0 }
}

async function copyClasses(
  sourceYearId: string,
  targetYearId: string,
  targetEntityId: string | null,
  dryRun = false,
): Promise<{ part: CopyPartResult; classMap: Map<string, string> }> {
  const { data, error } = await supabase
    .from('classes')
    .select('*')
    .eq('academic_year_id', sourceYearId)
    .is('deleted_at', null)
    .order('name')
  if (error) throw error
  const source = (data ?? []) as Row[]
  const classMap = new Map<string, string>()
  if (source.length === 0) {
    return { part: { copied: 0, skipped: 0, message: 'Tidak ada rombel sumber.' }, classMap }
  }

  const { count, error: countError } = await supabase
    .from('classes')
    .select('id', { count: 'exact', head: true })
    .eq('academic_year_id', targetYearId)
    .is('deleted_at', null)
  if (countError) throw countError
  if ((count ?? 0) > 0) {
    return {
      part: {
        copied: 0,
        skipped: source.length,
        message: `Rombel tujuan sudah ada (${count}), dilewati.`,
      },
      classMap,
    }
  }

  let copied = 0
  let failure: string | undefined
  for (const row of source) {
    if (dryRun) {
      classMap.set(row.id, row.id)
      copied += 1
      continue
    }
    const { data: inserted, error: insertError } = await supabase
      .from('classes')
      .insert(cloneForTarget(row, targetYearId, targetEntityId))
      .select('id')
      .single()
    if (insertError) {
      failure = insertError.message
      continue
    }
    classMap.set(row.id, (inserted as { id: string }).id)
    copied += 1
  }
  return {
    part: {
      copied,
      skipped: source.length - copied,
      message: failure ? `Sebagian rombel gagal disalin: ${failure}` : undefined,
    },
    classMap,
  }
}

async function copyClassSubjects(
  sourceYearId: string,
  targetYearId: string,
  targetEntityId: string | null,
  classMapFromCopy: Map<string, string>,
  dryRun = false,
): Promise<CopyPartResult> {
  const { data, error } = await supabase
    .from('class_subjects')
    .select('*')
    .eq('academic_year_id', sourceYearId)
    .is('deleted_at', null)
  if (error) throw error
  const source = (data ?? []) as Row[]
  if (source.length === 0) {
    return { copied: 0, skipped: 0, message: 'Tidak ada mapel per kelas sumber.' }
  }

  const classMap = new Map(classMapFromCopy)
  if (classMap.size === 0) {
    const [sourceClassesRes, targetClassesRes] = await Promise.all([
      supabase
        .from('classes')
        .select('id, name')
        .eq('academic_year_id', sourceYearId)
        .is('deleted_at', null),
      supabase
        .from('classes')
        .select('id, name')
        .eq('academic_year_id', targetYearId)
        .is('deleted_at', null),
    ])
    if (sourceClassesRes.error) throw sourceClassesRes.error
    if (targetClassesRes.error) throw targetClassesRes.error
    const targetByName = new Map(
      ((targetClassesRes.data ?? []) as { id: string; name: string }[]).map((cls) => [
        normalizeName(cls.name),
        cls.id,
      ]),
    )
    for (const cls of (sourceClassesRes.data ?? []) as { id: string; name: string }[]) {
      const targetId = targetByName.get(normalizeName(cls.name))
      if (targetId) classMap.set(cls.id, targetId)
    }
  }

  const { data: existing, error: existingError } = await supabase
    .from('class_subjects')
    .select('class_id, subject_id')
    .eq('academic_year_id', targetYearId)
    .is('deleted_at', null)
  if (existingError) throw existingError
  const existingKeys = new Set(
    ((existing ?? []) as { class_id: string; subject_id: string }[]).map(
      (row) => `${row.class_id}|${row.subject_id}`,
    ),
  )

  const rows: Record<string, unknown>[] = []
  let skipped = 0
  for (const row of source) {
    const targetClassId = classMap.get(String(row.class_id ?? ''))
    if (!targetClassId) {
      skipped += 1
      continue
    }
    const key = `${targetClassId}|${String(row.subject_id ?? '')}`
    if (existingKeys.has(key)) {
      skipped += 1
      continue
    }
    existingKeys.add(key)
    rows.push(
      cloneForTarget(row, targetYearId, targetEntityId, { class_id: targetClassId }),
    )
  }

  if (rows.length === 0) {
    return {
      copied: 0,
      skipped,
      message: skipped > 0 ? 'Mapel tujuan sudah ada atau kelas tujuan belum tersedia.' : undefined,
    }
  }

  if (dryRun) return { copied: rows.length, skipped }

  let copied = 0
  let failure: string | undefined
  for (let index = 0; index < rows.length; index += 200) {
    const chunk = rows.slice(index, index + 200)
    const { error: insertError } = await supabase.from('class_subjects').insert(chunk)
    if (insertError) failure = insertError.message
    else copied += chunk.length
  }
  const failed = rows.length - copied
  return {
    copied,
    skipped: skipped + failed,
    message: failure,
  }
}

async function copyAssignments(
  sourceYearId: string,
  targetYearId: string,
  targetStartDate: string | null,
  targetEntityId: string | null,
  dryRun = false,
): Promise<CopyPartResult> {
  const { data, error } = await supabase
    .from('position_assignments')
    .select('*')
    .eq('academic_year_id', sourceYearId)
    .is('deleted_at', null)
  if (error) throw error
  const source = (data ?? []) as Row[]
  if (source.length === 0) {
    return { copied: 0, skipped: 0, message: 'Tidak ada penugasan jabatan sumber.' }
  }

  const { data: existing, error: existingError } = await supabase
    .from('position_assignments')
    .select('*')
    .eq('academic_year_id', targetYearId)
    .is('deleted_at', null)
  if (existingError) throw existingError
  const keyOf = (row: Record<string, unknown>) =>
    `${String(row.position_id ?? '')}|${String(row.employee_id ?? row.teacher_id ?? '')}|${row.is_primary ? 1 : 0}`
  const existingKeys = new Set(
    ((existing ?? []) as Record<string, unknown>[]).map((row) => keyOf(row)),
  )

  const rows: Record<string, unknown>[] = []
  let skipped = 0
  for (const row of source) {
    const key = keyOf(row)
    if (existingKeys.has(key)) {
      skipped += 1
      continue
    }
    existingKeys.add(key)
    rows.push(
      cloneForTarget(row, targetYearId, targetEntityId, {
        started_at: targetStartDate ?? row.started_at,
        ended_at: null,
      }),
    )
  }

  if (rows.length === 0) {
    return { copied: 0, skipped, message: 'Penugasan tujuan sudah ada, dilewati.' }
  }
  if (dryRun) return { copied: rows.length, skipped }
  const { error: insertError } = await supabase.from('position_assignments').insert(rows)
  if (insertError) throw insertError
  return { copied: rows.length, skipped }
}

async function copyGradeConfig(
  sourceYearId: string,
  targetYearId: string,
  targetEntityId: string | null,
  dryRun = false,
): Promise<CopyPartResult> {
  const { data: source, error } = await supabase
    .from('grade_configs')
    .select('*')
    .eq('academic_year_id', sourceYearId)
    .is('deleted_at', null)
    .limit(1)
    .maybeSingle()
  if (error) throw error
  if (!source) return { copied: 0, skipped: 0, message: 'Belum ada bobot nilai sumber.' }

  const { count, error: countError } = await supabase
    .from('grade_configs')
    .select('id', { count: 'exact', head: true })
    .eq('academic_year_id', targetYearId)
    .is('deleted_at', null)
  if (countError) throw countError
  if ((count ?? 0) > 0) {
    return { copied: 0, skipped: 1, message: 'Bobot nilai tujuan sudah ada, dilewati.' }
  }
  if (dryRun) return { copied: 1, skipped: 0 }

  const { error: insertError } = await supabase
    .from('grade_configs')
    .upsert(
      cloneForTarget(source as Record<string, unknown>, targetYearId, targetEntityId, {
        deleted_at: null,
      }),
      { onConflict: 'academic_year_id' },
    )
  if (insertError) throw insertError
  return { copied: 1, skipped: 0 }
}

async function runCopy(
  args: { sourceYearId: string; targetYearId: string; options: CopyOptions },
  dryRun: boolean,
): Promise<CopyResult> {
  const { sourceYearId, targetYearId, options } = args
  const { target } = await assertTarget(sourceYearId, targetYearId)
  const result: CopyResult = {}

  if (options.slots) {
    try {
      result.slots = await copySlots(sourceYearId, targetYearId, target.entity_id, dryRun)
    } catch (error) {
      result.slots = { copied: 0, skipped: 0, message: errorMessage(error) }
    }
  }

  let classMap = new Map<string, string>()
  if (options.classes) {
    try {
      const copied = await copyClasses(sourceYearId, targetYearId, target.entity_id, dryRun)
      result.classes = copied.part
      classMap = copied.classMap
    } catch (error) {
      result.classes = { copied: 0, skipped: 0, message: errorMessage(error) }
    }
  }

  if (options.classSubjects) {
    try {
      result.classSubjects = await copyClassSubjects(
        sourceYearId,
        targetYearId,
        target.entity_id,
        classMap,
        dryRun,
      )
    } catch (error) {
      result.classSubjects = { copied: 0, skipped: 0, message: errorMessage(error) }
    }
  }

  if (options.assignments) {
    try {
      result.assignments = await copyAssignments(
        sourceYearId,
        targetYearId,
        target.start_date,
        target.entity_id,
        dryRun,
      )
    } catch (error) {
      result.assignments = { copied: 0, skipped: 0, message: errorMessage(error) }
    }
  }

  if (options.gradeConfig) {
    try {
      result.gradeConfig = await copyGradeConfig(
        sourceYearId,
        targetYearId,
        target.entity_id,
        dryRun,
      )
    } catch (error) {
      result.gradeConfig = { copied: 0, skipped: 0, message: errorMessage(error) }
    }
  }

  return result
}

export async function copyYearConfiguration(args: {
  sourceYearId: string
  targetYearId: string
  options: CopyOptions
}): Promise<CopyResult> {
  return runCopy(args, false)
}

export async function previewYearConfiguration(args: {
  sourceYearId: string
  targetYearId: string
  options: CopyOptions
}): Promise<CopyPreview> {
  const result = await runCopy(args, true)
  const preview: CopyPreview = {}
  for (const [key, part] of Object.entries(result) as [keyof CopyPreview, CopyResult[keyof CopyResult]][]) {
    if (!part) continue
    preview[key] = { toCopy: part.copied, skipped: part.skipped, message: part.message }
  }
  return preview
}
