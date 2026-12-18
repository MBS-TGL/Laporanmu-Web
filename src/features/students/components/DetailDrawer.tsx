import { lazy, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  App,
  Button,
  Card,
  Drawer,
  Grid,
  List,
  Progress,
  Tag,
  Timeline,
} from 'antd'
import dayjs from 'dayjs'
import {
  AuditOutlined,
  EditOutlined,
  FileDoneOutlined,
  HeartOutlined,
  HistoryOutlined,
  IdcardOutlined,
  LoginOutlined,
  LogoutOutlined,
  StarOutlined,
  SwapOutlined,
  TrophyOutlined,
} from '@ant-design/icons'
import { usePermissions } from '../../../shared/hooks/useProfile'
import { useStudentOverview } from '../useStudentOverview'
import { completenessPercent, missingFieldsOf } from '../completeness'
import { useStudentEnrollments, useStudentGuardians, useStudentPhotos, useUpdateStudentPhoto } from '../hooks'
import { WA_TEMPLATES, renderWaMessage, waLink } from '../wa'
import type { Student } from '../types'
import { compressImage } from '../../../shared/utils/imageCompress'
import { DetailHeader } from './DetailHeader'
import { DetailInfoTab } from './DetailInfoTab'
import { TabEmpty, type PointFilter } from './DetailTabEmpty'
import { DetailSkeleton } from './DetailSkeleton'
import { DetailEnrollmentTab } from './DetailEnrollmentTab'
import { LabelPopover } from './LabelPopover'

// Tab berat (recharts, tabel, date-picker, form) baru diunduh saat tab-nya
// dibuka. Sebelumnya semuanya ikut chunk DetailDrawer sehingga membuka drawer
// dari tab Info pun menarik recharts ±108 KB gz. DetailInfoTab (default) tetap
// statis agar tab pertama tampil tanpa menunggu chunk tambahan.
const DetailBehaviorTab = lazy(() =>
  import('./DetailBehaviorTab').then((m) => ({ default: m.DetailBehaviorTab })),
)
const DetailWafaTab = lazy(() =>
  import('./DetailWafaTab').then((m) => ({ default: m.DetailWafaTab })),
)
const DetailAchievementsTab = lazy(() =>
  import('./DetailAchievementsTab').then((m) => ({ default: m.DetailAchievementsTab })),
)
const DetailCareJournalTab = lazy(() =>
  import('./DetailCareJournalTab').then((m) => ({ default: m.DetailCareJournalTab })),
)

const MONTHS_ID = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']

type ProfileTab =
  | 'info'
  | 'kelas'
  | 'wafa'
  | 'perilaku'
  | 'prestasi'
  | 'pengasuhan'
  | 'report-card'
  | 'gerbang'
  | 'audit'

const SCORE_KEYS = [
  { key: 'character_score', label: 'Akhlak', color: '#f59e0b' },
  { key: 'worship_score', label: 'Ibadah', color: '#4f46e5' },
  { key: 'cleanliness_score', label: 'Bersih', color: '#10b981' },
  { key: 'quran_score', label: 'Quran', color: '#0ea5e9' },
  { key: 'language_score', label: 'Bhs', color: '#7c3aed' },
] as const

function auditActionMeta(action: string): { label: string; color: string; bg: string } {
  const a = action.toUpperCase()
  if (a === 'INSERT') return { label: 'Buat', color: '#059669', bg: '#ecfdf5' }
  if (a === 'UPDATE') return { label: 'Ubah', color: '#d97706', bg: '#fffbeb' }
  if (a === 'DELETE') return { label: 'Hapus', color: '#dc2626', bg: '#fef2f2' }
  return { label: a, color: '#64748b', bg: '#f1f5f9' }
}

// ------------------------------------------------------------
// Drawer utama: header ringan + rail navigasi vertikal + konten
// ------------------------------------------------------------

