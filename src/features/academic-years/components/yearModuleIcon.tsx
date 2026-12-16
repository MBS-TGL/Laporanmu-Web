import type { CSSProperties, ComponentProps, ComponentType } from 'react'
import {
  AccountBookOutlined,
  BookOutlined,
  CalendarOutlined,
  CarryOutOutlined,
  ClusterOutlined,
  CommentOutlined,
  CustomerServiceOutlined,
  DatabaseOutlined,
  DeploymentUnitOutlined,
  FileDoneOutlined,
  FileExclamationOutlined,
  FileTextOutlined,
  FlagOutlined,
  FolderOpenOutlined,
  GoldOutlined,
  GroupOutlined,
  IdcardOutlined,
  LaptopOutlined,
  LogoutOutlined,
  MailOutlined,
  MedicineBoxOutlined,
  ReadOutlined,
  ScheduleOutlined,
  SunOutlined,
  SwapOutlined,
  TeamOutlined,
} from '@ant-design/icons'

type IconType = ComponentType<ComponentProps<typeof TeamOutlined>>

const MODULE_ICONS: Record<string, IconType> = {
  Santri: TeamOutlined,
  Kelas: GroupOutlined,
  'Tahun Akademik': CalendarOutlined,
  'Jadwal & Kalender': ScheduleOutlined,
  'Kalender Akademik': CalendarOutlined,
  Absensi: CarryOutOutlined,
  'Nilai & Leger': FileDoneOutlined,
  Rapor: FileTextOutlined,
  Halaqah: DeploymentUnitOutlined,
  Ibadah: SunOutlined,
  Kurikulum: BookOutlined,
  CBT: LaptopOutlined,
  'Dokumen Akademik': FolderOpenOutlined,
  Ekstrakurikuler: FlagOutlined,
  'Biaya & Tagihan': AccountBookOutlined,
  'Izin Keluar': LogoutOutlined,
  Gerbang: SwapOutlined,
  'Poin & Disiplin': FileExclamationOutlined,
  'Bimbingan Konseling': CommentOutlined,
  Kesehatan: MedicineBoxOutlined,
  Perpustakaan: ReadOutlined,
  Inventaris: GoldOutlined,
  Pegawai: IdcardOutlined,
  Organisasi: ClusterOutlined,
  Persuratan: MailOutlined,
  Helpdesk: CustomerServiceOutlined,
  Lainnya: DatabaseOutlined,
}

export function YearModuleIcon({ module, style }: { module: string; style?: CSSProperties }) {
  const Icon = MODULE_ICONS[module] ?? DatabaseOutlined
  return <Icon aria-hidden style={style} />
}
