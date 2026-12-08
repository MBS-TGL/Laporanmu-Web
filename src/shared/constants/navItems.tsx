import type { ComponentProps, ComponentType } from 'react'
import {
  AccountBookOutlined,
  ApartmentOutlined,
  AppstoreOutlined,
  BarChartOutlined,
  BookOutlined,
  CalendarOutlined,
  CarryOutOutlined,
  CheckSquareOutlined,
  ClusterOutlined,
  CommentOutlined,
  ControlOutlined,
  DashboardOutlined,
  DatabaseOutlined,
  DeploymentUnitOutlined,
  FileDoneOutlined,
  FileExclamationOutlined,
  FileTextOutlined,
  FlagOutlined,
  FolderOpenOutlined,
  FormOutlined,
  GoldOutlined,
  GroupOutlined,
  HomeOutlined,
  IdcardOutlined,
  LaptopOutlined,
  LogoutOutlined,
  MailOutlined,
  MedicineBoxOutlined,
  NotificationOutlined,
  OrderedListOutlined,
  PieChartOutlined,
  PrinterOutlined,
  ReadOutlined,
  ScheduleOutlined,
  SettingOutlined,
  SunOutlined,
  SwapOutlined,
  TeamOutlined,
  TransactionOutlined,
  TrophyOutlined,
  UserAddOutlined,
  WalletOutlined,
  WarningOutlined,
} from '@ant-design/icons'

type IconType = ComponentType<ComponentProps<typeof TeamOutlined>>

export interface NavItem {
  to: string
  label: string
  icon: IconType
  desc: string
  /**
   * Permission `<module>:<action>` yang dibutuhkan item ini (RBAC,
   * dicek lewat useRbac().can). Item tanpa perm terlihat semua staff.
   */
  perm?: string
  /** Key feature flag `module.*` — item hilang dari menu saat flag MATI */
  flag?: string
  /**
   * Kunci badge angka dari RPC `nav_badges()` (migrasi 0085).
   * Badge hanya tampil bila angkanya > 0.
   */
  badge?: string
}

export interface NavGroup {
  key: string
  label: string
  icon: IconType
  items: NavItem[]
}

export type CanFn = (perm: string) => boolean

export const DASHBOARD_ITEM: NavItem = {
  to: '/dashboard',
  label: 'Dashboard',
  icon: DashboardOutlined,
  desc: 'Ringkasan kegiatan dan kondisi sekolah',
  perm: 'dashboard:read',
}

// ─── Ringkasan: tindakan harian lintas modul ────────────────────────────────
const OVERVIEW_ITEMS: NavItem[] = [
  { to: '/tasks', label: 'Pusat Tugas', icon: CheckSquareOutlined, desc: 'Tindakan hari ini dari data sekolah', perm: 'tasks:read' },
  { to: '/reports', label: 'Laporan', icon: BarChartOutlined, desc: 'Rekap periodik dan ekspor data per kelas', perm: 'reports:read' },
  { to: '/warnings', label: 'Peringatan Dini', icon: WarningOutlined, desc: 'Santri yang perlu perhatian dari absensi, poin, nilai, dan kesehatan', perm: 'warning:read' },
]

// ─── Kesantrian: operasional harian santri ──────────────────────────────────
const BOARDING_ITEMS: NavItem[] = [
  { to: '/attendance', label: 'Absensi', icon: CarryOutOutlined, desc: 'Absensi harian santri, guru, dan mesin presensi', perm: 'attendance:read', badge: 'attendance_missing' },
  { to: '/leave-permit', label: 'Izin Keluar', icon: LogoutOutlined, desc: 'Surat izin keluar dan pemantauan status', flag: 'module.leave_permit', perm: 'leave_permit:read', badge: 'leave_overdue' },
  { to: '/gate', label: 'Gerbang', icon: SwapOutlined, desc: 'Catatan keluar-masuk santri di gerbang', flag: 'module.gate', perm: 'gate:read' },
  { to: '/admissions', label: 'PPDB', icon: UserAddOutlined, desc: 'Pendaftar baru dan konversi menjadi santri', flag: 'module.ppdb', perm: 'admissions:read', badge: 'admissions_new' },
  { to: '/dorms', label: 'Asrama', icon: ApartmentOutlined, desc: 'Kamar dan penempatan santri asrama', flag: 'module.dorms', perm: 'dorms:read' },
  { to: '/health', label: 'Kesehatan', icon: MedicineBoxOutlined, desc: 'Rekam medis, observasi, dan stok obat', flag: 'module.health', perm: 'health:read' },
  { to: '/counseling', label: 'Bimbingan Konseling', icon: CommentOutlined, desc: 'Sesi konseling, pembinaan, dan surat resmi', flag: 'module.counseling', perm: 'counseling:read', badge: 'counseling_urgent' },
  { to: '/discipline', label: 'Poin & Disiplin', icon: FileExclamationOutlined, desc: 'Catatan poin, aturan, dan skorsing santri', perm: 'discipline:read' },
]

