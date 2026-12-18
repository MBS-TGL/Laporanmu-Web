import { useEffect, useRef } from 'react'
import {
  App,
  Button,
  Col,
  Drawer,
  Dropdown,
  Form,
  Grid,
  Input,
  InputNumber,
  Progress,
  Row,
  Select,
  Tooltip,
  Typography,
  theme,
} from 'antd'
import { BulbOutlined, BookOutlined, DeleteOutlined, LeftOutlined, PlusOutlined } from '@ant-design/icons'
import { SectionDivider } from '../../../shared/components/SectionDivider'
import { formatDisplayName } from '../../../shared/utils/displayName'
import { useActivityByStudent } from '../../extracurricular/hooks'
import {
  CATATAN_TEMPLATES,
  HAFALAN_PRESETS,
  daysInMonth,
  monthlyCopySuggestion,
  monthlySectionStatus,
  type MonthlySectionKey,
  type MonthlySectionStatus,
} from '../constants'
import type { MonthlyDraft, ReportCardStudent, ReportCardType, SemesterDraft } from '../types'
import {
  EMPTY_RECORD_SUMMARY,
  formatBehaviorSummary,
  formatTahfidzSummary,
  type StudentRecordSummary,
} from '../recordSummary'
import { formatReportAchievement, type ReportAchievementRow } from '../reportAchievements'

interface ExtrasDrawerProps {
  open: boolean
  student: ReportCardStudent | null
  type: ReportCardType
  monthlyInitial?: MonthlyDraft | null
  semesterInitial?: SemesterDraft | null
  /** Daftar santri yang sedang tampil (setelah filter & urutan) untuk navigasi. */
  students?: ReportCardStudent[]
  /** Baris bulan lalu santri aktif — sumber chip "Salin". */
  prevExtras?: Record<string, unknown> | null
  /**
   * Rata-rata nilai santri aktif, dihitung InputPage dengan `calcAverage` dari
   * nilai efektif. Drawer tidak memuat input nilai, jadi tidak bisa menghitungnya
   * sendiri tanpa menduplikasi rumus.
   */
  average?: number | null
  /**
   * Rekap read-only dari modul lain (poin ibadah & setoran hafalan) untuk santri
   * aktif pada periode raport. Hanya ditampilkan sebagai bahan pertimbangan;
   * tidak pernah mengisi atau menimpa field form.
   */
  summary?: StudentRecordSummary | null
  /** Prestasi terstruktur Rekap Prestasi untuk santri & periode rapor aktif. */
  reportAchievements?: ReportAchievementRow[]
  /** Teks Prestasi efektif (turunan atau fallback manual lama). */
  achievementText?: string | null
  month?: number
  year?: number
  onClose: () => void
  /** Pindah santri (setelah draf santri sekarang di-commit). */
  onNavigate?: (student: ReportCardStudent) => void
  onSaveMonthly: (studentId: string, draft: MonthlyDraft) => void
  onSaveSemester: (studentId: string, draft: SemesterDraft) => void
}

/** Urutan bagian drawer, dipakai untuk menaruh titik status di judul seksi. */
const SECTION_BY_KEY = (sections: MonthlySectionStatus[], key: MonthlySectionKey) =>
  sections.find((s) => s.key === key)

/** Pilihan capaian juz rapor lisan. 1..30, urutan seperti di mushaf (30 lebih dulu). */
const JUZ_OPTIONS = Array.from({ length: 30 }, (_, index) => 30 - index).map((juz) => ({
  value: juz,
  label: `Juz ${juz}`,
}))

const STATUS_MEANING: Record<MonthlySectionStatus['status'], string> = {
  complete: 'Lengkap',
  partial: 'Sebagian',
  empty: 'Belum diisi',
}

