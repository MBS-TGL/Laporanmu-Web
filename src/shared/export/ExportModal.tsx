import { localDateOnly } from '../utils/dateOnly'
import { useId, useMemo, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import {
  App,
  Button,
  Grid,
  Input,
  Radio,
  Skeleton,
  Table,
  Typography,
  theme,
  type TableColumnsType,
} from 'antd'
import {
  CheckOutlined,
  ExportOutlined,
  FileExcelOutlined,
  FilePdfOutlined,
  FileTextOutlined,
  HistoryOutlined,
} from '@ant-design/icons'
import { AnimatePresence, motion } from 'motion/react'
import { AppModal, type ModalSize } from '../components/AppModal'
import { ModalFooter } from '../components/ModalFooter'
import { ModalNotice } from '../components/ModalNotice'
import { ModalSection } from '../components/ModalSection'
import {
  pageShellItemTransition,
  pageShellItemVariants,
  pageShellVariants,
  swapTransition,
  swapVariants,
} from '../motion'
import { logAudit } from '../utils/auditLogger'
import { useProfile } from '../hooks/useProfile'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  downloadCsv,
  downloadPdf,
  downloadXlsx,
  type ExportCell,
} from './download'
import { issueReportDocumentNumber } from './documentNumber'
import { fetchSchoolIdentity } from './schoolIdentity'
import { useLastExport, type LastExportInfo } from './useLastExport'

export interface ExportColumn<T> {
  /** Identitas kolom untuk pemilih kolom (default: header). */
  key?: string
  header: string
  value: (row: T) => ExportCell
}

/** Cakupan data yang diekspor — contoh: hasil filter vs baris terpilih. */
export interface ExportScope<T> {
  key: string
  label: string
  description?: string
  disabled?: boolean
  /** Perkiraan jumlah baris — ditampilkan di kartu cakupan */
  count?: number
  /** Ikon kartu (default mengikuti key: filtered/selected/lainnya). */
  icon?: ReactNode
  getRows: () => Promise<T[]>
}

/** Paket kolom siap-pakai untuk pemilih kolom (mis. "Kontak & Wali"). */
export interface ExportColumnPreset {
  key: string
  label: string
  /** Kolom yang dipilih preset — cocokkan dengan ExportColumn.key ?? header. */
  columnKeys: string[]
}

export type ExportFormat = 'csv' | 'xlsx' | 'pdf'

interface ExportModalProps<T> {
  open: boolean
  onClose: () => void
  /** Ukuran modal. Default 'xl' (800) supaya semua modal ekspor seragam; jangan diubah per fitur. */
  size?: ModalSize
  title: string
  subtitle?: string
  /** Nama file dasar tanpa ekstensi & tanggal (tanggal ditambahkan otomatis). Bisa fungsi per-cakupan. */
  filename: string | ((scopeKey: string) => string)
  /** Nama sheet Excel. */
  sheetName?: string
  columns: ExportColumn<T>[]
  scopes: ExportScope<T>[]
  /** Paket kolom siap-pakai (opsional) — chip di atas grid pilih kolom. */
  presets?: ExportColumnPreset[]
  defaultScopeKey?: string
  /** Tabel utama untuk logAudit — bila diisi, ekspor tercatat di audit log & info ekspor terakhir aktif. */
  auditTable?: string
  /** Sumber audit (default 'MASTER'). */
  auditSource?: 'SYSTEM' | 'OPERATIONAL' | 'MASTER' | 'SECURITY' | 'AUTH'
  /** Kontrol tambahan di atas kartu cakupan — mis. pemilih jenis data (rekam/stok). */
  extra?: ReactNode
  /** Escape hatch: ganti unduhan default (mis. workbook multi-sheet). Audit dilakukan pemanggil. */
  onExport?: (args: { format: ExportFormat; scopeKey: string; rows: T[] }) => Promise<void>
  /** Format yang ditawarkan (default semua). Isi bila `onExport` hanya mendukung sebagian. */
  formats?: ExportFormat[]
  /** Catatan kecil tambahan di bawah pratinjau. */
  alertDescription?: string
}

