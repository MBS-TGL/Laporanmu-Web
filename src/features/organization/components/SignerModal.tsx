import { useMemo, useRef, useState } from 'react'
import { Alert, Button, Input, Select, theme } from 'antd'
import { SafetyCertificateOutlined, UploadOutlined } from '@ant-design/icons'
import { AppModal } from '../../../shared/components/AppModal'
import { ModalFooter } from '../../../shared/components/ModalFooter'
import { ModalNotice } from '../../../shared/components/ModalNotice'
import { primaryAssignmentFor, type SignerRow } from '../documentSigners'
import { compressSignatureImage } from '../signatureImage'
import type { PositionAssignment, StaffPosition } from '../types'

export interface SignerFormValues {
  positionId: string
  assignmentId: string | null
  decreeNo: string
  specimenDataUrl?: string
  removeSpecimen: boolean
  currentSignatureUrl: string | null
}

interface SignerModalProps {
  open: boolean
  row: SignerRow | null
  positions: StaffPosition[]
  assignments: PositionAssignment[]
  academicYearName?: string
  submitting: boolean
  onCancel: () => void
  onSubmit: (values: SignerFormValues) => void
}

export function SignerModal({
  open,
  row,
  positions,
  assignments,
  academicYearName,
  submitting,
  onCancel,
  onSubmit,
}: SignerModalProps) {
  return (
    <AppModal
      title="Atur Penanda Tangan & SK"
      subtitle={row ? `${row.document.label} · ${row.document.context}` : undefined}
      icon={<SafetyCertificateOutlined />}
      open={open && Boolean(row)}
      onCancel={onCancel}
      size="md"
      destroyOnHidden
      footer={null}
    >
      {row && (
        <SignerForm
          key={`${row.document.key}:${row.position?.id ?? 'none'}:${row.holder?.id ?? 'none'}`}
          row={row}
          positions={positions}
          assignments={assignments}
          academicYearName={academicYearName}
          submitting={submitting}
          onCancel={onCancel}
          onSubmit={onSubmit}
        />
      )}
    </AppModal>
  )
}

