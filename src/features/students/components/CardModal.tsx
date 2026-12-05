import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { App, Button, Popconfirm, Tag, Typography } from 'antd'
import { CopyOutlined, IdcardOutlined, KeyOutlined, PrinterOutlined } from '@ant-design/icons'
import { QRCodeCanvas } from 'qrcode.react'
import { AppModal } from '../../../shared/components/AppModal'
import { ModalFooter } from '../../../shared/components/ModalFooter'
import { ModalNotice } from '../../../shared/components/ModalNotice'
import { useGenerateStudentPins, useStudentPhotos } from '../hooks'
import { GENDER_LABEL } from '../status'
import type { Student } from '../types'

/** Maksimum kartu dirender/cetak sekali kali — hindari halaman cetak ribuan */
const MAX_CARDS = 500

/** Kode registrasi → tampilan XXX-XXXX-XXXX (format sama dengan portal wali) */
function formatCode(raw: string): string {
  const clean = raw.replace(/-/g, '').toUpperCase().slice(0, 11)
  const parts = [clean.slice(0, 3), clean.slice(3, 7), clean.slice(7, 11)].filter(Boolean)
  return parts.join('-')
}

function checkUrl(student: Student): string {
  return `${window.location.origin}/check?code=${encodeURIComponent(student.registration_code)}`
}

/**
 * Foto siswa dengan fallback inisial — dipakai juga saat cetak:
 * jika foto gagal dimuat, inisial tetap tampil (bukan kotak kosong).
 */
function CardAvatar({ student, photo }: { student: Student; photo?: string }) {
  const [photoLoaded, setPhotoLoaded] = useState(false)
  const initial = student.name?.charAt(0).toUpperCase() ?? '?'
  const src = student.photo_url ?? photo

  return (
    <div className="student-id-card-avatar">
      {src ? (
        <img
          src={src}
          alt=""
          onLoad={() => setPhotoLoaded(true)}
          style={{ opacity: photoLoaded ? 1 : 0 }}
        />
      ) : null}
      <span style={{ opacity: photoLoaded ? 0 : 1 }}>{initial}</span>
    </div>
  )
}

interface CardModalProps {
  open: boolean
  onClose: () => void
  /** Siswa yang kartunya ditampilkan — dari aksi baris (1), seleksi massal, atau cetak massal */
  students: Student[]
}

