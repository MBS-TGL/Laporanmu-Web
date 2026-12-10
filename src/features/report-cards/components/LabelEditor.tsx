import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Button, Card, Empty, Input, Popover, Segmented, Space, Tag, Tooltip, Typography, theme } from 'antd'
import { CloseCircleOutlined, InfoCircleOutlined, PictureOutlined, ReloadOutlined, SearchOutlined, UploadOutlined } from '@ant-design/icons'
import {
  IDENTITY_FIELDS,
  IDENTITY_LABELS,
  LABEL_FIELDS,
  LABEL_GROUPS,
  fieldAppliesTo,
  type IdentityField,
  type LabelFieldKey,
} from '../print/labelMeta'
import { MONTHLY_ASPECTS } from '../constants'
import type { ReportLabels } from '../print/labels'
import type { IdentityOverride } from '../print/labelMeta'
import type { LabelOverride } from '../print/resolveLabels'
import type { LogoConfigOverride, LogoConfigPair, LogoSlot } from '../print/logo'
import type { V1ReportType } from '../print/predicates'
import type { ReportCardType } from '../types'
import { getPrintCriteria } from '../print/criteria'
import { LogoModal } from './LogoModal'

const { Text } = Typography

export interface LabelDraft {
  globalLabels: Partial<ReportLabels>
  globalIdentity: Partial<Record<IdentityField, string>>
  byType: Partial<Record<V1ReportType, LabelOverride>>
  logo: LogoConfigOverride
}

interface LabelEditorProps {
  draft: LabelDraft
  onChange: (next: LabelDraft) => void
  type: V1ReportType | 'global'
  baseLabels: ReportLabels
  baseIdentity: Record<IdentityField, string>
  canEditIdentity: boolean
  logoConfig: LogoConfigPair
  onLogoClick: (slot: LogoSlot) => void
  /** Isi nama & jabatan penanda tangan dari struktur organisasi tahun aktif. */
  onApplySigners: () => void
  signersLoading: boolean
  /** Nama tahun ajaran sumber, untuk keterangan tombol. */
  signerYearName?: string
}

const TYPE_TO_CARD: Record<V1ReportType, ReportCardType> = {
  bulanan: 'monthly',
  pondok_lisan: 'pondok_oral',
  pondok_mapel: 'pondok_subject',
  umum: 'general',
}

interface PairValue {
  id: string
  ar: string
  fallback: { id: string; ar: string }
}

const LABEL_COL = 'minmax(120px, 180px)'
const ACTION_W = 24
// Jarak toolbar sticky dari atas area scroll. Naikkan kalau ketutup header aplikasi.
const STICKY_TOP = 0

/** Lebar elemen (bukan viewport), karena editor ini hanya setengah halaman. */
function useElementWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [width, setWidth] = useState(0)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width))
    observer.observe(el)
    return () => observer.disconnect()
  }, [])
  return [ref, width] as const
}

interface FieldRowProps {
  label: string
  tags?: ReactNode
  overridden: boolean
  onClear: () => void
  clearLabel: string
  /** Jumlah input: 1 (teks tunggal / satu bahasa) atau 2 (ID + AR). */
  inputs: 1 | 2
  /** Editor sempit: label di atas input. */
  narrow: boolean
  /** Sangat sempit: input ID dan AR ditumpuk. */
  stack: boolean
  children: ReactNode
}

// Nama pendek untuk chip lompat-section. Label lain dipakai apa adanya.
const CHIP_SHORT: Record<string, string> = {
  'Identitas Sekolah': 'Identitas',
  'Judul Rapor': 'Judul',
  'Tabel Nilai': 'Nilai',
  'Data Pendukung': 'Pendukung',
  'Tanda Tangan': 'TTD',
  'Footer & Verifikasi': 'Footer',
  'Teks Tabel & Info': 'Teks',
  'Nama Kriteria': 'Kriteria',
}