// ─── Akademik: KBM dan penilaian ────────────────────────────────────────────
const ACADEMIC_ITEMS: NavItem[] = [
  { to: '/grades', label: 'Penilaian', icon: FileDoneOutlined, desc: 'Nilai ulangan, leger, dan ketuntasan belajar', flag: 'module.grades', perm: 'grades:read' },
  { to: '/instruments', label: 'Evaluasi', icon: FormOutlined, desc: 'Angket dan asesmen santri: AKPD, sosiometri, MBTI, dan EDOM', flag: 'module.evaluation', perm: 'evaluation:read' },
  { to: '/cbt', label: 'CBT', icon: LaptopOutlined, desc: 'Bank soal, sesi ujian, dan pemantauan', flag: 'module.cbt', perm: 'cbt:read' },
  { to: '/schedules', label: 'Jadwal & Kalender', icon: ScheduleOutlined, desc: 'Jadwal pelajaran, kalender akademik, dan agenda pondok', flag: 'module.schedules', perm: 'schedules:read' },
  { to: '/report-cards', label: 'Rapor', icon: FileTextOutlined, desc: 'Evaluasi harian santri dan semester per kelas', flag: 'module.report_cards', perm: 'report_cards:read' },
  { to: '/documents', label: 'Dokumen Akademik', icon: FolderOpenOutlined, desc: 'Rapor, KHS, transkrip, buku induk, dan yudisium', flag: 'module.documents', perm: 'documents:read' },
  { to: '/forms', label: 'Formulir & Kartu', icon: PrinterOutlined, desc: 'Daftar hadir, kartu ujian, dan label nama', perm: 'forms:read' },
  { to: '/library', label: 'Perpustakaan', icon: BookOutlined, desc: 'Katalog buku dan peminjaman santri', flag: 'module.library', perm: 'library:read', badge: 'library_overdue' },
]

// ─── Kegiatan Santri: kegiatan pembinaan di luar KBM ────────────────────────
const ACTIVITY_ITEMS: NavItem[] = [
  { to: '/halaqah', label: 'Halaqah', icon: DeploymentUnitOutlined, desc: 'Absensi, setoran hafalan, dan kelompok halaqah', flag: 'module.halaqah', perm: 'halaqah:read' },
  { to: '/extracurricular', label: 'Ekstrakurikuler', icon: FlagOutlined, desc: 'Kegiatan, pembina, dan anggota ekstrakurikuler', flag: 'module.ekskul', perm: 'ekskul:read' },
  { to: '/worship', label: 'Ibadah', icon: SunOutlined, desc: 'Kemahiran ibadah dan nilai bulanan santri', flag: 'module.spiritual', perm: 'worship:read' },
]

// ─── Keuangan & Aset ────────────────────────────────────────────────────────
const FINANCE_ITEMS: NavItem[] = [
  { to: '/finance', label: 'Biaya & Tagihan', icon: AccountBookOutlined, desc: 'Komponen biaya, tagihan santri, dan riwayat pembayaran', flag: 'module.finance_spp', perm: 'finance:read', badge: 'spp_arrears' },
  { to: '/savings', label: 'Tabungan', icon: TransactionOutlined, desc: 'Rekening, setor-tarik, dan buku tabungan santri', flag: 'module.savings', perm: 'savings:read' },
  { to: '/inventory', label: 'Inventaris', icon: GoldOutlined, desc: 'Aset dan barang beserta kondisi', flag: 'module.inventory', perm: 'inventory:read' },
]

// ─── Master Data: referensi inti sistem ─────────────────────────────────────
const MASTER_ITEMS: NavItem[] = [
  { to: '/students', label: 'Santri', icon: TeamOutlined, desc: 'Data induk santri aktif', perm: 'students:read', badge: 'students_no_class' },
  { to: '/teachers', label: 'Pegawai', icon: IdcardOutlined, desc: 'Data guru, musyrif, dan tenaga kependidikan', perm: 'teachers:read' },
  { to: '/classes', label: 'Kelas', icon: GroupOutlined, desc: 'Struktur kelas, tingkat, dan wali kelas', perm: 'classes:read' },
  { to: '/subjects', label: 'Mata Pelajaran', icon: OrderedListOutlined, desc: 'Daftar mata pelajaran, CP/TP, dan beban jam', perm: 'subjects:read' },
  { to: '/academic-years', label: 'Tahun Akademik', icon: CalendarOutlined, desc: 'Tahun ajaran, semester, slot jam, dan ruang', perm: 'academic_years:read' },
  { to: '/organization', label: 'Organisasi', icon: ClusterOutlined, desc: 'Jabatan, penanggung jawab, dan penanda tangan dokumen resmi', perm: 'organization:read' },
]