export function CardModal({ open, onClose, students }: CardModalProps) {
  const { message } = App.useApp()
  const generatePins = useGenerateStudentPins()

  // A1: Ambil foto on-demand hanya saat modal cetak terbuka
  const photosQuery = useStudentPhotos(open ? students.map((s) => s.id) : [])
  const photos = photosQuery.data ?? {}
  // PIN baru dari generate hanya ada di state ini: setelah modal ditutup,
  // PIN tidak bisa ditampilkan lagi karena database hanya menyimpan hash.
  const [newPins, setNewPins] = useState<Map<string, string>>(new Map())

  const handleClose = () => {
    setNewPins(new Map())
    onClose()
  }

  const visible = students.slice(0, MAX_CARDS).map((s) => ({
    ...s,
    hasPin: Boolean(s.has_pin) || newPins.has(s.id),
  }))
  const overflow = students.length - visible.length
  const missingPinStudents = visible.filter((s) => !s.hasPin)
  const missingPin = missingPinStudents.length
  const hasPinCount = visible.length - missingPin
  const newPinRows = [...newPins.entries()].map(([id, pin]) => ({
    id,
    pin,
    name: students.find((s) => s.id === id)?.name ?? id,
  }))

  const copyNewPins = () => {
    const text = newPinRows.map((r) => `${r.name}\t${r.pin}`).join('\n')
    void navigator.clipboard
      .writeText(text)
      .then(() => message.success('PIN disalin'))
      .catch(() => message.error('Gagal menyalin PIN'))
  }

  const handleGenerate = (targets: Student[]) => {
    if (targets.length === 0) return
    generatePins.mutate(
      targets.map((s) => s.id),
      {
        onSuccess: (results) => {
          setNewPins((prev) => {
            const next = new Map(prev)
            for (const r of results) next.set(r.student_id, r.new_pin)
            return next
          })
          message.success(
            results.length === 1 ? 'PIN berhasil dibuat' : `${results.length} PIN berhasil dibuat`,
          )
        },
        onError: (err: Error) => message.error(err.message || 'Gagal membuat PIN'),
      },
    )
  }

  // Cetak via portal ke <body>: elemen kartu keluar dari struktur modal sehingga
  // posisi cetak selalu pojok kiri atas halaman (tidak ikut posisi/scroll modal)
  const [printing, setPrinting] = useState(false)
  useEffect(() => {
    if (!printing) return
    document.body.classList.add('printing-student-cards')
    const done = () => setPrinting(false)
    window.addEventListener('afterprint', done)
    const timer = window.setTimeout(() => window.print(), 120)
    return () => {
      document.body.classList.remove('printing-student-cards')
      window.removeEventListener('afterprint', done)
      window.clearTimeout(timer)
    }
  }, [printing])

  const cards = visible.map((s) => (
    <div className="student-id-card" key={s.id}>
      <div className="student-id-card-head">Kartu Portal Santri</div>
      <div className="student-id-card-body">
        <CardAvatar student={s} photo={photos[s.id]} />
        <div className="student-id-card-info">
          <div className="student-id-card-name">{s.name}</div>
          <div className="student-id-card-meta">
            {s.classes?.name ?? '-'}
            {s.gender ? ` · ${GENDER_LABEL[s.gender]}` : ''}
          </div>
          <div className="student-id-card-code">{formatCode(s.registration_code)}</div>
          <div className="student-id-card-pin">PIN diberikan terpisah</div>
        </div>
        <div className="student-id-card-qr">
          <QRCodeCanvas
            value={checkUrl(s)}
            size={168}
            level="M"
            style={{ width: '14.6mm', height: '14.6mm', display: 'block' }}
          />
        </div>
      </div>
      <div className="student-id-card-foot">Scan untuk masuk portal wali · laporanmu</div>
    </div>
  ))

  return (
    <AppModal
      open={open}
      onCancel={handleClose}
      width={760}
      title="Kartu Portal Santri"
      subtitle="Berisi kode registrasi dan QR untuk masuk portal wali"
      icon={<IdcardOutlined />}
      footer={
        <ModalFooter
          left={
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
              Ukuran kartu asli 85,6 × 54 mm (ID-1), tersusun 10 kartu per lembar A4, siap potong
            </Typography.Text>
          }
          onCancel={handleClose}
          cancelText="Tutup"
          onOk={() => {
            message.info('Gunakan kertas A4 & margin "Default" pada dialog cetak')
            setPrinting(true)
          }}
          okText="Cetak"
          okIcon={<PrinterOutlined />}
          okDisabled={visible.length === 0}
        />
      }
    >
      {newPins.size > 0 && (
        <div style={{ marginBottom: 12 }}>
          <ModalNotice
            tone="info"
            title={`${newPins.size} PIN baru dibuat dan hanya ditampilkan sekali`}
            action={
              <Button size="small" icon={<CopyOutlined />} onClick={copyNewPins}>
                Salin semua
              </Button>
            }
          >
            PIN tidak dicetak di kartu. Salin lalu sampaikan ke wali lewat kanal terpisah.
            <div style={{ marginTop: 8, display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {newPinRows.slice(0, 8).map((r) => (
                <Tag key={r.id} style={{ fontFamily: 'monospace', marginInlineEnd: 0 }}>
                  {r.name.split(' ')[0]}: {r.pin}
                </Tag>
              ))}
              {newPinRows.length > 8 && <span>+{newPinRows.length - 8} lainnya</span>}
            </div>
          </ModalNotice>
        </div>
      )}

      {overflow > 0 && (
        <div style={{ marginBottom: 12 }}>
          <ModalNotice
            tone="info"
            title={`Menampilkan ${MAX_CARDS} kartu pertama dari ${students.length} santri`}
          >
            Pilih lebih sedikit santri untuk mencetak semuanya.
          </ModalNotice>
        </div>
      )}

      {students.length === 1 && visible[0] && (
        <div style={{ marginBottom: 12, display: 'flex', justifyContent: 'flex-end' }}>
          {visible[0].hasPin ? (
            <Popconfirm
              title="Buat ulang PIN?"
              description="PIN lama berhenti berlaku, kartu yang sudah tercetak harus dicetak ulang."
              okText="Ya, Buat Ulang"
              cancelText="Batal"
              onConfirm={() => handleGenerate([visible[0]])}
            >
              <Button icon={<KeyOutlined />} loading={generatePins.isPending}>
                Buat Ulang PIN
              </Button>
            </Popconfirm>
          ) : (
            <Button
              type="primary"
              ghost
              icon={<KeyOutlined />}
              loading={generatePins.isPending}
              onClick={() => handleGenerate([visible[0]])}
            >
              Buat PIN
            </Button>
          )}
        </div>
      )}

      {missingPin > 0 && students.length > 1 && (
        <div style={{ marginBottom: 12 }}>
          <ModalNotice
            tone="warning"
            title={`${missingPin} santri belum memiliki PIN`}
            action={
              <Button
                size="small"
                type="primary"
                ghost
                icon={<KeyOutlined />}
                loading={generatePins.isPending}
                onClick={() => handleGenerate(missingPinStudents)}
              >
                Buat PIN untuk {missingPin} santri
              </Button>
            }
          >
            Wali memakai PIN untuk masuk ke portal, buat PIN sebelum kartu dibagikan.
          </ModalNotice>
        </div>
      )}

      {hasPinCount > 0 && students.length > 1 && (
        <div style={{ marginBottom: 12, textAlign: 'right' }}>
          <Popconfirm
            title="Buat ulang semua PIN?"
            description={`${hasPinCount} PIN yang sudah ada akan diganti, kartu tercetak harus dicetak ulang.`}
            okText="Ya, Buat Ulang Semua"
            cancelText="Batal"
            onConfirm={() => handleGenerate(visible)}
          >
            <Button size="small" icon={<KeyOutlined />} loading={generatePins.isPending}>
              Buat Ulang Semua PIN ({hasPinCount})
            </Button>
          </Popconfirm>
        </div>
      )}

      <div className="student-card-print-root">{cards}</div>

      {printing && createPortal(<div className="student-card-print-root is-printing">{cards}</div>, document.body)}
    </AppModal>
  )
}
