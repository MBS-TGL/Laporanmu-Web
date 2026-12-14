import { useMemo, useState } from 'react'
import {
  App,
  AutoComplete,
  Button,
  Grid,
  Pagination,
  Progress,
  Segmented,
  Select,
  Tag,
  theme,
  Tooltip,
  Typography,
  Upload,
} from 'antd'
import {
  CameraOutlined,
  CloseOutlined,
  LoadingOutlined,
  PlusOutlined,
} from '@ant-design/icons'
import { AppModal } from '../../../shared/components/AppModal'
import { ModalFooter } from '../../../shared/components/ModalFooter'
import { UploadDropzone } from '../../../shared/components/UploadDropzone'
import { compressImage } from '../../../shared/utils/imageCompress'
import { useStudents, useUpdateStudentPhoto } from '../hooks'
import type { Student } from '../types'

const { Text } = Typography

/** Sisi terpanjang thumbnail preview; cukup tajam untuk kartu grid tanpa berat. */
const PREVIEW_MAX_PX = 480
const PREVIEW_QUALITY = 0.7

/**
 * Preview memakai thumbnail kecil, bukan file asli (foto ponsel bisa 3-10 MB
 * per file). File asli tetap disimpan untuk kompresi + upload.
 */
async function makePreview(file: File): Promise<string> {
  try {
    if (typeof createImageBitmap !== 'function') return URL.createObjectURL(file)
    const bitmap = await createImageBitmap(file)
    const scale = Math.min(1, PREVIEW_MAX_PX / Math.max(bitmap.width, bitmap.height))
    const width = Math.max(1, Math.round(bitmap.width * scale))
    const height = Math.max(1, Math.round(bitmap.height * scale))
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) {
      bitmap.close()
      return URL.createObjectURL(file)
    }
    // Latar putih: JPEG tidak punya transparansi (foto ID selalu berlatar).
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, width, height)
    ctx.drawImage(bitmap, 0, 0, width, height)
    bitmap.close()
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', PREVIEW_QUALITY),
    )
    return blob ? URL.createObjectURL(blob) : URL.createObjectURL(file)
  } catch {
    return URL.createObjectURL(file)
  }
}

/** Pilihan cepat jumlah foto per halaman; kelipatan 3 agar grid tetap rapi. */
const PAGE_SIZE_PRESETS = [9, 12, 18, 24, 30, 36, 48, 60]

interface PhotoModalProps {
  open: boolean
  onClose: () => void
}

type EntryStatus = 'idle' | 'uploading' | 'success' | 'error'

interface PhotoEntry {
  uid: string
  fileName: string
  file: File
  previewUrl: string
  studentId?: string
  matched: boolean
  status: EntryStatus
  error?: string
}

function norm(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, '')
}

function autoMatch(fileName: string, students: Student[]): string | undefined {
  const base = fileName.replace(/\.[^.]+$/, '')
  const key = norm(base)
  if (!key) return undefined
  return students.find(
    (s) =>
      (s.nisn && norm(s.nisn) === key) ||
      (s.nis && norm(s.nis) === key) ||
      norm(s.registration_code) === key ||
      norm(s.name) === key,
  )?.id
}

