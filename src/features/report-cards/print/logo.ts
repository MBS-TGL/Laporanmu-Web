import type { V1ReportType } from './predicates'

export type LogoMode = 'local' | 'url' | 'hidden'
export type LogoSlot = 'unit' | 'pondok'

export interface LogoConfig {
  mode: LogoMode
  value?: string
}

export interface LogoConfigPair {
  unit: LogoConfig
  pondok: LogoConfig
}

export type LogoConfigOverride = Partial<Record<LogoSlot, Partial<LogoConfig>>>

export interface LogoPreset {
  src: string
  label: string
}

export const LOGO_PRESETS: LogoPreset[] = [
  { src: '/logos/logo-mbs.png', label: 'Logo MBS Tanggul' },
  { src: '/logos/logo-sma.jpg', label: 'Logo unit SMA' },
  { src: '/logos/logo-smp.png', label: 'Logo unit SMP' },
]

const DEFAULT_UNIT: LogoConfig = { mode: 'local' }
const DEFAULT_PONDOK: LogoConfig = { mode: 'local', value: '/logos/logo-mbs.png' }

export function defaultLogoConfig(
  reportType?: V1ReportType,
  fallbackPondokUrl?: string,
): LogoConfigPair {
  return {
    unit: { ...DEFAULT_UNIT },
    pondok: reportType === 'umum'
      ? { mode: 'hidden' }
      : fallbackPondokUrl
        ? { mode: 'url', value: fallbackPondokUrl }
        : { ...DEFAULT_PONDOK },
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function readSlot(raw: unknown, base: LogoConfig): LogoConfig {
  if (!isRecord(raw)) return { ...base }
  const mode = raw.mode
  return {
    mode: mode === 'local' || mode === 'url' || mode === 'hidden' ? mode : base.mode,
    value: typeof raw.value === 'string' && raw.value ? raw.value : base.value,
  }
}

/** Gabung default <- global <- override tipe untuk kedua slot logo. */
export function resolveLogoConfig(
  reportTemplate: unknown,
  reportType?: V1ReportType,
  fallbackPondokUrl?: string,
): LogoConfigPair {
  const base = defaultLogoConfig(reportType, fallbackPondokUrl)
  if (!isRecord(reportTemplate)) return base
  const global = readSlotPair(reportTemplate.logo, base)
  if (!reportType) return global
  const byType = isRecord(reportTemplate.labelByType) ? reportTemplate.labelByType : {}
  const typeRaw = byType[reportType]
  if (!isRecord(typeRaw)) return global
  return readSlotPair(typeRaw.logo, global)
}

function readSlotPair(raw: unknown, base: LogoConfigPair): LogoConfigPair {
  if (!isRecord(raw)) return base
  return {
    unit: readSlot(raw.unit, base.unit),
    pondok: readSlot(raw.pondok, base.pondok),
  }
}

/** Sumber gambar akhir untuk satu slot; null berarti logo disembunyikan. */
export function resolveLogoSource(
  slot: LogoSlot,
  config: LogoConfig,
  className = '',
): string | null {
  if (config.mode === 'hidden') return null
  if (config.mode === 'url') return config.value || null
  if (config.value) return config.value
  if (slot === 'unit') {
    return /sma|^(10|11|12|xii|xi|x)\b/i.test(className)
      ? '/logos/logo-sma.jpg'
      : '/logos/logo-smp.png'
  }
  return '/logos/logo-mbs.png'
}
