import type { PrintSettings } from './adapters'
import type { IdentityOverride } from './labelMeta'
import type { LogoConfigOverride } from './logo'
import { getReportLabels, mergeLabelLayers, normalizeLabelText, type ReportLabels } from './labels'
import type { V1ReportType } from './predicates'

export interface LabelOverride {
  labels?: Partial<ReportLabels> | null
  identity?: IdentityOverride | null
  logo?: LogoConfigOverride | null
}

type LabelSource = {
  report_labels?: Partial<ReportLabels> | null
  report_template?: unknown
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** Baca override label untuk satu tipe dari report_template.labelByType. */
export function readLabelOverride(
  reportTemplate: unknown,
  reportType?: V1ReportType,
): LabelOverride {
  if (!reportType || !isRecord(reportTemplate)) return {}
  const byType = reportTemplate.labelByType
  if (!isRecord(byType)) return {}
  const raw = byType[reportType]
  if (!isRecord(raw)) return {}
  return {
    labels: isRecord(raw.labels) ? (raw.labels as Partial<ReportLabels>) : null,
    identity: isRecord(raw.identity) ? (raw.identity as IdentityOverride) : null,
  }
}

/**
 * Label akhir untuk satu tipe: default <- global <- override tipe.
 * Khusus tipe tanpa override, hasil identik dengan getReportLabels(global).
 */
export function resolvePrintLabels(source: LabelSource, reportType?: V1ReportType): ReportLabels {
  const override = readLabelOverride(source.report_template, reportType)
  if (!override.labels) return getReportLabels(source)
  return mergeLabelLayers([source.report_labels, override.labels])
}

/** Identitas/warna akhir untuk satu tipe, dipakai PrintCard saat merender kop. */
export function resolvePrintSettings(
  settings: PrintSettings,
  reportType?: V1ReportType,
): PrintSettings {
  const override = readLabelOverride(settings.report_template, reportType)
  const identity = override.identity
  if (!identity) return settings
  const next = { ...settings }
  for (const [key, value] of Object.entries(identity)) {
    if (typeof value === 'string') (next as Record<string, unknown>)[key] = normalizeLabelText(value)
  }
  return next
}
