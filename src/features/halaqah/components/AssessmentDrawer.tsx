import { useMemo, useState } from 'react'
import {
  Alert,
  App,
  Button,
  Drawer,
  Empty,
  Grid,
  Input,
  InputNumber,
  Segmented,
  Select,
  Skeleton,
  Space,
  Tag,
  Typography,
  theme,
} from 'antd'
import {
  CheckCircleOutlined,
  LeftOutlined,
  LockOutlined,
  RightOutlined,
  SaveOutlined,
  UnlockOutlined,
} from '@ant-design/icons'
import { surahByNumber, surahOptions } from '../../../shared/constants/quran'
import { formatDisplayName } from '../../../shared/utils/displayName'
import {
  buildTahfizhNarration,
  buildTajwidNarration,
  assessmentCompleteness,
  completenessPercent,
  hafalanPercent,
  hafalanPredicate,
  HAFALAN_PREDICATE_META,
  levelOfGrade,
  TAJWID_PREDICATE_META,
  TAJWID_PREDICATE_ORDER,
  tajwidPercent,
  tajwidPredicate,
} from '../assessmentPredicate'
import { AssessmentItemCard } from './AssessmentItemCard'
import type {
  HalaqahAssessment,
  HalaqahAssessmentDraft,
  HalaqahAssessmentItemDraft,
} from '../types'
import type { AssessmentRosterRow } from '../api'

type DrawerTab = 'hafalan' | 'tajwid' | 'catatan'

interface AssessmentDrawerProps {
  open: boolean
  student: AssessmentRosterRow | null
  assessment: HalaqahAssessment | null
  /** Urutan roster, untuk tombol Sebelumnya/Berikutnya. */
  onNavigate: (direction: -1 | 1) => void
  canGoPrev: boolean
  canGoNext: boolean
  academicYearId: string | null
  academicYearName: string | null
  semester: 1 | 2
  groupId: string | null
  classId: string | null
  teacherId: string | null
  teacherName: string | null
  isLockedYear: boolean
  /** Tanpa izin tulis: seluruh kontrol dinonaktifkan, tombol simpan disembunyikan. */
  readOnly?: boolean
  saving: boolean
  finalizing: boolean
  onSave: (draft: HalaqahAssessmentDraft) => void
  onFinalize: (finalize: boolean) => void
  onClose: () => void
}

const EMPTY_ITEMS: HalaqahAssessmentItemDraft[] = []

/** Baris draft kosong untuk surat baru: ayat terisi dari katalog, bukan tebakan. */
function newItem(surahNumber: number, sortOrder: number): HalaqahAssessmentItemDraft {
  const surah = surahByNumber(surahNumber)
  const total = surah?.ayatCount ?? 1
  return {
    surah_number: surahNumber,
    ayat_from: 1,
    ayat_to: total,
    ayat_total: total,
    ayat_wrong: 0,
    makharijul: null,
    tajwid_grade: null,
    is_repeated: false,
    note: '',
    sort_order: sortOrder,
  }
}

/**
 * Drawer penilaian satu santri.
 *
 * Bentuk draft disimpan di state lokal; simpan eksplisit dengan tombol, bukan
 * autosave, karena perubahan di sini mengubah angka yang tercetak di rapor.
 */
