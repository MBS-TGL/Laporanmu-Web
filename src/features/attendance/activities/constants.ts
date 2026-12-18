import type { ActivityKey, ActivityStatus } from './types'

export const ACTIVITY_KEYS: readonly ActivityKey[] = [
  'subuh',
  'dzuhur',
  'ashar',
  'maghrib',
  'isya',
  'morning_duty',
  'evening_duty',
  'tahajjud',
]

export const ACTIVITY_LABEL: Record<ActivityKey, string> = {
  subuh: 'Subuh',
  dzuhur: 'Dzuhur',
  ashar: 'Ashar',
  maghrib: 'Maghrib',
  isya: 'Isya',
  morning_duty: 'Piket Pagi',
  evening_duty: 'Piket Sore',
  tahajjud: 'Tahajjud',
}

export const ACTIVITY_COLUMN_LABEL: Record<ActivityKey, string> = {
  ...ACTIVITY_LABEL,
  morning_duty: 'Pagi',
  evening_duty: 'Sore',
}

export const ACTIVITY_GROUPS: readonly { label: string; keys: readonly ActivityKey[] }[] = [
  { label: 'Sholat Fardhu', keys: ['subuh', 'dzuhur', 'ashar', 'maghrib', 'isya'] },
  { label: 'Piket', keys: ['morning_duty', 'evening_duty'] },
  { label: 'Malam', keys: ['tahajjud'] },
]

export const ACTIVITY_STATUS_ORDER: readonly ActivityStatus[] = ['H', 'U', 'A']

export const ACTIVITY_STATUS_META: Record<ActivityStatus, { label: string }> = {
  H: { label: 'Terlaksana' },
  U: { label: 'Uzur' },
  A: { label: 'Alpa' },
}

export const ACTIVITY_STATUS_CYCLE: readonly (ActivityStatus | '')[] = ['', 'H', 'U', 'A']