/**
 * Satu aksi, satu alasan: nama penanda tangan rapor berasal dari struktur
 * organisasi, bukan diketik ulang tiap tahun. Mengetik manual adalah sumber
 * utama nama pejabat yang basi di kertas rapor.
 */
function SignerFillRow({
  onApply,
  loading,
  yearName,
}: {
  onApply: () => void
  loading: boolean
  yearName?: string
}) {
  const { token } = theme.useToken()
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 10,
        flexWrap: 'wrap',
        padding: '8px 10px',
        marginBottom: 10,
        border: `1px dashed ${token.colorBorder}`,
        borderRadius: 8,
      }}
    >
      <Text type="secondary" style={{ fontSize: 12, flex: '1 1 200px', minWidth: 0 }}>
        Nama dan jabatan penanda tangan bisa diambil dari Struktur Organisasi
        {yearName ? ` TA ${yearName}` : ''}, agar tidak perlu diketik ulang.
      </Text>
      <Button size="small" icon={<ReloadOutlined />} loading={loading} onClick={onApply}>
        Ambil dari struktur
      </Button>
    </div>
  )
}

function FieldRow({ label, tags, overridden, onClear, clearLabel, inputs, narrow, stack, children }: FieldRowProps) {
  const { token } = theme.useToken()
  const border = `1px solid ${token.colorBorderSecondary}`
  // Tombol kembalikan hanya muncul kalau field diubah, dan ditaruh di sebelah label
  // supaya tidak ada kolom kosong di sisi kanan input.
  const clearButton = overridden ? (
    <Tooltip title="Kembalikan ke bawaan">
      <Button
        size="small"
        type="text"
        icon={<CloseCircleOutlined />}
        onClick={onClear}
        aria-label={clearLabel}
        style={{ width: ACTION_W, height: ACTION_W, flexShrink: 0 }}
      />
    </Tooltip>
  ) : null

  if (narrow) {
    return (
      <div style={{ padding: '6px 0', borderBottom: border }}>
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          gap: 8, minHeight: ACTION_W, marginBottom: 2,
        }}>
          <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 4, minWidth: 0 }}>
            <Text style={{ fontSize: 12 }}>{label}</Text>
            {tags}
          </div>
          {clearButton}
        </div>
        <div style={{
          display: 'grid',
          gridTemplateColumns: stack || inputs === 1 ? '1fr' : '1fr 1fr',
          gap: 6,
        }}>
          {children}
        </div>
      </div>
    )
  }

  return (
    <div style={{
      display: 'grid',
      gridTemplateColumns: `${LABEL_COL} ${inputs === 2 ? '1fr 1fr' : '1fr'}`,
      gap: 8,
      alignItems: 'center',
      padding: '4px 0',
      borderBottom: border,
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 4, minWidth: 0, minHeight: ACTION_W }}>
        <Text ellipsis={{ tooltip: label }} style={{ fontSize: 12, minWidth: 0 }}>{label}</Text>
        {tags}
        <span style={{ flex: 1 }} />
        {clearButton}
      </div>
      {children}
    </div>
  )
}

