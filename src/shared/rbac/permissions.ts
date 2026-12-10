/**
 * Registry permission RBAC — sumber tunggal daftar permission & role default.
 *
 * Format permission: `<module>:<action>` (contoh: `students:delete`).
 * Tabel `roles`/`role_permissions` di DB hanya menyimpan OVERRIDE — bila
 * sebuah role belum punya baris di DB, ia memakai set default di bawah
 * (fallback per-role, lihat useRbac.ts). Jangan seed permission di SQL:
 * registry ini yang mengikuti perkembangan modul aplikasi.
 */

export interface RbacActionMeta {
  key: string
  label: string
}

export interface RbacModuleMeta {
  key: string
  label: string
  /** Aksi per modul; permission final = `${key}:${action.key}` */
  actions: RbacActionMeta[]
}

const CRUD = [
  { key: 'read', label: 'Lihat' },
  { key: 'create', label: 'Tambah' },
  { key: 'update', label: 'Ubah' },
  { key: 'delete', label: 'Hapus' },
]

// Modul operasional — satu per halaman nav (navItems.tsx). Urutan mengikuti
// sidebar agar matrix roles terbaca dengan orientasi yang sama.
export const MODULE_REGISTRY: RbacModuleMeta[] = [
  { key: 'dashboard', label: 'Dashboard', actions: [{ key: 'read', label: 'Lihat' }] },
  {
    key: 'tasks',
    label: 'Pusat Tugas',
    actions: [
      { key: 'read', label: 'Lihat' },
      { key: 'dismiss', label: 'Sembunyikan' },
    ],
  },
  {
    key: 'reports',
    label: 'Laporan',
    actions: [
      { key: 'read', label: 'Lihat' },
      { key: 'export', label: 'Ekspor' },
    ],
  },
  {
    key: 'warning',
    label: 'Peringatan Dini',
    actions: [{ key: 'read', label: 'Lihat' }],
  },
  // Kesantrian
  { key: 'attendance', label: 'Absensi', actions: CRUD },
  { key: 'leave_permit', label: 'Izin Keluar', actions: CRUD },
  { key: 'gate', label: 'Gerbang', actions: CRUD },
  { key: 'dorms', label: 'Asrama', actions: CRUD },
  { key: 'health', label: 'Kesehatan', actions: CRUD },
  { key: 'counseling', label: 'Bimbingan Konseling', actions: CRUD },
  {
    key: 'office',
    label: 'Persuratan',
    actions: [...CRUD, { key: 'numbering', label: 'Aturan Penomoran' }],
  },
  { key: 'admissions', label: 'PPDB', actions: CRUD },
  { key: 'discipline', label: 'Poin & Disiplin', actions: CRUD },
  // Akademik
  { key: 'grades', label: 'Penilaian', actions: CRUD },
  { key: 'curriculum', label: 'Kurikulum', actions: CRUD },
  { key: 'cbt', label: 'CBT', actions: CRUD },
  { key: 'evaluation', label: 'Evaluasi', actions: CRUD },
  { key: 'schedules', label: 'Jadwal & Kalender', actions: CRUD },
  { key: 'teaching_load', label: 'Beban Mengajar', actions: [{ key: 'read', label: 'Lihat' }] },
  { key: 'report_cards', label: 'Rapor', actions: CRUD },
  { key: 'library', label: 'Perpustakaan', actions: CRUD },
  // Kegiatan Santri
  { key: 'tahfidz', label: 'Tahfidz', actions: CRUD },
  { key: 'halaqah', label: 'Halaqah', actions: CRUD },
  { key: 'ekskul', label: 'Ekstrakurikuler', actions: CRUD },
  { key: 'worship', label: 'Ibadah', actions: CRUD },
  { key: 'documents', label: 'Dokumen Akademik', actions: CRUD },
  {
    key: 'forms',
    label: 'Formulir & Kartu',
    actions: [
      { key: 'read', label: 'Lihat' },
      { key: 'print', label: 'Cetak' },
    ],
  },
  // Keuangan & Aset
  { key: 'finance', label: 'Biaya & Tagihan', actions: CRUD },
  { key: 'savings', label: 'Tabungan', actions: CRUD },
  { key: 'inventory', label: 'Inventaris', actions: CRUD },
  // Master Data
  { key: 'students', label: 'Santri', actions: CRUD },
  { key: 'employees', label: 'Pegawai', actions: CRUD },
  { key: 'payroll', label: 'Payroll', actions: CRUD },
  { key: 'classes', label: 'Kelas', actions: CRUD },
  { key: 'subjects', label: 'Mata Pelajaran', actions: CRUD },
  { key: 'academic_years', label: 'Tahun Akademik', actions: CRUD },
  { key: 'organization', label: 'Organisasi', actions: CRUD },
  // Sistem umum
  { key: 'announcements', label: 'Pengumuman', actions: CRUD },
  { key: 'helpdesk', label: 'Helpdesk', actions: CRUD },
  { key: 'school', label: 'Profil Sekolah', actions: CRUD },
  // Admin & developer tools (aksi = sub-halaman admin)
  {
    key: 'admin',
    label: 'Administrasi',
    actions: [
      { key: 'access', label: 'Akses area admin' },
      { key: 'users', label: 'Pengguna' },
      { key: 'roles', label: 'Roles & Permission' },
      { key: 'settings', label: 'Pengaturan Developer' },
      { key: 'automation', label: 'Otomasi' },
      { key: 'integrations', label: 'Integrasi API' },
      { key: 'database', label: 'Kesehatan Database' },
      { key: 'storage', label: 'Penyimpanan' },
      { key: 'audit', label: 'Audit Log' },
    ],
  },
  { key: 'media', label: 'Media Library', actions: [{ key: 'read', label: 'Lihat' }, { key: 'upload', label: 'Unggah' }, { key: 'delete', label: 'Hapus' }] },
  { key: 'trash', label: 'Sampah', actions: [{ key: 'read', label: 'Lihat' }, { key: 'restore', label: 'Pulihkan' }, { key: 'purge', label: 'Hapus Permanen' }] },
  {
    key: 'biometric',
    label: 'Biometrik',
    actions: [
      { key: 'read', label: 'Lihat' },
      { key: 'enroll', label: 'Daftarkan' },
      { key: 'delete', label: 'Hapus' },
    ],
  },
]

