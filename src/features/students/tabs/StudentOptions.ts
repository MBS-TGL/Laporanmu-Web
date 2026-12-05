import type { MissingField, PointMode, SortOption } from '../types'

export const SORT_OPTIONS: { value: SortOption; label: string }[] = [
  { value: 'name_asc', label: 'Nama A–Z' },
  { value: 'name_desc', label: 'Nama Z–A' },
  { value: 'class_asc', label: 'Kelas A–Z' },
  { value: 'class_desc', label: 'Kelas Z–A' },
  { value: 'status_asc', label: 'Status A–Z' },
  { value: 'status_desc', label: 'Status Z–A' },
  { value: 'points_desc', label: 'Poin tertinggi' },
  { value: 'points_asc', label: 'Poin terendah' },
  { value: 'updated_desc', label: 'Terbaru diperbarui' },
]

export const MISSING_OPTIONS: { value: MissingField; label: string }[] = [
  { value: 'any', label: 'Data inti belum lengkap' },
  { value: 'photo', label: 'Tanpa foto' },
  { value: 'pin', label: 'Tanpa PIN' },
  { value: 'phone', label: 'Tanpa nomor telepon' },
  { value: 'nisn', label: 'Tanpa NISN' },
  { value: 'class', label: 'Tanpa kelas' },
  { value: 'dorm', label: 'Tanpa asrama' },
]

export const POINT_OPTIONS: { value: PointMode; label: string }[] = [
  { value: 'negative', label: 'Poin negatif' },
  { value: 'positive', label: 'Poin positif' },
]
