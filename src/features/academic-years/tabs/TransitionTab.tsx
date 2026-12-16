import { useMemo, useState } from 'react'
import {
  Alert,
  App,
  Button,
  Card,
  Checkbox,
  Empty,
  Select,
  Skeleton,
  Space,
  Tooltip,
  theme,
} from 'antd'
import {
  CopyOutlined,
  LockOutlined,
  ReloadOutlined,
  UnlockOutlined,
} from '@ant-design/icons'
import { useTabActions } from '../../../shared/components/ActionsSlot'
import { usePermissions } from '../../../shared/hooks/useProfile'
import {
  useAcademicYears,
  useLockAcademicYear,
  useUnlockAcademicYear,
} from '../hooks'
import {
  useCopyYearConfiguration,
  usePreviewYearConfiguration,
  useYearReadiness,
} from '../transition/hooks'
import {
  buildReadinessItems,
  canLockYear,
  pickDefaultTargetYear,
} from '../transition/readiness'
import type { CopyKey, CopyOptions, CopyPreview, CopyResult } from '../transition/types'

const COPY_ROWS: { key: CopyKey; label: string; unit: string }[] = [
  { key: 'slots', label: 'Slot Jam Pelajaran', unit: 'slot' },
  { key: 'classes', label: 'Rombel Kelas & Wali Kelas', unit: 'kelas' },
  { key: 'classSubjects', label: 'Mapel per Kelas & Guru Pengampu', unit: 'mapel' },
  { key: 'assignments', label: 'Penugasan Jabatan Organisasi', unit: 'penugasan' },
  { key: 'gradeConfig', label: 'Bobot Nilai', unit: 'konfigurasi' },
]

function copySummary(result: CopyResult, targetName: string): { tone: 'success' | 'warning'; text: string } {
  const labels: Record<CopyKey, string> = {
    slots: 'slot jam',
    classes: 'rombel',
    classSubjects: 'mapel',
    assignments: 'penugasan',
    gradeConfig: 'bobot nilai',
  }
  const parts: string[] = []
  const warnings: string[] = []
  for (const [key, part] of Object.entries(result) as [CopyKey, CopyResult[CopyKey]][]) {
    if (!part) continue
    parts.push(
      `${labels[key]} ${part.copied}${part.skipped ? ` (${part.skipped} dilewati)` : ''}`,
    )
    if (part.message) warnings.push(part.message)
  }
  if (warnings.length > 0) {
    return {
      tone: 'warning',
      text: `Salin ke ${targetName}: ${parts.join(', ') || 'tidak ada data'}. ${warnings[0]}`,
    }
  }
  return {
    tone: 'success',
    text: `Konfigurasi disalin ke ${targetName}: ${parts.join(', ') || 'tidak ada data'}.`,
  }
}

