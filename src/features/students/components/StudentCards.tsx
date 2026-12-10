import { useState } from 'react'
import { BankOutlined, SafetyCertificateOutlined } from '@ant-design/icons'
import { QRCodeCanvas } from 'qrcode.react'
import { NisBarcode } from './NisBarcode'
import { barcodeValue, birthLine, checkUrl, formatCode } from '../card'
import { GENDER_LABEL } from '../status'
import { shortClassName } from '../../../shared/utils/className'
import type { Student } from '../types'

/**
 * Mengubah teks CAPS / campuran menjadi TitleCase rapi sambil menjaga singkatan
 * wilayah umum (RT, RW, Kec., Kab.) tetap terbaca wajar.
 *
 * Akronim dipertahankan: kata yang seluruhnya huruf besar dan panjang ≤ 5
 * ("MBS", "MTS", "NBM") dibiarkan apa adanya. Tanpa aturan ini "MBS Tanggul"
 * tercetak "Mbs Tanggul" — dokumen resmi tidak boleh mengubah nama lembaga.
 */
function toTitleCase(value?: string | null): string {
  const trimmed = value?.trim()
  if (!trimmed) return ''
  return trimmed
    .split(/\s+/)
    .map((raw) => {
      // Akronim: semua huruf besar, tanpa tanda baca, panjang 2-5 huruf.
      if (/^[A-Z]{2,5}$/.test(raw)) return raw
      // "RT 01/RW 01" memuat garis miring, jadi dicocokkan per potongan kata.
      const lower = raw.toLowerCase()
      if (/(^|\/)r[tw](\/|$)/.test(lower)) return raw.toUpperCase()
      return lower.replace(/^[a-z\u00C0-\u024F]/, (first) => first.toUpperCase())
    })
    .join(' ')
}

/**
 * Foto santri dengan fallback inisial. Dipakai kedua jenis kartu: saat foto
 * belum termuat atau gagal dimuat, inisial tetap tampil (bukan kotak kosong
 * yang tercetak).
 */
export function CardAvatar({
  student,
  photo,
  variant = 'student',
}: {
  student: Student
  photo?: string
  variant?: 'student' | 'portal'
}) {
  const [photoLoaded, setPhotoLoaded] = useState(false)
  const initial = student.name?.charAt(0).toUpperCase() ?? '?'
  const src = student.photo_url ?? photo

  return (
    <div className={`student-card-avatar ${variant === 'portal' ? 'student-card-avatar--portal' : ''}`}>
      {src ? (
        <img src={src} alt="" onLoad={() => setPhotoLoaded(true)} style={{ opacity: photoLoaded ? 1 : 0 }} />
      ) : null}
      <span className="student-card-avatar-initial" style={{ opacity: photoLoaded ? 0 : 1 }}>
        {initial}
      </span>
    </div>
  )
}

/**
 * Kop 3 baris Kartu Pelajar:
 * - Kiri: logo sekolah
 * - Tengah: Baris 1 "Kartu Pelajar", Baris 2 nama sekolah, Baris 3 alamat sekolah
 * - Kanan: logo lembaga (Dikdasmen / Tut Wuri Handayani)
 */
function BrandHead({
  title = 'Kartu Pelajar',
  schoolName,
  schoolAddress,
  logoUrl,
  institutionLogoUrl,
}: {
  title?: string
  schoolName: string
  schoolAddress?: string | null
  logoUrl?: string | null
  institutionLogoUrl?: string | null
}) {
  return (
    <div className="student-card-head student-card-head--kop">
      <div className="student-card-head-crest">
        {logoUrl ? (
          <img src={logoUrl} alt="" className="student-card-head-logo" />
        ) : (
          <BankOutlined aria-hidden="true" className="student-card-head-icon" />
        )}
      </div>

      <div className="student-card-head-center">
        <div className="student-card-head-kicker">{title}</div>
        <div className="student-card-head-name">{schoolName}</div>
        {schoolAddress?.trim() ? (
          <div className="student-card-head-address">{schoolAddress.trim()}</div>
        ) : null}
      </div>

      <div className="student-card-head-crest">
        {institutionLogoUrl ? (
          <img src={institutionLogoUrl} alt="" className="student-card-head-logo" />
        ) : (
          <SafetyCertificateOutlined aria-hidden="true" className="student-card-head-icon" />
        )}
      </div>
    </div>
  )
}

export interface StudentCardProps {
  student: Student
  /** Foto on-demand dari storage — dipakai bila `photo_url` kosong. */
  photo?: string
  /** Nama sekolah dari `school_settings`. */
  schoolName: string
  /** Alamat sekolah untuk baris ke-3 kop Kartu Pelajar. */
  schoolAddress?: string | null
  logoUrl?: string | null
  /** Logo lembaga di kanan kop (mis. Dikdasmen / Tut Wuri Handayani). */
  institutionLogoUrl?: string | null
  /** Data verifikasi cetak Kepala Sekolah (kanan bawah Kartu Pelajar). */
  printLocation?: string | null
  printDate?: string | null
  principalName?: string | null
  principalNbm?: string | null
  principalSignatureUrl?: string | null
}