interface DetailDrawerProps {
  open: boolean
  student: Student | null
  onClose: () => void
  /** opsional — bila tidak diberikan, tombol Edit Data disembunyikan (mis. halaman Alumni) */
  onEdit?: (student: Student) => void
  /** mode privasi: sembunyikan kode / NISN / NIK / nomor telepon */
  isPrivacyMode?: boolean
  /** banner opsional di atas header identitas (mis. peringatan status arsip) */
  notice?: ReactNode
}

export function DetailDrawer({ open, student, onClose, onEdit, isPrivacyMode = false, notice }: DetailDrawerProps) {
  const screens = Grid.useBreakpoint()
  const isMobile = !screens.md
  const gridCols = isMobile ? '1fr' : '1fr 1fr'

  const { canWrite } = usePermissions()
  const { message } = App.useApp()
  const [tab, setTab] = useState<ProfileTab>('info')
  // Konten tab baru dirender setelah animasi buka Drawer selesai: slide-in
  // tidak berebut CPU dengan render tabel/chart dan query berat.
  const [ready, setReady] = useState(false)

  // Reset saat drawer ditutup (pola derive-state saat render, bukan di effect).
  const [prevOpen, setPrevOpen] = useState(open)
  if (open !== prevOpen) {
    setPrevOpen(open)
    setReady(false)
  }

  // Fallback deterministik: `afterOpenChange` tidak selalu terpanggil bila
  // Drawer sudah `open` sejak mount. 220 ms ≈ durasi slide drawer, jadi konten
  // tetap muncul walau callback animasi tidak datang.
  useEffect(() => {
    if (!open) return
    const timer = window.setTimeout(() => setReady(true), 220)
    return () => window.clearTimeout(timer)
  }, [open])
  const [visibleLogs, setVisibleLogs] = useState(8)
  const [pointFilter, setPointFilter] = useState<PointFilter>('all')
  // override tags lokal agar header ikut berubah setelah popover Label disimpan
  const [tagsOverride, setTagsOverride] = useState<string[] | null>(null)

  const studentId = student?.id ?? null

  const [prevStudentId, setPrevStudentId] = useState(studentId)
  if (studentId !== prevStudentId) {
    setPrevStudentId(studentId)
    setTab('info')
    setVisibleLogs(8)
    setPointFilter('all')
    setTagsOverride(null)
  }

  // A1: Foto lazy untuk drawer — digerbangi `ready` karena photo_url berupa
  // data-URL base64 (bisa ±450 KB) yang mahal diunduh + didekode saat animasi.
  const photosQuery = useStudentPhotos(open && ready && studentId ? [studentId] : [])
  const studentPhoto = student?.photo_url ?? photosQuery.data?.[studentId ?? '']

  // D4: Upload foto per-siswa klik avatar di drawer
  const fileInputRef = useRef<HTMLInputElement>(null)
  const updatePhotoMutation = useUpdateStudentPhoto()

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file || !student) return
    try {
      message.loading({ content: 'Mengompres foto...', key: 'upload-photo' })
      const photoUrl = await compressImage(file)
      await updatePhotoMutation.mutateAsync({ id: student.id, photoUrl })
      message.success({ content: 'Foto profil berhasil diperbarui', key: 'upload-photo' })
    } catch (err) {
      message.error({
        content: err instanceof Error ? err.message : 'Gagal mengunggah foto',
        key: 'upload-photo',
      })
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  // Ringkasan lintas-modul (poin, raport, gate, audit) — satu hook bersama
  // C8: Gate query per tab aktif
  const { reportsQuery, reportCardQuery, gateQuery, auditQuery } = useStudentOverview(
    studentId ?? undefined,
    {
      enabled: open && ready && !!studentId,
      reports: tab === 'perilaku',
      reportCard: tab === 'report-card',
      gate: tab === 'gerbang',
      audit: tab === 'audit',
    },
  )

  // Data ayah/ibu/wali (student_guardians, 0020) — RLS hanya admin/pengurus;
  // bila query gagal (mis. role guru) section ini saja yang disembunyikan
  const guardiansQuery = useStudentGuardians(studentId, open && ready)
  const enrollmentsQuery = useStudentEnrollments(ready ? (studentId ?? undefined) : undefined)

  const reports = useMemo(() => reportsQuery.data ?? [], [reportsQuery.data])
  const reportCardRows = reportCardQuery.data ?? []
  const gateLogs = gateQuery.data ?? []
  const auditLogs = auditQuery.data?.data ?? []
  const guardians = guardiansQuery.data ?? []
  const enrollments = enrollmentsQuery.data ?? []

  const chartData = useMemo(() => {
    const months = Array.from({ length: 6 }, (_, i) => {
      const d = dayjs().subtract(5 - i, 'month')
      return { key: d.format('YYYY-MM'), label: MONTHS_ID[d.month()], positif: 0, negatif: 0 }
    })
    for (const r of reports) {
      const bucket = months.find((m) => m.key === dayjs(r.reported_at).format('YYYY-MM'))
      if (!bucket) continue
      if (r.points > 0) bucket.positif += r.points
      else if (r.points < 0) bucket.negatif += Math.abs(r.points)
    }
    return months
  }, [reports])

  if (!student) return null

  const tags = tagsOverride ?? student.tags ?? []
  const points = student.total_points ?? 0
  const canEditData = canWrite && !isPrivacyMode && !!onEdit
  const goEdit = () => {
    onClose()
    onEdit?.(student)
  }

  const missingFields = missingFieldsOf({ ...student, photo_url: studentPhoto ?? null })
  const completeness = completenessPercent({ ...student, photo_url: studentPhoto ?? null })

  const openWa = () => {
    if (!student.phone) return
    const tpl = WA_TEMPLATES.find((t) => t.id === 'report')
    window.open(waLink(student.phone, renderWaMessage(tpl?.body ?? '', student)), '_blank')
  }

  const saveVcf = () => {
    if (isPrivacyMode) {
      message.warning('Mode privasi aktif, data disembunyikan')
      return
    }
    if (!student.phone) {
      message.error('Nomor WA kosong')
      return
    }
    const guardian = student.guardian_name || 'Ortu'
    const clean = student.phone.replace(/\D/g, '')
    const intl = clean.startsWith('0') ? `+62${clean.slice(1)}` : `+${clean}`
    const vcf = `BEGIN:VCARD
VERSION:3.0
FN:Wali - ${student.name} (${guardian})
TEL;TYPE=CELL:${intl}
END:VCARD`
    const blob = new Blob([vcf], { type: 'text/vcard;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `Wali_${student.name.replace(/s+/g, '_')}.vcf`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
    message.success('Kontak VCF berhasil diunduh')
  }

  const handlePointFilterChange = (v: PointFilter) => {
    setPointFilter(v)
    setVisibleLogs(8)
  }

  const railItems: { id: ProfileTab; label: string; icon: ReactNode; count?: number }[] = [
    { id: 'info', label: 'Info', icon: <IdcardOutlined /> },
    { id: 'kelas', label: 'Riwayat Kelas', icon: <SwapOutlined />, count: enrollments.length },
    { id: 'wafa', label: 'Wafa', icon: <TrophyOutlined /> },
    { id: 'prestasi', label: 'Prestasi', icon: <StarOutlined /> },
    { id: 'pengasuhan', label: 'Pengasuhan', icon: <HeartOutlined /> },
    { id: 'perilaku', label: 'Perilaku', icon: <HistoryOutlined />, count: reports.length },
    { id: 'report-card', label: 'Rapor', icon: <FileDoneOutlined />, count: reportCardRows.length },
    { id: 'gerbang', label: 'Gerbang', icon: <LoginOutlined />, count: gateLogs.length },
    { id: 'audit', label: 'Jejak Audit', icon: <AuditOutlined />, count: auditLogs.length },
  ]

  return (
    <Drawer
      title="Profil Santri"
      open={open}
      onClose={onClose}
      size="min(720px, 96vw)"
      destroyOnHidden
      afterOpenChange={setReady}
      styles={{
        body: { padding: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden' },
      }}
      footer={
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {canWrite && <LabelPopover student={student} tags={tags} onSaved={setTagsOverride} />}
          <div style={{ flex: 1 }} />
          <Button onClick={onClose}>Tutup</Button>
          {canEditData && (
            <Button type="primary" icon={<EditOutlined />} onClick={goEdit}>
              Edit Data
            </Button>
          )}
        </div>
      }
    >
      {/* Tanpa motion tambahan: Drawer antd sudah menganimasikan panelnya.
          Fade-up konten di atas slide hanya efek dobel (dan instance motion
          ekstra) tanpa nilai baca tambahan. */}
      <div
        style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, overflow: 'hidden' }}
      >
      {notice}
      {/* ── Header low: identitas + ring kelengkapan + ringkasan domisili ── */}
      <DetailHeader
        student={student}
        studentPhoto={studentPhoto}
        isPrivacyMode={isPrivacyMode}
        tags={tags}
        points={points}
        canWrite={canWrite}
        missingFields={missingFields}
        completeness={completeness}
        photoInputRef={fileInputRef}
        onPhotoUpload={handlePhotoUpload}
      />

       {/* ── Rail navigasi kiri + konten kanan ── */}
      <div style={{ flex: 1, minHeight: 0, display: 'flex' }}>
        <nav
          style={{
            width: isMobile ? 64 : 148,
            flexShrink: 0,
            background: '#f8fafc',
            borderRight: '1px solid #eef2f7',
            padding: isMobile ? '12px 8px' : 12,
            display: 'flex',
            flexDirection: 'column',
            gap: 5,
          }}
          role="tablist"
          aria-label="Profil tabs"
        >
          {railItems.map((item) => {
            const active = tab === item.id
            const countLabel =
              item.count != null &&
              item.count >= (item.id === 'gerbang' ? 20 : item.id === 'audit' ? 50 : 100)
                ? `${item.count}+`
                : item.count

            return (
              <button
                key={item.id}
                role="tab"
                aria-selected={active}
                aria-controls={`drawer-tab-${item.id}`}
                id={`drawer-nav-${item.id}`}
                onClick={() => {
                  setTab(item.id)
                  setVisibleLogs(8)
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: isMobile ? 'center' : 'flex-start',
                  gap: isMobile ? 0 : 9,
                  width: '100%',
                  padding: isMobile ? '10px 0' : '10px 12px',
                  borderRadius: 11,
                  border: 'none',
                  background: active ? '#eef2ff' : 'transparent',
                  color: active ? '#4f46e5' : '#475569',
                  cursor: 'pointer',
                  textAlign: 'left',
                }}
                title={isMobile ? item.label : undefined}
              >
                <span style={{ fontSize: 16, display: 'inline-flex' }}>{item.icon}</span>
                {!isMobile && (
                  <span style={{ flex: 1, fontSize: 13, fontWeight: active ? 700 : 600 }}>
                    {item.label}
                  </span>
                )}
                {countLabel != null && countLabel !== 0 && (
                  <span
                    style={{
                      fontSize: isMobile ? 9 : 11,
                      fontWeight: 700,
                      lineHeight: isMobile ? '14px' : '18px',
                      padding: isMobile ? '0 4px' : '0 7px',
                      borderRadius: 9,
                      background: active ? '#fff' : '#e2e8f0',
                      color: active ? '#4f46e5' : '#64748b',
                      position: isMobile ? 'absolute' : 'static',
                      top: isMobile ? 6 : undefined,
                      right: isMobile ? 6 : undefined,
                    }}
                  >
                    {countLabel}
                  </span>
                )}
              </button>
            )
          })}
        </nav>

        <div
          id={`drawer-tab-${tab}`}
          role="tabpanel"
          aria-labelledby={`drawer-nav-${tab}`}
          style={{ flex: 1, minWidth: 0, overflowY: 'auto', scrollbarWidth: 'none', padding: '0 22px 24px' }}
        >
          {!ready ? (
            <DetailSkeleton rows={6} />
          ) : (
          <Suspense fallback={<DetailSkeleton rows={6} />}>
          {/* ── INFO ── */}
          {tab === 'info' && (
            <DetailInfoTab
              student={student}
              isPrivacyMode={isPrivacyMode}
              gridCols={gridCols}
              canEditData={canEditData}
              goEdit={goEdit}
              openWa={openWa}
              saveVcf={saveVcf}
              guardians={guardians}
              guardiansSuccess={guardiansQuery.isSuccess}
              tags={tags}
            />
          )}

          {/* ── RIWAYAT KELAS ── */}
          {tab === 'kelas' && (
            <DetailEnrollmentTab enrollments={enrollments} loading={enrollmentsQuery.isPending} />
          )}

          {/* ── WAFA ── */}
          {tab === 'wafa' && (
            <DetailWafaTab
              studentId={student.id}
              currentLevel={student.wafa_level}
              updatedAt={student.wafa_level_updated_at}
            />
          )}

          {/* ── PRESTASI & PENGHARGAAN ── */}
          {tab === 'prestasi' && (
            <DetailAchievementsTab studentId={student.id} canWrite={canWrite} />
          )}

          {/* ── JURNAL PENGASUHAN (musyrif) ── */}
          {tab === 'pengasuhan' && (
            <DetailCareJournalTab studentId={student.id} canWrite={canWrite} />
          )}

          {/* ── PERILAKU ── */}
          {tab === 'perilaku' && (
            <DetailBehaviorTab
              studentId={student.id}
              reports={reports}
              reportsPending={reportsQuery.isPending}
              points={points}
              chartData={chartData}
              pointFilter={pointFilter}
              onPointFilterChange={handlePointFilterChange}
              visibleLogs={visibleLogs}
              onLoadMore={() => setVisibleLogs((v) => v + 8)}
            />
          )}

          {/* ── RAPORT ── */}
          {tab === 'report-card' &&
            (reportCardQuery.isPending ? (
              <DetailSkeleton rows={6} />
            ) : reportCardRows.length === 0 ? (
              <TabEmpty title="Arsip rapor kosong" description="Data evaluasi harian untuk santri ini belum tersedia." />
            ) : (
              reportCardRows.map((r) => {
                const values = SCORE_KEYS.map((k) => r[k.key]).filter((v): v is number => v != null)
                const avg = values.length ? (values.reduce((a, b) => a + b, 0) / values.length).toFixed(1) : null
                return (
                  <Card
                    key={r.id}
                    size="small"
                    style={{ marginTop: 20, borderRadius: 13 }}
                    styles={{ body: { padding: '10px 16px 14px' } }}
                    title={
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                        <Tag color="geekblue" style={{ borderRadius: 6, marginInlineEnd: 0 }}>
                          Bln {r.month}
                        </Tag>
                        <span style={{ fontSize: 14.5 }}>Evaluasi Harian Santri {r.year}</span>
                        <span style={{ fontSize: 12.5, fontWeight: 400, color: '#94a3b8' }}>{r.musyrif_name ?? ''}</span>
                      </span>
                    }
                    extra={
                      <span style={{ textAlign: 'right' }}>
                        <span style={{ fontSize: 18, fontWeight: 700, color: '#4f46e5' }}>{avg ?? '-'}</span>
                        <span style={{ display: 'block', fontSize: 10.5, fontWeight: 600, textTransform: 'uppercase', color: '#94a3b8' }}>Rerata</span>
                      </span>
                    }
                  >
                    {SCORE_KEYS.map((k) => {
                      const v = r[k.key]
                      return (
                        <div key={k.key} style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 6 }}>
                          <span style={{ width: 70, fontSize: 12.5, fontWeight: 600, color: '#475569', flexShrink: 0 }}>{k.label}</span>
                          <Progress
                            percent={v != null ? Math.min(100, Math.round((v / 10) * 100)) : 0}
                            strokeColor={k.color}
                            size="small"
                            format={() => (v != null ? String(v) : '–')}
                            style={{ flex: 1, marginBottom: 0 }}
                          />
                        </div>
                      )
                    })}
                  </Card>
                )
              })
            ))}

          {/* ── GERBANG ── */}
          {tab === 'gerbang' &&
            (gateQuery.isPending ? (
              <DetailSkeleton rows={6} />
            ) : gateLogs.length === 0 ? (
              <TabEmpty title="Belum ada aktivitas gerbang" description="Santri ini belum memiliki catatan masuk/keluar di gerbang." />
            ) : (
              <List
                style={{ marginTop: 12 }}
                dataSource={gateLogs}
                renderItem={(g) => {
                  const isExit = g.direction === 'exit'
                  return (
                    <List.Item style={{ padding: '10px 0' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 12, width: '100%' }}>
                        <span
                          style={{
                            width: 36,
                            height: 36,
                            borderRadius: 10,
                            background: isExit ? '#fff7ed' : '#ecfdf5',
                            color: isExit ? '#ea580c' : '#059669',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: 14,
                            flexShrink: 0,
                          }}
                        >
                          {isExit ? <LogoutOutlined /> : <LoginOutlined />}
                        </span>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontSize: 13.5, fontWeight: 600, color: '#0f172a' }}>{dayjs(g.occurred_at).format('DD MMM YYYY · HH:mm')}</div>
                          {g.recorder?.name && <div style={{ fontSize: 12, color: '#94a3b8' }}>{g.recorder.name}</div>}
                        </div>
                        <Tag color={isExit ? 'orange' : 'green'} style={{ marginInlineEnd: 0, borderRadius: 6 }}>
                          {isExit ? 'Keluar' : 'Masuk'}
                        </Tag>
                      </div>
                    </List.Item>
                  )
                }}
              />
            ))}

          {/* ── AUDIT ── */}
          {tab === 'audit' &&
            (auditQuery.isPending ? (
              <DetailSkeleton rows={6} />
            ) : auditLogs.length === 0 ? (
              <TabEmpty title="Belum ada jejak audit" description="Perubahan data santri ini akan tercatat di sini." />
            ) : (
              <Timeline
                style={{ marginTop: 20 }}
                items={auditLogs.map((log) => {
                  const meta = auditActionMeta(log.action)
                  return {
                    dot: <span style={{ display: 'inline-block', width: 10, height: 10, borderRadius: 5, background: meta.color }} />,
                    children: (
                      <div style={{ paddingBottom: 4 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                          <Tag style={{ marginInlineEnd: 0, borderRadius: 6, fontSize: 11.5, fontWeight: 700, color: meta.color, background: meta.bg, borderColor: 'transparent' }}>
                            {meta.label}
                          </Tag>
                          <span style={{ fontSize: 13.5, fontWeight: 600, color: '#0f172a' }}>{log.actor_name ?? 'Sistem'}</span>
                          <span style={{ marginLeft: 'auto', fontSize: 12, color: '#94a3b8' }}>{dayjs(log.created_at).format('DD MMM YYYY HH:mm')}</span>
                        </div>
                        <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 3 }}>Sumber: {log.source}</div>
                      </div>
                    ),
                  }
                })}
              />
            ))}
          </Suspense>
          )}
        </div>
      </div>
      </div>
    </Drawer>
  )
}
