import { supabase } from '../../lib/supabase'
import { softDelete } from '../../shared/api/crud'
import type { SchoolLevel } from '../../shared/utils/schoolLevel'
import type {
  AlumniProfile,
  AlumniProfileFormValues,
  TracerCampaign,
  TracerQuestion,
  TracerStartResult,
  TracerSummaryRow,
} from './tracerTypes'

// ─── Profil alumni ──────────────────────────────────────────────────────────

const PROFILE_SELECT = `
  *,
  students!alumni_profiles_student_id_fkey(id, name, registration_code, nisn)
`

export async function fetchAlumniProfiles(): Promise<AlumniProfile[]> {
  const { data, error } = await supabase
    .from('alumni_profiles')
    .select(PROFILE_SELECT)
    .is('deleted_at', null)
  if (error) throw error
  return (data ?? []) as unknown as AlumniProfile[]
}

export async function upsertAlumniProfile(
  studentId: string,
  values: AlumniProfileFormValues,
): Promise<AlumniProfile> {
  const { data, error } = await supabase
    .from('alumni_profiles')
    .upsert(
      {
        student_id: studentId,
        // Diisi eksplisit dari santri: `alumni_profiles.graduation_year`
        // adalah salinan yang dipakai rekap, dan tanpa ini nilainya null
        // padahal santri sudah punya tahun lulus.
        graduation_year: values.graduation_year ?? null,
        current_status: values.current_status,
        institution: values.institution?.trim() || null,
        program: values.program?.trim() || null,
        city: values.city?.trim() || null,
        phone: values.phone?.trim() || null,
        email: values.email?.trim() || null,
        note: values.note?.trim() || null,
      },
      { onConflict: 'student_id' },
    )
    .select(PROFILE_SELECT)
    .single()
  if (error) throw error
  return data as unknown as AlumniProfile
}

// ─── Kampanye tracer ────────────────────────────────────────────────────────

const CAMPAIGN_COLUMNS =
  'id, title, graduation_year, level, questions, token_prefix, token_expires_at, is_published, published_at, deleted_at, created_at'
const CAMPAIGN_COLUMNS_LEGACY =
  'id, title, graduation_year, questions, token_prefix, token_expires_at, is_published, published_at, deleted_at, created_at'

function isMissingLevel(error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error) return false
  return error.code === '42703' || /column .*level.* does not exist/i.test(error.message ?? '')
}

export async function fetchTracerCampaigns(): Promise<TracerCampaign[]> {
  const run = (select: string) =>
    supabase
      .from('tracer_campaigns')
      .select(select)
      .is('deleted_at', null)
      .order('graduation_year', { ascending: false })

  let result = await run(CAMPAIGN_COLUMNS)
  if (result.error && isMissingLevel(result.error)) result = await run(CAMPAIGN_COLUMNS_LEGACY)
  if (result.error) throw result.error
  return ((result.data ?? []) as unknown as Record<string, unknown>[]).map((row) => ({
    ...(row as unknown as TracerCampaign),
    level: (row.level as SchoolLevel | null | undefined) ?? null,
  }))
}

/** SHA-256 hex, cermin dari `_tracer_check_token` di DB. */
async function sha256Hex(value: string): Promise<string> {
  const bytes = new TextEncoder().encode(value)
  const hash = await crypto.subtle.digest('SHA-256', bytes)
  return Array.from(new Uint8Array(hash))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

const TOKEN_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

/** Token acak + hash + prefix. Token mentah hanya dikembalikan sekali. */
export async function generateTracerToken(): Promise<{
  raw: string
  hash: string
  prefix: string
  display: string
}> {
  const bytes = new Uint8Array(16)
  crypto.getRandomValues(bytes)
  const raw = Array.from(bytes)
    .map((b) => TOKEN_ALPHABET[b % TOKEN_ALPHABET.length])
    .join('')
  const hash = await sha256Hex(raw)
  const display = raw.replace(/(.{4})/g, '$1-').replace(/-$/, '')
  return { raw, hash, prefix: raw.slice(0, 8), display }
}

export interface CampaignPayload {
  title: string
  graduation_year: number
  level: SchoolLevel
  questions: TracerQuestion[]
  expires_at: string
}

export async function createTracerCampaign(
  payload: CampaignPayload,
  token: { hash: string; prefix: string },
): Promise<TracerCampaign> {
  const { data, error } = await supabase
    .from('tracer_campaigns')
    .insert({
      title: payload.title.trim(),
      graduation_year: payload.graduation_year,
      level: payload.level,
      questions: payload.questions,
      token_hash: token.hash,
      token_prefix: token.prefix,
      token_expires_at: payload.expires_at,
      is_published: true,
      published_at: new Date().toISOString(),
    })
    .select(CAMPAIGN_COLUMNS)
    .single()
  if (error) throw error
  return data as unknown as TracerCampaign
}

export async function deleteTracerCampaign(id: string): Promise<void> {
  return softDelete('tracer_campaigns', id)
}

export async function fetchTracerSummary(): Promise<TracerSummaryRow[]> {
  const { data, error } = await supabase.rpc('tracer_summary')
  if (error) throw error
  return (data ?? []) as TracerSummaryRow[]
}

// ─── Sisi publik ────────────────────────────────────────────────────────────

export async function rpcTracerStart(token: string, code: string): Promise<TracerStartResult> {
  const { data, error } = await supabase.rpc('tracer_start', {
    p_token: token,
    p_student_code: code,
  })
  if (error) throw error
  return data as TracerStartResult
}

export async function rpcTracerSubmit(
  token: string,
  code: string,
  answers: Record<string, unknown>,
): Promise<void> {
  const { error } = await supabase.rpc('tracer_submit', {
    p_token: token,
    p_student_code: code,
    p_answers: answers,
  })
  if (error) throw error
}

/** Pesan ramah untuk kegagalan tracer. */
export function tracerErrorMessage(err: unknown): string {
  const error = err as { code?: string; message?: string } | null
  const message = error?.message ?? ''
  if (isMissingLevel(error)) {
    return 'Skema jenjang tracer belum tersedia. Jalankan migrasi 0170_tracer_level.sql.'
  }
  if (message.includes('duplicate key') || error?.code === '23505') {
    return 'Angkatan dan jenjang ini sudah punya kampanye tracer yang aktif.'
  }
  return message || 'Gagal menyimpan data tracer'
}