const PREVIEW_ROWS = 3
const PREVIEW_COLUMNS = 4
const ILLEGAL_FILENAME = /[\\/:*?"<>|]/

type FormatTone = 'success' | 'error' | 'muted'

const FORMATS: { value: ExportFormat; label: string; hint: string; icon: ReactNode; tone: FormatTone }[] = [
  { value: 'xlsx', label: 'Excel (.xlsx)', hint: 'Rapi dan bisa diolah lagi', icon: <FileExcelOutlined />, tone: 'success' },
  { value: 'pdf', label: 'PDF (.pdf)', hint: 'Siap cetak', icon: <FilePdfOutlined />, tone: 'error' },
  { value: 'csv', label: 'CSV (.csv)', hint: 'Teks mentah yang ringan', icon: <FileTextOutlined />, tone: 'muted' },
]

function formatDateId(iso: string): string {
  return new Date(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })
}

function formatLabel(format: string | null): string {
  if (format === 'xlsx') return 'Excel'
  if (format === 'csv') return 'CSV'
  if (format === 'pdf') return 'PDF'
  return format ?? ''
}

/** "Hasil filter (209)" → "Hasil filter"; angkanya sudah tampil di badge cakupan. */
function scopeTitle(label: string, count?: number): string {
  return count == null ? label : label.replace(/\s*\(\d[\d.,]*\)\s*$/, '')
}

function lastExportLabel(info: LastExportInfo | null): string {
  if (!info) return 'Belum pernah diekspor dari modul ini.'
  const parts = [`Terakhir diekspor ${formatDateId(info.createdAt)}`]
  if (formatLabel(info.format)) parts.push(formatLabel(info.format))
  if (info.count != null) parts.push(`${info.count.toLocaleString('id-ID')} baris`)
  if (info.actorName) parts.push(`oleh ${info.actorName}`)
  return parts.join(' · ')
}

/**
 * Modal ekspor seragam: kartu cakupan + nama file + format + pemilih kolom
 * (dengan preset opsional) + pratinjau, lalu unduh & catat audit. Feature hanya
 * mendefinisikan kolom + sumber baris — lihat SKILLS.md §Skill 4.
 * Modal ekspor feature baru WAJIB memakai ini, bukan AppModal mentah.
 */