/** Update foto siswa secara massal — nama file dicocokkan ke NISN/kode/nama */
export function PhotoModal({ open, onClose }: PhotoModalProps) {
  const { message } = App.useApp()
  const { token } = theme.useToken()
  const screens = Grid.useBreakpoint()
  const [entries, setEntries] = useState<PhotoEntry[]>([])
  const [uploading, setUploading] = useState(false)
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null)
  const [filter, setFilter] = useState<'all' | 'review'>('all')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(9)
  const [pageSizeInput, setPageSizeInput] = useState('9')
  const updatePhotoMutation = useUpdateStudentPhoto()

  // ambil semua siswa aktif untuk pencocokan
  const studentsQuery = useStudents({ page: 1, pageSize: 1000 }, { enabled: open })
  const students = useMemo(() => studentsQuery.data?.data ?? [], [studentsQuery.data])

  const studentOptions = useMemo(
    () =>
      students.map((s) => ({
        value: s.id,
        label: `${s.name}${s.nisn ? ` · ${s.nisn}` : ''}${s.classes?.name ? ` · ${s.classes.name}` : ''}`,
      })),
    [students],
  )

  // ─── Status per entri ──────────────────────────────────────────────────────
  // Duplikat = entri ke-2+ dengan siswa sama (yang pertama menang, sisanya
  // dikecualikan dari upload agar tidak saling menimpa)
  const duplicateUidSet = useMemo(() => {
    const seen = new Set<string>()
    const dups = new Set<string>()
    for (const e of entries) {
      if (!e.studentId) continue
      if (seen.has(e.studentId)) dups.add(e.uid)
      else seen.add(e.studentId)
    }
    return dups
  }, [entries])

  const isDuplicate = (entry: PhotoEntry) => duplicateUidSet.has(entry.uid)

  const stateOf = (entry: PhotoEntry): 'success' | 'error' | 'duplicate' | 'unmatched' | 'matched' => {
    if (entry.status === 'success') return 'success'
    if (isDuplicate(entry)) return 'duplicate'
    if (!entry.studentId) return 'unmatched'
    if (entry.status === 'error') return 'error'
    return 'matched'
  }

  /** Perlu perhatian: belum teridentifikasi, duplikat, atau gagal */
  const needsReview = (entry: PhotoEntry) =>
    stateOf(entry) === 'unmatched' || stateOf(entry) === 'duplicate' || stateOf(entry) === 'error'

  /** Target upload: teridentifikasi, belum sukses, bukan duplikat */
  const targets = useMemo(
    () => entries.filter((e) => e.studentId && e.status !== 'success' && !isDuplicate(e)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [entries, duplicateUidSet],
  )

  const errorCount = entries.filter((e) => stateOf(e) === 'error').length
  const successCount = entries.filter((e) => e.status === 'success').length
  const reviewCount = entries.filter(needsReview).length
  const allFailed = targets.length > 0 && targets.every((t) => t.status === 'error')

  const visibleEntries = filter === 'all' ? entries : entries.filter(needsReview)
  // Halaman dihitung turunan: filter/penghapusan bisa menyusutkan daftar tanpa
  // perlu setState di dalam effect. Nilai `page` hanya berubah lewat kontrol.
  const totalPages = Math.max(1, Math.ceil(visibleEntries.length / pageSize))
  const currentPage = Math.min(page, totalPages)
  const pagedEntries = visibleEntries.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize,
  )

  // ─── Aksi ──────────────────────────────────────────────────────────────────
  const handleBeforeUpload = (file: File) => {
    const studentId = autoMatch(file.name, students)
    const uid = `${file.name}-${file.lastModified}-${Math.random().toString(36).slice(2, 8)}`
    // Entri tampil langsung (placeholder), thumbnail menyusul agar batch besar
    // tidak menahan dialog.
    setEntries((prev) => [
      ...prev,
      {
        uid,
        fileName: file.name,
        file,
        previewUrl: '',
        studentId,
        matched: studentId !== undefined,
        status: 'idle',
      },
    ])
    void makePreview(file).then((previewUrl) => {
      setEntries((prev) => {
        if (!prev.some((e) => e.uid === uid)) {
          URL.revokeObjectURL(previewUrl)
          return prev
        }
        return prev.map((e) => (e.uid === uid ? { ...e, previewUrl } : e))
      })
    })
    return false // cegah upload otomatis antd
  }

  const handleRemove = (uid: string) => {
    setEntries((prev) => {
      const target = prev.find((e) => e.uid === uid)
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl)
      return prev.filter((e) => e.uid !== uid)
    })
  }

  const handleRemoveUnmatched = () => {
    setEntries((prev) => {
      prev.forEach((e) => {
        if (needsReview(e) && stateOf(e) !== 'error' && e.previewUrl) {
          URL.revokeObjectURL(e.previewUrl)
        }
      })
      return prev.filter((e) => !needsReview(e) || stateOf(e) === 'error')
    })
  }

  const handleClear = () => {
    entries.forEach((e) => {
      if (e.previewUrl) URL.revokeObjectURL(e.previewUrl)
    })
    setEntries([])
    setPage(1)
  }

  const handleClose = () => {
    entries.forEach((e) => {
      if (e.previewUrl) URL.revokeObjectURL(e.previewUrl)
    })
    setEntries([])
    setProgress(null)
    setFilter('all')
    setPage(1)
    onClose()
  }

  /** Upload berurutan dengan status per entri — yang gagal TETAP di daftar
      lengkap dengan pesan errornya supaya bisa diperbaiki lalu di-retry. */
  const runUpload = async (list: PhotoEntry[]) => {
    if (list.length === 0) return
    setUploading(true)
    setProgress({ done: 0, total: list.length })
    const targetUids = new Set(list.map((t) => t.uid))
    setEntries((prev) =>
      prev.map((e) =>
        targetUids.has(e.uid) ? { ...e, status: 'uploading', error: undefined } : e,
      ),
    )

    let ok = 0
    let fail = 0
    for (const target of list) {
      try {
        const photoUrl = await compressImage(target.file)
        await updatePhotoMutation.mutateAsync({ id: target.studentId!, photoUrl })
        ok += 1
        setEntries((prev) =>
          prev.map((e) => (e.uid === target.uid ? { ...e, status: 'success', error: undefined } : e)),
        )
      } catch (err) {
        fail += 1
        const msg = err instanceof Error ? err.message : 'Gagal memperbarui foto'
        setEntries((prev) => prev.map((e) => (e.uid === target.uid ? { ...e, status: 'error', error: msg } : e)))
      }
      setProgress((p) => (p ? { ...p, done: p.done + 1 } : p))
    }

    setUploading(false)
    setProgress(null)
    if (fail === 0) message.success(`${ok} foto berhasil diperbarui`)
    else message.warning(`${ok} berhasil, ${fail} gagal, perbaiki lalu coba lagi`)
  }

  const handlePrimary = () => void runUpload(targets)

  /**
   * Ukuran halaman bisa dipilih dari preset atau diketik bebas (3-200).
   * Nilai di-commit saat Enter/blur/pilih agar mengetik "1" tidak langsung
   * mengubah grid menjadi satu kolom.
   */
  const commitPageSize = (raw?: string) => {
    const next = Number.parseInt(raw ?? pageSizeInput, 10)
    if (!Number.isFinite(next)) {
      setPageSizeInput(String(pageSize))
      return
    }
    const clamped = Math.min(200, Math.max(3, next))
    if (clamped !== pageSize) {
      setPageSize(clamped)
      setPage(1)
    }
    setPageSizeInput(String(clamped))
  }

  // ─── Render ────────────────────────────────────────────────────────────────
  /** Warna dan label ringkas untuk titik status di kartu (bukan tag lebar). */
  const statusOf = (entry: PhotoEntry) => {
    switch (stateOf(entry)) {
      case 'success':
        return { color: token.colorSuccess, label: 'Tersimpan' }
      case 'duplicate':
        return { color: token.colorError, label: 'Duplikat' }
      case 'error':
        return { color: token.colorError, label: 'Gagal' }
      case 'unmatched':
        return { color: token.colorWarning, label: 'Belum cocok' }
      default:
        return { color: token.colorSuccess, label: 'Cocok' }
    }
  }

  const cardBorder = (entry: PhotoEntry) => {
    const state = stateOf(entry)
    if (state === 'success') return token.colorSuccessBorder
    if (state === 'error' || state === 'duplicate') return token.colorErrorBorder
    if (state === 'unmatched') return token.colorWarningBorder
    return token.colorBorderSecondary
  }

  const footerSummary = () => {
    if (uploading && progress) return `Mengunggah ${progress.done}/${progress.total}…`
    if (entries.length === 0) return ' '
    if (allFailed) return `${targets.length} foto gagal, coba lagi`
    const parts = [`${targets.length} dari ${entries.length} foto siap diperbarui`]
    if (errorCount > 0) parts.push(`${errorCount} gagal`)
    if (reviewCount > 0) parts.push(`${reviewCount} perlu ditinjau`)
    return parts.join(' · ')
  }

  return (
    <AppModal
      open={open}
      onCancel={handleClose}
      width={960}
      icon={<CameraOutlined />}
      title="Bulk Foto"
      subtitle="Perbarui foto santri secara massal berdasarkan NISN"
      footer={
        <ModalFooter
          left={<Text type="secondary" style={{ fontSize: 12 }}>{footerSummary()}</Text>}
          onCancel={handleClose}
          cancelText="Tutup"
          onOk={handlePrimary}
          okText={allFailed ? `Coba Lagi (${targets.length})` : `Perbarui ${targets.length > 0 ? `${targets.length} ` : ''}Foto`}
          okDisabled={targets.length === 0}
          okLoading={uploading}
        />
      }
    >
      {/* Dropzone — menyusut jadi satu baris saat daftar sudah terisi */}
      {entries.length === 0 ? (
        <div style={{ marginBottom: 4 }}>
          <UploadDropzone
            multiple
            accept="image/*"
            disabled={uploading}
            icon={<CameraOutlined />}
            title="Klik atau seret banyak foto ke sini"
            hint="Nama file dicocokkan otomatis ke NISN, NIS, kode registrasi, atau nama santri."
            action={<Button>Pilih File Foto…</Button>}
            beforeUpload={(file) => {
              handleBeforeUpload(file)
              return false
            }}
          />
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              gap: 4,
              marginTop: 8,
              fontSize: 12,
              color: token.colorTextTertiary,
            }}
          >
            <span>Contoh: 0125481703.jpg · Ahmad Fauzi.jpg</span>
            <span>JPG/PNG · kompres otomatis &lt; 450 KB</span>
          </div>
        </div>
      ) : (
        <Upload.Dragger
          multiple
          accept="image/*"
          showUploadList={false}
          disabled={uploading}
          beforeUpload={(file) => {
            handleBeforeUpload(file)
            return false
          }}
          style={{ marginBottom: 12 }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              padding: '2px 0',
              color: token.colorTextSecondary,
              fontSize: 13,
            }}
          >
            <PlusOutlined />
            Tambah foto lagi, klik atau seret ke sini
          </div>
        </Upload.Dragger>
      )}

      {/* Progress agregat */}
      {progress && (
        <div style={{ marginBottom: 12 }}>
          <Progress
            percent={Math.round((progress.done / progress.total) * 100)}
            size="small"
            status="active"
          />
        </div>
      )}

      {/* Bar statistik + kontrol — hanya saat ada entri */}
      {entries.length > 0 && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 8,
            marginBottom: 12,
          }}
        >
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <Tag style={{ borderRadius: 999 }}>Total {entries.length}</Tag>
            <Tag color="green" style={{ borderRadius: 999 }}>
              Siap {targets.length}
            </Tag>
            {reviewCount > 0 && (
              <Tag color="orange" style={{ borderRadius: 999 }}>
                Perlu ditinjau {reviewCount}
              </Tag>
            )}
            {successCount > 0 && (
              <Tag color="green" style={{ borderRadius: 999 }}>
                Berhasil {successCount}
              </Tag>
            )}
            {errorCount > 0 && (
              <Tag color="red" style={{ borderRadius: 999 }}>
                Gagal {errorCount}
              </Tag>
            )}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Segmented
              size="small"
              value={filter}
              onChange={(v) => {
                setFilter(v as 'all' | 'review')
                setPage(1)
              }}
              options={[
                { value: 'all', label: 'Semua' },
                { value: 'review', label: `Perlu ditinjau${reviewCount > 0 ? ` (${reviewCount})` : ''}` },
              ]}
            />
            {reviewCount > 0 && (
              <Button
                size="small"
                type="text"
                icon={<CloseOutlined />}
                disabled={uploading}
                onClick={handleRemoveUnmatched}
              >
                Hapus perlu ditinjau
              </Button>
            )}
            <Button size="small" type="text" danger icon={<CloseOutlined />} disabled={uploading} onClick={handleClear}>
              Kosongkan
            </Button>
          </div>
        </div>
      )}

      {/* Galeri foto: kartu ringkas, 4 kolom di layar lebar agar tidak berat */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns:
            screens.md === false
              ? '1fr'
              : screens.lg
                ? 'repeat(4, minmax(0, 1fr))'
                : 'repeat(3, minmax(0, 1fr))',
          gap: 10,
        }}
      >
        {pagedEntries.map((entry) => {
          const state = stateOf(entry)
          const student = entry.studentId ? students.find((s) => s.id === entry.studentId) : null
          const locked = entry.status === 'success' || entry.status === 'uploading'
          const status = statusOf(entry)
          return (
            <div
              key={entry.uid}
              style={{
                border: `1px solid ${cardBorder(entry)}`,
                borderRadius: 12,
                overflow: 'hidden',
                background: token.colorBgContainer,
                opacity: state === 'duplicate' ? 0.78 : undefined,
              }}
            >
              <div style={{ position: 'relative', background: token.colorFillQuaternary }}>
                {entry.previewUrl ? (
                  <img
                    src={entry.previewUrl}
                    alt={entry.fileName}
                    loading="lazy"
                    decoding="async"
                    draggable={false}
                    style={{
                      display: 'block',
                      width: '100%',
                      aspectRatio: '4 / 3',
                      objectFit: 'cover',
                    }}
                  />
                ) : (
                  <div
                    style={{
                      display: 'grid',
                      placeItems: 'center',
                      width: '100%',
                      aspectRatio: '4 / 3',
                      color: token.colorTextTertiary,
                    }}
                  >
                    <LoadingOutlined />
                  </div>
                )}
                <Button
                  type="text"
                  size="small"
                  shape="circle"
                  aria-label={`Hapus ${entry.fileName}`}
                  icon={<CloseOutlined />}
                  disabled={uploading}
                  onClick={() => handleRemove(entry.uid)}
                  style={{
                    position: 'absolute',
                    top: 8,
                    right: 8,
                    color: '#fff',
                    background: 'rgba(15, 23, 42, 0.55)',
                  }}
                />
                {entry.status === 'uploading' && (
                  <div
                    style={{
                      position: 'absolute',
                      inset: 0,
                      display: 'grid',
                      placeItems: 'center',
                      background: 'rgba(15, 23, 42, 0.45)',
                      color: '#fff',
                    }}
                  >
                    <LoadingOutlined style={{ fontSize: 22 }} />
                  </div>
                )}
              </div>

              <div style={{ padding: 8, display: 'grid', gap: 4 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span
                    title={entry.fileName}
                    style={{
                      flex: 1,
                      minWidth: 0,
                      fontSize: 12,
                      fontWeight: 600,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {entry.fileName}
                  </span>
                  <Tooltip title={entry.status === 'uploading' ? 'Mengunggah…' : status.label}>
                    <span
                      role="img"
                      aria-label={entry.status === 'uploading' ? 'Mengunggah' : status.label}
                      style={{
                        width: 8,
                        height: 8,
                        borderRadius: '50%',
                        flexShrink: 0,
                        background: entry.status === 'uploading' ? token.colorTextTertiary : status.color,
                      }}
                    />
                  </Tooltip>
                </div>

                <Select
                  size="small"
                  showSearch
                  allowClear
                  aria-label={`Santri untuk ${entry.fileName}`}
                  placeholder="Pilih santri"
                  optionFilterProp="label"
                  style={{ width: '100%' }}
                  value={entry.studentId}
                  disabled={locked}
                  options={studentOptions}
                  onChange={(v) =>
                    setEntries((prev) =>
                      prev.map((e) =>
                        e.uid === entry.uid
                          ? { ...e, studentId: v, matched: v !== undefined, status: 'idle', error: undefined }
                          : e,
                      ),
                    )
                  }
                />

                {entry.status === 'uploading' && (
                  <div style={{ fontSize: 11.5, color: token.colorTextTertiary }}>Mengunggah…</div>
                )}
                {state === 'success' && (
                  <div style={{ fontSize: 11.5, color: token.colorSuccess }}>Tersimpan</div>
                )}
                {entry.status === 'error' && entry.error && (
                  <div style={{ fontSize: 11.5, color: token.colorError }}>{entry.error}</div>
                )}
                {state === 'duplicate' && student && (
                  <div style={{ fontSize: 11.5, color: token.colorError }}>
                    Duplikat dari foto lain untuk {student.name}
                  </div>
                )}
                {state === 'unmatched' && (
                  <div style={{ fontSize: 11, color: token.colorWarning }}>Belum cocok</div>
                )}
              </div>
            </div>
          )
        })}
      </div>

      {visibleEntries.length > PAGE_SIZE_PRESETS[0] && (
        <div
          style={{
            position: 'sticky',
            bottom: 0,
            zIndex: 2,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexWrap: 'wrap',
            gap: 10,
            marginTop: 12,
            padding: '8px 0',
            background: token.colorBgContainer,
          }}
        >
          {visibleEntries.length > pageSize && (
            <Pagination
              size="small"
              current={currentPage}
              pageSize={pageSize}
              total={visibleEntries.length}
              showSizeChanger={false}
              onChange={(next) => setPage(next)}
              showTotal={(total, range) => `${range[0]}-${range[1]} dari ${total} foto`}
            />
          )}
          <span style={{ fontSize: 12, color: token.colorTextSecondary }}>Foto per halaman</span>
          <AutoComplete
            size="small"
            aria-label="Jumlah foto per halaman"
            value={pageSizeInput}
            options={PAGE_SIZE_PRESETS.map((size) => ({
              value: String(size),
              label: `${size} / halaman`,
            }))}
            onChange={(value) => setPageSizeInput(value)}
            onSelect={(value) => commitPageSize(value)}
            onBlur={() => commitPageSize()}
            onInputKeyDown={(event) => {
              if (event.key === 'Enter') commitPageSize()
            }}
            style={{ width: 92 }}
          />
        </div>
      )}

      {entries.length > 0 && visibleEntries.length === 0 && (
        <div
          style={{
            textAlign: 'center',
            padding: '16px 0',
            color: token.colorTextTertiary,
            fontSize: 13,
          }}
        >
          Tidak ada foto yang perlu ditinjau, semua siap
        </div>
      )}
    </AppModal>
  )
}