/** Semua permission yang sah, diturunkan dari registry. */
export const ALL_PERMISSIONS: string[] = MODULE_REGISTRY.flatMap((m) =>
  m.actions.map((a) => `${m.key}:${a.key}`),
)

const PERMISSION_SET = new Set(ALL_PERMISSIONS)

export function isValidPermission(perm: string): boolean {
  return PERMISSION_SET.has(perm)
}

/** Jumlah permission tercentang dari total semua permission sah. */
export function permissionSummary(value: Set<string>): { checked: number; total: number } {
  return { checked: ALL_PERMISSIONS.filter((p) => value.has(p)).length, total: ALL_PERMISSIONS.length }
}

/** Permission modul operasional (non-admin) — set default manager. */
function operationalPermissions(): string[] {
  return MODULE_REGISTRY
    .filter((m) => m.key !== 'admin' && m.key !== 'media' && m.key !== 'trash' && m.key !== 'biometric')
    .flatMap((m) => m.actions.map((a) => `${m.key}:${a.key}`))
}

/**
 * Permission default guru — terbatas pada modul mengajar (CRUD penuh),
 * modul lain hanya lihat. Sinkron dengan matrix di MEMORY.md.
 */
const TEACHING_MODULES = ['attendance', 'grades', 'cbt', 'tahfidz', 'halaqah', 'report_cards', 'forms']
const READ_ONLY_MODULES = ['dashboard', 'tasks', 'reports', 'warning', 'students', 'classes', 'schedules', 'curriculum', 'subjects', 'teaching_load', 'dorms', 'office', 'admissions', 'discipline', 'leave_permit', 'gate', 'library', 'ekskul', 'finance', 'savings', 'inventory', 'academic_years', 'organization', 'announcements', 'helpdesk', 'evaluation', 'worship', 'documents']

