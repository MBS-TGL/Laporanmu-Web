export interface YearUsageMeta {
  table: string
  label: string
  module: string
}

export interface YearUsageRow {
  table_name: string
  row_count: number
}

export interface YearUsageItem {
  table: string
  label: string
  count: number
}

export interface YearUsageGroup {
  module: string
  total: number
  items: YearUsageItem[]
}

/**
 * Daftar tabel yang punya kolom `academic_year_id` dan dipakai RPC
 * `academic_year_usage` (migrasi 0164). Urutan di sini menentukan urutan grup
 * di drawer rekap.
 */
export const YEAR_USAGE_TABLES: YearUsageMeta[] = [
  { table: 'student_enrollments', module: 'Santri', label: 'Riwayat kelas santri' },
  { table: 'scholarships', module: 'Santri', label: 'Beasiswa' },
  { table: 'student_achievements', module: 'Santri', label: 'Prestasi' },
  { table: 'classes', module: 'Kelas', label: 'Kelas' },
  { table: 'class_subjects', module: 'Kelas', label: 'Mapel per kelas' },
  { table: 'time_slots', module: 'Tahun Akademik', label: 'Slot jam' },
  { table: 'academic_calendar_events', module: 'Kalender Akademik', label: 'Agenda kalender' },
  { table: 'student_attendance', module: 'Absensi', label: 'Absensi harian' },
  { table: 'subject_attendance', module: 'Absensi', label: 'Absensi mapel' },
  { table: 'attendance_events', module: 'Absensi', label: 'Log scan presensi' },
  { table: 'assessments', module: 'Nilai & Leger', label: 'Penilaian' },
  { table: 'assessment_scores', module: 'Nilai & Leger', label: 'Nilai penilaian' },
  { table: 'grade_configs', module: 'Nilai & Leger', label: 'Konfigurasi bobot nilai' },
  { table: 'student_monthly_reports', module: 'Rapor', label: 'Evaluasi harian santri' },
  { table: 'student_semester_reports', module: 'Rapor', label: 'Rapor semester' },
  { table: 'halaqah_assessments', module: 'Halaqah', label: 'Penilaian halaqah' },
  { table: 'halaqah_assessment_items', module: 'Halaqah', label: 'Butir penilaian halaqah' },
  { table: 'halaqah_attendance', module: 'Halaqah', label: 'Absensi halaqah' },
  { table: 'tahfidz_records', module: 'Halaqah', label: 'Setoran tahfidz' },
  { table: 'tahfidz_targets', module: 'Halaqah', label: 'Target tahfidz' },
  { table: 'wafa_progress', module: 'Halaqah', label: 'Riwayat Wafa' },
  { table: 'mutabaah_logs', module: 'Ibadah', label: 'Catatan 7 KAIH' },
  { table: 'curriculum_docs', module: 'Kurikulum', label: 'Dokumen kurikulum' },
  { table: 'supervisions', module: 'Kurikulum', label: 'Supervisi pembelajaran' },
  { table: 'lms_materials', module: 'Kurikulum', label: 'Materi LMS' },
  { table: 'lms_submissions', module: 'Kurikulum', label: 'Pengumpulan LMS' },
  { table: 'exam_schedules', module: 'CBT', label: 'Jadwal ujian' },
  { table: 'graduation_checks', module: 'Dokumen Akademik', label: 'Pemeriksaan yudisium' },
  { table: 'cocurricular_scores', module: 'Dokumen Akademik', label: 'Nilai kokurikuler' },
  { table: 'cocurricular_activities', module: 'Dokumen Akademik', label: 'Kegiatan kokurikuler' },
  { table: 'cocurricular_meeting_scores', module: 'Dokumen Akademik', label: 'Nilai kegiatan kokurikuler' },
  { table: 'ekskul_attendance', module: 'Ekstrakurikuler', label: 'Absensi ekstrakurikuler' },
  { table: 'spp_components', module: 'Biaya & Tagihan', label: 'Komponen biaya' },
  { table: 'spp_obligations', module: 'Biaya & Tagihan', label: 'Tagihan SPP' },
  { table: 'spp_payments', module: 'Biaya & Tagihan', label: 'Pembayaran SPP' },
  { table: 'savings_transactions', module: 'Biaya & Tagihan', label: 'Transaksi tabungan' },
  { table: 'coop_sales', module: 'Biaya & Tagihan', label: 'Penjualan koperasi' },
  { table: 'zis_donations', module: 'Biaya & Tagihan', label: 'Donasi ZIS' },
  { table: 'rkas_items', module: 'Biaya & Tagihan', label: 'Rencana anggaran (RKAS)' },
  { table: 'payroll_runs', module: 'Biaya & Tagihan', label: 'Periode penggajian' },
  { table: 'payroll_items', module: 'Biaya & Tagihan', label: 'Rincian penggajian' },
  { table: 'leave_permits', module: 'Izin Keluar', label: 'Izin keluar' },
  { table: 'mass_returns', module: 'Izin Keluar', label: 'Kepulangan massal' },
  { table: 'gate_logs', module: 'Gerbang', label: 'Catatan gerbang' },
  { table: 'reports', module: 'Poin & Disiplin', label: 'Laporan pelanggaran' },
  { table: 'counseling_logs', module: 'Bimbingan Konseling', label: 'Sesi konseling' },
  { table: 'health_logs', module: 'Kesehatan', label: 'Catatan kesehatan' },
  { table: 'book_loans', module: 'Perpustakaan', label: 'Peminjaman buku' },
  { table: 'book_reservations', module: 'Perpustakaan', label: 'Reservasi buku' },
  { table: 'asset_loans', module: 'Inventaris', label: 'Peminjaman aset' },
  { table: 'asset_maintenance', module: 'Inventaris', label: 'Pemeliharaan aset' },
  { table: 'asset_tickets', module: 'Inventaris', label: 'Tiket kerusakan aset' },
  { table: 'procurement_requests', module: 'Inventaris', label: 'Permintaan pengadaan' },
  { table: 'staff_documents', module: 'Pegawai', label: 'Dokumen pegawai' },
  { table: 'staff_leaves', module: 'Pegawai', label: 'Cuti pegawai' },
  { table: 'position_assignments', module: 'Organisasi', label: 'Penugasan jabatan' },
  { table: 'official_letters', module: 'Persuratan', label: 'Surat resmi' },
  { table: 'helpdesk_tickets', module: 'Helpdesk', label: 'Tiket helpdesk' },
]

