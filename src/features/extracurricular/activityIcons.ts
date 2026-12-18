import type { ComponentType, CSSProperties } from 'react'
import {
  AimOutlined,
  BgColorsOutlined,
  BookOutlined,
  CameraOutlined,
  CodeOutlined,
  CompassOutlined,
  CustomerServiceOutlined,
  EnvironmentOutlined,
  ExperimentOutlined,
  FlagOutlined,
  GlobalOutlined,
  MedicineBoxOutlined,
  SafetyOutlined,
  SmileOutlined,
  TeamOutlined,
  TrophyOutlined,
} from '@ant-design/icons'
import { BallIcon, BowArrowIcon, RacketIcon } from './ActivityGlyphs'

type IconComponent = ComponentType<{ style?: CSSProperties; className?: string }>

export interface ActivityIconOption {
  key: string
  label: string
  Icon: IconComponent
}

export const ACTIVITY_ICONS: ActivityIconOption[] = [
  { key: 'trophy', label: 'Umum / Prestasi', Icon: TrophyOutlined },
  { key: 'futsal', label: 'Futsal / Bola', Icon: BallIcon },
  { key: 'badminton', label: 'Bulutangkis / Raket', Icon: RacketIcon },
  { key: 'archery', label: 'Panahan', Icon: BowArrowIcon },
  { key: 'scout', label: 'Pramuka', Icon: CompassOutlined },
  { key: 'flag', label: 'Paskibra / Bendera', Icon: FlagOutlined },
  { key: 'book', label: 'Tahfidz / Baca', Icon: BookOutlined },
  { key: 'music', label: 'Hadrah / Musik', Icon: CustomerServiceOutlined },
  { key: 'art', label: 'Seni / Kaligrafi', Icon: BgColorsOutlined },
  { key: 'camera', label: 'Fotografi / Jurnalistik', Icon: CameraOutlined },
  { key: 'code', label: 'Robotik / Coding', Icon: CodeOutlined },
  { key: 'science', label: 'Sains / KIR', Icon: ExperimentOutlined },
  { key: 'health', label: 'PMR / Kesehatan', Icon: MedicineBoxOutlined },
  { key: 'martial', label: 'Silat / Bela Diri', Icon: SafetyOutlined },
  { key: 'language', label: 'Bahasa / Debat', Icon: GlobalOutlined },
  { key: 'leadership', label: 'Kepemimpinan / OSIS', Icon: TeamOutlined },
  { key: 'theater', label: 'Teater / Tari', Icon: SmileOutlined },
  { key: 'environment', label: 'Lingkungan', Icon: EnvironmentOutlined },
  { key: 'target', label: 'Fokus / Target', Icon: AimOutlined },
]

const NAME_RULES: [RegExp, string][] = [
  [/futsal|bola|sepak|soccer|voli|basket/i, 'futsal'],
  [/bulu ?tangkis|badminton|raket|tenis/i, 'badminton'],
  [/panah|archery/i, 'archery'],
  [/pramuka|scout|penjelajah/i, 'scout'],
  [/paskibra|upacara|bendera|\bpks\b/i, 'flag'],
  [/tari|dance|teater|drama|peran/i, 'theater'],
  [/tahfidz|tilawah|qiro|qira|kitab|literasi|baca/i, 'book'],
  [/hadrah|musik|band|rebana|marawis|angklung|gamelan|paduan suara/i, 'music'],
  [/seni|kaligrafi|lukis|gambar|desain|kriya|mewarnai/i, 'art'],
  [/foto|jurnalistik|film|video|sinematografi/i, 'camera'],
  [/robot|coding|program|komputer|informatika|\b(?:it|tik)\b/i, 'code'],
  [/sains|\bkir\b|penelitian|olimpiade|matematika|fisika|kimia|biologi/i, 'science'],
  [/pmr|kesehatan|medis|p3k|palang merah/i, 'health'],
  [/silat|karate|taekwondo|bela diri|pencak|judo/i, 'martial'],
  [/bahasa|english|arab|debat|debate|lisan/i, 'language'],
  [/osis|\bmpk\b|kepemimpinan|organisasi/i, 'leadership'],
  [/lingkungan|berkebun|hidroponik|\bgreen\b|alam/i, 'environment'],
]

export function inferIconKey(name?: string | null): string {
  const text = (name ?? '').toLowerCase()
  for (const [pattern, key] of NAME_RULES) {
    if (pattern.test(text)) return key
  }
  return 'trophy'
}

export function resolveActivityIcon(
  iconKey?: string | null,
  name?: string | null,
): ActivityIconOption {
  const chosen = iconKey ? ACTIVITY_ICONS.find((option) => option.key === iconKey) : undefined
  if (chosen) return chosen
  const key = inferIconKey(name)
  return ACTIVITY_ICONS.find((option) => option.key === key) ?? ACTIVITY_ICONS[0]
}
