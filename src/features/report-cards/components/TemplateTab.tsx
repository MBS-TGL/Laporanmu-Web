import { useEffect, useMemo, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import {
  Card,
  Switch,
  Slider,
  Typography,
  Space,
  Button,
  Grid,
  App,
  Tooltip,
  Tag as AntTag,
  theme,
  Segmented,
  Modal
} from 'antd'
import {
  HolderOutlined,
  SaveOutlined,
  EyeOutlined,
  EyeInvisibleOutlined,
  SettingOutlined,
  InfoCircleOutlined,
  FileTextOutlined,
  CopyOutlined,
  ZoomInOutlined,
  ZoomOutOutlined,
  CompressOutlined
} from '@ant-design/icons'
import { Reorder, AnimatePresence } from 'motion/react'
import { useSchoolSettings, useSaveSchoolSettings } from '../hooks'
import {
  REPORT_BLOCK_META,
  resolveTemplate,
  MAX_BLOCK_MARGIN,
  isBlockApplicable
} from '../print/template'
import type {
  BlockConfig,
  ReportBlockId,
  ReportTemplate
} from '../print/template'
import type { V1ReportType } from '../print/predicates'
import type { ReportCardType } from '../types'
import { toPrintSettings } from '../print/adapters'
import { getPrintCriteria, getPrintFlags } from '../print/criteria'
import { DEFAULT_LAYOUT_CONFIG } from '../print/layout'
import { PrintCard } from '../print/PrintCard'
import { getReportLabels } from '../print/labels'
import { resolvePrintLabels } from '../print/resolveLabels'
import { IDENTITY_FIELDS, type IdentityField } from '../print/labelMeta'
import { useProfile } from '../../../shared/hooks/useProfile'
import { useActiveSigners } from '../../organization/hooks'
import { pengasuhFields, signerFields } from '../../organization/signers'
import { supabase } from '../../../lib/supabase'
import { LabelEditor, type LabelDraft } from './LabelEditor'
import { setDraftLogo } from './labelDraft'
import { CanvasEditor } from './CanvasEditor'
import { LogoModal } from './LogoModal'
import { resolveLogoConfig, type LogoSlot } from '../print/logo'
import { EASE } from '../../../shared/motion'

const { Text } = Typography
const { useBreakpoint } = Grid

const TYPE_OPTIONS: { label: string; value: V1ReportType; card: ReportCardType }[] = [
  { label: 'Bulanan', value: 'bulanan', card: 'monthly' },
  { label: 'Lisan', value: 'pondok_lisan', card: 'pondok_oral' },
  { label: 'Mapel Pondok', value: 'pondok_mapel', card: 'pondok_subject' },
  { label: 'Umum', value: 'umum', card: 'general' },
]

const CARD_W = 813
const CARD_H = 1247
const FIT_ZOOM = 0.62

const LABEL_TYPE_OPTIONS: { label: string; value: V1ReportType | 'global' }[] = [
  { label: 'Global', value: 'global' },
  ...TYPE_OPTIONS.map((item) => ({ label: item.label, value: item.value })),
]

const IDENTITY_TO_COLUMN: Partial<Record<IdentityField, string>> = {
  school_name_id: 'school_name',
}

function emptyDraft(): LabelDraft {
  return { globalLabels: {}, globalIdentity: {}, byType: {}, logo: {} }
}

export function TemplateTab() {
  const { message } = App.useApp()
  const { token } = theme.useToken()
  const qc = useQueryClient()
  const screens = useBreakpoint()
  const isMobile = !screens.md

  const { data: school, isLoading: isFetching } = useSchoolSettings()
  const saveMutation = useSaveSchoolSettings()
  const signersQuery = useActiveSigners()
  const { role } = useProfile()
  const canEditIdentity = role === 'developer' || role === 'admin'

  const [mode, setMode] = useState<'blocks' | 'labels'>('blocks')
  const [currentType, setCurrentType] = useState<V1ReportType>('bulanan')
  const [labelType, setLabelType] = useState<V1ReportType | 'global'>('global')
  const [blocks, setBlocks] = useState<BlockConfig[]>([])
  const [draft, setDraft] = useState<LabelDraft>(emptyDraft)
  const [copyModalOpen, setCopyOpen] = useState(false)
  const [logoSlot, setLogoSlot] = useState<LogoSlot | null>(null)
  const [syncKey, setSyncKey] = useState<{ type: V1ReportType; school: typeof school } | null>(null)
  const [labelSyncKey, setLabelSyncKey] = useState<typeof school | null>(null)

  // Reset state saat data sekolah atau tipe berubah (pola React: sesuaikan state saat render).
  if (school && (!syncKey || syncKey.type !== currentType || syncKey.school !== school)) {
    const resolved = resolveTemplate(school.report_template, currentType)
    setSyncKey({ type: currentType, school })
    setBlocks([...resolved.body, ...resolved.footer])
  }
  if (school && labelSyncKey !== school) {
    const savedTemplate = (school.report_template ?? {}) as Record<string, unknown>
    setLabelSyncKey(school)
    setDraft({
      globalLabels: (school.report_labels ?? {}) as LabelDraft['globalLabels'],
      globalIdentity: {},
      byType: (savedTemplate.labelByType ?? {}) as LabelDraft['byType'],
      logo: (savedTemplate.logo ?? {}) as LabelDraft['logo'],
    })
  }

  const baseLabels = useMemo(() => getReportLabels(school ?? {}), [school])
  const settingsTemplate = useMemo(() => toPrintSettings(school ?? null), [school])
  const baseIdentity = useMemo(() => {
    const result = {} as Record<IdentityField, string>
    for (const key of IDENTITY_FIELDS) result[key] = String(settingsTemplate[key] ?? '')
    return result
  }, [settingsTemplate])
  const previewType: V1ReportType = mode === 'labels' && labelType !== 'global'
    ? labelType
    : currentType

  const canvasLabels = useMemo(() => {
    const root = (school?.report_template ?? {}) as Record<string, unknown>
    return resolvePrintLabels(
      {
        report_labels: draft.globalLabels,
        report_template: {
          ...root,
          labelByType: { ...(root.labelByType ?? {}), ...draft.byType },
        },
      },
      labelType === 'global' ? undefined : labelType,
    )
  }, [school, draft, labelType])

  const canvasIdentity = useMemo(() => {
    const root = (school?.report_template ?? {}) as Record<string, unknown>
    const byType = (root.labelByType ?? {}) as Record<string, { identity?: Record<string, string> }>
    const typeIdentity = labelType === 'global' ? {} : (byType[labelType]?.identity ?? {})
    return { ...baseIdentity, ...draft.globalIdentity, ...typeIdentity }
  }, [school, draft, labelType, baseIdentity])

  // Penanda perubahan belum disimpan: bandingkan state lokal dengan data tersimpan.
  const savedBlocksJson = useMemo(() => {
    if (!school) return ''
    const resolved = resolveTemplate(school.report_template, currentType)
    return JSON.stringify([...resolved.body, ...resolved.footer])
  }, [school, currentType])
  const savedDraftJson = useMemo(() => JSON.stringify({
    globalLabels: school?.report_labels ?? {},
    globalIdentity: {},
    byType: ((school?.report_template ?? {}) as Record<string, unknown>).labelByType ?? {},
  }), [school])
  const isDirty = !!school &&
    (JSON.stringify(blocks) !== savedBlocksJson || JSON.stringify(draft) !== savedDraftJson)

  const canvasLogoConfig = useMemo(() => {
    const root = (school?.report_template ?? {}) as Record<string, unknown>
    return resolveLogoConfig(
      {
        ...root,
        logo: { ...(root.logo ?? {}), ...draft.logo },
        labelByType: { ...(root.labelByType ?? {}), ...draft.byType },
      },
      labelType === 'global' ? undefined : labelType,
      settingsTemplate.logo_url,
    )
  }, [school, draft, labelType, settingsTemplate])

  const handleUpdateBlock = (id: ReportBlockId, updates: Partial<BlockConfig>) => {
    setBlocks(prev => prev.map(b => b.id === id ? { ...b, ...updates } : b))
  }

  /**
   * Isi empat kolom identitas penanda tangan dari struktur organisasi
   * tahun ajaran aktif. Hanya menulis field yang pemegangnya benar-benar
   * ditetapkan; field tanpa pemegang dibiarkan apa adanya agar pengaturan
   * lama tidak terhapus diam-diam.
   */
  const applySigners = () => {
    const data = signersQuery.data
    if (!data) {
      message.warning('Struktur organisasi belum termuat')
      return
    }
    const next = {
      ...signerFields(data.kepala),
      ...pengasuhFields(data.pengasuh),
    }
    if (Object.keys(next).length === 0) {
      message.warning(
        'Kepala sekolah dan pengasuh belum ditetapkan pada struktur organisasi tahun ini',
      )
      return
    }
    setDraft((prev) => ({
      ...prev,
      globalIdentity: { ...prev.globalIdentity, ...next } as LabelDraft['globalIdentity'],
    }))
    message.success(
      `Nama penanda tangan diisi dari struktur organisasi${data.tahun ? ` TA ${data.tahun}` : ''}`,
    )
  }

  const handleSave = async () => {
    if (!school) return
    try {
      const savedTemplate = (school.report_template ?? {}) as Partial<ReportTemplate>
      const identityValues: Record<string, string> = {}
      if (canEditIdentity) {
        for (const [key, value] of Object.entries(draft.globalIdentity)) {
          if (typeof value !== 'string') continue
          identityValues[IDENTITY_TO_COLUMN[key as IdentityField] ?? key] = value
        }
      }
      const { data: auth } = await supabase.auth.getUser()

      await saveMutation.mutateAsync({
        values: {
          ...school,
          ...identityValues,
          report_labels: getReportLabels({ report_labels: draft.globalLabels }),
          report_template: {
            ...savedTemplate,
            byType: { ...(savedTemplate.byType ?? {}), [currentType]: blocks },
            labelByType: { ...(savedTemplate.labelByType ?? {}), ...draft.byType },
            logo: { ...(savedTemplate.logo ?? {}), ...draft.logo },
          },
        },
        updatedBy: auth.user?.id ?? null,
      })
      void qc.invalidateQueries({ queryKey: ['school-settings'] })
      message.success('Susunan dan label rapor berhasil disimpan')
    } catch (err) {
      message.error('Gagal menyimpan template')
      console.error(err)
    }
  }

  // Ctrl/Cmd+S menyimpan; peringatan saat menutup tab dengan perubahan yang belum disimpan.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
        event.preventDefault()
        if (isDirty && !saveMutation.isPending) void handleSave()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  })
  useEffect(() => {
    if (!isDirty) return
    const onBeforeUnload = (event: BeforeUnloadEvent) => { event.preventDefault() }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [isDirty])

  const handleCopyFrom = (sourceType: V1ReportType) => {
    if (!school) return
    const resolved = resolveTemplate(school.report_template, sourceType)
    // Map blocks from source but respect applicability for current type
    const sourceBlocks = [...resolved.body, ...resolved.footer]
    const mapped = sourceBlocks.map(b => ({
      ...b,
      visible: isBlockApplicable(b.id, currentType) ? b.visible : false
    }))
    setBlocks(mapped)
    setCopyOpen(false)
    message.success(`Struktur disalin dari ${TYPE_OPTIONS.find(t => t.value === sourceType)?.label}`)
  }

  const getMeta = (id: ReportBlockId) => REPORT_BLOCK_META.find(m => m.id === id)

  const [zoom, setZoom] = useState(FIT_ZOOM)
  const setFitZoom = (value: number) =>
    setZoom(Number(Math.max(0.3, Math.min(0.8, value)).toFixed(2)))

  // Render kartu asli dengan data contoh supaya pratinjau identik dengan PreviewPage.
  // Blok lokal disuntikkan ke report_template agar suntingan langsung terlihat.
  const printProps = useMemo(() => {
    const opt = TYPE_OPTIONS.find((t) => t.value === previewType)!
    const settings = toPrintSettings(school ?? null)
    const savedRoot = (school?.report_template ?? {}) as Record<string, unknown>
    const typeDraft = draft.byType[previewType] ?? {}
    const liveTemplate = {
      ...savedRoot,
      byType: {
        ...((savedRoot.byType ?? {}) as Record<string, unknown>),
        [previewType]: blocks,
      },
      labelByType: {
        ...((savedRoot.labelByType ?? {}) as Record<string, unknown>),
        [previewType]: {
          labels: typeDraft.labels ?? {},
          identity: typeDraft.identity ?? {},
        },
      },
    }
    const liveSettings = {
      ...settings,
      report_labels: draft.globalLabels as typeof settings.report_labels,
      report_template: liveTemplate,
    }
    const previewLabels = resolvePrintLabels(
      { report_labels: draft.globalLabels, report_template: liveTemplate },
      previewType,
    )
    return {
      student: {
        id: 'contoh',
        name: 'Nama Santri',
        nameAr: '',
        room: '',
        guardian: '',
        registrationCode: '-',
      },
      criteria: getPrintCriteria(opt.card, null, null, previewLabels.criteria_labels),
      scores: {},
      extra: {},
      settings: liveSettings,
      reportType: previewType,
      flags: getPrintFlags(opt.card),
      bulan: new Date().getMonth() + 1,
      year: new Date().getFullYear(),
      semester: 1 as const,
      academicYear: '',
      className: 'Contoh Kelas',
      musyrif: null,
      lang: 'id' as const,
      pageSize: 'f4' as const,
      studentIndex: 1,
      reportNo: 'CONTOH-001',
      verifyUrl: '',
      signMode: 'basah' as const,
      layoutConfig: DEFAULT_LAYOUT_CONFIG,
    }
  }, [school, blocks, previewType, draft])

  if (isFetching) return (
    <div style={{ padding: 80, textAlign: 'center' }}>
      <Space direction="vertical">
        <SettingOutlined spin style={{ fontSize: 32, color: token.colorPrimary }} />
        <Text type="secondary">Memuat pengaturan template...</Text>
      </Space>
    </div>
  )

  return (
    <div style={{ padding: isMobile ? '0 0 24px 0' : '0' }}>
      {/* Type Switcher */}
      <div style={{
        marginBottom: 24,
        background: token.colorBgContainer,
        padding: '12px 16px',
        borderRadius: 12,
        border: `1px solid ${token.colorBorderSecondary}`,
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: 16
      }}>
        <Segmented
          size={isMobile ? 'small' : 'middle'}
          value={mode}
          onChange={(v) => setMode(v as 'blocks' | 'labels')}
          options={[
            { label: 'Susunan Blok', value: 'blocks' },
            { label: 'Teks & Label', value: 'labels' },
          ]}
        />
        <Text strong style={{ color: token.colorTextSecondary }}>Tipe Rapor:</Text>
        <div style={{ maxWidth: '100%', overflowX: 'auto' }}>
        {mode === 'blocks' ? (
          <Segmented
            size={isMobile ? 'small' : 'middle'}
            value={currentType}
            onChange={(v) => setCurrentType(v as V1ReportType)}
            options={TYPE_OPTIONS}
            style={{ background: token.colorFillTertiary }}
          />
        ) : (
          <Segmented
            size={isMobile ? 'small' : 'middle'}
            value={labelType}
            onChange={(v) => {
              const next = v as V1ReportType | 'global'
              setLabelType(next)
              if (next !== 'global') setCurrentType(next)
            }}
            options={LABEL_TYPE_OPTIONS}
            style={{ background: token.colorFillTertiary }}
          />
        )}
        </div>
        <div style={{ flex: 1 }} />
        <Space size={8} wrap>
          {isDirty && <AntTag color="warning" style={{ marginInlineEnd: 0 }}>Belum disimpan</AntTag>}
          {mode === 'blocks' && (
            <Button
              icon={<CopyOutlined />}
              size={isMobile ? 'small' : 'middle'}
              onClick={() => setCopyOpen(true)}
            >
              Salin dari tipe lain
            </Button>
          )}
          <Button
            type="primary"
            icon={<SaveOutlined />}
            size={isMobile ? 'small' : 'middle'}
            loading={saveMutation.isPending}
            onClick={handleSave}
            title="Simpan (Ctrl+S)"
            style={{ fontWeight: 600 }}
          >
            {mode === 'blocks'
              ? `Simpan Template ${TYPE_OPTIONS.find(t => t.value === currentType)?.label}`
              : 'Simpan Semua Perubahan'}
          </Button>
        </Space>
      </div>

      <div style={{
        display: 'grid',
        gridTemplateColumns: isMobile ? '1fr' : 'minmax(0, 1fr) minmax(0, 1fr)',
        gap: 20,
        alignItems: 'start'
      }}>
        {/* Kolom Kiri: Builder Panel */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {mode === 'blocks' && (
          <Reorder.Group
            axis="y"
            values={blocks}
            onReorder={setBlocks}
            style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: isMobile ? '0 16px' : 0, listStyle: 'none' }}
          >
            <AnimatePresence initial={false}>
              {blocks.map((block) => {
                const meta = getMeta(block.id)
                if (!meta) return null
                const applicable = isBlockApplicable(block.id, currentType)

                return (
                  <Reorder.Item
                    key={block.id}
                    value={block}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.98 }}
                    transition={{ duration: 0.2, ease: EASE }}
                    style={{ cursor: applicable ? 'grab' : 'not-allowed' }}
                    drag={applicable ? "y" : false}
                  >
                    <Card
                      size="small"
                      styles={{ body: { padding: '8px 12px' } }}
                      style={{
                        borderRadius: 12,
                        border: `1px solid ${block.visible ? token.colorBorderSecondary : token.colorBorder}`,
                        background: !applicable ? token.colorFillQuaternary : block.visible ? token.colorBgContainer : token.colorFillAlter,
                        opacity: !applicable ? 0.5 : block.visible ? 1 : 0.7,
                        boxShadow: '0 1px 3px rgba(0,0,0,0.02)'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                        {/* Drag Handle */}
                        <div style={{ color: token.colorTextQuaternary, display: 'flex', alignItems: 'center' }}>
                          <HolderOutlined style={{ fontSize: 14 }} />
                        </div>

                        {/* Block Info */}
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                            <Text strong style={{ fontSize: 13, color: block.visible ? token.colorText : token.colorTextDisabled }}>
                              {meta.label}
                            </Text>
                            <AntTag
                              bordered={false}
                              color={meta.zone === 'body' ? 'blue' : 'purple'}
                              style={{ fontSize: 10, lineHeight: '18px', fontWeight: 700 }}
                            >
                              {meta.zone === 'body' ? 'BADAN' : 'KAKI'}
                            </AntTag>
                            {!applicable && (
                              <AntTag color="default" style={{ fontSize: 10 }}>TIDAK BERLAKU</AntTag>
                            )}
                          </div>

                          {applicable && block.visible ? (
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                              <Text type="secondary" style={{ fontSize: 10, whiteSpace: 'nowrap' }}>Jarak:</Text>
                              <Slider
                                min={0}
                                max={MAX_BLOCK_MARGIN}
                                value={block.marginTop || 0}
                                onChange={(val) => handleUpdateBlock(block.id, { marginTop: val })}
                                style={{ width: 160, minWidth: 80, margin: '0 2px' }}
                                tooltip={{ open: false }}
                              />
                              <Text style={{ fontSize: 10, width: 30, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
                                {block.marginTop || 0}px
                              </Text>
                            </div>
                          ) : (
                            <Text type="secondary" style={{ fontSize: 11, fontStyle: 'italic' }}>
                              {!applicable ? 'Blok ini tidak digunakan untuk tipe rapor ini' : 'Blok ini disembunyikan dari cetakan'}
                            </Text>
                          )}
                        </div>

                        {/* Visibility Toggle */}
                        {applicable && (
                          <Tooltip title={block.visible ? 'Sembunyikan' : 'Tampilkan'}>
                            <Switch
                              size="small"
                              checked={block.visible}
                              onChange={(val) => handleUpdateBlock(block.id, { visible: val })}
                              checkedChildren={<EyeOutlined />}
                              unCheckedChildren={<EyeInvisibleOutlined />}
                            />
                          </Tooltip>
                        )}
                      </div>
                    </Card>
                  </Reorder.Item>
                )
              })}
            </AnimatePresence>
          </Reorder.Group>
          )}

          {mode === 'labels' && (
            <div style={{ padding: isMobile ? '0 16px' : 0 }}>
              <LabelEditor
                draft={draft}
                onChange={setDraft}
                type={labelType}
                baseLabels={baseLabels}
                baseIdentity={baseIdentity}
                canEditIdentity={canEditIdentity}
                logoConfig={canvasLogoConfig}
                onLogoClick={setLogoSlot}
                onApplySigners={applySigners}
                signersLoading={signersQuery.isPending}
                signerYearName={signersQuery.data?.tahun}
              />
            </div>
          )}

          {mode === 'blocks' && (
          <div style={{
            margin: isMobile ? '0 16px' : 0,
            padding: '10px 12px',
            background: token.colorInfoBg,
            borderRadius: 12,
            border: `1px solid ${token.colorInfoBorder}`,
            display: 'flex',
            gap: 12,
            alignItems: 'center'
          }}>
            <InfoCircleOutlined style={{ color: token.colorInfo, fontSize: 16 }} />
            <Text type="secondary" style={{ fontSize: 12.5, lineHeight: 1.4 }}>
              Pengaturan ini hanya berlaku untuk <b>{TYPE_OPTIONS.find(t => t.value === currentType)?.label}</b>. Gunakan fitur salin jika ingin menduplikasi struktur ke tipe lain.
            </Text>
          </div>
          )}
        </div>

        {/* Kolom Kanan: PrintCard asli (sama seperti PreviewPage) */}
        {!isMobile && (
          <div style={{ position: 'sticky', top: 20 }}>
            <div style={{ marginBottom: 12, display: 'flex', alignItems: 'center', gap: 8 }}>
              <FileTextOutlined style={{ color: token.colorPrimary }} />
              <Text strong style={{ color: token.colorTextSecondary }}>
                Pratinjau Rapor · {TYPE_OPTIONS.find(t => t.value === previewType)?.label}
              </Text>
            </div>

            <div style={{
              background: token.colorFillQuaternary,
              border: `1px solid ${token.colorBorderSecondary}`,
              borderRadius: 12,
              padding: 12,
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
              alignItems: 'center',
              maxHeight: 'calc(100vh - 40px)',
              overflowY: 'auto',
            }}>
              <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: 4,
                padding: '3px 5px',
                background: token.colorBgContainer,
                border: `1px solid ${token.colorBorderSecondary}`,
                borderRadius: token.borderRadius,
              }}>
                <Tooltip title="Perkecil">
                  <Button type="text" size="small" icon={<ZoomOutOutlined />}
                    onClick={() => setFitZoom(zoom - 0.05)} aria-label="Perkecil zoom" />
                </Tooltip>
                <Text style={{ minWidth: 44, textAlign: 'center', fontSize: 12, fontVariantNumeric: 'tabular-nums' }}>
                  {Math.round(zoom * 100)}%
                </Text>
                <Tooltip title="Perbesar">
                  <Button type="text" size="small" icon={<ZoomInOutlined />}
                    onClick={() => setFitZoom(zoom + 0.05)} aria-label="Perbesar zoom" />
                </Tooltip>
                <Button size="small" icon={<CompressOutlined />} onClick={() => setZoom(FIT_ZOOM)}>
                  Fit
                </Button>
              </div>

              <div style={{
                width: CARD_W * zoom,
                height: CARD_H * zoom,
                position: 'relative',
                overflow: 'hidden',
                flexShrink: 0,
                boxShadow: '0 6px 24px rgba(15, 23, 42, 0.12)',
                borderRadius: 2,
              }}>
                <CanvasEditor
                  scope={labelType}
                  draft={draft}
                  resolvedLabels={canvasLabels}
                  resolvedIdentity={canvasIdentity}
                  onLogoClick={setLogoSlot}
                  onDraftChange={setDraft}
                  blocks={blocks}
                  onBlocksChange={setBlocks}
                  enabled={!isFetching}
                >
                  <div style={{
                    transform: `scale(${zoom})`,
                    transformOrigin: 'top left',
                    width: CARD_W,
                    height: CARD_H,
                  }}>
                    <PrintCard {...printProps} />
                  </div>
                </CanvasEditor>
              </div>

              <Text style={{ fontSize: 11, color: token.colorTextQuaternary, fontStyle: 'italic' }}>
                Contoh tampilan dengan data ilustratif (belum disimpan ikut terlihat)
              </Text>
            </div>
          </div>
        )}
      </div>

      {logoSlot && (
        <LogoModal
          key={`${labelType}-${logoSlot}`}
          open
          slot={logoSlot}
          value={canvasLogoConfig[logoSlot]}
          onClose={() => setLogoSlot(null)}
          onSave={(config) => {
            setDraft((current) => setDraftLogo(current, labelType, logoSlot, config))
          }}
        />
      )}

      {/* Copy Modal */}
      <Modal
        title="Salin Struktur dari Tipe Lain"
        open={copyModalOpen}
        onCancel={() => setCopyOpen(false)}
        footer={null}
        width={400}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: '16px 0' }}>
          {TYPE_OPTIONS.filter(t => t.value !== currentType).map(t => (
            <Button
              key={t.value}
              block
              onClick={() => handleCopyFrom(t.value)}
              style={{ textAlign: 'left', height: 48, borderRadius: 10 }}
            >
              {t.label}
            </Button>
          ))}
        </div>
      </Modal>
    </div>
  )
}
