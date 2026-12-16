// Sistem notifikasi terpusat — derive dari data aplikasi (bukan tabel notifikasi).
// Port dari sidebar legacy, diadaptasi ke schema & route Laporanmu-Web.
// - Semua query berjalan paralel (Promise.all) agar panel cepat terisi.
// - Polling 5 menit hanya saat tab terlihat (hemat kuota Supabase).
// - Dismiss persisten: ID yang ditutup disimpan di localStorage selama 24 jam.

import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { localDateOnly } from '../utils/dateOnly'

export interface NotificationAction {
  label: string
  route: string
}

export interface AppNotification {
  id: string
  type: 'error' | 'warning' | 'info'
  title: string
  body: string
  action?: NotificationAction
  /** 0 = paling penting */
  priority: number
}

const BULAN = [
  { id: 1, str: 'Januari' },
  { id: 2, str: 'Februari' },
  { id: 3, str: 'Maret' },
  { id: 4, str: 'April' },
  { id: 5, str: 'Mei' },
  { id: 6, str: 'Juni' },
  { id: 7, str: 'Juli' },
  { id: 8, str: 'Agustus' },
  { id: 9, str: 'September' },
  { id: 10, str: 'Oktober' },
  { id: 11, str: 'November' },
  { id: 12, str: 'Desember' },
]

const POLL_INTERVAL = 5 * 60 * 1000

// ─── Dismiss persisten (kedaluwarsa 24 jam) ─────────────────────────────────
const DISMISS_KEY = 'notifications-dismissed'
const DISMISS_TTL = 24 * 60 * 60 * 1000

type DismissRecord = Record<string, number>

function loadDismissed(): DismissRecord {
  try {
    const raw = localStorage.getItem(DISMISS_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw) as DismissRecord
    const now = Date.now()
    const valid: DismissRecord = {}
    for (const [id, timestamp] of Object.entries(parsed)) {
      if (now - timestamp < DISMISS_TTL) valid[id] = timestamp
    }
    return valid
  } catch {
    return {}
  }
}

function saveDismissed(records: DismissRecord) {
  try {
    localStorage.setItem(DISMISS_KEY, JSON.stringify(records))
  } catch {
    /* ignore */
  }
}

// ─── Pemeriksa raport bulanan (kelas belum diisi bulan lalu, tgl 1–14) ──────
async function checkMonthlyReportCards(
  month: number,
  year: number,
  label: string,
): Promise<AppNotification | null> {
  try {
    // Ringan: hanya kolom class_id, tanpa daftar ribuan student_id untuk .in()
    const [studentsRes, reportsRes] = await Promise.all([
      supabase
        .from('students')
        .select('class_id')
        .eq('status', 'active')
        .is('deleted_at', null),
      supabase
        .from('student_monthly_reports')
        // Join FK + filter embed menggantikan .in('student_id', ribuan id):
        // hanya baris raport santri aktif di bulan/yang dimaksud yang kembali.
        .select('student_id, students!inner(class_id)')
        .eq('month', month)
        .eq('year', year)
        .eq('students.status', 'active')
        .is('students.deleted_at', null),
    ])
    const { data: allStudents } = studentsRes
    const { data: reports } = reportsRes
    if (!allStudents?.length) return null

    const byClass: Record<string, { total: number; archived: Set<string> }> = {}
    for (const student of allStudents) {
      if (!student.class_id) continue
      if (!byClass[student.class_id]) byClass[student.class_id] = { total: 0, archived: new Set() }
      byClass[student.class_id].total++
    }
    for (const report of reports ?? []) {
      const classId = (report as { students?: { class_id?: string } | null })?.students?.class_id
      if (classId && byClass[classId]) byClass[classId].archived.add(report.student_id)
    }

    const entries = Object.entries(byClass).map(
      ([k, v]) => [k, { total: v.total, archived: v.archived.size }] as const,
    )
    const classesNotDone = entries.filter(([, v]) => v.archived === 0).length
    const partialClasses = entries.filter(([, v]) => v.archived > 0 && v.archived < v.total).length

    if (classesNotDone > 0) {
      return {
        id: 'raport-missing',
        type: 'warning',
        title: `Rapor ${label} belum lengkap`,
        body: `${classesNotDone} kelas belum diisi sama sekali`,
        action: { label: 'Isi Sekarang', route: '/report-cards' },
        priority: 1,
      }
    }
    if (partialClasses > 0) {
      return {
        id: 'raport-partial',
        type: 'info',
        title: `Rapor ${label} hampir selesai`,
        body: `${partialClasses} kelas baru sebagian terisi`,
        action: { label: 'Lihat', route: '/report-cards' },
        priority: 3,
      }
    }
    return null
  } catch {
    return null
  }
}