export function AssessmentDrawer({
  open,
  student,
  assessment,
  onNavigate,
  canGoPrev,
  canGoNext,
  academicYearId,
  academicYearName,
  semester,
  groupId,
  classId,
  teacherId,
  teacherName,
  isLockedYear,
  readOnly = false,
  saving,
  finalizing,
  onSave,
  onFinalize,
  onClose,
}: AssessmentDrawerProps) {
  const { token } = theme.useToken()
  const { message } = App.useApp()
  const screens = Grid.useBreakpoint()
  const isMobile = !screens.md

  const [tab, setTab] = useState<DrawerTab>('hafalan')
  const [pickedSurah, setPickedSurah] = useState<number | undefined>(undefined)

  // Draft dibangun ulang saat santri penilaian berubah — pola adjust state on
  // prop change, bukan effect berantai.
  const [seededFor, setSeededFor] = useState<string | null>(null)
  const [items, setItems] = useState<HalaqahAssessmentItemDraft[]>(EMPTY_ITEMS)
  const [header, setHeader] = useState(() => emptyHeader())

  const seedKey = student ? `${student.id}:${assessment?.id ?? 'baru'}` : null
  if (open && seedKey !== seededFor) {
    setSeededFor(seedKey)
    setTab('hafalan')
    setPickedSurah(undefined)
    setItems(assessment?.items?.map((item, index) => ({ ...item, sort_order: index })) ?? EMPTY_ITEMS)
    setHeader(headerFromAssessment(assessment))
  }
  if (!open && seededFor !== null) setSeededFor(null)

  const locked = isLockedYear || readOnly || Boolean(assessment?.finalized_at)
  // Level kelas untuk batas "Mengulang", dibaca dari nama kelas santri ini
  // ("9C Reguler" -> SMP). Nama tanpa angka menghasilkan `null`, sehingga
  // aturan tidak diterapkan alih-alih menebak.
  const level = levelOfGrade(student?.class_name)
  const tajwidScore = tajwidPercent(header.tajwid_total, header.tajwid_correct)
  const tajwidBand = tajwidPredicate(tajwidScore)

  const checks = useMemo(
    () =>
      assessmentCompleteness({
        items,
        tafhizh_comment: header.tafhizh_comment,
        tajwid_comment: header.tajwid_comment,
      }),
    [items, header.tafhizh_comment, header.tajwid_comment],
  )
  const percent = completenessPercent(checks)

  const averagePercent = useMemo(() => {
    if (items.length === 0) return 0
    const sum = items.reduce((acc, item) => acc + hafalanPercent(item.ayat_total, item.ayat_wrong), 0)
    return Math.round((sum / items.length) * 10) / 10
  }, [items])
  const averagePredicate = hafalanPredicate(averagePercent)

  const updateItem = (index: number, patch: Partial<HalaqahAssessmentItemDraft>) => {
    setItems((prev) =>
      prev.map((item, i) => {
        if (i !== index) return item
        const next = { ...item, ...patch }
        // Ayat salah tidak pernah boleh melebihi jumlah ayat.
        if (next.ayat_wrong > next.ayat_total) next.ayat_wrong = next.ayat_total
        return next
      }),
    )
  }

  const moveItem = (index: number, direction: -1 | 1) => {
    setItems((prev) => {
      const target = index + direction
      if (target < 0 || target >= prev.length) return prev
      const next = [...prev]
      const [row] = next.splice(index, 1)
      next.splice(target, 0, row)
      return next.map((item, i) => ({ ...item, sort_order: i }))
    })
  }

  const addSurah = () => {
    if (!pickedSurah) return
    if (items.some((item) => item.surah_number === pickedSurah)) {
      message.warning('Surat ini sudah ada di daftar')
      return
    }
    setItems((prev) => [...prev, newItem(pickedSurah, prev.length)])
    setPickedSurah(undefined)
  }

  const removeItem = (index: number) => {
    setItems((prev) => prev.filter((_, i) => i !== index).map((item, i) => ({ ...item, sort_order: i })))
  }

  const handleSave = () => {
    if (!student || !academicYearId) return
    onSave({
      id: assessment?.id,
      student_id: student.id,
      academic_year_id: academicYearId,
      semester,
      group_id: groupId ?? student.group_id ?? null,
      class_id: classId,
      employee_id: teacherId,
      ...header,
      items,
    })
  }

  const draftNarration = () => {
    const text = buildTahfizhNarration({
      adabComment: header.adab_comment,
      predicate: averagePredicate,
      tasmiNote: header.tasmi_note,
      material: header.tajwid_material,
      callName: header.narrator_name,
    })
    setHeader((prev) => ({ ...prev, tafhizh_comment: text }))
  }

  const draftTajwid = () => {
    const text = buildTajwidNarration({
      adabComment: header.adab_comment,
      material: header.tajwid_material,
    })
    setHeader((prev) => ({ ...prev, tajwid_comment: text }))
  }

  const studentName = formatDisplayName(student?.name)
  const surahPickedOptions = surahOptions()

  return (
    <Drawer
      open={open}
      onClose={onClose}
      width={isMobile ? '100%' : 'min(880px, 94vw)'}
      destroyOnHidden
      title={
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ fontWeight: 600, lineHeight: 1.3 }}>{studentName || 'Penilaian halaqah'}</div>
            <Typography.Text type="secondary" style={{ fontSize: 12.5 }}>
              {[student?.class_name, student?.registration_code, academicYearName && `Semester ${semester} · ${academicYearName}`]
                .filter(Boolean)
                .join(' · ')}
            </Typography.Text>
          </div>
          <Space size={4}>
            <Button
              icon={<LeftOutlined />}
              aria-label="Santri sebelumnya"
              disabled={!canGoPrev}
              onClick={() => onNavigate(-1)}
            />
            <Button
              icon={<RightOutlined />}
              aria-label="Santri berikutnya"
              disabled={!canGoNext}
              onClick={() => onNavigate(1)}
            />
          </Space>
        </div>
      }
      footer={
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <div
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={percent}
              aria-label="Kelengkapan rapor"
              style={{ width: 40, height: 40, position: 'relative', flex: 'none' }}
            >
              <ProgressRing percent={percent} token={token} />
              <span
                style={{
                  position: 'absolute',
                  inset: 0,
                  display: 'grid',
                  placeItems: 'center',
                  fontSize: 11,
                  fontWeight: 700,
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                {percent}%
              </span>
            </div>
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
              Kelengkapan
            </Typography.Text>
          </div>
          <div style={{ marginLeft: 'auto', display: 'flex', gap: 8 }}>
            <Button onClick={onClose}>Tutup</Button>
            {readOnly ? null : assessment?.finalized_at ? (
              <Button
                icon={<UnlockOutlined />}
                loading={finalizing}
                onClick={() => onFinalize(false)}
              >
                Buka kunci
              </Button>
            ) : (
              <Button
                type="primary"
                icon={<CheckCircleOutlined />}
                loading={finalizing}
                disabled={percent < 100}
                onClick={() => onFinalize(true)}
              >
                Tandai selesai
              </Button>
            )}
            {readOnly ? null : (
              <Button
                icon={<SaveOutlined />}
                type={assessment?.finalized_at ? 'default' : 'primary'}
                loading={saving}
                disabled={locked}
                onClick={handleSave}
              >
                Simpan
              </Button>
            )}
          </div>
        </div>
      }
    >
      {!student ? null : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {isLockedYear && (
            <Alert
              type="warning"
              showIcon
              icon={<LockOutlined />}
              message="Tahun ajaran terkunci"
              description="Data periode ini hanya bisa dibaca. Buka kunci tahun untuk mengubah nilai."
            />
          )}

          <Segmented
            block
            value={tab}
            onChange={(value) => setTab(value as DrawerTab)}
            options={[
              { value: 'hafalan', label: `Hafalan (${items.length})` },
              { value: 'tajwid', label: 'Tajwid' },
              { value: 'catatan', label: 'Catatan' },
            ]}
          />

          {tab === 'hafalan' && (
            <>
              {locked ? (
                <Alert type="info" showIcon message="Penilaian sudah dikunci. Buka kunci untuk mengubah." />
              ) : (
                <div
                  style={{
                    display: 'flex',
                    gap: 8,
                    flexWrap: 'wrap',
                    padding: 12,
                    background: token.colorFillQuaternary,
                    borderRadius: token.borderRadiusLG,
                  }}
                >
                  <Select
                    showSearch
                    optionFilterProp="label"
                    placeholder="Pilih surat"
                    style={{ flex: '1 1 220px', minWidth: 180 }}
                    value={pickedSurah}
                    onChange={setPickedSurah}
                    options={surahPickedOptions.map((option) => ({
                      value: option.value,
                      // `surahOptions()` sudah memuat jumlah ayat di labelnya;
                      // menambahkannya lagi menghasilkan "(7 ayat) (7 ayat)".
                      label: option.label,
                    }))}
                    aria-label="Pilih surat"
                  />
                  <Button type="primary" onClick={addSurah} disabled={!pickedSurah}>
                    Tambah surat
                  </Button>
                </div>
              )}

              {items.length === 0 ? (
                <Empty
                  image={Empty.PRESENTED_IMAGE_SIMPLE}
                  description="Belum ada surat dinilai. Tambahkan surat untuk mulai menilai."
                />
              ) : (
                <>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      padding: '10px 12px',
                      border: `1px solid ${token.colorBorderSecondary}`,
                      borderRadius: token.borderRadiusLG,
                    }}
                  >
                    <Typography.Text type="secondary" style={{ fontSize: 12.5 }}>
                      Rata-rata {items.length} surat
                    </Typography.Text>
                    <span
                      style={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums', fontSize: 16 }}
                    >
                      {averagePercent}%
                    </span>
                    {averagePredicate && (
                      <Tag color={averagePredicate === 'dhaif' ? 'red' : 'green'}>
                        {HAFALAN_PREDICATE_META[averagePredicate].label}
                      </Tag>
                    )}
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    {items.map((item, index) => (
                      <AssessmentItemCard
                        key={`${item.surah_number}-${index}`}
                        item={item}
                        index={index}
                        total={items.length}
                        level={level}
                        disabled={locked}
                        onChange={(patch) => updateItem(index, patch)}
                        onMove={(direction) => moveItem(index, direction)}
                        onRemove={() => removeItem(index)}
                      />
                    ))}
                  </div>
                </>
              )}
            </>
          )}

          {tab === 'tajwid' && (
            <>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 12 }}>
                <label style={{ display: 'block' }}>
                  <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                    Jumlah hukum dinilai
                  </Typography.Text>
                  <InputNumber
                    style={{ width: '100%' }}
                    min={0}
                    precision={0}
                    disabled={locked}
                    value={header.tajwid_total ?? undefined}
                    onChange={(value) =>
                      setHeader((prev) => ({ ...prev, tajwid_total: value === null ? null : Number(value) }))
                    }
                  />
                </label>
                <label style={{ display: 'block' }}>
                  <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                    Jumlah benar
                  </Typography.Text>
                  <InputNumber
                    style={{ width: '100%' }}
                    min={0}
                    max={header.tajwid_total ?? undefined}
                    precision={0}
                    disabled={locked}
                    value={header.tajwid_correct ?? undefined}
                    onChange={(value) =>
                      setHeader((prev) => ({ ...prev, tajwid_correct: value === null ? null : Number(value) }))
                    }
                  />
                </label>
                <label style={{ display: 'block', gridColumn: '1 / -1' }}>
                  <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                    Materi tajwid yang dipelajari
                  </Typography.Text>
                  <Input
                    disabled={locked}
                    placeholder="mis. makharijul huruf sampai sifat huruf"
                    value={header.tajwid_material ?? ''}
                    onChange={(event) =>
                      setHeader((prev) => ({ ...prev, tajwid_material: event.target.value }))
                    }
                  />
                </label>
              </div>

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 14,
                  padding: 14,
                  border: `1px solid ${token.colorBorderSecondary}`,
                  borderRadius: token.borderRadiusLG,
                }}
              >
                <span
                  style={{
                    fontSize: 34,
                    fontWeight: 800,
                    lineHeight: 1,
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  {tajwidScore ?? '–'}
                </span>
                <div>
                  <Typography.Text strong style={{ display: 'block' }}>
                    {tajwidBand ? TAJWID_PREDICATE_META[tajwidBand].label : 'Belum dinilai'}
                  </Typography.Text>
                  <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                    {tajwidScore === null
                      ? 'Isi jumlah hukum dan jumlah benar untuk menilai.'
                      : `${tajwidScore}% kemampuan penerapan hukum tajwid.`}
                  </Typography.Text>
                </div>
              </div>

              <div>
                <Typography.Text strong style={{ display: 'block', marginBottom: 8 }}>
                  Kriteria deskripsi hasil penilaian tajwid
                </Typography.Text>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {TAJWID_PREDICATE_ORDER.map((key) => {
                    const meta = TAJWID_PREDICATE_META[key]
                    return (
                      <div
                        key={key}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 10,
                          padding: '8px 12px',
                          border: `1px solid ${token.colorBorderSecondary}`,
                          borderRadius: token.borderRadiusLG,
                        }}
                      >
                        <Tag color={meta.color} style={{ marginInlineEnd: 0, minWidth: 118, textAlign: 'center' }}>
                          {meta.label}
                        </Tag>
                        <Typography.Text style={{ fontSize: 13 }}>
                          {meta.min}–{meta.max}% kemampuan penerapan hukum tajwid
                        </Typography.Text>
                      </div>
                    )
                  })}
                </div>
              </div>
            </>
          )}

          {tab === 'catatan' && (
            <>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
                <label style={{ display: 'block' }}>
                  <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                    Guru halaqah (tampil di rapor)
                  </Typography.Text>
                  <Input
                    disabled
                    placeholder="Belum ditentukan"
                    value={teacherName ?? ''}
                    readOnly
                  />
                </label>
                <label style={{ display: 'block' }}>
                  <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                    Nama panggilan dalam narasi
                  </Typography.Text>
                  <Input
                    disabled={locked}
                    placeholder="mis. Shafiya"
                    value={header.narrator_name ?? ''}
                    onChange={(event) =>
                      setHeader((prev) => ({ ...prev, narrator_name: event.target.value }))
                    }
                  />
                </label>
              </div>

              <div>
                <Typography.Text strong style={{ display: 'block', marginBottom: 2 }}>
                  Catatan halaqah tahfizh
                </Typography.Text>
                <Typography.Text type="secondary" style={{ fontSize: 12.5, display: 'block', marginBottom: 8 }}>
                  Gunakan pembantu di bawah untuk membuat draf, lalu periksa sebelum disimpan.
                </Typography.Text>
                <Input.TextArea
                  rows={3}
                  maxLength={800}
                  disabled={locked}
                  placeholder="Komentar adab"
                  value={header.adab_comment ?? ''}
                  onChange={(event) =>
                    setHeader((prev) => ({ ...prev, adab_comment: event.target.value }))
                  }
                />
                <div style={{ marginTop: 8 }}>
                  <Input.TextArea
                    rows={4}
                    maxLength={1200}
                    disabled={locked}
                    placeholder="Komentar hafalan / tajwid / makharijul huruf"
                    value={header.tafhizh_comment ?? ''}
                    onChange={(event) =>
                      setHeader((prev) => ({ ...prev, tafhizh_comment: event.target.value }))
                    }
                  />
                </div>
                {!locked && (
                  <Button size="small" style={{ marginTop: 8 }} onClick={draftNarration}>
                    Buat draf narasi tahfizh
                  </Button>
                )}
              </div>

              <div>
                <Typography.Text strong style={{ display: 'block', marginBottom: 2 }}>
                  Catatan halaqah tajwid
                </Typography.Text>
                <Typography.Text type="secondary" style={{ fontSize: 12.5, display: 'block', marginBottom: 8 }}>
                  Hasil sangat baik/baik/cukup baik diambil otomatis dari skor tajwid.
                </Typography.Text>
                <Input.TextArea
                  rows={4}
                  maxLength={1200}
                  disabled={locked}
                  placeholder="Catatan perbaikan tajwid"
                  value={header.tajwid_comment ?? ''}
                  onChange={(event) =>
                    setHeader((prev) => ({ ...prev, tajwid_comment: event.target.value }))
                  }
                />
                {!locked && (
                  <Button size="small" style={{ marginTop: 8 }} onClick={draftTajwid}>
                    Buat draf narasi tajwid
                  </Button>
                )}
              </div>

              <div>
                <Typography.Text strong style={{ display: 'block', marginBottom: 8 }}>
                  Kelengkapan rapor
                </Typography.Text>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {checks.map((check) => (
                    <div key={check.key} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <CheckCircleOutlined
                        style={{ color: check.done ? token.colorSuccess : token.colorTextQuaternary }}
                        aria-hidden
                      />
                      <Typography.Text
                        type={check.done ? undefined : 'secondary'}
                        style={{ fontSize: 13 }}
                      >
                        {check.label}
                      </Typography.Text>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}

          {!assessment && saving && <Skeleton active title={false} paragraph={{ rows: 2 }} />}
        </div>
      )}
    </Drawer>
  )
}

