import { FunctionsHttpError } from '@supabase/supabase-js'
import { supabase } from '../../lib/supabase'

export interface WaSettingsStatus {
  configured: boolean
  sender_name: string | null
  auto_violation_wa: boolean
  auto_bk_wa: boolean
  auto_savings_wa: boolean
  auto_spp_wa: boolean
  auto_cbt_wa: boolean
  auto_absen_mapel_wa: boolean
  auto_rohani_wa: boolean
  updated_at: string | null
}

export async function fetchWaSettingsStatus(): Promise<WaSettingsStatus> {
  const { data, error } = await supabase.rpc('wa_settings_status')
  if (error) throw error
  const res = data as unknown as WaSettingsStatus | { error: string } | null
  if (res && 'error' in res) throw new Error(res.error)
  return (
    res ?? {
      configured: false,
      sender_name: null,
      auto_violation_wa: false,
      auto_bk_wa: false,
      auto_savings_wa: false,
      auto_spp_wa: false,
      auto_cbt_wa: false,
      auto_absen_mapel_wa: false,
      auto_rohani_wa: false,
      updated_at: null,
    }
  )
}

export async function updateWaSettings(
  token: string,
  senderName: string,
  autoViolation?: boolean,
  autoBk?: boolean,
  autoSavings?: boolean,
  autoSpp?: boolean,
  autoCbt?: boolean,
  autoAbsenMapel?: boolean,
  autoRohani?: boolean,
): Promise<void> {
  const { data, error } = await supabase.rpc('update_wa_settings', {
    p_token: token,
    p_sender_name: senderName,
    p_auto_violation: autoViolation ?? null,
    p_auto_bk: autoBk ?? null,
    p_auto_savings: autoSavings ?? null,
    p_auto_spp: autoSpp ?? null,
    p_auto_cbt: autoCbt ?? null,
    p_auto_absen_mapel: autoAbsenMapel ?? null,
    p_auto_rohani: autoRohani ?? null,
  })
  if (error) throw error
  const res = data as unknown as { ok?: boolean; error?: string } | null
  if (res?.error) throw new Error(res.error)
}

export interface WaRecipient {
  target: string
  message: string
}

export interface WaBroadcastResult {
  ok: boolean
  reason?: string
  detail?: string
  sent?: number
}

export async function sendWaBroadcast(recipients: WaRecipient[]): Promise<WaBroadcastResult> {
  const { data, error } = await supabase.functions.invoke('wa-broadcast', {
    body: { recipients },
  })
  if (error) {
    if (error instanceof FunctionsHttpError && error.context instanceof Response) {
      try {
        const body = (await error.context.json()) as WaBroadcastResult
        if (body.reason) return body
      } catch {
        /* jatuh ke pesan generik */
      }
    }
    return { ok: false, reason: 'Gagal menghubungi server. Periksa koneksi dan login ulang' }
  }
  return (data ?? { ok: false, reason: 'Response kosong dari server' }) as WaBroadcastResult
}
