import type { LabelDraft } from './LabelEditor'
import type { ReportLabels } from '../print/labels'
import type { IdentityField } from '../print/labelMeta'
import type { LogoConfig, LogoSlot } from '../print/logo'
import { REPORT_BLOCK_META, type BlockConfig, type ReportBlockId } from '../print/template'
import type { V1ReportType } from '../print/predicates'

export type LabelScope = 'global' | V1ReportType
export type EditorLang = 'id' | 'ar'

type LabelKey = Exclude<keyof ReportLabels, 'criteria_labels'>
const IDENTITY_PREFIX = 'identity:'

function scopeLabels(draft: LabelDraft, scope: LabelScope): Partial<ReportLabels> {
  if (scope === 'global') return draft.globalLabels
  return draft.byType[scope]?.labels ?? {}
}

function writeScopeLabels(
  draft: LabelDraft,
  scope: LabelScope,
  labels: Partial<ReportLabels>,
): LabelDraft {
  if (scope === 'global') return { ...draft, globalLabels: labels }
  const current = draft.byType[scope as V1ReportType] ?? {}
  return {
    ...draft,
    byType: {
      ...draft.byType,
      [scope]: { ...current, labels },
    },
  }
}

/** Tulis satu nilai label ke draft, mengikuti scope global atau override tipe. */
export function setDraftLabel(
  draft: LabelDraft,
  scope: LabelScope,
  key: string,
  lang: EditorLang,
  value: string,
): LabelDraft {
  if (key === 'report_number_prefix') {
    return writeScopeLabels(draft, scope, {
      ...scopeLabels(draft, scope),
      report_number_prefix: value,
    })
  }
  const base = scopeLabels(draft, scope)[key as LabelKey]
  const next = typeof base === 'string'
    ? value
    : { ...((base as { id?: string; ar?: string }) ?? {}), [lang]: value }
  return writeScopeLabels(draft, scope, {
    ...scopeLabels(draft, scope),
    [key]: next,
  } as Partial<ReportLabels>)
}

/** Ambil teks label dari draft untuk ditampilkan di overlay input. */
export function getDraftLabel(
  draft: LabelDraft,
  scope: LabelScope,
  key: string,
): string {
  if (key.startsWith(IDENTITY_PREFIX)) {
    const field = key.slice(IDENTITY_PREFIX.length) as IdentityField
    if (scope === 'global') return draft.globalIdentity[field] ?? ''
    return draft.byType[scope]?.identity?.[field] ?? ''
  }
  const value = scopeLabels(draft, scope)[key as LabelKey]
  if (typeof value === 'string') return value
  return value?.id ?? ''
}

/** Tulis nilai dari kanvas: label biasa atau identitas sekolah (awalan `identity:`). */
export function setDraftValue(
  draft: LabelDraft,
  scope: LabelScope,
  key: string,
  value: string,
): LabelDraft {
  if (key.startsWith(IDENTITY_PREFIX)) {
    const field = key.slice(IDENTITY_PREFIX.length) as IdentityField
    if (scope === 'global') {
      return { ...draft, globalIdentity: { ...draft.globalIdentity, [field]: value } }
    }
    const current = draft.byType[scope as V1ReportType] ?? {}
    return {
      ...draft,
      byType: {
        ...draft.byType,
        [scope]: { ...current, identity: { ...(current.identity ?? {}), [field]: value } },
      },
    }
  }
  return setDraftLabel(draft, scope, key, 'id', value)
}

export function setDraftLogo(
  draft: LabelDraft,
  scope: LabelScope,
  slot: LogoSlot,
  config: LogoConfig,
): LabelDraft {
  if (scope === 'global') {
    return { ...draft, logo: { ...draft.logo, [slot]: config } }
  }
  const current = draft.byType[scope as V1ReportType] ?? {}
  return {
    ...draft,
    byType: {
      ...draft.byType,
      [scope]: { ...current, logo: { ...(current.logo ?? {}), [slot]: config } },
    },
  }
}

export function getDraftLogo(
  draft: LabelDraft,
  scope: LabelScope,
  slot: LogoSlot,
): Partial<LogoConfig> | undefined {
  if (scope === 'global') return draft.logo[slot]
  return draft.byType[scope as V1ReportType]?.logo?.[slot]
}

function zoneOf(id: ReportBlockId): string {
  return REPORT_BLOCK_META.find((meta) => meta.id === id)?.zone ?? 'body'
}

/**
 * Geser blok satu posisi naik/turun di dalam zona yang sama.
 * Blok badan tidak boleh masuk footer, dan sebaliknya.
 */
export function moveBlock(
  blocks: BlockConfig[],
  id: ReportBlockId,
  direction: -1 | 1,
): BlockConfig[] {
  const index = blocks.findIndex((block) => block.id === id)
  if (index < 0) return blocks
  const zone = zoneOf(id)
  let target = index + direction
  while (target >= 0 && target < blocks.length && zoneOf(blocks[target].id) !== zone) {
    target += direction
  }
  if (target < 0 || target >= blocks.length) return blocks
  const next = [...blocks]
  ;[next[index], next[target]] = [next[target], next[index]]
  return next
}