export function LabelEditor({
  draft,
  onChange,
  type,
  baseLabels,
  baseIdentity,
  canEditIdentity,
  logoConfig,
  onLogoClick,
  onApplySigners,
  signersLoading,
  signerYearName,
}: LabelEditorProps) {
  const [search, setSearch] = useState('')
  const [langMode, setLangMode] = useState<'both' | 'id' | 'ar'>('both')
  /**
   * Field identitas yang sedang diunggah logonya. Hanya `agency_logo_url` yang
   * punya tombol unggah; nilai lain tetap diketik.
   */
  const [uploadIdentityKey, setUploadIdentityKey] = useState<IdentityField | null>(null)
  const { token } = theme.useToken()
  const [rootRef, width] = useElementWidth<HTMLDivElement>()
  const narrow = width > 0 && width < 520
  const stack = width > 0 && width < 440
  const isGlobal = type === 'global'
  const typeOverride = isGlobal ? null : (draft.byType[type] ?? {})
  const scopeLabels = isGlobal ? draft.globalLabels : (typeOverride?.labels ?? {})
  const scopeIdentity = isGlobal ? draft.globalIdentity : (typeOverride?.identity ?? {})

  const cardType = isGlobal ? 'monthly' : TYPE_TO_CARD[type]
  const criteria = useMemo(() => getPrintCriteria(cardType, null, null), [cardType])
  const criterionKeys = useMemo(() => {
    const keys = criteria.map((criterion) => criterion.key)
    if (cardType !== 'monthly') return keys
    const dual = MONTHLY_ASPECTS.flatMap((aspect) => [aspect.screenKey, aspect.printKey])
    return [...new Set([...keys, ...dual])]
  }, [criteria, cardType])

  const updateLabels = (next: Partial<ReportLabels>) => {
    if (isGlobal) {
      onChange({ ...draft, globalLabels: { ...draft.globalLabels, ...next } })
      return
    }
    const current = draft.byType[type] ?? {}
    onChange({
      ...draft,
      byType: { ...draft.byType, [type]: { ...current, labels: { ...(current.labels ?? {}), ...next } } },
    })
  }

  const updateIdentity = (patch: IdentityOverride) => {
    const current = isGlobal ? draft.globalIdentity : (draft.byType[type]?.identity ?? {})
    const next = { ...current } as Record<string, unknown>
    for (const [key, value] of Object.entries(patch)) {
      if (typeof value !== 'string') continue
      if (value === '') delete next[key]
      else next[key] = value
    }
    if (isGlobal) {
      onChange({ ...draft, globalIdentity: next as IdentityOverride })
      return
    }
    const typeCurrent = draft.byType[type] ?? {}
    onChange({
      ...draft,
      byType: { ...draft.byType, [type]: { ...typeCurrent, identity: next as IdentityOverride } },
    })
  }

  const deleteScopeKey = (key: string) => {
    const next = { ...scopeLabels } as Record<string, unknown>
    delete next[key]
    if (isGlobal) {
      onChange({ ...draft, globalLabels: next as Partial<ReportLabels> })
      return
    }
    const current = draft.byType[type] ?? {}
    onChange({ ...draft, byType: { ...draft.byType, [type]: { ...current, labels: next as Partial<ReportLabels> } } })
  }

  const setPairField = (key: LabelFieldKey, lang: 'id' | 'ar', value: string) => {
    const base = scopeLabels[key]
    if (!value) {
      if (base && typeof base === 'object' && !('length' in base)) {
        const next = { ...(base as { id?: string; ar?: string }) }
        delete next[lang]
        if (!next.id && !next.ar) {
          deleteScopeKey(key)
          return
        }
        updateLabels({ [key]: next } as Partial<ReportLabels>)
        return
      }
      deleteScopeKey(key)
      return
    }
    const next = typeof base === 'string'
      ? value
      : { ...((base as { id?: string; ar?: string }) ?? {}), [lang]: value }
    updateLabels({ [key]: next } as Partial<ReportLabels>)
  }

  const setStringField = (key: LabelFieldKey, value: string) => {
    if (!value) {
      deleteScopeKey(key)
      return
    }
    updateLabels({ [key]: value } as Partial<ReportLabels>)
  }

  const clearField = (key: LabelFieldKey) => {
    const next = { ...scopeLabels }
    delete (next as Record<string, unknown>)[key]
    if (isGlobal) {
      onChange({ ...draft, globalLabels: next })
      return
    }
    const current = draft.byType[type] ?? {}
    onChange({ ...draft, byType: { ...draft.byType, [type]: { ...current, labels: next } } })
  }

  const setCriterion = (key: string, lang: 'id' | 'ar', value: string) => {
    const current = scopeLabels.criteria_labels?.[key] ?? {}
    const criteriaNext = {
      ...(scopeLabels.criteria_labels ?? {}),
      [key]: { ...current, [lang]: value },
    }
    if (!value) delete criteriaNext[key]
    if (cardType === 'monthly') {
      const aspect = MONTHLY_ASPECTS.find((item) => item.printKey === key || item.screenKey === key)
      if (aspect && value) {
        criteriaNext[aspect.screenKey] = { ...(criteriaNext[aspect.screenKey] ?? {}), [lang]: value }
        criteriaNext[aspect.printKey] = { ...(criteriaNext[aspect.printKey] ?? {}), [lang]: value }
      }
    }
    updateLabels({ criteria_labels: criteriaNext })
  }

  // Satu update untuk semua key supaya tidak saling menimpa.
  const clearCriterionKeys = (keys: string[]) => {
    const next = { ...(scopeLabels.criteria_labels ?? {}) }
    for (const key of keys) delete next[key]
    updateLabels({ criteria_labels: next })
  }

  const isOverridden = (key: string) =>
    Object.prototype.hasOwnProperty.call(scopeLabels, key)
  const isCriterionOverridden = (key: string) =>
    !!scopeLabels.criteria_labels?.[key]

  // Nilai yang ditampilkan = nilai efektif (bawaan/global + override), bukan draft kosong.
  const pairs = (key: LabelFieldKey): PairValue => {
    const base = baseLabels[key]
    const fallback = typeof base === 'string' ? { id: base, ar: base } : base
    const value = scopeLabels[key]
    if (typeof value === 'string') return { id: value, ar: value, fallback }
    return {
      id: value?.id || fallback.id,
      ar: value?.ar || fallback.ar,
      fallback,
    }
  }

  // Pencarian mencocokkan nama label DAN isi nilainya (mis. cari "KKM" atau "Ganjil").
  const query = search.trim().toLowerCase()
  const hit = (...parts: Array<string | undefined>) =>
    !query || parts.some((part) => (part ?? '').toLowerCase().includes(query))

  const visibleFields = LABEL_FIELDS.filter((field) => {
    if (!fieldAppliesTo(field, type)) return false
    const value = pairs(field.key)
    return hit(field.label, field.key, value.id, value.ar)
  })

  // Kriteria bulanan punya dua key per aspek (screen & print) yang selalu disinkronkan,
  // jadi cukup satu baris per aspek.
  const criterionRows = useMemo(() => {
    const seen = new Set<string>()
    const rows: Array<{ key: string; alias?: string }> = []
    for (const key of criterionKeys) {
      const aspect = cardType === 'monthly'
        ? MONTHLY_ASPECTS.find((item) => item.printKey === key || item.screenKey === key)
        : undefined
      const primary = aspect ? aspect.printKey : key
      if (seen.has(primary)) continue
      seen.add(primary)
      rows.push({ key: primary, alias: aspect && aspect.screenKey !== primary ? aspect.screenKey : undefined })
    }
    return rows
  }, [criterionKeys, cardType])

  const criterionName = (key: string, alias?: string) =>
    baseLabels.criteria_labels[key]?.id ??
    criteria.find((item) => item.key === key)?.id ??
    (alias ? (baseLabels.criteria_labels[alias]?.id ?? criteria.find((item) => item.key === alias)?.id) : undefined) ??
    key

  const criteriaRows = criterionRows
    .map(({ key, alias }) => {
      const name = criterionName(key, alias)
      const current = scopeLabels.criteria_labels?.[key] ?? {}
      const baseAr = baseLabels.criteria_labels[key]?.ar || (alias ? baseLabels.criteria_labels[alias]?.ar : '') || ''
      return {
        key,
        alias,
        name,
        valueId: current.id || name,
        valueAr: current.ar || baseAr,
        placeholderAr: baseAr,
        overridden: isCriterionOverridden(key) || (alias ? isCriterionOverridden(alias) : false),
      }
    })
    .filter((row) => hit(row.key, row.alias, row.name, row.valueId, row.valueAr))

  const identityKeys = IDENTITY_FIELDS.filter((key) =>
    hit(IDENTITY_LABELS[key], scopeIdentity[key] || baseIdentity[key]),
  )

  const groupSize = (groupId: string) => {
    if (groupId === 'criteria') return criteriaRows.length
    if (groupId === 'identity') return identityKeys.length
    return visibleFields.filter((field) => field.group === groupId).length
  }
  const shownGroups = LABEL_GROUPS.filter((group) => groupSize(group.id) > 0)

  const scrollToGroup = (groupId: string) =>
    document.getElementById(`label-group-${groupId}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })

  const groupChangeCount = (groupId: string) => {
    if (groupId === 'criteria') return Object.keys(scopeLabels.criteria_labels ?? {}).length
    if (groupId === 'identity') return Object.keys(scopeIdentity).length
    return LABEL_FIELDS.filter((field) => field.group === groupId && isOverridden(field.key)).length
  }

  const groupHeader = (group: (typeof LABEL_GROUPS)[number]) => {
    const count = groupChangeCount(group.id)
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <Space size={8}>
          <Text strong style={{ fontSize: 13 }}>{group.label}</Text>
          {count > 0 && <Tag color="processing" style={{ marginInlineEnd: 0 }}>{count}</Tag>}
          <Text type="secondary" style={{ fontSize: 11 }}>{group.description}</Text>
        </Space>
        <Button
          size="small"
          type="text"
          icon={<ReloadOutlined />}
          disabled={count === 0}
          onClick={() => resetGroup(group.id)}
          aria-label={`Kembalikan ${group.label} ke nilai bawaan`}
        >
          Reset
        </Button>
      </div>
    )
  }

  const changeCount = Object.keys(scopeLabels).length + Object.keys(scopeIdentity).length

  const replaceScope = (labels: Partial<ReportLabels>, identity: IdentityOverride) => {
    if (isGlobal) {
      onChange({ ...draft, globalLabels: labels, globalIdentity: identity })
      return
    }
    onChange({ ...draft, byType: { ...draft.byType, [type]: { ...(draft.byType[type] ?? {}), labels, identity } } })
  }

  const resetGroup = (groupId: string) => {
    const nextLabels = { ...scopeLabels } as Record<string, unknown>
    const nextIdentity = { ...scopeIdentity } as Record<string, unknown>
    if (groupId === 'criteria') delete nextLabels.criteria_labels
    else if (groupId === 'identity') {
      for (const key of IDENTITY_FIELDS) delete nextIdentity[key]
    } else {
      for (const field of LABEL_FIELDS.filter((item) => item.group === groupId)) {
        delete nextLabels[field.key]
      }
    }
    replaceScope(nextLabels as Partial<ReportLabels>, nextIdentity as IdentityOverride)
  }

  const addon = (text: string) => (
    <Text style={{ fontSize: 10, color: token.colorTextSecondary }}>{text}</Text>
  )
  const pairInputs: 1 | 2 = langMode === 'both' ? 2 : 1

  const infoContent = (
    <div style={{ maxWidth: 280, fontSize: 12.5, lineHeight: 1.5 }}>
      <div style={{ marginBottom: 4 }}>
        {isGlobal
          ? 'Menyunting label global. Tipe tanpa override akan memakai nilai ini.'
          : 'Menyunting override tipe ini. Tag "Override" berarti nilainya beda dari global.'}
      </div>
      <ul style={{ margin: 0, paddingInlineStart: 16 }}>
        <li>Field menampilkan nilai yang sedang dipakai. Kosongkan untuk kembali ke bawaan.</li>
        <li>Ketik \n untuk baris baru. Input Arab ditulis kanan-ke-kiri.</li>
        <li>Perubahan langsung terlihat di pratinjau. Klik Simpan untuk menerapkannya ke cetak rapor.</li>
      </ul>
    </div>
  )

  const cardProps = (group: (typeof LABEL_GROUPS)[number]) => ({
    id: `label-group-${group.id}`,
    size: 'small' as const,
    title: groupHeader(group),
    style: { borderRadius: 12, scrollMarginTop: STICKY_TOP + 110 },
    styles: { body: { padding: '2px 12px 6px' } },
  })

  return (
    <div ref={rootRef} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {/* Toolbar: kontrol sama tinggi (32px) + lompat cepat ke section. Tetap terlihat saat scroll. */}
      <div style={{
        // Di panel sempit toolbar ikut scroll supaya tidak memakan layar.
        position: narrow ? 'static' : 'sticky',
        top: STICKY_TOP,
        zIndex: 5,
        display: 'flex',
        flexDirection: 'column',
        gap: 8,
        padding: '8px 12px',
        background: token.colorBgContainer,
        border: `1px solid ${token.colorBorderSecondary}`,
        borderRadius: 12,
      }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'stretch', gap: 8 }}>
          <Input
            allowClear
            prefix={<SearchOutlined style={{ color: token.colorTextTertiary }} />}
            suffix={(
              <Popover content={infoContent} trigger={['hover', 'click']} placement="bottomRight">
                <InfoCircleOutlined
                  aria-label="Petunjuk penggunaan"
                  style={{ color: token.colorTextTertiary, cursor: 'pointer' }}
                />
              </Popover>
            )}
            placeholder="Cari label atau isinya, mis. judul, KKM, Ganjil"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            aria-label="Cari label"
            style={{ flex: '1 1 220px', minWidth: 180 }}
          />
          <Segmented
            value={langMode}
            onChange={(value) => setLangMode(value as 'both' | 'id' | 'ar')}
            options={[
              { label: 'ID + AR', value: 'both' },
              { label: 'Indonesia', value: 'id' },
              { label: 'Arab', value: 'ar' },
            ]}
            aria-label="Bahasa yang ditampilkan"
          />
          <Tag
            color={changeCount > 0 ? 'processing' : 'default'}
            style={{
              marginInlineEnd: 0, display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
              height: token.controlHeight, padding: '0 14px', fontSize: token.fontSize, borderRadius: token.borderRadius,
            }}
          >
            {changeCount} perubahan
          </Tag>
        </div>

        {shownGroups.length > 1 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {shownGroups.map((group) => {
              const count = groupChangeCount(group.id)
              return (
                <Button
                  key={group.id}
                  size="small"
                  shape="round"
                  type="text"
                  onClick={() => scrollToGroup(group.id)}
                  title={group.label}
                  style={{
                    height: 26,
                    padding: '0 10px',
                    fontSize: 12,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    background: token.colorFillTertiary,
                  }}
                >
                  {CHIP_SHORT[group.label] ?? group.label}
                  {count > 0 && (
                    <span style={{
                      minWidth: 16, height: 16, padding: '0 4px', borderRadius: 8,
                      background: token.colorPrimary, color: '#fff',
                      fontSize: 10, lineHeight: '16px', textAlign: 'center',
                    }}>
                      {count}
                    </span>
                  )}
                </Button>
              )
            })}
          </div>
        )}
      </div>

      {shownGroups.length === 0 && (
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Tidak ada label yang cocok" />
      )}

      {shownGroups.map((group) => {
        if (group.id === 'criteria') {
          return (
            <Card key={group.id} {...cardProps(group)}>
              {criteriaRows.map((row) => (
                <FieldRow
                  key={row.key}
                  label={row.name}
                  overridden={row.overridden}
                  onClear={() => clearCriterionKeys(row.alias ? [row.key, row.alias] : [row.key])}
                  clearLabel={`Hapus override kriteria ${row.name}`}
                  inputs={pairInputs}
                  narrow={narrow}
                  stack={stack}
                >
                  {langMode !== 'ar' && (
                    <Input
                      size="small"
                      addonBefore={addon('ID')}
                      value={row.valueId}
                      placeholder={row.name}
                      onChange={(event) => setCriterion(row.key, 'id', event.target.value)}
                      aria-label={`Nama kriteria ${row.name} Indonesia`}
                    />
                  )}
                  {langMode !== 'id' && (
                    <Input
                      size="small"
                      dir="rtl"
                      addonBefore={addon('AR')}
                      value={row.valueAr}
                      placeholder={row.placeholderAr}
                      onChange={(event) => setCriterion(row.key, 'ar', event.target.value)}
                      aria-label={`Nama kriteria ${row.name} Arab`}
                    />
                  )}
                </FieldRow>
              ))}
            </Card>
          )
        }

        if (group.id === 'identity') {
          return (
            <Card key={group.id} {...cardProps(group)}>
              {!canEditIdentity ? (
                <Text type="secondary" style={{ fontSize: 12 }}>
                  Identitas sekolah hanya bisa diubah oleh developer/admin.
                </Text>
              ) : (
                <>
                <Text type="secondary" style={{ fontSize: 12 }}>
                  Dipakai juga oleh Kartu Pelajar (Santri → Cetak Kartu). Logo lembaga
                  muncul di kanan kop kartu, kota/kabupaten dipakai pada baris tanda tangan.
                </Text>
                <SignerFillRow onApply={onApplySigners} loading={signersLoading} yearName={signerYearName} />
                {(['unit', 'pondok'] as LogoSlot[]).map((slot) => {
                  const config = logoConfig[slot]
                  const modeLabel = config.mode === 'hidden'
                    ? 'Disembunyikan'
                    : config.mode === 'url'
                      ? 'Upload / URL'
                      : 'Preset lokal'
                  return (
                    <FieldRow
                      key={`logo-${slot}`}
                      label={slot === 'unit' ? 'Logo unit (kiri)' : 'Logo pondok (kanan)'}
                      tags={<Tag color={config.mode === 'hidden' ? 'default' : 'processing'} style={{ fontSize: 10, marginInlineEnd: 0 }}>{modeLabel}</Tag>}
                      overridden={false}
                      onClear={() => undefined}
                      clearLabel={`Ubah logo ${slot}`}
                      inputs={1}
                      narrow={narrow}
                      stack={stack}
                    >
                      <Button block icon={<PictureOutlined />} onClick={() => onLogoClick(slot)}>
                        Ubah logo
                      </Button>
                    </FieldRow>
                  )
                })}
                {identityKeys.map((key) => {
                  const overridden = Object.prototype.hasOwnProperty.call(scopeIdentity, key)
                  const isColor = key.includes('_color_')
                  return (
                    <FieldRow
                      key={key}
                      label={IDENTITY_LABELS[key]}
                      tags={(
                        <>
                          {isColor && <Tag color="processing" style={{ fontSize: 10, marginInlineEnd: 0 }}>Warna</Tag>}
                          {!isGlobal && overridden && <Tag color="cyan" style={{ fontSize: 10, marginInlineEnd: 0 }}>Override</Tag>}
                        </>
                      )}
                      overridden={overridden}
                      onClear={() => {
                        const next = { ...scopeIdentity }
                        delete (next as Record<string, unknown>)[key]
                        updateIdentity(next)
                      }}
                      clearLabel={`Hapus override ${IDENTITY_LABELS[key]}`}
                      inputs={1}
                      narrow={narrow}
                      stack={stack}
                    >
                      {isColor ? (
                        <Input
                          size="small"
                          type="color"
                          value={/^#[0-9a-fA-F]{6}$/.test(scopeIdentity[key] || baseIdentity[key] || '')
                            ? (scopeIdentity[key] || baseIdentity[key] || '')
                            : '#4f46e5'}
                          onChange={(event) => updateIdentity({ [key]: event.target.value })}
                          aria-label={IDENTITY_LABELS[key]}
                          style={{ width: 96 }}
                        />
                      ) : key === 'agency_logo_url' ? (
                        // Logo lembaga punya tombol unggah: mengetik URL saja
                        // menyulitkan admin yang tidak punya hosting gambar.
                        // Unggahan memakai mesin yang sama dengan logo rapor.
                        <Space.Compact style={{ width: '100%' }}>
                          <Input
                            size="small"
                            value={scopeIdentity[key] || baseIdentity[key] || ''}
                            placeholder={baseIdentity[key] ?? 'Belum ada logo'}
                            onChange={(event) => updateIdentity({ [key]: event.target.value })}
                            aria-label={IDENTITY_LABELS[key]}
                          />
                          <Button
                            size="small"
                            icon={<UploadOutlined />}
                            onClick={() => setUploadIdentityKey(key)}
                          >
                            Unggah
                          </Button>
                        </Space.Compact>
                      ) : (
                        <Input
                          size="small"
                          dir={key.endsWith('_ar') ? 'rtl' : undefined}
                          value={scopeIdentity[key] || baseIdentity[key] || ''}
                          placeholder={baseIdentity[key] ?? ''}
                          onChange={(event) => updateIdentity({ [key]: event.target.value })}
                          aria-label={IDENTITY_LABELS[key]}
                        />
                      )}
                    </FieldRow>
                  )
                })}
                </>
              )}
            </Card>
          )
        }

        const fields = visibleFields.filter((field) => field.group === group.id)
        return (
          <Card key={group.id} {...cardProps(group)}>
            {fields.map((field) => {
              const value = pairs(field.key)
              const isString = typeof baseLabels[field.key] === 'string'
              const overridden = isOverridden(field.key)
              return (
                <FieldRow
                  key={field.key}
                  label={field.label}
                  tags={!isGlobal && overridden
                    ? <Tag color="cyan" style={{ fontSize: 10, marginInlineEnd: 0 }}>Override</Tag>
                    : undefined}
                  overridden={overridden}
                  onClear={() => clearField(field.key)}
                  clearLabel={`Hapus override ${field.label}`}
                  inputs={isString ? 1 : pairInputs}
                  narrow={narrow}
                  stack={stack}
                >
                  {isString ? (
                    <Input
                      size="small"
                      value={value.id}
                      placeholder={value.fallback?.id ?? ''}
                      onChange={(event) => setStringField(field.key, event.target.value)}
                      aria-label={field.label}
                    />
                  ) : (
                    <>
                      {langMode !== 'ar' && (
                        <Input
                          size="small"
                          addonBefore={addon('ID')}
                          value={value.id}
                          placeholder={value.fallback?.id ?? ''}
                          onChange={(event) => setPairField(field.key, 'id', event.target.value)}
                          aria-label={`${field.label} Indonesia`}
                        />
                      )}
                      {langMode !== 'id' && (
                        <Input
                          size="small"
                          dir="rtl"
                          addonBefore={addon('AR')}
                          value={value.ar}
                          placeholder={value.fallback?.ar ?? ''}
                          onChange={(event) => setPairField(field.key, 'ar', event.target.value)}
                          aria-label={`${field.label} Arab`}
                        />
                      )}
                    </>
                  )}
                </FieldRow>
              )
            })}
          </Card>
        )
      })}

      {/* Unggah logo lembaga: memakai modal logo yang sama dengan kop rapor
          (preset, unggah, atau URL), hasilnya disimpan ke agency_logo_url. */}
      {uploadIdentityKey === 'agency_logo_url' && (
        <LogoModal
          key="agency-logo"
          open
          slot="pondok"
          hidePresets
          value={{ mode: 'url', value: scopeIdentity.agency_logo_url || baseIdentity.agency_logo_url || '' }}
          onClose={() => setUploadIdentityKey(null)}
          onSave={(config) => {
            updateIdentity({ agency_logo_url: config.mode === 'hidden' ? '' : (config.value ?? '') })
            setUploadIdentityKey(null)
          }}
        />
      )}
    </div>
  )
}
