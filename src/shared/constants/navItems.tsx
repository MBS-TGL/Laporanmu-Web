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
  ClockCircleOutlined,
  ClusterOutlined,
  CommentOutlined,
  ControlOutlined,
  CustomerServiceOutlined,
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
  HeartOutlined,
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
// Grup ini menjawab satu pertanyaan: "apa yang perlu saya kerjakan hari ini".
const OVERVIEW_ITEMS: NavItem[] = [
  { to: '/tasks', label: 'Tugas Saya', icon: CheckSquareOutlined, desc: 'Tindakan hari ini dari data sekolah', perm: 'tasks:read' },
  { to: '/warnings', label: 'Peringatan Dini', icon: WarningOutlined, desc: 'Santri yang perlu perhatian dari absensi, poin, nilai, dan kesehatan', perm: 'warning:read' },
  { to: '/reports', label: 'Laporan', icon: BarChartOutlined, desc: 'Rekap periodik dan ekspor data per kelas', perm: 'reports:read' },
]

// ─── Kesantrian: siapa santrinya dan di mana ia berada ──────────────────────
const BOARDING_ITEMS: NavItem[] = [
  { to: '/students', label: 'Santri', icon: TeamOutlined, desc: 'Data induk santri aktif', perm: 'students:read', badge: 'students_no_class' },
  { to: '/admissions', label: 'PPDB', icon: UserAddOutlined, desc: 'Pendaftar baru dan konversi menjadi santri', flag: 'module.ppdb', perm: 'admissions:read', badge: 'admissions_new' },
  { to: '/dorms', label: 'Asrama', icon: ApartmentOutlined, desc: 'Kamar dan penempatan santri asrama', flag: 'module.dorms', perm: 'dorms:read' },
]

// ─── Kehadiran: siapa hadir, siapa keluar, siapa lewat gerbang ──────────────
// Dipisah dari Kesantrian: ini soal kehadiran & mobilitas harian, bukan data
// induk santri. Izin Keluar dan Gerbang satu alur (keluar-masuk), jadi
// duduknya bersebelahan dengan Absensi.
const PRESENCE_ITEMS: NavItem[] = [
  { to: '/attendance', label: 'Absensi', icon: CarryOutOutlined, desc: 'Kehadiran santri, mapel, pegawai, dan mesin presensi', perm: 'attendance:read', badge: 'attendance_missing' },
  { to: '/leave-permit', label: 'Izin Keluar', icon: LogoutOutlined, desc: 'Surat izin keluar dan pemantauan status', flag: 'module.leave_permit', perm: 'leave_permit:read', badge: 'leave_overdue' },
  { to: '/gate', label: 'Gerbang', icon: SwapOutlined, desc: 'Catatan keluar-masuk santri di gerbang', flag: 'module.gate', perm: 'gate:read' },
]

// ─── Pembinaan: bagaimana santri dibina dan dijaga ──────────────────────────
const CARE_ITEMS: NavItem[] = [
  { to: '/discipline', label: 'Poin & Disiplin', icon: FileExclamationOutlined, desc: 'Catatan poin, aturan, dan skorsing santri', perm: 'discipline:read' },
  { to: '/counseling', label: 'Bimbingan Konseling', icon: CommentOutlined, desc: 'Sesi konseling, pembinaan, dan surat resmi', flag: 'module.counseling', perm: 'counseling:read', badge: 'counseling_urgent' },
  { to: '/health', label: 'Kesehatan', icon: MedicineBoxOutlined, desc: 'Rekam medis, observasi, dan stok obat', flag: 'module.health', perm: 'health:read' },
  { to: '/halaqah', label: 'Halaqah', icon: DeploymentUnitOutlined, desc: 'Absensi, setoran hafalan, dan kelompok halaqah', flag: 'module.halaqah', perm: 'halaqah:read' },
  { to: '/worship', label: 'Ibadah', icon: SunOutlined, desc: 'Kemahiran ibadah dan nilai bulanan santri', flag: 'module.spiritual', perm: 'worship:read' },
  { to: '/extracurricular', label: 'Ekstrakurikuler', icon: FlagOutlined, desc: 'Kegiatan, pembina, dan anggota ekstrakurikuler', flag: 'module.ekskul', perm: 'ekskul:read' },
]

// ─── Akademik: belajar, menilai, menerbitkan hasil (urutan alur guru) ───────
const ACADEMIC_ITEMS: NavItem[] = [
  { to: '/schedules', label: 'Jadwal Pelajaran', icon: ScheduleOutlined, desc: 'Jadwal pelajaran, substitusi, dan ruang KBM', flag: 'module.schedules', perm: 'schedules:read' },
  { to: '/curriculum', label: 'Kurikulum', icon: BookOutlined, desc: 'Silabus, ATP, modul ajar, dan supervisi pembelajaran', perm: 'curriculum:read' },
  { to: '/grades', label: 'Nilai & Leger', icon: FileDoneOutlined, desc: 'Nilai ulangan, leger, dan ketuntasan belajar', flag: 'module.grades', perm: 'grades:read' },
  { to: '/instruments', label: 'Evaluasi & Asesmen', icon: FormOutlined, desc: 'Angket dan asesmen santri: AKPD, sosiometri, MBTI, dan EDOM', flag: 'module.evaluation', perm: 'evaluation:read' },
  { to: '/cbt', label: 'CBT', icon: LaptopOutlined, desc: 'Bank soal, sesi ujian, dan pemantauan', flag: 'module.cbt', perm: 'cbt:read' },
  { to: '/report-cards', label: 'Rapor', icon: FileTextOutlined, desc: 'Evaluasi harian santri dan semester per kelas', flag: 'module.report_cards', perm: 'report_cards:read' },
  { to: '/cocurricular', label: 'Kokurikuler', icon: PieChartOutlined, desc: 'Profil Lulusan, kegiatan, dan nilai kokurikuler', flag: 'module.documents', perm: 'documents:read' },
  { to: '/documents', label: 'Dokumen Akademik', icon: FolderOpenOutlined, desc: 'KHS, transkrip, buku induk, dan yudisium', flag: 'module.documents', perm: 'documents:read' },
  { to: '/forms', label: 'Formulir & Kartu', icon: PrinterOutlined, desc: 'Daftar hadir, kartu ujian, dan label nama', perm: 'forms:read' },
]

