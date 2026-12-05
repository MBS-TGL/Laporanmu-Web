import { useEffect, useState } from 'react'
import { Alert, App, DatePicker, Form, Input, Select, Typography } from 'antd'
import { FileTextOutlined } from '@ant-design/icons'
import dayjs, { type Dayjs } from 'dayjs'
import { AppModal } from '../../../shared/components/AppModal'
import { StudentSelect } from '../../../shared/components/StudentSelect'
import { letterErrorMessage } from '../api'
import { LETTER_GROUP_META, LETTER_GROUP_ORDER, LETTER_SPECS, specFor } from '../letters'
import { pickRuleId } from '../letterNumber'
import { useIssueLetter, useNumberingRules, usePeekNumber } from '../hooks'
import type { LetterDirection, LetterGroup, LetterType } from '../types'

interface LetterModalProps {
  open: boolean
  /** Jenis awal saat dibuka dari konteks tertentu (mis. daftar BK). */
  defaultType?: LetterType
  presetStudentId?: string
  presetReportId?: string
  onClose: () => void
}

interface FormValues {
  direction: LetterDirection
  type: LetterType
  student_id?: string
  issued_date: Dayjs
  subject: string
  body_text: string
  recipient?: string
  sender?: string
}

const BODY_TEMPLATE: Partial<Record<LetterType, string>> = {
  panggilan: `Assalamu'alaikum Wr. Wb.

Mengharap kehadiran Bapak/Ibu wali santri pada:
Hari/Tanggal : [Hari, Tanggal]
Waktu        : 08.30 WIB - Selesai
Tempat       : [Ruang BK / Kantor Sekolah]
Keperluan    : Koordinasi dan pembinaan perkembangan belajar santri.

Demikian surat ini kami sampaikan, atas kehadiran dan kerja samanya kami ucapkan terima kasih.

Wassalamu'alaikum Wr. Wb.`,
  peringatan: `Surat ini diterbitkan sebagai bentuk peringatan resmi terkait kedisiplinan dan tata tertib.

Diharapkan santri yang bersangkutan dapat melakukan perbaikan sikap dan mematuhi tata tertib yang berlaku. Pelanggaran berulang akan ditindaklanjuti sesuai ketentuan lembaga.`,
  pujian: `Kami memberikan apresiasi setinggi-tingginya atas prestasi yang telah diraih.

Semoga prestasi ini menjadi motivasi untuk terus berprestasi dan menginspirasi santri lainnya.`,
  tugas: `Sehubungan dengan kebutuhan kegiatan lembaga, dengan ini ditugaskan kepada pihak yang namanya tercantum untuk melaksanakan tugas sebagai berikut:

Kegiatan : [Nama kegiatan]
Waktu    : [Tanggal]
Tempat   : [Lokasi]

Demikian surat tugas ini dibuat untuk dilaksanakan dengan penuh tanggung jawab.`,
  undangan: `Dengan hormat, kami mengundang Bapak/Ibu untuk menghadiri kegiatan yang akan diselenggarakan pada:

Hari/Tanggal : [Hari, Tanggal]
Waktu        : [Jam]
Tempat       : [Lokasi]
Acara        : [Nama acara]

Demikian undangan ini kami sampaikan, atas kehadiran Bapak/Ibu kami ucapkan terima kasih.`,
  keterangan: `Yang bertanda tangan di bawah ini menerangkan bahwa:

Nama    : [Nama]
Kelas   : [Kelas]

Adalah benar tercatat sebagai santri pada lembaga kami. Surat keterangan ini dibuat untuk keperluan [keperluan].`,
  sertifikat: `Diberikan sebagai tanda partisipasi dan capaian dalam kegiatan:

Kegiatan : [Nama kegiatan]
Periode  : [Tanggal]

Semoga menjadi penyemangat untuk terus berprestasi.`,
  rekomendasi: `Yang bertanda tangan di bawah ini, Kepala [Nama Lembaga], dengan ini menerangkan bahwa:

Nama          : [Nama Santri]
Kelas         : [Kelas]
NISN          : [NISN]

Adalah benar santri pada lembaga kami dan selama menempuh pendidikan menunjukkan sikap, kedisiplinan, serta prestasi yang baik. Kami merekomendasikan yang bersangkutan untuk [keperluan rekomendasi].

Demikian surat rekomendasi ini dibuat untuk dapat dipergunakan sebagaimana mestinya.`,
  umum: `[Isi surat]`,
}

