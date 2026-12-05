import { Button, Skeleton } from 'antd'
import { PrinterOutlined } from '@ant-design/icons'
import { QRCodeSVG } from 'qrcode.react'
import { AppModal } from '../../../shared/components/AppModal'
import { ModalFooter } from '../../../shared/components/ModalFooter'
import { useActiveSigners } from '../../organization/hooks'
import { useSchoolSettings } from '../../report-cards/hooks'
import { specFor } from '../letters'
import type { OfficialLetter } from '../types'

interface PrintModalProps {
  open: boolean
  letter: OfficialLetter | null
  onClose: () => void
}

/**
 * Pratinjau cetak surat. Identitas lembaga dan penanda tangan dibaca dari
 * `school_settings` + struktur organisasi, bukan teks tetap: surat lama
 * mencetak "SMP MUHAMMADIYAH 4 TANGGUL" hardcoded, yang salah untuk
 * lembaga lain dan basi saat pejabat berganti.
 */
export function PrintModal({ open, letter, onClose }: PrintModalProps) {
  const schoolQuery = useSchoolSettings()
  const signersQuery = useActiveSigners()

  if (!letter) return null

  const school = schoolQuery.data
  const kepala = signersQuery.data?.kepala
  const signerName = kepala?.found ? kepala.name : (school?.headmaster_name_id ?? null)
  const signerTitle = kepala?.found ? kepala.title_id : (school?.headmaster_title_id ?? 'Kepala Sekolah')

  const verifyUrl = `${window.location.origin}/verify?token=${letter.verify_token}`
  const spec = specFor(letter.type)
  const isIncoming = letter.direction === 'incoming'

  return (
    <AppModal
      open={open}
      title="Pratinjau & Cetak Surat"
      subtitle="Dokumen final siap cetak"
      icon={<PrinterOutlined />}
      onCancel={onClose}
      width={760}
      footer={
        <ModalFooter
          onCancel={onClose}
          cancelText="Tutup"
          onOk={() => window.print()}
          okText="Cetak Dokumen"
          okIcon={<PrinterOutlined />}
        />
      }
    >
      <div
        className="docs-print-area"
        style={{
          background: '#fff',
          padding: '28px 34px',
          fontFamily: '"Times New Roman", serif',
          color: '#000',
          lineHeight: 1.6,
        }}
      >
        {/* Kop lembaga */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 14,
            borderBottom: '3px double #000',
            paddingBottom: 10,
            marginBottom: 18,
            textAlign: 'center',
          }}
        >
          {school?.logo_url ? (
            <img
              src={school.logo_url}
              alt=""
              width={54}
              height={54}
              style={{ objectFit: 'contain', flexShrink: 0 }}
            />
          ) : null}
          <div>
            <div style={{ fontSize: 17, fontWeight: 700, textTransform: 'uppercase' }}>
              {schoolQuery.isPending ? <Skeleton.Input active size="small" /> : (school?.school_name ?? 'LEMBAGA')}
            </div>
            {school?.school_address ? (
              <div style={{ fontSize: 11.5 }}>{school.school_address}</div>
            ) : null}
          </div>
        </div>

        {/* Kepala surat */}
        <div style={{ textAlign: 'center', marginBottom: 18 }}>
          <div style={{ fontSize: 15, fontWeight: 700, textTransform: 'uppercase', textDecoration: 'underline' }}>
            {spec.label}
          </div>
          <div style={{ fontSize: 12, fontVariantNumeric: 'tabular-nums' }}>
            Nomor: {letter.letter_no}
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16, marginBottom: 16, fontSize: 12.5 }}>
          <div>
            <div>
              <b>Perihal:</b> {letter.subject}
            </div>
            {letter.sender ? (
              <div>
                <b>Pengirim:</b> {letter.sender}
              </div>
            ) : null}
          </div>
          <div style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
            {formatLongDate(letter.issued_date)}
          </div>
        </div>

        {/* Tujuan */}
        <div style={{ marginBottom: 16, fontSize: 12.5 }}>
          {isIncoming ? (
            <>
              <div>Surat masuk dari:</div>
              <b>{letter.sender || letter.recipient || '-'}</b>
            </>
          ) : (
            <>
              <div>Kepada Yth.</div>
              <b>
                {letter.students?.name
                  ? `Bapak/Ibu Wali dari ${letter.students.name}`
                  : (letter.recipient ?? 'Bapak/Ibu')}
              </b>
              {letter.students?.classes?.name ? <div>{letter.students.classes.name}</div> : null}
              <div>di Tempat</div>
            </>
          )}
        </div>

        {/* Isi */}
        <div
          style={{
            textAlign: 'justify',
            marginBottom: 28,
            minHeight: 170,
            whiteSpace: 'pre-wrap',
            fontSize: 12.5,
          }}
        >
          {letter.body_text}
        </div>

        {/* Tanda tangan + QR */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: 32 }}>
          <div style={{ textAlign: 'center', fontSize: 10 }}>
            <QRCodeSVG value={verifyUrl} size={80} />
            <div style={{ marginTop: 4 }}>Pindai untuk verifikasi</div>
          </div>

          <div style={{ textAlign: 'center', minWidth: 210 }}>
            <div style={{ fontSize: 12 }}>{signerTitle},</div>
            <div style={{ height: 64 }} />
            <div style={{ fontWeight: 700, textDecoration: 'underline', fontSize: 12.5 }}>
              {signerName || '..............................'}
            </div>
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 8 }}>
        <Button type="link" size="small" onClick={() => window.print()}>
          Cetak
        </Button>
      </div>
    </AppModal>
  )
}

function formatLongDate(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })
}