/** Tab "Transisi Semester" — checklist kunci + salin konfigurasi ke periode berikutnya. */
export function TransitionTab({ active }: { active: boolean }) {
  const { message, modal } = App.useApp()
  const { token } = theme.useToken()
  const { canWrite, canDelete } = usePermissions()
  const [yearId, setYearId] = useState<string | undefined>()
  const [targetYearId, setTargetYearId] = useState<string | undefined>()
  const [copyOptions, setCopyOptions] = useState<CopyOptions>({
    slots: true,
    classes: true,
    classSubjects: true,
    assignments: true,
    gradeConfig: true,
  })

  const yearsQuery = useAcademicYears({ page: 1, pageSize: 1000 })
  const years = useMemo(() => yearsQuery.data?.data ?? [], [yearsQuery.data])
  const activeYear = useMemo(() => years.find((y) => y.is_active) ?? years[0], [years])
  const selectedYearId = yearId ?? activeYear?.id
  const selectedYear = years.find((y) => y.id === selectedYearId)

  const readinessQuery = useYearReadiness(selectedYearId, Boolean(selectedYearId))
  const readiness = readinessQuery.data
  const items = useMemo(() => (readiness ? buildReadinessItems(readiness) : []), [readiness])
  const allReady = readiness ? canLockYear(readiness) : false

  const candidateYears = useMemo(
    () =>
      years
        .filter((year) => year.id !== selectedYearId)
        .sort((a, b) => (a.start_date ?? '').localeCompare(b.start_date ?? '')),
    [years, selectedYearId],
  )
  const autoTarget = useMemo(
    () => pickDefaultTargetYear(years, selectedYearId),
    [years, selectedYearId],
  )
  const targetYear = candidateYears.find((year) => year.id === targetYearId) ?? autoTarget

  const lockMutation = useLockAcademicYear()
  const unlockMutation = useUnlockAcademicYear()
  const copyMutation = useCopyYearConfiguration()
  const previewMutation = usePreviewYearConfiguration()

  const counts: Record<CopyKey, number> = {
    slots: readiness?.slotsCount ?? 0,
    classes: readiness?.classesCount ?? 0,
    classSubjects: readiness?.classSubjectsCount ?? 0,
    assignments: readiness?.assignmentsCount ?? 0,
    gradeConfig: readiness?.hasGradeConfig ? 1 : 0,
  }
  const selectedKeys = COPY_ROWS.filter(
    (row) => copyOptions[row.key] && counts[row.key] > 0,
  ).map((row) => row.key)

  const previewLines = (preview: CopyPreview) =>
    COPY_ROWS.filter((row) => selectedKeys.includes(row.key)).map((row) => {
      const part = preview[row.key]
      if (!part) return `${row.label}: tidak ada data`
      const skipped = part.skipped ? `, ${part.skipped} dilewati` : ''
      const note = part.message ? ` (${part.message})` : ''
      return `${row.label}: ${part.toCopy} akan disalin${skipped}${note}`
    })

  const handleCopy = async () => {
    if (!selectedYear || !targetYear) return
    try {
      const options: CopyOptions = {
        slots: selectedKeys.includes('slots'),
        classes: selectedKeys.includes('classes'),
        classSubjects: selectedKeys.includes('classSubjects'),
        assignments: selectedKeys.includes('assignments'),
        gradeConfig: selectedKeys.includes('gradeConfig'),
      }
      const preview = await previewMutation.mutateAsync({
        sourceYearId: selectedYear.id,
        targetYearId: targetYear.id,
        options,
      })
      const lines = previewLines(preview)
      const totalToCopy = Object.values(preview).reduce(
        (sum, part) => sum + (part?.toCopy ?? 0),
        0,
      )
      if (totalToCopy === 0) {
        message.warning(
          `Tidak ada data yang bisa disalin ke ${targetYear.name}. ${lines.join('; ')}`,
        )
        return
      }
      modal.confirm({
        title: `Salin konfigurasi ke ${targetYear.name}?`,
        content: (
          <div>
            <div style={{ marginBottom: 8 }}>
              Data yang sudah ada di periode tujuan tidak ditimpa.
            </div>
            <ul style={{ margin: 0, paddingLeft: 18 }}>
              {lines.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </div>
        ),
        okText: 'Ya, Salin',
        cancelText: 'Batal',
        onOk: async () => {
          try {
            const result = await copyMutation.mutateAsync({
              sourceYearId: selectedYear.id,
              targetYearId: targetYear.id,
              options,
            })
            const summary = copySummary(result, targetYear.name)
            if (summary.tone === 'success') message.success(summary.text)
            else message.warning(summary.text)
          } catch (err) {
            message.error(err instanceof Error ? err.message : 'Gagal menyalin konfigurasi')
          }
        },
      })
    } catch (err) {
      message.error(err instanceof Error ? err.message : 'Gagal memeriksa pratinjau salin')
    }
  }

  const tabActions = useTabActions(
    active,
    <Space wrap>
      <Select
        placeholder="Tahun ajaran"
        style={{ minWidth: 190 }}
        value={selectedYearId}
        onChange={(value) => {
          setYearId(value)
          setTargetYearId(undefined)
        }}
        loading={yearsQuery.isPending}
        options={years.map((y) => ({ value: y.id, label: y.name }))}
      />
      <Tooltip title="Muat ulang kesiapan">
        <Button
          aria-label="Muat ulang kesiapan"
          icon={<ReloadOutlined spin={readinessQuery.isFetching} />}
          onClick={() => void readinessQuery.refetch()}
        />
      </Tooltip>
    </Space>,
  )

  const panel = (
    <Card style={{ height: '100%' }}>
      {!selectedYearId ? (
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Pilih tahun ajaran terlebih dulu" />
      ) : readinessQuery.isPending ? (
        <Skeleton active paragraph={{ rows: 4 }} />
      ) : readinessQuery.isError ? (
        <Alert
          type="error"
          showIcon
          message="Gagal memuat kesiapan semester"
          description={(readinessQuery.error as Error)?.message}
          action={
            <Button size="small" onClick={() => void readinessQuery.refetch()}>
              Coba lagi
            </Button>
          }
        />
      ) : (
        <>
          <div style={{ fontSize: 15, fontWeight: 700 }}>
            1. Kesiapan Kunci {selectedYear?.name}
          </div>
          <div style={{ fontSize: 12.5, color: token.colorTextSecondary, marginTop: 2 }}>
            Pastikan data semester sudah final sebelum dikunci
          </div>

          <div
            style={{
              border: `1px solid ${token.colorBorderSecondary}`,
              borderRadius: 10,
              overflow: 'hidden',
              marginTop: 12,
              marginBottom: 14,
            }}
          >
            {items.map((item, index) => (
              <div
                key={item.key}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                  padding: '10px 12px',
                  borderTop: index === 0 ? undefined : `1px solid ${token.colorBorderSecondary}`,
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 13, fontWeight: 600 }}>{item.label}</div>
                  <div style={{ fontSize: 12, color: token.colorTextTertiary, marginTop: 2 }}>
                    {item.detail}
                  </div>
                </div>
                <span
                  style={{
                    fontSize: 12.5,
                    fontWeight: 600,
                    whiteSpace: 'nowrap',
                    color: item.complete ? token.colorSuccess : token.colorWarning,
                  }}
                >
                  {item.status}
                </span>
              </div>
            ))}
          </div>

          {selectedYear?.is_locked ? (
            <Space direction="vertical" style={{ width: '100%' }} size={8}>
              <Alert
                type="info"
                showIcon
                message={`${selectedYear.name} sudah dikunci`}
                description="Data periode ini bersifat read-only sampai kuncinya dibuka."
              />
              {canDelete && (
                <Button
                  block
                  icon={<UnlockOutlined />}
                  loading={unlockMutation.isPending}
                  onClick={() =>
                    modal.confirm({
                      title: `Buka kunci ${selectedYear.name}?`,
                      content: 'Periode ini akan bisa diedit lagi. Hanya lakukan untuk koreksi darurat.',
                      okText: 'Buka Kunci',
                      cancelText: 'Batal',
                      onOk: () =>
                        new Promise<void>((resolve) => {
                          unlockMutation.mutate(selectedYear.id, {
                            onSuccess: () => {
                              message.success(`${selectedYear.name} dibuka kembali`)
                              resolve()
                            },
                            onError: (err) => {
                              message.error(err.message || 'Gagal membuka kunci')
                              resolve()
                            },
                          })
                        }),
                    })
                  }
                >
                  Buka Kunci {selectedYear.name}
                </Button>
              )}
            </Space>
          ) : (
            <>
              <Button
                block
                icon={<LockOutlined />}
                disabled={!canDelete || !allReady}
                loading={lockMutation.isPending}
                onClick={() =>
                  modal.confirm({
                    title: `Kunci semester ${selectedYear?.name}?`,
                    content:
                      'Setelah dikunci, data rapor, absensi, nilai, dan keuangan periode ini tidak dapat diubah sampai kuncinya dibuka.',
                    okText: 'Kunci',
                    okButtonProps: { danger: true },
                    cancelText: 'Batal',
                    onOk: () =>
                      new Promise<void>((resolve) => {
                        if (!selectedYear) return resolve()
                        lockMutation.mutate(selectedYear.id, {
                          onSuccess: () => {
                            message.success(`${selectedYear.name} dikunci`)
                            resolve()
                          },
                          onError: (err) => {
                            message.error(err.message || 'Gagal mengunci semester')
                            resolve()
                          },
                        })
                      }),
                  })
                }
              >
                Kunci Semester {selectedYear?.name}
              </Button>
              {!allReady && (
                <div style={{ fontSize: 12, color: token.colorTextTertiary, marginTop: 8 }}>
                  {canDelete
                    ? 'Selesaikan semua butir checklist sebelum mengunci semester.'
                    : 'Hanya pengguna dengan izin hapus yang dapat mengunci semester.'}
                </div>
              )}
            </>
          )}
        </>
      )}
    </Card>
  )

  const copyPanel = (
    <Card style={{ height: '100%' }}>
      <div style={{ fontSize: 15, fontWeight: 700 }}>
        2. Salin Konfigurasi ke {targetYear?.name ?? 'periode berikutnya'}
      </div>
      <div style={{ fontSize: 12.5, color: token.colorTextSecondary, marginTop: 2 }}>
        Hindari input ulang struktur dasar saat pergantian semester
      </div>

      {candidateYears.length === 0 ? (
        <Alert
          type="warning"
          showIcon
          style={{ marginTop: 12 }}
          message="Belum ada tahun ajaran lain"
          description="Tambahkan periode berikutnya di tab Tahun & Semester terlebih dahulu."
        />
      ) : (
        <>
          <div style={{ marginTop: 12 }}>
            <Select
              style={{ width: '100%' }}
              placeholder="Pilih periode tujuan"
              value={targetYear?.id}
              onChange={setTargetYearId}
              options={candidateYears.map((year) => ({
                value: year.id,
                label: `${year.name}${year.is_locked ? ' (terkunci)' : ''}`,
              }))}
            />
          </div>

          <div
            style={{
              border: `1px solid ${token.colorBorderSecondary}`,
              borderRadius: 10,
              overflow: 'hidden',
              marginTop: 12,
              marginBottom: 14,
            }}
          >
            {COPY_ROWS.map((row, index) => {
              const count = counts[row.key]
              return (
                <div
                  key={row.key}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                    padding: '10px 12px',
                    borderTop: index === 0 ? undefined : `1px solid ${token.colorBorderSecondary}`,
                  }}
                >
                  <Checkbox
                    checked={copyOptions[row.key] && count > 0}
                    disabled={count === 0}
                    onChange={(e) =>
                      setCopyOptions((prev) => ({ ...prev, [row.key]: e.target.checked }))
                    }
                  >
                    {row.label}
                  </Checkbox>
                  <span
                    style={{
                      fontSize: 12,
                      color: token.colorTextTertiary,
                      fontVariantNumeric: 'tabular-nums',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {count} {row.unit}
                  </span>
                </div>
              )
            })}
          </div>

          {targetYear?.is_locked && (
            <Alert
              type="warning"
              showIcon
              style={{ marginBottom: 12 }}
              message="Periode tujuan terkunci"
              description="Buka kunci periode tujuan sebelum menyalin konfigurasi."
            />
          )}

          <Button
            type="primary"
            block
            icon={<CopyOutlined />}
            loading={previewMutation.isPending || copyMutation.isPending}
            disabled={
              !canWrite ||
              !targetYear ||
              targetYear.is_locked ||
              selectedKeys.length === 0 ||
              !selectedYearId
            }
            onClick={handleCopy}
          >
            Salin Data Terpilih ke {targetYear?.name ?? 'periode tujuan'}
          </Button>
          {!canWrite && (
            <div style={{ fontSize: 12, color: token.colorTextTertiary, marginTop: 8 }}>
              Butuh izin ubah untuk menyalin konfigurasi.
            </div>
          )}
        </>
      )}
    </Card>
  )

  return (
    <div>
      {tabActions}
      {yearsQuery.isError ? (
        <Alert
          type="error"
          showIcon
          message="Gagal memuat daftar tahun ajaran"
          description={(yearsQuery.error as Error)?.message}
          action={
            <Button size="small" onClick={() => void yearsQuery.refetch()}>
              Coba lagi
            </Button>
          }
        />
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
            gap: 16,
            alignItems: 'stretch',
          }}
        >
          {panel}
          {copyPanel}
        </div>
      )}
    </div>
  )
}