/**
 * Satu modal untuk semua jenis surat.
 *
 * Nomor TIDAK diambil saat form dibuka: itu menghanguskan nomor setiap kali
 * pengguna membatalkan. Yang ditampilkan hanya pratinjau (`peek`), dan nomor
 * sebenarnya dibuat di DB saat "Terbitkan Surat" ditekan.
 */
export function LetterModal({
  open,
  defaultType = 'panggilan',
  presetStudentId,
  presetReportId,
  onClose,
}: LetterModalProps) {
  const { message } = App.useApp()
  const [form] = Form.useForm<FormValues>()
  const rulesQuery = useNumberingRules()
  const issueMutation = useIssueLetter()
  const peek = usePeekNumber()

  const [type, setType] = useState<LetterType>(defaultType)
  const [preview, setPreview] = useState<{ number: string | null; error: string | null }>({
    number: null,
    error: null,
  })

  const spec = specFor(type)
  const group: LetterGroup = spec.group
  const ruleId = pickRuleId(rulesQuery.data, type)

  const handleTypeChange = (nextType: LetterType) => {
    setType(nextType)
    setPreview({ number: null, error: null })
    form.setFieldsValue({
      subject: specFor(nextType).label,
      body_text: BODY_TEMPLATE[nextType] ?? '',
    })
  }

  // Reset form saat modal dibuka. Hanya menyentuh state milik form/library,
  // bukan state React, supaya tidak memicu render berantai.
  useEffect(() => {
    if (!open) return
    form.resetFields()
    form.setFieldsValue({
      direction: 'outgoing',
      type: defaultType,
      issued_date: dayjs(),
      subject: specFor(defaultType).label,
      body_text: BODY_TEMPLATE[defaultType] ?? '',
      student_id: presetStudentId,
    })
  }, [open, defaultType, presetStudentId, form])

  // Sinkronkan `type` ke jenis awal setiap modal dibuka, dengan pola
  // "sesuaikan state saat props berubah" — bukan di dalam effect.
  const [syncKey, setSyncKey] = useState<string | null>(null)
  const openKey = open ? `${defaultType}|${presetStudentId ?? ''}` : null
  if (openKey !== syncKey) {
    setSyncKey(openKey)
    if (open) setType(defaultType)
  }

  // Pratinjau nomor: tanpa menaikkan urutan, dan hanya sekali per
  // (jenis surat, tanggal). Hasil async ditulis lewat callback.
  const previewDate = Form.useWatch('issued_date', form)
  const previewStamp = previewDate ? previewDate.format('YYYY-MM-DD') : ''

  useEffect(() => {
    if (!open || !ruleId || !previewStamp) return
    let active = true
    peek
      .mutateAsync({ ruleId, date: previewStamp })
      .then((result) => {
        if (active) setPreview({ number: result.number, error: null })
      })
      .catch((err) => {
        if (active) setPreview({ number: null, error: letterErrorMessage(err) })
      })
    return () => {
      active = false
    }
    // `peek` stabil; sengaja tidak dimasukkan ke dependensi.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, ruleId, previewStamp])

  // Alasan pratinjau kosong dihitung saat render, bukan disimpan di state.
  const previewError =
    open && rulesQuery.isSuccess && !ruleId
      ? `Belum ada aturan penomoran untuk ${spec.label}. Tambahkan di tab Penomoran.`
      : preview.error

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields()
      issueMutation.mutate(
        {
          direction: values.direction,
          type: values.type,
          group_key: specFor(values.type).group,
          student_id: values.student_id ?? null,
          subject: values.subject,
          body_text: values.body_text,
          issued_date: values.issued_date.format('YYYY-MM-DD'),
          recipient: values.recipient ?? null,
          sender: values.sender ?? null,
          numbering_rule_id: pickRuleId(rulesQuery.data, values.type) ?? null,
          related_report_id: presetReportId ?? null,
        },
        {
          onSuccess: () => {
            message.success('Surat berhasil diterbitkan')
            onClose()
          },
          onError: (err) => message.error(letterErrorMessage(err)),
        },
      )
    } catch {
      // validasi form
    }
  }

  const isIncoming = Form.useWatch('direction', form) === 'incoming'

  return (
    <AppModal
      open={open}
      title="Terbitkan Surat"
      subtitle="Nomor surat dibuat otomatis saat surat diterbitkan"
      icon={<FileTextOutlined />}
      onCancel={onClose}
      onOk={handleSubmit}
      okText="Terbitkan Surat"
      confirmLoading={issueMutation.isPending}
      destroyOnHidden
      width={640}
    >
      <Form<FormValues> form={form} layout="vertical" style={{ marginTop: 8 }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 12px' }}>
          <Form.Item name="direction" label="Arah Surat" rules={[{ required: true }]}>
            <Select
              options={[
                { value: 'outgoing', label: 'Surat Keluar' },
                { value: 'incoming', label: 'Surat Masuk' },
              ]}
            />
          </Form.Item>
          <Form.Item name="issued_date" label="Tanggal Surat" rules={[{ required: true }]}>
            <DatePicker style={{ width: '100%' }} format="DD/MM/YYYY" />
          </Form.Item>
        </div>

        <Form.Item
          name="type"
          label="Jenis Surat"
          rules={[{ required: true, message: 'Pilih jenis surat' }]}
          extra={LETTER_GROUP_META[group].description}
        >
          <Select
            onChange={handleTypeChange}
            options={LETTER_GROUP_ORDER.flatMap((groupKey) =>
              LETTER_SPECS.filter((item) => item.group === groupKey).map((item) => ({
                value: item.type,
                label: `${LETTER_GROUP_META[groupKey].label} · ${item.label}`,
              })),
            )}
          />
        </Form.Item>

        {spec.needsStudent ? (
          <Form.Item
            name="student_id"
            label="Santri"
            rules={[{ required: true, message: 'Surat ini wajib terikat ke santri' }]}
            extra="Surat bimbingan konseling selalu ditujukan ke satu santri."
          >
            <StudentSelect placeholder="Cari nama atau kode registrasi" />
          </Form.Item>
        ) : (
          <Form.Item name="recipient" label="Penerima / Tujuan">
            <Input placeholder="Contoh: Seluruh Guru dan Staf" maxLength={160} />
          </Form.Item>
        )}

        <div style={{ marginBottom: 16 }}>
          {preview.number ? (
            <Typography.Text style={{ fontSize: 13 }}>
              Nomor surat: <b style={{ fontVariantNumeric: 'tabular-nums' }}>{preview.number}</b>
            </Typography.Text>
          ) : null}
          <Typography.Text type="secondary" style={{ display: 'block', fontSize: 12 }}>
            Nomor baru dipakai saat surat benar-benar diterbitkan, jadi membatalkan form tidak
            menghanguskan urutan.
          </Typography.Text>
        </div>

        {previewError && (
          <Alert type="warning" showIcon title={previewError} style={{ marginBottom: 12 }} />
        )}

        <Form.Item
          name="subject"
          label="Perihal"
          rules={[{ required: true, message: 'Perihal wajib diisi' }]}
        >
          <Input placeholder="Perihal surat" maxLength={200} />
        </Form.Item>

        {!isIncoming && (
          <Form.Item name="sender" label="Pengirim / Atas Nama">
            <Input placeholder="Opsional" maxLength={160} />
          </Form.Item>
        )}

        <Form.Item
          name="body_text"
          label="Isi Surat"
          rules={[{ required: true, message: 'Isi surat wajib ada' }]}
        >
          <Input.TextArea rows={7} />
        </Form.Item>
      </Form>
    </AppModal>
  )
}