export function ExportModal<T>({
  open,
  onClose,
  size = 'xl',
  title,
  subtitle,
  filename,
  sheetName = 'Data',
  columns,
  scopes,
  defaultScopeKey,
  auditTable,
  auditSource = 'MASTER',
  presets,
  extra,
  onExport,
  formats,
  alertDescription,
}: ExportModalProps<T>) {
  const { message } = App.useApp()
  const { token } = theme.useToken()
  const screens = Grid.useBreakpoint()
  const isMobile = screens.md === false
  const nameId = useId()
  const queryClient = useQueryClient()
  const { profile } = useProfile()
  const initialScope = defaultScopeKey ?? scopes[0]?.key ?? ''
  const formatOptions = formats ?? FORMATS.map((f) => f.value)
  const [format, setFormat] = useState<ExportFormat>(formatOptions[0] ?? 'xlsx')
  const [scopeKey, setScopeKey] = useState(initialScope)
  const [submitting, setSubmitting] = useState(false)
  const [customName, setCustomName] = useState('')

  // Sinkronkan cakupan dengan default terbaru tiap kali modal dibuka lagi
  // (pattern "adjust state saat prop berubah" — render-phase, bukan effect)
  const [prevDefaultScope, setPrevDefaultScope] = useState(initialScope)
  if (initialScope !== prevDefaultScope && scopes.some((s) => s.key === initialScope)) {
    setPrevDefaultScope(initialScope)
    setScopeKey(initialScope)
  }

  const scope = scopes.find((s) => s.key === scopeKey) ?? scopes[0]
  const activeScopeKey = scope?.key ?? ''

  // ── Kolom: identitas + pilihan (default semua) ────────────────────────────
  const allKeys = useMemo(() => columns.map((c) => c.key ?? c.header), [columns])
  const [prevAllKeys, setPrevAllKeys] = useState(allKeys)
  const [selected, setSelected] = useState<Set<string>>(() => new Set(allKeys))
  if (allKeys !== prevAllKeys) {
    setPrevAllKeys(allKeys)
    setSelected(new Set(allKeys))
  }
  const selectedCols = columns
    .map((col, i) => ({ col, key: allKeys[i] }))
    .filter((x) => selected.has(x.key))
    .map((x) => x.col)

  // ── Baris pratinjau: fetch sekali per cakupan selama modal terbuka ─────────
  const rowsQuery = useQuery({
    queryKey: ['export-modal-rows', auditTable ?? title, activeScopeKey],
    queryFn: () => scope!.getRows(),
    enabled: open && Boolean(scope),
    staleTime: 0,
    refetchOnWindowFocus: false,
    retry: false,
  })
  const rows = rowsQuery.data
  const rowsError = rowsQuery.error instanceof Error ? rowsQuery.error.message : null

  // ── Ekspor terakhir (audit) ────────────────────────────────────────────────
  const lastExport = useLastExport(auditTable, open)
  const lastExportText =
    auditTable && !lastExport.isPending && !lastExport.isError && lastExport.data !== undefined
      ? lastExportLabel(lastExport.data)
      : null

  const baseName = scope ? (typeof filename === 'function' ? filename(scope.key) : filename) : 'data'
  const defaultName = `${baseName}-${localDateOnly()}`
  const nameInvalid = customName.trim() !== '' && ILLEGAL_FILENAME.test(customName)
  const resolvedName = customName.trim() !== '' && !nameInvalid ? customName.trim() : defaultName

  const isPresetActive = (keys: string[]) => keys.length === selected.size && keys.every((k) => selected.has(k))

  const handleSubmit = async () => {
    if (!scope) return
    if (nameInvalid) {
      message.error('Nama file memuat karakter yang tidak diizinkan (\\ / : * ? " < > |)')
      return
    }
    const sourceRows = rows ?? []
    if (sourceRows.length === 0) return
    setSubmitting(true)
    try {
      if (onExport) {
        await onExport({ format, scopeKey: scope.key, rows: sourceRows })
      } else {
        const headers = ['No', ...selectedCols.map((col) => col.header)]
        const cells: ExportCell[][] = sourceRows.map((row, index) => [
          index + 1,
          ...selectedCols.map((col) => col.value(row)),
        ])
        if (format === 'csv') downloadCsv(`${resolvedName}.csv`, headers, cells)
        else if (format === 'pdf') {
          const identity = await queryClient.fetchQuery({
            queryKey: ['school-identity'],
            queryFn: fetchSchoolIdentity,
            staleTime: 5 * 60_000,
          })
          await downloadPdf(resolvedName, sheetName, headers, cells, {
            title: baseName,
            subtitle: scopeTitle(scope.label, scope.count),
            letterhead: identity ?? undefined,
            printedBy: profile?.name ?? null,
            documentNumber: await issueReportDocumentNumber(baseName),
          })
        } else await downloadXlsx(resolvedName, sheetName, headers, cells)
        if (auditTable) {
          void logAudit({
            action: 'EXPORT',
            source: auditSource,
            tableName: auditTable,
            newData: { format, scope: scope.key, count: sourceRows.length },
          })
        }
      }
      message.success(
        `${sourceRows.length} baris diekspor (${format === 'csv' ? 'CSV' : format === 'pdf' ? 'PDF' : 'Excel'})`,
      )
      if (auditTable) {
        void queryClient.invalidateQueries({ queryKey: ['audit', 'last-export', auditTable] })
      }
      onClose()
    } catch (err) {
      message.error(err instanceof Error ? err.message : 'Gagal mengekspor data')
    } finally {
      setSubmitting(false)
    }
  }

  // Ekspor kustom (onExport) tidak memakai pemilih kolom: bentuk unduhan
  // ditentukan pemanggil, jadi kolom kosong bukan alasan mematikan tombol.
  const hasCustomExport = columns.length === 0
  const previewCount = rows?.length ?? 0
  const canExport =
    Boolean(scope) &&
    previewCount > 0 &&
    (hasCustomExport || selectedCols.length > 0) &&
    !nameInvalid &&
    !submitting

  let disabledReason: string | undefined
  if (!scope) disabledReason = 'Pilih cakupan data'
  else if (previewCount === 0) disabledReason = 'Tidak ada baris pada cakupan ini'
  else if (!hasCustomExport && selectedCols.length === 0) disabledReason = 'Pilih minimal satu kolom'
  else if (nameInvalid) disabledReason = 'Nama file memuat karakter yang tidak diizinkan'

  const mutedBox: CSSProperties = {
    padding: '18px 12px',
    textAlign: 'center',
    fontSize: 12.5,
    color: token.colorTextSecondary,
    background: token.colorFillQuaternary,
    borderRadius: 10,
  }

  const cardStyle = (active: boolean, disabled = false): CSSProperties => ({
    display: 'flex',
    alignItems: 'flex-start',
    width: '100%',
    margin: 0,
    padding: '10px 12px',
    border: `1px solid ${active ? token.colorPrimary : token.colorBorderSecondary}`,
    borderRadius: 10,
    background: active ? token.colorPrimaryBg : token.colorBgContainer,
    opacity: disabled ? 0.55 : 1,
    cursor: disabled ? 'not-allowed' : 'pointer',
    transition: 'border-color 0.15s ease, background 0.15s ease',
  })

  const toneColor = (tone: FormatTone) =>
    tone === 'success' ? token.colorSuccess : tone === 'error' ? token.colorError : token.colorTextTertiary

  const countBadge = (count: number, active: boolean): ReactNode => (
    <span
      style={{
        marginLeft: 'auto',
        flexShrink: 0,
        padding: '1px 6px',
        borderRadius: 6,
        background: token.colorFillQuaternary,
        color: active ? token.colorPrimary : token.colorTextSecondary,
        fontSize: 12,
        fontWeight: 600,
        fontVariantNumeric: 'tabular-nums',
      }}
    >
      {count.toLocaleString('id-ID')}
    </span>
  )

  // ── Blok pratinjau per cakupan (loading / error / kosong / tabel) ──────────
  let previewNode: ReactNode
  if (rowsQuery.isPending) {
    previewNode = <Skeleton active title={false} paragraph={{ rows: 3 }} />
  } else if (rowsError) {
    previewNode = (
      <ModalNotice
        tone="error"
        title="Gagal memuat pratinjau"
        action={
          <Button size="small" onClick={() => void rowsQuery.refetch()}>
            Coba lagi
          </Button>
        }
      >
        {rowsError}
      </ModalNotice>
    )
  } else if (previewCount === 0) {
    previewNode = <div style={mutedBox}>Tidak ada data pada cakupan ini.</div>
  } else if (hasCustomExport) {
    previewNode = (
      <div style={mutedBox}>
        {previewCount.toLocaleString('id-ID')} baris siap diekspor. Kolom pratinjau tidak tersedia untuk
        ekspor kustom ini.
      </div>
    )
  } else if (selectedCols.length === 0) {
    previewNode = <div style={mutedBox}>Pilih minimal satu kolom untuk melihat pratinjau.</div>
  } else {
    const previewCols = selectedCols.slice(0, isMobile ? 3 : PREVIEW_COLUMNS)
    const tableColumns: TableColumnsType<{ previewKey: number; row: T }> = [
      {
        title: 'No',
        key: 'row-number',
        width: 48,
        align: 'center',
        render: (_: unknown, item) => item.previewKey + 1,
      },
      ...previewCols.map((c) => ({
        title: c.header,
        key: c.key ?? c.header,
        ellipsis: true,
        render: (_: unknown, item: { previewKey: number; row: T }) => {
          const cell = c.value(item.row)
          return cell == null ? '' : (cell as ReactNode)
        },
      })),
    ]
    previewNode = (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0 }}>
        <Table<{ previewKey: number; row: T }>
          size="small"
          rowKey="previewKey"
          columns={tableColumns}
          dataSource={rows!.slice(0, PREVIEW_ROWS).map((row, index) => ({ previewKey: index, row }))}
          pagination={false}
        />
        {alertDescription && (
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            {alertDescription}
          </Typography.Text>
        )}
      </div>
    )
  }

  const showScopeCards = scopes.length > 1
  const showColumnPicker = columns.length > 1
  const previewMeta =
    previewCount > 0
      ? `${previewCount.toLocaleString('id-ID')} baris${selectedCols.length > 0 ? ` · ${selectedCols.length} kolom` : ''}`
      : null

  return (
    <AppModal
      open={open}
      onCancel={onClose}
      size={size}
      title={title}
      subtitle={subtitle ?? 'Pilih cakupan, kolom, dan format data yang diekspor'}
      icon={<ExportOutlined />}
      destroyOnHidden
      footer={
        <ModalFooter
          left={
            lastExportText ? (
              <span style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                <HistoryOutlined style={{ color: token.colorTextTertiary, flexShrink: 0 }} />
                <span
                  title={lastExportText}
                  style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
                >
                  {lastExportText}
                </span>
              </span>
            ) : undefined
          }
          onCancel={onClose}
          onOk={() => void handleSubmit()}
          okText={`Ekspor ${formatLabel(format)}`}
          okIcon={<ExportOutlined />}
          okLoading={submitting}
          okDisabled={!canExport}
          okTooltip={disabledReason}
        />
      }
    >
      <motion.div
        variants={pageShellVariants}
        initial="initial"
        animate="animate"
        style={{ display: 'flex', flexDirection: 'column', gap: 16 }}
      >
        {extra && (
          <motion.div variants={pageShellItemVariants} transition={pageShellItemTransition}>
            {extra}
          </motion.div>
        )}

        <motion.div
          variants={pageShellItemVariants}
          transition={pageShellItemTransition}
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
            alignItems: 'start',
            gap: 16,
          }}
        >
          {showScopeCards && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, minWidth: 0 }}>
              <ModalSection title="Cakupan data" style={{ marginBottom: 0 }} />
              <Radio.Group
                value={activeScopeKey}
                onChange={(e) => setScopeKey(String(e.target.value))}
                style={{ display: 'block' }}
              >
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
                    gap: 8,
                    fontSize: 13,
                  }}
                >
                  {scopes.map((s) => {
                    const active = s.key === activeScopeKey
                    return (
                      <Radio
                        key={s.key}
                        value={s.key}
                        disabled={s.disabled}
                        style={cardStyle(active, s.disabled)}
                        styles={{ label: { flex: 1, minWidth: 0 } }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                          <span
                            style={{
                              minWidth: 0,
                              fontSize: 13,
                              fontWeight: active ? 600 : 500,
                              overflowWrap: 'anywhere',
                            }}
                          >
                            {scopeTitle(s.label, s.count)}
                          </span>
                          {s.count != null && countBadge(s.count, active)}
                        </div>
                      </Radio>
                    )
                  })}
                </div>
              </Radio.Group>
              {scope?.description && (
                <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                  {scope.description}
                </Typography.Text>
              )}
            </div>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, minWidth: 0, maxWidth: 340 }}>
            <label htmlFor={nameId} style={{ fontSize: 13, fontWeight: 600 }}>
              Nama file
            </label>
            <Input
              id={nameId}
              value={customName !== '' ? customName : defaultName}
              status={nameInvalid ? 'error' : undefined}
              onChange={(e) => setCustomName(e.target.value)}
              placeholder={defaultName}
              suffix={<span style={{ fontSize: 12, color: token.colorTextTertiary }}>.{format}</span>}
            />
            {nameInvalid ? (
              <Typography.Text type="danger" style={{ fontSize: 12 }}>
                Nama file tidak boleh memuat \ / : * ? " &lt; &gt; |
              </Typography.Text>
            ) : (
              <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                Ekstensi mengikuti format, tanggal ditambahkan otomatis.
              </Typography.Text>
            )}
          </div>
        </motion.div>

        <motion.div
          variants={pageShellItemVariants}
          transition={pageShellItemTransition}
          style={{ display: 'flex', flexDirection: 'column', gap: 8, minWidth: 0 }}
        >
          <ModalSection title="Format ekspor" style={{ marginBottom: 0 }} />
          <Radio.Group value={format} onChange={(e) => setFormat(e.target.value as ExportFormat)} style={{ display: 'block' }}>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: `repeat(auto-fit, minmax(${isMobile ? 220 : 180}px, 1fr))`,
                gap: 8,
                fontSize: 13,
              }}
            >
              {FORMATS.filter((f) => formatOptions.includes(f.value)).map((f) => {
                const active = format === f.value
                return (
                  <Radio
                    key={f.value}
                    value={f.value}
                    style={cardStyle(active)}
                    styles={{ label: { flex: 1, minWidth: 0 } }}
                  >
                    <span style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                      <span aria-hidden style={{ display: 'flex', fontSize: 16, color: toneColor(f.tone) }}>
                        {f.icon}
                      </span>
                      <span style={{ minWidth: 0 }}>
                        <span style={{ display: 'block', fontWeight: active ? 600 : 500 }}>{f.label}</span>
                        <span style={{ display: 'block', fontSize: 12, color: token.colorTextSecondary }}>
                          {f.hint}
                        </span>
                      </span>
                    </span>
                  </Radio>
                )
              })}
            </div>
          </Radio.Group>
        </motion.div>

        {showColumnPicker && (
          <motion.div
            variants={pageShellItemVariants}
            transition={pageShellItemTransition}
            style={{ display: 'flex', flexDirection: 'column', gap: 8, minWidth: 0 }}
          >
            <ModalSection
              title={`Kolom (${selectedCols.length}/${columns.length})`}
              style={{ marginBottom: 0 }}
              trailing={
                <div style={{ display: 'flex', gap: 4 }}>
                  <Button type="link" size="small" style={{ padding: 0 }} onClick={() => setSelected(new Set(allKeys))}>
                    Semua
                  </Button>
                  <Button type="link" size="small" style={{ padding: 0 }} onClick={() => setSelected(new Set())}>
                    Reset
                  </Button>
                </div>
              }
            />

            {presets && presets.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {presets.map((p) => {
                  const active = isPresetActive(p.columnKeys)
                  return (
                    <Button
                      key={p.key}
                      size="small"
                      type={active ? 'primary' : 'default'}
                      onClick={() => setSelected(new Set(p.columnKeys))}
                    >
                      {p.label}
                    </Button>
                  )
                })}
              </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))', gap: 6 }}>
              {columns.map((c, i) => {
                const key = allKeys[i]
                const active = selected.has(key)
                return (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={active}
                    onClick={() =>
                      setSelected((prev) => {
                        const next = new Set(prev)
                        if (next.has(key)) next.delete(key)
                        else next.add(key)
                        return next
                      })
                    }
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 6,
                      minHeight: isMobile ? 44 : 30,
                      padding: '5px 10px',
                      borderRadius: 8,
                      border: `1px solid ${active ? token.colorPrimary : token.colorBorderSecondary}`,
                      background: active ? token.colorPrimaryBg : token.colorBgContainer,
                      color: active ? token.colorPrimary : token.colorText,
                      fontSize: 12.5,
                      textAlign: 'left',
                      cursor: 'pointer',
                      transition: 'border-color 0.15s ease, background 0.15s ease',
                    }}
                  >
                    <span
                      aria-hidden
                      style={{ width: 12, display: 'inline-flex', justifyContent: 'center', flexShrink: 0 }}
                    >
                      {active ? <CheckOutlined style={{ fontSize: 11 }} /> : null}
                    </span>
                    <span
                      style={{
                        minWidth: 0,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                        fontWeight: active ? 600 : 400,
                      }}
                    >
                      {c.header}
                    </span>
                  </button>
                )
              })}
            </div>
            {selectedCols.length === 0 && (
              <Typography.Text type="danger" style={{ fontSize: 12 }}>
                Pilih minimal satu kolom untuk melanjutkan.
              </Typography.Text>
            )}
          </motion.div>
        )}

        <motion.div
          variants={pageShellItemVariants}
          transition={pageShellItemTransition}
          style={{ display: 'flex', flexDirection: 'column', gap: 8, minWidth: 0 }}
        >
          <ModalSection
            title="Pratinjau"
            style={{ marginBottom: 0 }}
            trailing={
              previewMeta ? (
                <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                  {previewMeta}
                </Typography.Text>
              ) : undefined
            }
          />
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={activeScopeKey}
              variants={swapVariants}
              initial="initial"
              animate="animate"
              exit="exit"
              transition={swapTransition}
            >
              {previewNode}
            </motion.div>
          </AnimatePresence>
          {!hasCustomExport && selectedCols.length > (isMobile ? 3 : PREVIEW_COLUMNS) && (
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
              Pratinjau {isMobile ? 3 : PREVIEW_COLUMNS} kolom pertama; seluruh kolom terpilih tetap ikut
              diekspor.
            </Typography.Text>
          )}
        </motion.div>
      </motion.div>
    </AppModal>
  )
}