const META_BY_TABLE = new Map(YEAR_USAGE_TABLES.map((meta) => [meta.table, meta]))

const SOFT_DELETE_TABLES = new Set([
  'academic_calendar_events',
  'assessments',
  'asset_loans',
  'asset_maintenance',
  'asset_tickets',
  'book_reservations',
  'class_subjects',
  'classes',
  'cocurricular_activities',
  'coop_sales',
  'curriculum_docs',
  'exam_schedules',
  'grade_configs',
  'halaqah_assessments',
  'helpdesk_tickets',
  'lms_materials',
  'lms_submissions',
  'mass_returns',
  'mutabaah_logs',
  'official_letters',
  'payroll_items',
  'payroll_runs',
  'position_assignments',
  'procurement_requests',
  'rkas_items',
  'scholarships',
  'spp_components',
  'spp_obligations',
  'staff_documents',
  'staff_leaves',
  'student_achievements',
  'student_enrollments',
  'supervisions',
  'tahfidz_records',
  'tahfidz_targets',
  'time_slots',
  'wafa_progress',
  'zis_donations',
])

export function getYearUsageMeta(table: string): YearUsageMeta | undefined {
  return META_BY_TABLE.get(table)
}

export function isYearUsageSoftDelete(table: string): boolean {
  return SOFT_DELETE_TABLES.has(table)
}

/** Route halaman modul terkait untuk tombol "Buka halaman". */
export const YEAR_MODULE_ROUTES: Record<string, string> = {
  Santri: '/students',
  Kelas: '/classes',
  'Tahun Akademik': '/academic-years',
  'Jadwal & Kalender': '/schedules',
  'Kalender Akademik': '/academic-years?tab=calendar',
  Absensi: '/attendance',
  'Nilai & Leger': '/grades',
  Rapor: '/report-cards',
  Halaqah: '/halaqah',
  Ibadah: '/worship',
  Kurikulum: '/curriculum',
  CBT: '/cbt',
  'Dokumen Akademik': '/documents',
  Ekstrakurikuler: '/extracurricular',
  'Biaya & Tagihan': '/finance',
  'Izin Keluar': '/leave-permit',
  Gerbang: '/gate',
  'Poin & Disiplin': '/discipline',
  'Bimbingan Konseling': '/counseling',
  Kesehatan: '/health',
  Perpustakaan: '/library',
  Inventaris: '/inventory',
  Pegawai: '/employees',
  Organisasi: '/organization',
  Persuratan: '/office',
  Helpdesk: '/helpdesk',
}

/** Tabel yang dihitung langsung dari klien bila RPC 0164 belum tersedia. */
export const YEAR_USAGE_FALLBACK: { table: string; softDelete: boolean }[] = [
  { table: 'classes', softDelete: true },
  { table: 'time_slots', softDelete: true },
  { table: 'student_enrollments', softDelete: true },
  { table: 'assessments', softDelete: true },
  { table: 'assessment_scores', softDelete: false },
  { table: 'student_monthly_reports', softDelete: false },
  { table: 'student_semester_reports', softDelete: false },
  { table: 'student_attendance', softDelete: false },
  { table: 'subject_attendance', softDelete: false },
  { table: 'halaqah_assessments', softDelete: true },
  { table: 'tahfidz_records', softDelete: true },
  { table: 'spp_obligations', softDelete: true },
  { table: 'spp_payments', softDelete: false },
  { table: 'leave_permits', softDelete: false },
  { table: 'gate_logs', softDelete: false },
  { table: 'student_achievements', softDelete: true },
  { table: 'mutabaah_logs', softDelete: true },
  { table: 'savings_transactions', softDelete: false },
  { table: 'book_loans', softDelete: false },
]

export function summarizeYearUsage(rows: YearUsageRow[]): {
  groups: YearUsageGroup[]
  total: number
  kinds: number
} {
  const counts = new Map<string, number>()
  for (const row of rows) {
    const count = Number(row.row_count) || 0
    if (count > 0) counts.set(row.table_name, count)
  }

  const groups: YearUsageGroup[] = []
  const groupByModule = new Map<string, YearUsageGroup>()
  const known = new Set<string>()

  const add = (module: string, table: string, label: string, count: number) => {
    let group = groupByModule.get(module)
    if (!group) {
      group = { module, total: 0, items: [] }
      groupByModule.set(module, group)
      groups.push(group)
    }
    group.items.push({ table, label, count })
    group.total += count
  }

  for (const meta of YEAR_USAGE_TABLES) {
    known.add(meta.table)
    const count = counts.get(meta.table) ?? 0
    if (count > 0) add(meta.module, meta.table, meta.label, count)
  }

  for (const [table, count] of counts) {
    if (known.has(table)) continue
    const meta = META_BY_TABLE.get(table)
    add('Lainnya', table, meta?.label ?? table, count)
  }

  const total = groups.reduce((sum, group) => sum + group.total, 0)
  const kinds = groups.reduce((sum, group) => sum + group.items.length, 0)
  return { groups, total, kinds }
}