export function ExtrasDrawer({
  open,
  student,
  type,
  monthlyInitial,
  semesterInitial,
  students = [],
  prevExtras = null,
  average = null,
  summary = null,
  reportAchievements = [],
  achievementText = null,
  month,
  year,
  onClose,
  onNavigate,
  onSaveMonthly,
  onSaveSemester,
}: ExtrasDrawerProps) {
  const [form] = Form.useForm()
  const { modal } = App.useApp()
  const { token } = theme.useToken()
  const screens = Grid.useBreakpoint()
  // Label tombol footer diringkas di layar sempit agar tiga tombol tetap satu baris.
  const isMobile = screens.md === false
  const isMonthly = type === 'monthly'
  // Fisik/kehadiran/sholat hanya bagian rapor bulanan & umum. Rapor Ujian Lisan
  // dan Ujian Tulis hanya menilai ujian, jadi isian itu tidak ditampilkan.
  const showsSupport = isMonthly || type === 'general'
  // Ekstrakurikuler hanya relevan untuk rapor Umum (Kurikulum Merdeka).
  const showsEkskul = type === 'general'
  // Keikutsertaan ekskul santri — hanya relevan untuk rapor Umum
  const ekskulQuery = useActivityByStudent(showsEkskul && open ? student?.id : undefined)

  // Nilai hidup form dibaca langsung dari store antd (tanpa state cermin),
  // dipakai titik status, rata-rata, dan peringatan lunak.
  const watchedValues = Form.useWatch([], form) as Record<string, unknown> | undefined
  const liveValues = watchedValues ?? {}
  // Snapshot saat drawer dibuka: gerbang simpan + tombol Batal.
  const baselineRef = useRef<string>('')
  const openSnapshotRef = useRef<Record<string, unknown>>({})
  const initialRef = useRef<Record<string, unknown>>({})
  const previousStudentId = useRef<string | null>(null)

  // Sinkron nilai awal ke ref sebelum efek init berjalan (efek urut deklarasi).
  useEffect(() => {
    initialRef.current = (isMonthly ? (monthlyInitial ?? {}) : (semesterInitial ?? {})) as Record<
      string,
      unknown
    >
  })

  const toFormValues = (source: Record<string, unknown>) => {
    if (!isMonthly) return source
    // Nama kolom DB -> nama field form (kebalikan dari pemetaan saat commit)
    return {
      ...source,
      pelanggaran: source.violations,
      prestasi: source.achievements,
      catatan: source.notes,
    }
  }

  // Init hanya saat santri berganti, bukan tiap parent re-render. Sebelumnya
  // deps memakai objek monthlyInitial yang identitasnya selalu baru, sehingga
  // setiap refetch bisa me-reset form dan menelan ketikan yang belum di-commit.
  useEffect(() => {
    if (!open || !student) return
    const values = toFormValues(initialRef.current)
    form.resetFields()
    form.setFieldsValue(values)
    const snapshot = form.getFieldsValue()
    baselineRef.current = JSON.stringify(snapshot)
    // Simpan salinan nilai form saat dibuka; tombol Batal memakai ini, bukan ref
    // initialRef yang terus disinkron setiap render.
    openSnapshotRef.current = snapshot as Record<string, unknown>

    // Pindah santri (bukan buka pertama): fokus ke field pertama.
    const isNavigation = previousStudentId.current !== null && previousStudentId.current !== student.id
    previousStudentId.current = student.id
    if (isNavigation) {
      requestAnimationFrame(() => document.getElementById('extras-first-field')?.focus())
    }
    // toFormValues stabil secara perilaku; sengaja tidak masuk deps agar init
    // tidak ikut terpicu saat parent membuat objek baru.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, student?.id, isMonthly, form])

  useEffect(() => {
    if (!open) previousStudentId.current = null
  }, [open])

  // Sinkron keikutsertaan ekskul dari modul Ekstrakurikuler: tambah kegiatan
  // yang belum ada, dan isi nilai dari keanggotaan bila sel rapor masih kosong.
  // Tidak menimpa keterangan atau nilai yang sudah diisi guru.
  useEffect(() => {
    if (!showsEkskul || !open || !ekskulQuery.data) return
    const current = (
      ((form.getFieldValue('ekskul') ?? []) as NonNullable<SemesterDraft['ekskul']>).filter(
        (r) => r && r.name,
      )
    )
    const membershipByName = new Map(
      ekskulQuery.data
        .filter((e) => e.activity)
        .map((e) => [e.activity!.name.toLowerCase(), e]),
    )
    let changed = false
    const synced = current.map((row) => {
      const match = membershipByName.get(row.name!.toLowerCase())
      let next = row
      if (next.predicate == null && match?.predicate) {
        changed = true
        next = { ...next, predicate: match.predicate }
      }
      if (!(next.note ?? '').trim() && match?.note?.trim()) {
        changed = true
        next = { ...next, note: match.note }
      }
      return next
    })
    const known = new Set(synced.map((r) => r.name!.toLowerCase()))
    const additions = ekskulQuery.data
      .filter((e) => e.activity && !known.has(e.activity.name.toLowerCase()))
      .map((e) => ({
        name: e.activity!.name,
        predicate: e.predicate ?? null,
        note: e.note ?? '',
      }))
    if (changed || additions.length > 0) {
      form.setFieldValue('ekskul', [...synced, ...additions])
      // Tambahan otomatis ini bukan suntingan pengguna; jangan dianggap perubahan.
      baselineRef.current = JSON.stringify(form.getFieldsValue())
    }
  }, [ekskulQuery.data, open, showsEkskul, form])

  // Terapkan isian form ke draf induk (yang lalu dijadwalkan autosave).
  // Gerbang memakai perbandingan snapshot, bukan isFieldsTouched(): setFieldValue
  // (chip template, salin) tidak menandai field sebagai touched sehingga
  // perubahan programatik dulu tidak pernah tersimpan.
  const commit = () => {
    if (!student) return
    const values = form.getFieldsValue()
    if (JSON.stringify(values) === baselineRef.current) return
    if (type === 'monthly') {
      // Kolom form memakai label Indonesia; petakan ke nama kolom DB yang sebenarnya
      // (pelanggaran->violations, prestasi->achievements, catatan->notes)
      const { pelanggaran, prestasi, catatan, ...rest } = values as MonthlyDraft & {
        pelanggaran?: string
        prestasi?: string
        catatan?: string
      }
      const draft: MonthlyDraft = {
        ...rest,
        violations: rest.violations ?? pelanggaran ?? undefined,
        achievements: rest.achievements ?? prestasi ?? undefined,
        notes: rest.notes ?? catatan ?? undefined,
      }
      onSaveMonthly(student.id, draft)
    } else {
      // Baris ekskul tanpa nama dibuang agar jsonb raport tidak berisi sampah.
      // Tipe ujian tidak punya isian ekskul; jangan menimpa data lama dengan [].
      const draft = values as SemesterDraft
      if (draft.ekskul) draft.ekskul = draft.ekskul.filter((r) => r && r.name?.trim())
      onSaveSemester(student.id, draft)
    }
    baselineRef.current = JSON.stringify(values)
  }

  // Tutup drawer selalu menyimpan dulu, apa pun jalurnya (tombol, Escape, silang),
  // supaya tidak ada isian yang hilang tanpa peringatan.
  const handleClose = () => {
    commit()
    onClose()
  }

  // Buang perubahan: kembalikan isian ke kondisi saat drawer dibuka, tanpa commit.
  // Hanya isian santri yang sedang dibuka yang dibuang; santri sebelumnya sudah
  // ter-commit lewat goTo(). Konfirmasi hanya muncul bila memang ada perubahan.
  const handleDiscard = () => {
    const dirty =
      JSON.stringify(form.getFieldsValue()) !== JSON.stringify(openSnapshotRef.current)
    const discard = () => {
      form.resetFields()
      form.setFieldsValue(openSnapshotRef.current)
      onClose()
    }
    if (!dirty) {
      onClose()
      return
    }
    modal.confirm({
      title: 'Buang perubahan santri ini?',
      content: 'Hanya isian santri ini yang dibuang. Santri sebelumnya sudah tersimpan.',
      okText: 'Buang',
      okButtonProps: { danger: true },
      cancelText: 'Kembali',
      onOk: discard,
    })
  }

  // ---------------------------------------------------------------
  // Navigasi antar santri (urutan mengikuti daftar yang sedang tampil)
  // ---------------------------------------------------------------
  const currentIndex = student ? students.findIndex((s) => s.id === student.id) : -1
  const hasPrev = currentIndex > 0
  const hasNext = currentIndex >= 0 && currentIndex < students.length - 1
  const isLast = currentIndex >= 0 && currentIndex === students.length - 1
  const progressPct =
    students.length > 1 && currentIndex >= 0 ? ((currentIndex + 1) / students.length) * 100 : 0

  const goTo = (index: number) => {
    if (!onNavigate || index < 0 || index >= students.length) return
    commit()
    onNavigate(students[index])
  }

  const handleKeyDown = (event: React.KeyboardEvent) => {
    // useShortcuts mengabaikan binding saat fokus di input, jadi pintasan ini
    // harus ditangani lokal. Ctrl+Enter bebas (Ctrl+S/Z sudah dipakai halaman).
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
      event.preventDefault()
      if (hasNext) goTo(currentIndex + 1)
      else handleClose()
    }
  }

  // ---------------------------------------------------------------
  // Titik status + peringatan lunak
  // ---------------------------------------------------------------
  // Helper kelengkapan memakai nama kolom DB (`notes`), sedangkan form memakai
  // `catatan`; samakan dulu agar titik status dan saran salin tidak salah baca.
  const statusValues: Record<string, unknown> = isMonthly
    ? { ...liveValues, notes: liveValues.catatan ?? liveValues.notes }
    : liveValues
  const sections = monthlySectionStatus(statusValues)
  const copySuggestion = isMonthly ? monthlyCopySuggestion(prevExtras, statusValues) : {}

  // Rekap read-only dari modul Poin & Halaqah. Hanya untuk bulanan (periodenya bulanan).
  const record = isMonthly ? (summary ?? EMPTY_RECORD_SUMMARY) : null
  const tahfidzText = record ? formatTahfidzSummary(record) : null
  const behaviorText = record ? formatBehaviorSummary(record) : null

  const dot = (key: MonthlySectionKey, label: string) => {
    if (!isMonthly) return undefined
    const section = SECTION_BY_KEY(sections, key)
    if (!section) return undefined
    const color =
      section.status === 'complete'
        ? token.colorSuccess
        : section.status === 'partial'
          ? token.colorWarning
          : token.colorTextQuaternary
    return (
      <Tooltip title={`${STATUS_MEANING[section.status]} (${section.filled}/${section.total})`}>
        <span
          aria-label={`${label}: ${STATUS_MEANING[section.status]}`}
          style={{
            width: 8,
            height: 8,
            borderRadius: '50%',
            background: color,
            display: 'inline-block',
          }}
        />
      </Tooltip>
    )
  }

  const attendanceTotal = ['sick_days', 'excused_days', 'absent_days', 'early_leave_days'].reduce(
    (sum, key) => sum + (typeof liveValues[key] === 'number' ? (liveValues[key] as number) : 0),
    0,
  )
  const periodDays = month && year ? daysInMonth(year, month) : null
  const attendanceWarning =
    periodDays !== null && attendanceTotal > periodDays
      ? `Total hari ketidakhadiran (${attendanceTotal}) melebihi jumlah hari bulan ini (${periodDays}).`
      : null

  const weight = typeof liveValues.weight_kg === 'number' ? (liveValues.weight_kg as number) : 0
  const height = typeof liveValues.height_cm === 'number' ? (liveValues.height_cm as number) : 0
  const physicalWarning =
    (weight > 0 && (weight < 20 || weight > 150)) || (height > 0 && (height < 90 || height > 210))
      ? 'Berat atau tinggi badan di luar rentang wajar. Periksa kembali bila salah ketik.'
      : null

  const applyTemplate = (template: string) => {
    const current = String(form.getFieldValue('catatan') ?? '').trim()
    const apply = () => form.setFieldValue('catatan', template)
    if (current && current !== template) {
      modal.confirm({
        title: 'Ganti catatan yang sudah ada?',
        content: 'Catatan saat ini akan diganti dengan template pilihan Anda.',
        okText: 'Ganti',
        cancelText: 'Batal',
        onOk: apply,
      })
      return
    }
    apply()
  }

  // Salin nilai bulan lalu ke field (hanya mengisi form, tidak menyimpan ke server).
  const setField = (key: 'ziyadah' | 'murojaah' | 'total_hafalan', value: string) => {
    form.setFieldValue(key, value)
  }

  return (
    <Drawer
      title={
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            Data {isMonthly || type === 'general' ? 'Pendukung' : type === 'pondok_oral' ? 'Capaian Juz' : 'Catatan'} — {formatDisplayName(student?.name)}
          </span>
          {isMonthly && average !== null ? (
            <Typography.Text
              style={{
                fontSize: 12,
                fontWeight: 700,
                color: token.colorPrimary,
                background: token.colorPrimaryBg,
                borderRadius: token.borderRadiusSM,
                padding: '1px 8px',
                flexShrink: 0,
              }}
            >
              Rata-rata {average}
            </Typography.Text>
          ) : null}
        </div>
      }
      open={open}
      onClose={handleClose}
      size="min(520px, 94vw)"
      destroyOnHidden
      styles={{ body: { scrollbarWidth: 'none' } }}
      footer={
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {progressPct > 0 ? (
            <Progress percent={progressPct} showInfo={false} size="small" />
          ) : null}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
              minHeight: 24,
            }}
          >
            {students.length > 1 && currentIndex >= 0 ? (
              <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                Santri {currentIndex + 1} dari {students.length}
              </Typography.Text>
            ) : (
              <span />
            )}
            <Button type="text" size="small" danger onClick={handleDiscard}>
              Buang perubahan
            </Button>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <Button
              icon={<LeftOutlined />}
              disabled={!hasPrev}
              onClick={() => goTo(currentIndex - 1)}
              aria-label={isMobile ? 'Santri sebelumnya' : undefined}
              style={{ flex: 1 }}
            >
              {isMobile ? null : 'Sebelumnya'}
            </Button>
            {!isLast ? (
              <Tooltip title="Simpan draf santri ini lalu tutup">
                <Button onClick={handleClose} style={{ flex: 1 }}>
                  Simpan & Tutup
                </Button>
              </Tooltip>
            ) : null}
            <Tooltip
              title={
                isLast
                  ? 'Simpan draf santri ini lalu selesai (Ctrl+Enter)'
                  : 'Simpan draf santri ini lalu lanjut ke santri berikutnya (Ctrl+Enter)'
              }
            >
              <Button
                type="primary"
                disabled={currentIndex < 0}
                onClick={() => (isLast ? handleClose() : goTo(currentIndex + 1))}
                style={{ flex: 2 }}
              >
                {isLast ? 'Simpan & Selesai' : isMobile ? 'Berikutnya' : 'Simpan & Berikutnya'}
              </Button>
            </Tooltip>
          </div>
        </div>
      }
    >
      <div onKeyDown={handleKeyDown}>
        <Form form={form} layout="vertical">
          {record ? (
            <div
              style={{
                border: `1px solid ${token.colorBorderSecondary}`,
                background: token.colorFillQuaternary,
                borderRadius: token.borderRadius,
                padding: '10px 12px',
                marginBottom: 14,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'baseline',
                  justifyContent: 'space-between',
                  gap: 8,
                }}
              >
                <Typography.Text
                  type="secondary"
                  style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.05em', textTransform: 'uppercase' }}
                >
                  Sudah tercatat bulan ini
                </Typography.Text>
                {behaviorText ? (
                  <Typography.Text type="secondary" style={{ fontSize: 11.5 }}>
                    {behaviorText}
                  </Typography.Text>
                ) : null}
              </div>
              {tahfidzText ? (
                <div style={{ fontSize: 12.5, marginTop: 4 }}>
                  <BookOutlined aria-hidden style={{ marginRight: 6 }} />
                  Hafalan: {tahfidzText}
                </div>
              ) : null}
              {record.behaviors.length > 0 ? (
                <ul style={{ margin: '6px 0 0', paddingLeft: 18, fontSize: 12.5 }}>
                  {record.behaviors.slice(0, 5).map((item) => (
                    <li key={item.ruleName}>
                      {item.count}× {item.ruleName}
                      <Typography.Text type="secondary" style={{ fontSize: 11.5 }}>
                        {' '}
                        ({item.points} poin)
                      </Typography.Text>
                    </li>
                  ))}
                </ul>
              ) : null}
              {!tahfidzText && record.behaviors.length === 0 ? (
                <Typography.Text type="secondary" style={{ fontSize: 12, display: 'block', marginTop: 4 }}>
                  Belum ada catatan dari modul Poin atau Halaqah pada periode ini.
                </Typography.Text>
              ) : null}
              <Typography.Text type="secondary" style={{ fontSize: 11, display: 'block', marginTop: 6 }}>
                Rekap otomatis, hanya untuk pertimbangan. Isian raport tetap di bawah.
              </Typography.Text>
            </div>
          ) : null}
          {showsSupport && (
            <>
          <SectionDivider extra={dot('fisik', 'Fisik')}>Fisik</SectionDivider>
          <Row gutter={12}>
            <Col span={12}>
              <Form.Item name="weight_kg" label="Berat Badan (kg)">
                <InputNumber
                  id="extras-first-field"
                  style={{ width: '100%' }}
                  min={0}
                  max={300}
                  inputMode="decimal"
                  placeholder="mis. 45"
                  aria-label="Berat badan dalam kilogram"
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="height_cm" label="Tinggi Badan (cm)">
                <InputNumber
                  style={{ width: '100%' }}
                  min={0}
                  max={250}
                  inputMode="decimal"
                  placeholder="mis. 150"
                  aria-label="Tinggi badan dalam sentimeter"
                />
              </Form.Item>
            </Col>
          </Row>
          {physicalWarning ? (
            <Typography.Text type="warning" style={{ fontSize: 12, display: 'block', marginBottom: 8 }}>
              {physicalWarning}
            </Typography.Text>
          ) : null}

          <SectionDivider extra={dot('kehadiran', 'Kehadiran')}>Kehadiran (hari)</SectionDivider>
          <Row gutter={[12, 0]}>
            <Col xs={12} sm={6}>
              <Form.Item name="sick_days" label="Sakit">
                <InputNumber
                  style={{ width: '100%' }}
                  min={0}
                  max={365}
                  precision={0}
                  inputMode="numeric"
                  placeholder="0"
                  aria-label="Jumlah hari sakit"
                />
              </Form.Item>
            </Col>
            <Col xs={12} sm={6}>
              <Form.Item name="excused_days" label="Izin">
                <InputNumber
                  style={{ width: '100%' }}
                  min={0}
                  max={365}
                  precision={0}
                  inputMode="numeric"
                  placeholder="0"
                  aria-label="Jumlah hari izin"
                />
              </Form.Item>
            </Col>
            <Col xs={12} sm={6}>
              <Form.Item name="absent_days" label="Alpa">
                <InputNumber
                  style={{ width: '100%' }}
                  min={0}
                  max={365}
                  precision={0}
                  inputMode="numeric"
                  placeholder="0"
                  aria-label="Jumlah hari alpa"
                />
              </Form.Item>
            </Col>
            <Col xs={12} sm={6}>
              <Form.Item
                name="early_leave_days"
                label={
                  <Tooltip title="Berapa kali santri pulang lebih awal pada bulan ini">
                    <span>Pulang</span>
                  </Tooltip>
                }
              >
                <InputNumber
                  style={{ width: '100%' }}
                  min={0}
                  max={365}
                  precision={0}
                  inputMode="numeric"
                  placeholder="0"
                  aria-label="Jumlah hari pulang lebih awal"
                />
              </Form.Item>
            </Col>
          </Row>
          {attendanceWarning ? (
            <Typography.Text type="warning" style={{ fontSize: 12, display: 'block', marginBottom: 8 }}>
              {attendanceWarning}
            </Typography.Text>
          ) : null}

          <SectionDivider extra={dot('sholat', 'Sholat')}>Sholat</SectionDivider>
          <Form.Item name="sholat" style={{ marginBottom: 12 }}>
            <Input placeholder="Contoh: Berjamaah teratur" maxLength={120} />
          </Form.Item>
            </>
          )}

          {type === 'pondok_oral' && (
            <>
              <SectionDivider>Capaian Juz (Rapor Lisan)</SectionDivider>
              <Typography.Paragraph type="secondary" style={{ fontSize: 12.5, marginTop: 0 }}>
                Pilih juz yang diuji semester ini. Baris juz di rapor mengikuti pilihan ini,
                bukan daftar tetap. Kosongkan untuk memakai Juz 30–26 seperti sebelumnya.
              </Typography.Paragraph>
              <Form.Item name="oral_juz" style={{ marginBottom: 12 }}>
                <Select
                  id="extras-first-field"
                  mode="multiple"
                  allowClear
                  placeholder="Belum dipilih (Juz 30–26)"
                  optionFilterProp="label"
                  options={JUZ_OPTIONS}
                  aria-label="Capaian juz rapor lisan"
                />
              </Form.Item>
            </>
          )}

          {showsEkskul && (
            <>
              <SectionDivider>Ekstrakurikuler</SectionDivider>
              <Form.List name="ekskul">
                {(fields, { add, remove }) => (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 12 }}>
                    {fields.map((field) => (
                      <Row key={field.key} gutter={8} align="top">
                        <Col span={8}>
                          <Form.Item
                            name={[field.name, 'name']}
                            rules={[{ required: false }]}
                            style={{ marginBottom: 0 }}
                          >
                            <Input placeholder="Nama kegiatan" maxLength={60} />
                          </Form.Item>
                        </Col>
                        <Col span={5}>
                          <Form.Item name={[field.name, 'predicate']} style={{ marginBottom: 0 }}>
                            <Select
                              allowClear
                              placeholder="Predikat"
                              aria-label="Predikat ekstrakurikuler"
                              options={['A', 'B', 'C', 'D'].map((predicate) => ({
                                value: predicate,
                                label: predicate,
                              }))}
                              popupMatchSelectWidth={false}
                            />
                          </Form.Item>
                        </Col>
                        <Col span={8}>
                          <Form.Item name={[field.name, 'note']} style={{ marginBottom: 0 }}>
                            <Input placeholder="Deskripsi / capaian" maxLength={200} />
                          </Form.Item>
                        </Col>
                        <Col span={3}>
                          <Button
                            type="text"
                            danger
                            icon={<DeleteOutlined />}
                            onClick={() => remove(field.name)}
                            aria-label="Hapus baris ekskul"
                          />
                        </Col>
                      </Row>
                    ))}
                    <Button
                      type="dashed"
                      icon={<PlusOutlined />}
                      onClick={() => add({ name: '', predicate: null, note: '' })}
                      style={{ alignSelf: 'flex-start' }}
                    >
                      Tambah Ekskul
                    </Button>
                  </div>
                )}
              </Form.List>
            </>
          )}

          {isMonthly && (
            <>
              <SectionDivider extra={dot('hafalan', 'Perkembangan Hafalan')}>
                Perkembangan Hafalan
              </SectionDivider>
              <Row gutter={[12, 0]}>
                <Col xs={24} sm={8}>
                  <Form.Item name="ziyadah" label="Ziyadah" style={{ marginBottom: 8 }}>
                    <SelectPreset placeholder="mis. 1 Halaman" ariaLabel="Ziyadah hafalan baru" />
                  </Form.Item>
                  <CopyChip label="Ziyadah" value={copySuggestion.ziyadah} onApply={(v) => setField('ziyadah', v)} />
                </Col>
                <Col xs={24} sm={8}>
                  <Form.Item name="murojaah" label="Muroja'ah" style={{ marginBottom: 8 }}>
                    <SelectPreset placeholder="mis. 5 Halaman" ariaLabel="Muroja'ah hafalan lama" />
                  </Form.Item>
                  <CopyChip label="Muroja'ah" value={copySuggestion.murojaah} onApply={(v) => setField('murojaah', v)} />
                </Col>
                <Col xs={24} sm={8}>
                  <Form.Item name="total_hafalan" label="Total Hafalan" style={{ marginBottom: 8 }}>
                    <SelectPreset placeholder="mis. 30 Juz" ariaLabel="Total capaian hafalan" />
                  </Form.Item>
                  <CopyChip
                    label="Total Hafalan"
                    value={copySuggestion.total_hafalan}
                    onApply={(v) => setField('total_hafalan', v)}
                  />
                </Col>
              </Row>

              <SectionDivider>Catatan Khusus</SectionDivider>
              <Form.Item name="pelanggaran" label="Pelanggaran">
                <Input.TextArea rows={2} placeholder="Ringkasan pelanggaran bulan ini" maxLength={300} />
              </Form.Item>

              <SectionDivider>Prestasi</SectionDivider>
              <PrestasiAutoBlock achievements={reportAchievements} text={achievementText} />
              <Form.Item name="prestasi" label="Prestasi (cadangan manual)">
                <Input.TextArea
                  rows={2}
                  disabled={reportAchievements.length > 0}
                  placeholder="Dipakai hanya bila Rekap Prestasi belum punya data"
                  maxLength={300}
                />
              </Form.Item>
            </>
          )}

          {type === 'general' && (
            <>
              <SectionDivider>Prestasi</SectionDivider>
              <PrestasiAutoBlock achievements={reportAchievements} text={achievementText} />
            </>
          )}

          <SectionDivider extra={dot('catatan', 'Catatan Musyrif')}>Catatan</SectionDivider>
          <Form.Item
            name="catatan"
            label={
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                Catatan Utama Musyrif
                {isMonthly ? (
                  <Dropdown
                    trigger={['click']}
                    menu={{
                      items: CATATAN_TEMPLATES.map((template, index) => ({
                        key: String(index),
                        label: template,
                      })),
                      onClick: ({ key }) => applyTemplate(CATATAN_TEMPLATES[Number(key)]),
                    }}
                  >
                    <Button size="small" icon={<BulbOutlined />} aria-label="Template catatan">
                      Template
                    </Button>
                  </Dropdown>
                ) : null}
              </span>
            }
          >
            <Input.TextArea
              autoSize={{ minRows: 3, maxRows: 8 }}
              maxLength={500}
              placeholder="Catatan musyrif untuk wali santri"
            />
          </Form.Item>
        </Form>
      </div>
    </Drawer>
  )
}