// ─── Keuangan & Aset: uang dan barang sekolah ───────────────────────────────
const FINANCE_ITEMS: NavItem[] = [
  { to: '/finance', label: 'Keuangan', icon: AccountBookOutlined, desc: 'Komponen biaya, tagihan, kas, dan laporan keuangan', flag: 'module.finance_spp', perm: 'finance:read', badge: 'spp_arrears' },
  { to: '/savings', label: 'Tabungan', icon: TransactionOutlined, desc: 'Rekening, setor-tarik, dan buku tabungan santri', flag: 'module.savings', perm: 'savings:read' },
  { to: '/inventory', label: 'Inventaris', icon: GoldOutlined, desc: 'Aset dan barang beserta kondisi', flag: 'module.inventory', perm: 'inventory:read', badge: 'maintenance_due' },
  { to: '/library', label: 'Perpustakaan', icon: BookOutlined, desc: 'Katalog buku dan peminjaman santri', flag: 'module.library', perm: 'library:read', badge: 'library_overdue' },
]

// ─── Data Induk: referensi yang dipakai semua modul, jarang disentuh ────────
const MASTER_ITEMS: NavItem[] = [
  { to: '/employees', label: 'Pegawai', icon: IdcardOutlined, desc: 'Data guru, musyrif, dan tenaga kependidikan', perm: 'employees:read' },
  { to: '/classes', label: 'Kelas', icon: GroupOutlined, desc: 'Struktur kelas, tingkat, dan wali kelas', perm: 'classes:read' },
  { to: '/subjects', label: 'Mata Pelajaran', icon: OrderedListOutlined, desc: 'Daftar mata pelajaran, CP/TP, dan beban jam', perm: 'subjects:read' },
  { to: '/academic-years', label: 'Tahun Akademik', icon: CalendarOutlined, desc: 'Tahun ajaran, slot jam, kalender akademik, dan transisi semester', perm: 'academic_years:read' },
  { to: '/organization', label: 'Organisasi', icon: ClusterOutlined, desc: 'Jabatan, penanggung jawab, dan penanda tangan dokumen resmi', perm: 'organization:read' },
]

// ─── Administrasi: dokumen resmi, kanal, dan konfigurasi ────────────────────
const OFFICE_ITEMS: NavItem[] = [
  { to: '/office', label: 'Persuratan', icon: MailOutlined, desc: 'Arsip surat keluar dan masuk serta aturan penomoran', perm: 'office:read' },
  { to: '/announcements', label: 'Pengumuman', icon: NotificationOutlined, desc: 'Pengumuman untuk staf dan wali', perm: 'announcements:read' },
  { to: '/helpdesk', label: 'Helpdesk', icon: CustomerServiceOutlined, desc: 'Tiket bantuan, permintaan, dan tindak lanjutnya', perm: 'helpdesk:read' },
  { to: '/school', label: 'Pengaturan', icon: SettingOutlined, desc: 'Notifikasi WhatsApp otomatis, PIN kas, dan konfigurasi lain', perm: 'school:read' },
  { to: '/admin', label: 'Panel Admin', icon: AppstoreOutlined, desc: 'Pengguna, peran, basis data, media, dan jejak audit', perm: 'admin:access' },
]

export const NAV_GROUPS: NavGroup[] = [
  { key: 'overview', label: 'Ringkasan', icon: PieChartOutlined, items: OVERVIEW_ITEMS },
  { key: 'boarding', label: 'Kesantrian', icon: HomeOutlined, items: BOARDING_ITEMS },
  { key: 'presence', label: 'Kehadiran', icon: ClockCircleOutlined, items: PRESENCE_ITEMS },
  { key: 'care', label: 'Pembinaan', icon: HeartOutlined, items: CARE_ITEMS },
  { key: 'academic', label: 'Akademik', icon: ReadOutlined, items: ACADEMIC_ITEMS },
  { key: 'finance', label: 'Keuangan & Aset', icon: WalletOutlined, items: FINANCE_ITEMS },
  { key: 'master', label: 'Data Induk', icon: DatabaseOutlined, items: MASTER_ITEMS },
  { key: 'office', label: 'Administrasi', icon: ControlOutlined, items: OFFICE_ITEMS },
]

/** Role yang tidak pernah melihat menu. Role lain (termasuk role kustom)
 *  ditentukan oleh matriks izin lewat `can(item.perm)`. */
const HIDDEN_ROLES = ['pending']

/**
 * Apakah `location` sedang berada di item menu `to`.
 * Path polos cocok dengan dirinya + turunannya (`/students/arsip`).
 * Item bertab (`/employees?tab=workload`) hanya cocok bila `?tab=` sama,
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

// buildFlagMap hidup di navFlags.ts (tanpa ikon) supaya modul yang hanya
// butuh peta flag tidak menyeret 45 chunk ikon. Re-export menjaga API lama.
export { buildFlagMap } from './navFlags'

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