function modulePermissions(key: string): string[] {
  const mod = MODULE_REGISTRY.find((m) => m.key === key)
  return mod ? mod.actions.map((a) => `${key}:${a.key}`) : []
}

function teacherPermissions(): string[] {
  const perms: string[] = []
  for (const key of TEACHING_MODULES) perms.push(...modulePermissions(key))
  for (const key of READ_ONLY_MODULES) perms.push(`${key}:read`)
  // Guru boleh membuat tiket dan membalas di helpdesk.
  perms.push('helpdesk:create')
  return [...new Set(perms)]
}

/** Izin dasar semua staf operasional: melihat ringkasan dan membuat tiket. */
const STAFF_BASE = ['dashboard:read', 'tasks:read', 'announcements:read', 'helpdesk:read', 'helpdesk:create']

/**
 * Role unit kerja (0133). Tiap role menulis modul yang memang tugasnya,
 * sisanya hanya lihat. Bila SQL `0133` diubah, `migration.test.ts` menolak
 * karena seed DB harus sama persis dengan daftar ini.
 */
function operationalRole(writeModules: string[], readModules: string[]): string[] {
  return [
    ...new Set([
      ...STAFF_BASE,
      ...writeModules.flatMap(modulePermissions),
      ...readModules.map((key) => `${key}:read`),
    ]),
  ]
}

/**
 * Permission default per role — matrix akses aplikasi:
 * developer & admin lihat semuanya, manager CRUD semua modul operasional
 * (+ unggah media), teacher terbatas (matrix di atas), pending tidak melihat
 * apa pun.
 */
export const DEFAULT_ROLES: Record<string, string[]> = {
  developer: ALL_PERMISSIONS,
  admin: ALL_PERMISSIONS,
  manager: [...operationalPermissions(), 'media:read', 'media:upload'],
  teacher: teacherPermissions(),
  // Peran unit kerja — modul tulis dipersempit, sisanya hanya lihat.
  treasurer: operationalRole(['finance', 'savings', 'payroll'], ['students', 'classes', 'academic_years', 'reports', 'inventory', 'warning', 'documents', 'employees']),
  librarian: operationalRole(['library'], ['students', 'classes', 'academic_years', 'reports']),
  gatekeeper: operationalRole(['gate'], ['leave_permit', 'students', 'classes', 'attendance', 'warning', 'reports']),
  facilities: operationalRole(['inventory'], ['finance', 'reports']),
  counselor: operationalRole(['counseling'], ['discipline', 'health', 'attendance', 'students', 'classes', 'reports', 'warning']),
  warden: operationalRole(['dorms', 'attendance'], ['discipline', 'leave_permit', 'health', 'halaqah', 'students', 'classes', 'reports']),
  admissions: operationalRole(['admissions'], ['students', 'classes', 'academic_years', 'reports', 'documents']),
  coach: operationalRole(['ekskul'], ['attendance', 'students', 'classes', 'reports']),
  pending: [],
}

/** Permission default sebuah role; role tak dikenal tidak mendapat apa pun. */
export function defaultPermissionsForRole(roleKey: string): string[] {
  return DEFAULT_ROLES[roleKey] ?? []
}

/**
 * Permission efektif satu role. SUMBER TUNGGAL untuk `useRbac` (gerbang UI)
 * dan tab Peran (matrix). Urutannya:
 *   - role berpenanda di `role_overrides` = konfigurasi eksplisit, boleh NOL
 *     izin (mencabut semua izin tidak boleh diam-diam kembali ke default);
 *   - role punya baris `role_permissions` (tanpa penanda) = override lama;
 *   - selain itu = default kode.
 */
export function effectiveRolePermissions(
  role: string | null | undefined,
  rows: { role_key: string; permission: string }[] | undefined,
  overrideKeys?: string[],
): string[] {
  if (!role) return []
  const overrides = (rows ?? []).filter((r) => r.role_key === role).map((r) => r.permission)
  const configured = overrideKeys?.includes(role) ?? false
  if (configured || overrides.length > 0) return overrides
  return defaultPermissionsForRole(role)
}