/** Blok read-only prestasi dari Rekap Prestasi untuk periode rapor aktif. */
function PrestasiAutoBlock({
  achievements,
  text,
}: {
  achievements: ReportAchievementRow[]
  text: string | null
}) {
  const { token } = theme.useToken()
  const fallback = text?.trim() ?? ''
  return (
    <div
      style={{
        border: `1px solid ${token.colorBorderSecondary}`,
        background: token.colorFillQuaternary,
        borderRadius: token.borderRadius,
        padding: '10px 12px',
        marginBottom: 12,
      }}
    >
      {achievements.length > 0 ? (
        <ul style={{ margin: '6px 0 0', paddingLeft: 18, fontSize: 12.5 }}>
          {achievements.map((row, index) => (
            <li key={`${row.id ?? row.title}-${row.achieved_at}-${index}`}>
              {formatReportAchievement(row)}
            </li>
          ))}
        </ul>
      ) : fallback ? (
        <Typography.Text style={{ display: 'block', fontSize: 12.5, marginTop: 4 }}>
          {fallback}
        </Typography.Text>
      ) : (
        <Typography.Text type="secondary" style={{ display: 'block', fontSize: 12.5, marginTop: 4 }}>
          Belum ada prestasi di Rekap Prestasi untuk periode ini.
        </Typography.Text>
      )}
      <Typography.Text type="secondary" style={{ display: 'block', fontSize: 11, marginTop: 6 }}>
        Prestasi bulan ini dan bulan sebelumnya dari Santri → tab Rekap Prestasi ikut tercetak di rapor.
      </Typography.Text>
    </div>
  )
}

/** Select preset hafalan (dipisah agar tidak mengulang opsi tiga kali). */
function SelectPreset({ placeholder, ariaLabel }: { placeholder: string; ariaLabel: string }) {
  return (
    <Select
      placeholder={placeholder}
      aria-label={ariaLabel}
      allowClear
      showSearch
      options={HAFALAN_PRESETS.map((h) => ({ value: h, label: h }))}
    />
  )
}

/** Chip "Salin" — hanya muncul bila bulan lalu punya nilai yang berbeda. */
function CopyChip({
  label,
  value,
  onApply,
}: {
  label: string
  value?: string
  onApply: (value: string) => void
}) {
  if (!value) return null
  return (
    <Tooltip title={`Salin "${value}" dari ${label} bulan lalu`}>
      <Button
        size="small"
        type="dashed"
        onClick={() => onApply(value)}
        style={{ marginBottom: 8, maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis' }}
      >
        Salin: {value}
      </Button>
    </Tooltip>
  )
}