// ─── Sistem: pengaturan umum + admin ────────────────────────────────────────
const SYSTEM_ITEMS: NavItem[] = [
  { to: '/office', label: 'Persuratan', icon: MailOutlined, desc: 'Arsip surat keluar dan masuk serta aturan penomoran', perm: 'office:read' },
  { to: '/announcements', label: 'Pengumuman', icon: NotificationOutlined, desc: 'Pengumuman untuk staf dan wali', perm: 'announcements:read' },
  { to: '/school', label: 'Pengaturan', icon: SettingOutlined, desc: 'Notifikasi pesan otomatis dan PIN kas', perm: 'school:read' },
  { to: '/admin', label: 'Administrasi', icon: AppstoreOutlined, desc: 'Pengguna, peran, basis data, media, dan jejak audit', perm: 'admin:access' },
]

export const NAV_GROUPS: NavGroup[] = [
  { key: 'overview', label: 'Ringkasan', icon: PieChartOutlined, items: OVERVIEW_ITEMS },
  { key: 'boarding', label: 'Kesantrian', icon: HomeOutlined, items: BOARDING_ITEMS },
  { key: 'academic', label: 'Akademik', icon: ReadOutlined, items: ACADEMIC_ITEMS },
  { key: 'activity', label: 'Kegiatan Santri', icon: TrophyOutlined, items: ACTIVITY_ITEMS },
  { key: 'finance', label: 'Keuangan & Aset', icon: WalletOutlined, items: FINANCE_ITEMS },
  { key: 'master', label: 'Master Data', icon: DatabaseOutlined, items: MASTER_ITEMS },
  { key: 'system', label: 'Sistem', icon: ControlOutlined, items: SYSTEM_ITEMS },
]

/** Role yang tidak pernah melihat menu. Role lain (termasuk role kustom)
 *  ditentukan oleh matriks izin lewat `can(item.perm)`. */
const HIDDEN_ROLES = ['pending']

/**
 * Apakah `location` sedang berada di item menu `to`.
 * Path polos cocok dengan dirinya + turunannya (`/students/arsip`).
 * Item bertab (`/teachers?tab=workload`) hanya cocok bila `?tab=` sama,
 * supaya pintasan tab tidak menyala di tab lain pada route yang sama.
 */
export function matchesLocation(to: string, pathname: string, search = ''): boolean {
  const [path, query] = to.split('?')
  const pathMatch = pathname === path || pathname.startsWith(`${path}/`)
  if (!pathMatch) return false
  if (!query) return true
  const wanted = new URLSearchParams(query).get('tab')
  if (!wanted) return true
  return new URLSearchParams(search).get('tab') === wanted
}

/** Peta key flag → enabled. Bila undefined/ belum termuat, item bert-flag tetap tampil (fail-open). */
export function buildFlagMap(flags?: { key: string; enabled: boolean }[] | null): Record<string, boolean> | undefined {
  if (!flags) return undefined
  const map: Record<string, boolean> = {}
  for (const f of flags) map[f.key] = f.enabled
  return map
}

/**
 * Filter item menu berdasarkan permission RBAC + flag modul.
 * `can` dari useRbac().can — fail-open saat data RBAC belum termuat
 * (hook return true selama loading), sehingga menu tidak berkedip.
 * Item tanpa perm terlihat oleh semua staff (perilaku lama).
 */
export function filterNavItems(
  items: NavItem[],
  role: string | null | undefined,
  flags?: Record<string, boolean>,
  can?: CanFn,
): NavItem[] {
  return items.filter((item) => {
    if (can && item.perm && !can(item.perm)) return false
    if (role && HIDDEN_ROLES.includes(role)) return false
    if (item.flag && flags?.[item.flag] === false) return false
    return true
  })
}

export function filterNavGroups(
  groups: NavGroup[],
  role: string | null | undefined,
  flags?: Record<string, boolean>,
  can?: CanFn,
): NavGroup[] {
  return groups
    .map((group) => ({
      ...group,
      items: filterNavItems(group.items, role, flags, can),
    }))
    .filter((group) => group.items.length > 0)
}
