import { MISSING_OPTIONS, SORT_OPTIONS } from './tabs/StudentOptions'
import type { Gender, MissingField, PointMode, SortOption, StudentStatus, WafaMode } from './types'

/**
 * Satu tampilan daftar santri — bentuk tunggal untuk state halaman, query URL,
 * dan tampilan tersimpan. Semua nilai di sini boleh dibaca manusia: mengubah
 * `?classId=` di address bar langsung mengubah daftar.
 */
export interface ListView {
  search: string
  status: StudentStatus
  gender: Gender | undefined
  classId: string | undefined
  dormId: string | undefined
  tag: string | undefined
  sortBy: SortOption | undefined
  missing: MissingField | undefined
  pointMode: PointMode | undefined
  wafaMode: WafaMode | undefined
  /** 1 = halaman pertama. Halaman 1 tidak ditulis ke URL agar tautan tetap ringkas. */
  page: number
}

/** Halaman Santri Aktif tidak menampilkan alumni — pintunya tab Alumni. */
export const LIST_STATUS: readonly StudentStatus[] = ['active', 'transferred', 'left']
const GENDERS: readonly Gender[] = ['L', 'P']
const POINT_MODES: readonly PointMode[] = ['negative', 'positive']
const WAFA_MODES: readonly WafaMode[] = ['unexamined']

/** Parameter URL milik daftar ini. Kunci lain (`tab`, `student`) tidak pernah disentuh. */
export const VIEW_PARAMS = [
  'q',
  'status',
  'gender',
  'classId',
  'dormId',
  'tag',
  'sort',
  'missing',
  'points',
  'wafa',
  'page',
] as const

function pick<T extends string>(value: string | null, allowed: readonly T[]): T | undefined {
  return value && (allowed as readonly string[]).includes(value) ? (value as T) : undefined
}

/** Nilai awal: santri aktif, urut nama, halaman pertama. */
export function defaultView(): ListView {
  return {
    search: '',
    status: 'active',
    gender: undefined,
    classId: undefined,
    dormId: undefined,
    tag: undefined,
    sortBy: undefined,
    missing: undefined,
    pointMode: undefined,
    wafaMode: undefined,
    page: 1,
  }
}

/**
 * Baca tampilan dari query URL. Nilai yang tidak dikenal diabaikan, bukan
 * diteruskan apa adanya — tautan usang atau salah ketik tidak boleh membuat
 * daftar kosong tanpa penjelasan.
 */
export function parseListView(params: URLSearchParams): ListView {
  const page = Number(params.get('page'))
  return {
    // Nilai disimpan apa adanya (tanpa trim) supaya input bisa mengetik spasi;
    // pemangkasan hanya dilakukan saat mencocokkan.
    search: params.get('q') ?? '',
    status: pick(params.get('status'), LIST_STATUS) ?? 'active',
    gender: pick(params.get('gender'), GENDERS),
    classId: params.get('classId') || undefined,
    dormId: params.get('dormId') || undefined,
    tag: params.get('tag') || undefined,
    sortBy: pick(
      params.get('sort'),
      SORT_OPTIONS.map((o) => o.value),
    ),
    missing: pick(
      params.get('missing'),
      MISSING_OPTIONS.map((o) => o.value),
    ),
    pointMode: pick(params.get('points'), POINT_MODES),
    wafaMode: pick(params.get('wafa'), WAFA_MODES),
    page: Number.isInteger(page) && page > 0 ? page : 1,
  }
}

/**
 * Tulis tampilan ke query, mempertahankan parameter lain di `prev`.
 * Nilai default dihapus agar URL pendek dan bisa dibagikan tanpa noise.
 */
export function serializeListView(view: ListView, prev?: URLSearchParams): URLSearchParams {
  const next = new URLSearchParams(prev)
  for (const key of VIEW_PARAMS) next.delete(key)

  if (view.search) next.set('q', view.search)
  if (view.status !== 'active') next.set('status', view.status)
  if (view.gender) next.set('gender', view.gender)
  if (view.classId) next.set('classId', view.classId)
  if (view.dormId) next.set('dormId', view.dormId)
  if (view.tag) next.set('tag', view.tag)
  if (view.sortBy) next.set('sort', view.sortBy)
  if (view.missing) next.set('missing', view.missing)
  if (view.pointMode) next.set('points', view.pointMode)
  if (view.wafaMode) next.set('wafa', view.wafaMode)
  if (view.page > 1) next.set('page', String(view.page))

  return next
}

/** Jumlah filter aktif di luar pencarian — dipakai badge "Lainnya". */
export function countFilters(view: ListView): number {
  return [
    view.classId,
    view.dormId,
    view.tag,
    view.sortBy,
    view.missing,
    view.pointMode,
    view.wafaMode,
  ].filter(Boolean).length
}

const STATUS_WORD: Record<StudentStatus, string> = {
  active: 'santri aktif',
  transferred: 'santri pindah',
  left: 'santri keluar',
  graduated: 'alumni',
}

/** Ringkasan manusiawi isi tampilan untuk daftar "Tampilan tersimpan". */
export function describeView(view: ListView): string {
  const parts: string[] = []
  if (view.search.trim()) parts.push(`cari "${view.search.trim()}"`)
  parts.push(STATUS_WORD[view.status])
  if (view.gender) parts.push(view.gender === 'L' ? 'putra' : 'putri')
  if (view.classId) parts.push('per kelas')
  if (view.dormId) parts.push('per asrama')
  if (view.tag) parts.push(`label ${view.tag}`)
  if (view.missing) {
    const label = MISSING_OPTIONS.find((o) => o.value === view.missing)?.label
    if (label) parts.push(label.toLowerCase())
  }
  if (view.pointMode) parts.push(view.pointMode === 'negative' ? 'poin negatif' : 'poin positif')
  if (view.wafaMode) parts.push('belum ujian Wafa')
  if (view.sortBy) {
    const label = SORT_OPTIONS.find((o) => o.value === view.sortBy)?.label
    if (label) parts.push(`urut ${label.toLowerCase()}`)
  }
  return parts.join(' · ')
}
