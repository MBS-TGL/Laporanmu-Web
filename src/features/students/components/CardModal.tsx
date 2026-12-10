import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { App, Button, Popconfirm, Radio, Tag, Typography } from 'antd'
import { CopyOutlined, IdcardOutlined, KeyOutlined, PrinterOutlined } from '@ant-design/icons'
import dayjs from 'dayjs'
import { AppModal } from '../../../shared/components/AppModal'
import { ModalFooter } from '../../../shared/components/ModalFooter'
import { ModalNotice } from '../../../shared/components/ModalNotice'
import { useSchoolSettings } from '../../report-cards/hooks'
import { useActiveSigners } from '../../organization/hooks'
import { useGenerateStudentPins, useStudentPhotos } from '../hooks'
import { PortalCard, StudentIdCard } from './StudentCards'
import type { Student } from '../types'

/** Maksimum kartu dirender/cetak sekali — hindari halaman cetak ribuan */
const MAX_CARDS = 500

/**
 * Dua jenis kartu dari satu alur cetak:
 *   - `portal`  : kode registrasi + QR masuk portal wali (kartu lama);
 *   - `pelajar` : identitas akademik + barcode NIS (kartu pelajar).
 * Keduanya berbagi ukuran ID-1, alur cetak, dan pemilih cakupan.
 */
export type CardKind = 'portal' | 'pelajar'

const CARD_TITLE: Record<CardKind, string> = {
  portal: 'Kartu Portal Santri',
  pelajar: 'Kartu Pelajar',
}

const CARD_SUBTITLE: Record<CardKind, string> = {
  portal: 'Berisi kode registrasi dan QR untuk masuk portal wali',
  pelajar: 'Berisi NIS, kelas, tahun ajaran, dan barcode NIS',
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
  const [kind, setKind] = useState<CardKind>('portal')

  const schoolQuery = useSchoolSettings()
  const schoolName = schoolQuery.data?.school_name?.trim() || 'Laporanmu'
  const logoUrl = schoolQuery.data?.logo_url ?? null
  const institutionLogoUrl = schoolQuery.data?.agency_logo_url?.trim() || null
  const schoolAddress =
    schoolQuery.data?.school_address?.trim() ||
    [schoolQuery.data?.school_address_line1, schoolQuery.data?.school_address_line2]
      .map((line) => line?.trim())
      .filter(Boolean)
      .join(', ') ||
    null
  const printLocation = schoolQuery.data?.school_town?.trim() || null

  // Kepala sekolah untuk blok verifikasi cetak. `found: false` = jabatan belum
  // ditetapkan; kartu mencetak garis kosong, bukan nama karangan.
  const signersQuery = useActiveSigners()
  const kepala = signersQuery.data?.kepala
  const principalName = kepala?.found ? kepala.name : null
  const principalNbm = kepala?.found ? kepala.nbm : null

  // Foto on-demand hanya saat modal cetak terbuka
  const photosQuery = useStudentPhotos(open ? students.map((s) => s.id) : [])
  const photos = photosQuery.data ?? {}
  // PIN baru hanya ada di state ini: setelah modal ditutup, PIN tidak bisa
  // ditampilkan lagi karena database hanya menyimpan hash.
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

  const isPortal = kind === 'portal'

  const copyNewPins = () => {
    const text = newPinRows.map((r) => `${r.name}\t${r.pin}`).join('\n')
    void navigator.clipboard
      .writeText(text)
      .then(() => message.success('PIN disalin'))
      .catch(() => message.error('Gagal menyalin PIN'))
  }

  const handleGenerate = (targets: Student[]) => {
    if (targets.length === 0) return
    generatePins.mutate(targets.map((s) => s.id), {
      onSuccess: (results) => {
        setNewPins((prev) => {
          const next = new Map(prev)
          for (const r of results) next.set(r.student_id, r.new_pin)
          return next
        })
        message.success(results.length === 1 ? 'PIN berhasil dibuat' : `${results.length} PIN berhasil dibuat`)
      },
      onError: (err: Error) => message.error(err.message || 'Gagal membuat PIN'),
    })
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

  const cards = visible.map((s) =>
    isPortal ? (
      <PortalCard key={s.id} student={s} photo={photos[s.id]} schoolName={schoolName} logoUrl={logoUrl} />
    ) : (
      <StudentIdCard
        key={s.id}
        student={s}
        photo={photos[s.id]}
        schoolName={schoolName}
        schoolAddress={schoolAddress}
        logoUrl={logoUrl}
        institutionLogoUrl={institutionLogoUrl}
        printLocation={printLocation}
        printDate={dayjs().format('D MMMM YYYY')}
        principalName={principalName}
        principalNbm={principalNbm}
      />
    ),
  )

  return (
    <AppModal
      open={open}
      onCancel={handleClose}
      width={760}
      title={CARD_TITLE[kind]}
      subtitle={CARD_SUBTITLE[kind]}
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
      <div style={{ marginBottom: 12 }}>
        <Radio.Group
          value={kind}
          onChange={(e) => setKind(e.target.value as CardKind)}
          optionType="button"
          buttonStyle="solid"
          aria-label="Jenis kartu"
          options={[
            { label: 'Kartu Portal', value: 'portal' },
            { label: 'Kartu Pelajar', value: 'pelajar' },
          ]}
        />
        <Typography.Text type="secondary" style={{ display: 'block', marginTop: 6, fontSize: 12 }}>
          {isPortal
            ? 'Untuk wali: berisi kode registrasi dan QR masuk portal. PIN tidak dicetak.'
            : 'Untuk identitas santri: NIS, kelas, tahun ajaran, dan barcode NIS. Tanpa QR portal.'}
        </Typography.Text>
      </div>

      {/* Aksi PIN hanya relevan untuk kartu portal — PIN adalah kunci masuk portal. */}
      {isPortal && newPins.size > 0 && (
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
          <ModalNotice tone="info" title={`Menampilkan ${MAX_CARDS} kartu pertama dari ${students.length} santri`}>
            Pilih lebih sedikit santri untuk mencetak semuanya.
          </ModalNotice>
        </div>
      )}

      {isPortal && students.length === 1 && visible[0] && (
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

      {isPortal && missingPin > 0 && students.length > 1 && (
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

      {isPortal && hasPinCount > 0 && students.length > 1 && (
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