/** Isi awal saat belum ada penilaian tersimpan. */
function emptyHeader() {
  return {
    tajwid_total: null as number | null,
    tajwid_correct: null as number | null,
    tajwid_material: null as string | null,
    adab_comment: null as string | null,
    tafhizh_comment: null as string | null,
    tajwid_comment: null as string | null,
    tasmi_note: null as string | null,
    narrator_name: null as string | null,
  }
}

function headerFromAssessment(assessment: HalaqahAssessment | null) {
  if (!assessment) return emptyHeader()
  return {
    tajwid_total: assessment.tajwid_total,
    tajwid_correct: assessment.tajwid_correct,
    tajwid_material: assessment.tajwid_material,
    adab_comment: assessment.adab_comment,
    tafhizh_comment: assessment.tafhizh_comment,
    tajwid_comment: assessment.tajwid_comment,
    tasmi_note: assessment.tasmi_note,
    narrator_name: assessment.narrator_name,
  }
}

/** Cincin progres sederhana tanpa pustaka tambahan. */
function ProgressRing({ percent, token }: { percent: number; token: ReturnType<typeof theme.useToken>['token'] }) {
  const radius = 17
  const circumference = 2 * Math.PI * radius
  const offset = circumference - (Math.min(Math.max(percent, 0), 100) / 100) * circumference
  return (
    <svg width={40} height={40} viewBox="0 0 40 40" aria-hidden>
      <circle cx={20} cy={20} r={radius} fill="none" stroke={token.colorFillSecondary} strokeWidth={4} />
      <circle
        cx={20}
        cy={20}
        r={radius}
        fill="none"
        stroke={percent >= 100 ? token.colorSuccess : token.colorPrimary}
        strokeWidth={4}
        strokeLinecap="round"
        strokeDasharray={circumference}
        strokeDashoffset={offset}
        transform="rotate(-90 20 20)"
      />
    </svg>
  )
}
