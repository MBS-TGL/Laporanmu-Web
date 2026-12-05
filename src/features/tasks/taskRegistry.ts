import type { TaskItem, TaskSnapshot } from './types'

export interface TaskContext {
  flags?: Record<string, boolean>
  can: (perm: string) => boolean
}

export function buildTasks(snapshot: TaskSnapshot | undefined, ctx: TaskContext): TaskItem[] {
  if (!snapshot) return []

  const items: TaskItem[] = []
  const allow = (flag?: string) => (flag ? ctx.flags?.[flag] !== false : true)
  const permit = (perm?: string) => (perm ? ctx.can(perm) : true)

  const add = (item: TaskItem) => {
    if (item.count <= 0) return
    if (!allow(item.flag)) return
    if (!permit(item.perm)) return
    items.push(item)
  }

  const activeYears = snapshot.academic_years.active_count
  add({
    key: 'academic-year-missing',
    title: 'Tahun ajaran aktif belum diatur',
    description: 'Tetapkan satu tahun ajaran aktif agar absensi, rapor, dan tagihan berjalan.',
    count: activeYears === 0 ? 1 : 0,
    severity: 'error',
    module: 'system',
    icon: 'calendar',
    route: '/academic-years',
    actionLabel: 'Atur tahun ajaran',
  })
  add({
    key: 'academic-year-multiple',
    title: `${activeYears} tahun ajaran aktif sekaligus`,
    description: 'Sisakan satu tahun ajaran aktif untuk menghindari data ganda.',
    count: activeYears > 1 ? activeYears : 0,
    severity: 'warning',
    module: 'system',
    icon: 'calendar',
    route: '/academic-years',
    actionLabel: 'Periksa',
  })

  add({
    key: 'spp-arrears',
    title: `${snapshot.spp.arrears_count} santri menunggak tagihan`,
    description: 'Tagihan yang belum lunas pada tahun ajaran aktif.',
    count: snapshot.spp.arrears_count,
    severity: snapshot.spp.outstanding > 0 ? 'warning' : 'info',
    module: 'finance',
    icon: 'finance',
    route: '/finance?tab=arrears',
    actionLabel: 'Buka tunggakan',
    flag: 'module.finance_spp',
    perm: 'finance:read',
  })

  const ppdbPending = (snapshot.ppdb.registered ?? 0) + (snapshot.ppdb.selection ?? 0)
  add({
    key: 'ppdb-pending',
    title: `${ppdbPending} pendaftar PPDB perlu diproses`,
    description: 'Pendaftar baru dan yang masih di tahap seleksi.',
    count: ppdbPending,
    severity: 'warning',
    module: 'boarding',
    icon: 'admission',
    route: '/admissions',
    actionLabel: 'Buka PPDB',
    flag: 'module.ppdb',
    perm: 'admissions:read',
  })

  const monthLabel = new Date(snapshot.reports.year, snapshot.reports.month - 1, 1).toLocaleDateString(
    'id-ID',
    { month: 'long', year: 'numeric' },
  )
  add({
    key: 'reports-missing',
    title: `${snapshot.reports.classes_missing} kelas belum mengisi rapor ${monthLabel}`,
    description: 'Kelas dengan santri aktif tetapi belum punya satu pun evaluasi harian.',
    count: snapshot.reports.classes_missing,
    severity: 'warning',
    module: 'academic',
    icon: 'report',
    route: '/report-cards',
    actionLabel: 'Isi rapor',
    flag: 'module.report_cards',
    perm: 'report_cards:read',
  })
  add({
    key: 'reports-partial',
    title: `${snapshot.reports.classes_partial} kelas rapor ${monthLabel} baru sebagian`,
    description: 'Sebagian santri di kelas ini belum punya evaluasi harian.',
    count: snapshot.reports.classes_partial,
    severity: 'info',
    module: 'academic',
    icon: 'report',
    route: '/report-cards',
    actionLabel: 'Lengkapi',
    flag: 'module.report_cards',
    perm: 'report_cards:read',
  })

  add({
    key: 'attendance-missing',
    title: `${snapshot.attendance.classes_missing_today} kelas belum diabsen hari ini`,
    description: 'Kelas dengan santri aktif yang belum punya catatan kehadiran hari ini.',
    count: snapshot.attendance.classes_missing_today,
    severity: 'warning',
    module: 'academic',
    icon: 'attendance',
    route: '/attendance?tab=students&view=rekap',
    actionLabel: 'Isi absensi',
    perm: 'attendance:read',
  })
  add({
    key: 'attendance-absent',
    title: `${snapshot.attendance.students_absent_today} santri alpa hari ini`,
    description: 'Santri tanpa keterangan pada absensi hari ini.',
    count: snapshot.attendance.students_absent_today,
    severity: 'info',
    module: 'academic',
    icon: 'absent',
    route: '/attendance?tab=students&view=rekap',
    actionLabel: 'Lihat absensi',
    perm: 'attendance:read',
  })

  add({
    key: 'library-overdue',
    title: `${snapshot.library.overdue} buku terlambat dikembalikan`,
    description: 'Peminjaman aktif yang sudah melewati tenggat.',
    count: snapshot.library.overdue,
    severity: 'warning',
    module: 'library',
    icon: 'library',
    route: '/library',
    actionLabel: 'Buka perpustakaan',
    flag: 'module.library',
    perm: 'library:read',
  })

  add({
    key: 'counseling-urgent',
    title: `${snapshot.counseling.urgent} sesi bimbingan perlu tindak lanjut`,
    description: 'Sesi urgensi tinggi yang masih dalam proses.',
    count: snapshot.counseling.urgent,
    severity: 'error',
    module: 'counseling',
    icon: 'counseling',
    route: '/counseling',
    actionLabel: 'Buka bimbingan',
    flag: 'module.counseling',
    perm: 'counseling:read',
  })

  add({
    key: 'students-no-class',
    title: `${snapshot.students.no_class} santri belum punya kelas`,
    description: 'Santri aktif tanpa penempatan kelas.',
    count: snapshot.students.no_class,
    severity: 'warning',
    module: 'system',
    icon: 'class',
    route: '/students?missing=class',
    actionLabel: 'Atur kelas',
    perm: 'students:read',
  })
  add({
    key: 'students-no-phone',
    title: `${snapshot.students.no_phone} santri tanpa nomor WhatsApp`,
    description: 'Wali tidak bisa menerima pesan otomatis untuk santri ini.',
    count: snapshot.students.no_phone,
    severity: 'info',
    module: 'system',
    icon: 'phone',
    route: '/students?missing=phone',
    actionLabel: 'Lengkapi data',
    perm: 'students:read',
  })
  add({
    key: 'classes-no-homeroom',
    title: `${snapshot.classes.no_homeroom} kelas belum punya wali kelas`,
    description: 'Tetapkan wali kelas agar pembinaan dan rapor punya penanggung jawab.',
    count: snapshot.classes.no_homeroom,
    severity: 'info',
    module: 'system',
    icon: 'homeroom',
    route: '/classes',
    actionLabel: 'Atur wali kelas',
    perm: 'classes:read',
  })

  const order = { error: 0, warning: 1, info: 2 } as const
  return items.sort((a, b) => order[a.severity] - order[b.severity] || b.count - a.count)
}