// Hasil pemeriksaan rapor bulanan mahal (scan seluruh santri aktif + raport).
// Polling berjalan tiap 5 menit; hasilnya di-cache 15 menit agar pemeriksaan
// itu tidak mengulang query yang sama tiga kali per kuartal jam.
let reportCardCache: {
  key: string
  value: AppNotification | null
  at: number
} | null = null

async function checkMonthlyReportCardsCached(
  month: number,
  year: number,
  label: string,
): Promise<AppNotification | null> {
  const key = `${year}-${month}`
  const now = Date.now()
  if (reportCardCache && reportCardCache.key === key && now - reportCardCache.at < 15 * 60_000) {
    return reportCardCache.value
  }
  const value = await checkMonthlyReportCards(month, year, label)
  reportCardCache = { key, value, at: now }
  return value
}

export function useNotifications() {
  const [notifications, setNotifications] = useState<AppNotification[]>([])
  const [loading, setLoading] = useState(true) // hanya load pertama
  const [refreshing, setRefreshing] = useState(false) // refresh manual, notif lama tetap tampil
  const timerRef = useRef<number | null>(null)
  const dismissedRef = useRef<DismissRecord | null>(null)
  // Waktu bangun terakhir. Dipakai agar `visibilitychange` tidak memicu enam
  // query setiap kali tab difokuskan (pindah tab bolak-balik = 6 request/klik).
  const lastBuiltRef = useRef(0)
  if (dismissedRef.current === null) dismissedRef.current = loadDismissed()

  const buildNotifications = useCallback(async () => {
    lastBuiltRef.current = Date.now()
    const now = new Date()
    const day = now.getDate()
    const month = now.getMonth() + 1
    const year = now.getFullYear()
    const prevMonth = month === 1 ? 12 : month - 1
    const prevYear = month === 1 ? year - 1 : year
    const monthStr = BULAN.find((b) => b.id === month)?.str ?? ''
    const prevMonthStr = BULAN.find((b) => b.id === prevMonth)?.str ?? ''

    const startOfMonth = `${year}-${String(month).padStart(2, '0')}-01`
    // `new Date(y, m, 0)` adalah tengah malam LOKAL hari terakhir bulan. Kalau
    // diformat dengan toISOString (UTC), bulan 31 hari menghasilkan tanggal 30.
    const endOfMonth = localDateOnly(new Date(year, month, 0))

    try {
      // Semua pemeriksaan berjalan paralel — saling independen
      const [reportCardNotif, noClassRes, activeYearsRes, noTeacherRes, violationRes, noPhoneRes, maintenanceDueRes] =
        await Promise.all([
          day <= 14
            ? checkMonthlyReportCardsCached(prevMonth, prevYear, prevMonthStr)
            : Promise.resolve(null),
          supabase
            .from('students')
            .select('id', { count: 'exact', head: true })
            .eq('status', 'active')
            .is('class_id', null)
            .is('deleted_at', null),
          supabase
            .from('academic_years')
            .select('id, name, is_active')
            .eq('is_active', true)
            .is('deleted_at', null),
          supabase
            .from('classes')
            .select('id', { count: 'exact', head: true })
            .is('homeroom_employee_id', null)
            .is('deleted_at', null),
          supabase
            .from('reports')
            .select('id', { count: 'exact', head: true })
            .gte('reported_at', startOfMonth)
            .lte('reported_at', `${endOfMonth}T23:59:59`),
          supabase
            .from('students')
            .select('id', { count: 'exact', head: true })
            .is('phone', null)
            .is('deleted_at', null),
          supabase
            .from('asset_maintenance')
            .select('id', { count: 'exact', head: true })
            .eq('status', 'scheduled')
            .lte('scheduled_at', localDateOnly(new Date(year, month - 1, day + 7)))
            .is('deleted_at', null),
        ])

      const items: AppNotification[] = []

      if (reportCardNotif) items.push(reportCardNotif)

      if (noClassRes.count && noClassRes.count > 0) {
        items.push({
          id: 'students-no-class',
          type: 'warning',
          title: 'Santri belum punya kelas',
          body: `${noClassRes.count} santri belum ditempatkan ke kelas`,
          action: { label: 'Santri', route: '/students' },
          priority: 2,
        })
      }

      const activeYears = activeYearsRes.data ?? []
      if (!activeYears.length) {
        items.push({
          id: 'no-active-year',
          type: 'error',
          title: 'Tidak ada tahun ajaran aktif',
          body: 'Set tahun ajaran aktif agar semua fitur berjalan normal',
          action: { label: 'Atur Sekarang', route: '/academic-years' },
          priority: 0,
        })
      } else if (activeYears.length > 1) {
        items.push({
          id: 'multiple-active-years',
          type: 'warning',
          title: 'Ada lebih dari 1 tahun ajaran aktif',
          body: `${activeYears.length} tahun ajaran aktif sekaligus`,
          action: { label: 'Periksa', route: '/academic-years' },
          priority: 1,
        })
      }

      if (noTeacherRes.count && noTeacherRes.count > 0) {
        items.push({
          id: 'class-no-teacher',
          type: 'info',
          title: 'Kelas belum ada wali kelas',
          body: `${noTeacherRes.count} kelas belum memiliki wali kelas`,
          action: { label: 'Kelas', route: '/classes' },
          priority: 3,
        })
      }

      if (violationRes.count && violationRes.count > 0) {
        items.push({
          id: 'poin-this-month',
          type: 'info',
          title: `Pelanggaran bulan ${monthStr}`,
          body: `${violationRes.count} pelanggaran tercatat bulan ini`,
          action: { label: 'Lihat Catatan', route: '/point-reports' },
          priority: 4,
        })
      }

      if (noPhoneRes.count && noPhoneRes.count > 0) {
        items.push({
          id: 'students-no-phone',
          type: 'info',
          title: 'Santri tanpa nomor WA',
          body: `${noPhoneRes.count} santri tidak bisa menerima rapor via WhatsApp`,
          action: { label: 'Santri', route: '/students' },
          priority: 5,
        })
      }

      if (maintenanceDueRes.count && maintenanceDueRes.count > 0) {
        items.push({
          id: 'asset-maintenance-due',
          type: 'warning',
          title: 'Perawatan aset jatuh tempo',
          body: `${maintenanceDueRes.count} jadwal dalam 7 hari ke depan atau sudah lewat`,
          action: { label: 'Perawatan', route: '/inventory?tab=maintenance' },
          priority: 2,
        })
      }

      items.sort((a, b) => a.priority - b.priority)

      // Saring notifikasi yang pernah di-dismiss user (persisten 24 jam)
      const dismissed = dismissedRef.current ?? {}
      setNotifications(items.filter((n) => !(n.id in dismissed)))
    } catch (error) {
      console.error('useNotifications error:', error)
    }

    setLoading(false)
    setRefreshing(false)
  }, [])

  useEffect(() => {
    void buildNotifications()

    // Polling hanya saat tab terlihat; langsung refresh saat tab kembali aktif
    timerRef.current = window.setInterval(() => {
      if (!document.hidden) void buildNotifications()
    }, POLL_INTERVAL)
    const onVisibilityChange = () => {
      // Abaikan fokus ulang yang terlalu cepat: data belum basi dan tiap
      // pemanggilan berarti enam query paralel ke Supabase.
      if (document.hidden) return
      if (Date.now() - lastBuiltRef.current < POLL_INTERVAL) return
      void buildNotifications()
    }
    document.addEventListener('visibilitychange', onVisibilityChange)

    return () => {
      if (timerRef.current !== null) window.clearInterval(timerRef.current)
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
  }, [buildNotifications])

  const dismiss = useCallback((id: string) => {
    if (dismissedRef.current === null) dismissedRef.current = {}
    dismissedRef.current[id] = Date.now()
    saveDismissed(dismissedRef.current)
    setNotifications((prev) => prev.filter((n) => n.id !== id))
  }, [])

  const refresh = useCallback(() => {
    setRefreshing(true)
    void buildNotifications()
  }, [buildNotifications])

  return { notifications, loading, refreshing, dismiss, refresh }
}