/** Kartu Portal Santri: kode registrasi + QR masuk portal wali. PIN tidak dicetak. */
export function PortalCard({ student, photo, schoolName, logoUrl }: StudentCardProps) {
  return (
    <div className="student-id-card student-id-card--portal">
      <div className="portal-card-layout">
        <div className="portal-card-left">
          <div className="portal-card-head">
            <div className="portal-card-crest">
              {logoUrl ? (
                <img src={logoUrl} alt="" className="portal-card-logo" />
              ) : (
                <BankOutlined aria-hidden="true" className="portal-card-icon" />
              )}
            </div>
            <span className="portal-card-school">{schoolName}</span>
          </div>

          <div className="portal-card-identity">
            <CardAvatar student={student} photo={photo} variant="portal" />
            <div className="portal-card-identity-text">
              <div className="portal-card-eyebrow">Kartu Portal Santri</div>
              <div className="portal-card-name">{student.name}</div>
              <div className="portal-card-meta">
                {shortClassName(student.classes?.name ?? '') || '-'}
                {student.gender ? ` · ${GENDER_LABEL[student.gender]}` : ''}
              </div>
            </div>
          </div>

          <div className="portal-card-reg">
            <div className="portal-card-reg-label">Kode Registrasi Portal Wali</div>
            <div className="student-id-card-code">{formatCode(student.registration_code)}</div>
            <div className="student-id-card-pin">PIN diberikan terpisah</div>
          </div>
        </div>

        <div className="portal-card-right">
          <div className="student-id-card-qr">
            <QRCodeCanvas
              value={checkUrl(student.registration_code)}
              size={168}
              level="M"
              style={{ width: '16.5mm', height: '16.5mm', display: 'block' }}
            />
          </div>
          <div className="portal-card-qr-caption">
            Scan untuk masuk
            <br />
            portal wali
          </div>
          <div className="portal-card-qr-brand">laporanmu</div>
        </div>
      </div>
    </div>
  )
}

/**
 * Kartu Pelajar: kop 3 baris + identitas akademik + data pribadi (TitleCase) +
 * footer barcode ringkas & blok tanda tangan verifikasi cetak Kepala Sekolah.
 */
export function StudentIdCard({
  student,
  photo,
  schoolName,
  schoolAddress,
  logoUrl,
  institutionLogoUrl,
  printLocation,
  printDate,
  principalName,
  principalNbm,
  principalSignatureUrl,
}: StudentCardProps) {
  const barcode = barcodeValue(student)
  const nis = student.nis?.trim() || student.nisn?.trim() || '—'
  const ttl = toTitleCase(birthLine(student))
  const address = toTitleCase(student.address)
  const signDateLine = [printLocation?.trim(), printDate?.trim()].filter(Boolean).join(', ')

  return (
    <div className="student-id-card student-id-card--student">
      <BrandHead
        title="Kartu Pelajar"
        schoolName={schoolName}
        schoolAddress={schoolAddress}
        logoUrl={logoUrl}
        institutionLogoUrl={institutionLogoUrl}
      />
      <div className="student-id-card-body">
        <CardAvatar student={student} photo={photo} variant="student" />
        <div className="student-id-card-info">
          <div className="student-id-card-name">{student.name}</div>
          <dl className="student-id-card-fields">
            <div>
              <dt>NIS</dt>
              <dd className="is-mono">{nis}</dd>
            </div>
            <div>
              <dt>NISN</dt>
              <dd className="is-mono">{student.nisn?.trim() || '—'}</dd>
            </div>
            <div>
              <dt>Kelas</dt>
              <dd>{shortClassName(student.classes?.name ?? '') || '—'}</dd>
            </div>
            <div>
              <dt>TTL</dt>
              <dd>{ttl || '—'}</dd>
            </div>
            <div>
              <dt>Kelamin</dt>
              <dd>{student.gender ? GENDER_LABEL[student.gender] : '—'}</dd>
            </div>
            <div>
              <dt>Alamat</dt>
              <dd className="is-wrap" title={address || undefined}>
                {address || '—'}
              </dd>
            </div>
          </dl>
        </div>
      </div>
      <div className="student-id-card-foot student-id-card-foot--barcode">
        <div className="student-id-card-barcode-wrap">
          {barcode ? <NisBarcode value={barcode} /> : <span className="student-card-barcode-fallback">Kode belum diisi</span>}
        </div>
        <div className="student-card-sign">
          {signDateLine ? <div className="student-card-sign-date">{signDateLine}</div> : null}
          <div className="student-card-sign-role">Kepala Sekolah</div>
          <div className="student-card-sign-space">
            {principalSignatureUrl ? <img src={principalSignatureUrl} alt="" className="student-card-sign-img" /> : null}
          </div>
          <div className="student-card-sign-name">{principalName?.trim() || '________________________'}</div>
          {principalNbm?.trim() ? <div className="student-card-sign-nbm">NBM. {principalNbm.trim()}</div> : null}
        </div>
      </div>
    </div>
  )
}