function SignerForm({
  row,
  positions,
  assignments,
  academicYearName,
  submitting,
  onCancel,
  onSubmit,
}: Omit<SignerModalProps, 'open'> & { row: SignerRow }) {
  const { token } = theme.useToken()
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const initialPositionId = row.position?.id ?? row.defaultPosition?.id ?? ''
  const initialHolder = primaryAssignmentFor(assignments, initialPositionId)
  const [positionId, setPositionId] = useState(initialPositionId)
  const [decreeNo, setDecreeNo] = useState(initialHolder?.decree_no ?? '')
  const [specimenMode, setSpecimenMode] = useState<'keep' | 'replace' | 'remove'>('keep')
  const [specimenDataUrl, setSpecimenDataUrl] = useState<string | null>(null)
  const [processing, setProcessing] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const holder = useMemo(
    () => primaryAssignmentFor(assignments, positionId),
    [assignments, positionId],
  )
  const currentSignatureUrl = holder?.signature_url?.trim() || null
  const previewUrl =
    specimenMode === 'remove'
      ? null
      : specimenMode === 'replace'
        ? specimenDataUrl
        : currentSignatureUrl
  const positionOptions = useMemo(
    () => positions.map((position) => ({ value: position.id, label: position.label })),
    [positions],
  )

  const handlePositionChange = (value: string) => {
    setPositionId(value)
    const nextHolder = primaryAssignmentFor(assignments, value)
    setDecreeNo(nextHolder?.decree_no ?? '')
    setSpecimenMode('keep')
    setSpecimenDataUrl(null)
    setError(null)
  }

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setError(null)
    setProcessing(true)
    try {
      const dataUrl = await compressSignatureImage(file)
      setSpecimenDataUrl(dataUrl)
      setSpecimenMode('replace')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memproses gambar')
    } finally {
      setProcessing(false)
    }
  }

  const handleSubmit = () => {
    if (!positionId) {
      setError('Pilih jabatan penanda tangan')
      return
    }
    if (processing) return
    onSubmit({
      positionId,
      assignmentId: holder?.id ?? null,
      decreeNo,
      specimenDataUrl:
        specimenMode === 'replace' && specimenDataUrl ? specimenDataUrl : undefined,
      removeSpecimen: specimenMode === 'remove',
      currentSignatureUrl,
    })
  }

  const labelStyle = {
    display: 'block',
    fontSize: 13,
    fontWeight: 600,
    color: token.colorText,
    marginBottom: 6,
  } as const

  const hintStyle = {
    display: 'block',
    fontSize: 12,
    color: token.colorTextTertiary,
    marginTop: 4,
  } as const

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {positions.length === 0 && (
        <ModalNotice tone="warning" title="Belum ada jabatan">
          Tambahkan jabatan di tab Struktur sebelum memetakan penanda tangan.
        </ModalNotice>
      )}

      <div>
        <label htmlFor="signer-position" style={labelStyle}>
          Jabatan penanda tangan
        </label>
        <Select
          id="signer-position"
          showSearch
          optionFilterProp="label"
          value={positionId || undefined}
          onChange={handlePositionChange}
          options={positionOptions}
          placeholder="Pilih jabatan"
          style={{ width: '100%' }}
          disabled={submitting || positions.length === 0}
        />
        <span style={hintStyle}>
          Jabatan ini yang dipakai sebagai penanda tangan dokumen pada periode terpilih.
        </span>
      </div>

      {!holder && (
        <ModalNotice tone="warning" title="Belum ada pemegang utama">
          Jabatan ini belum memiliki pemegang utama
          {academicYearName ? ` untuk tahun ajaran ${academicYearName}` : ''}. Tetapkan pemegang di
          tab Penugasan sebelum mengisi Nomor SK atau spesimen TTD.
        </ModalNotice>
      )}

      <div>
        <label htmlFor="signer-decree" style={labelStyle}>
          Nomor SK
        </label>
        <Input
          id="signer-decree"
          value={decreeNo}
          onChange={(event) => setDecreeNo(event.target.value)}
          maxLength={80}
          placeholder="Contoh: SK/014/MBS/VII/2026"
          disabled={!holder || submitting || processing}
        />
        <span style={hintStyle}>
          Nomor SK disimpan pada penugasan pemegang utama jabatan ini.
        </span>
      </div>

      <div>
        <span style={labelStyle}>Spesimen TTD</span>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            minHeight: 96,
            padding: 10,
            marginBottom: 8,
            borderRadius: 10,
            border: `1px dashed ${token.colorBorderSecondary}`,
            background: token.colorFillQuaternary,
          }}
        >
          {previewUrl ? (
            <img
              src={previewUrl}
              alt="Pratinjau spesimen tanda tangan"
              style={{ maxWidth: '100%', maxHeight: 90, objectFit: 'contain' }}
            />
          ) : (
            <span style={{ fontSize: 12.5, color: token.colorTextTertiary }}>
              {specimenMode === 'remove'
                ? 'Spesimen akan dihapus saat disimpan'
                : 'Belum ada spesimen'}
            </span>
          )}
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={handleFileChange}
            aria-label="Unggah gambar spesimen TTD"
            style={{ display: 'none' }}
          />
          <Button
            icon={<UploadOutlined />}
            onClick={() => fileInputRef.current?.click()}
            disabled={!holder || processing || submitting}
            loading={processing}
          >
            {previewUrl ? 'Ganti gambar' : 'Pilih gambar'}
          </Button>
          {previewUrl && (
            <Button
              type="text"
              danger
              disabled={processing || submitting}
              onClick={() => {
                setSpecimenDataUrl(null)
                setSpecimenMode('remove')
              }}
            >
              Hapus spesimen
            </Button>
          )}
        </div>
        <span style={hintStyle}>
          PNG berlatar transparan disarankan. Ukuran maksimal 3 MB.
        </span>
      </div>

      {error && (
        <Alert type="error" showIcon message={error} style={{ borderRadius: 10 }} />
      )}

      <ModalFooter
        onCancel={onCancel}
        cancelDisabled={submitting}
        onOk={handleSubmit}
        okText="Simpan"
        okDisabled={!positionId || processing}
        okLoading={submitting}
      />
    </div>
  )
}
