import { describe, expect, it } from 'vitest'
import migration from '../../../supabase/migrations/0164_academic_year_usage.sql?raw'
import {
  YEAR_USAGE_FALLBACK,
  YEAR_USAGE_TABLES,
  summarizeYearUsage,
} from './yearUsage'

describe('yearUsage', () => {
  it('daftar tabel registry sama dengan daftar di migrasi 0164', () => {
    const block = /v_tables text\[\] := array\[([\s\S]*?)\];/.exec(migration)
    expect(block).not.toBeNull()
    const fromSql = [...block![1].matchAll(/'([a-z_]+)'/g)].map((match) => match[1])
    expect(fromSql).toEqual(YEAR_USAGE_TABLES.map((meta) => meta.table))
  })

  it('tabel fallback semuanya ada di registry', () => {
    const known = new Set(YEAR_USAGE_TABLES.map((meta) => meta.table))
    for (const fallback of YEAR_USAGE_FALLBACK) {
      expect(known.has(fallback.table)).toBe(true)
    }
  })

  it('mengelompokkan baris positif per modul dan hanya menghitung baris berdata', () => {
    const summary = summarizeYearUsage([
      { table_name: 'classes', row_count: 19 },
      { table_name: 'class_subjects', row_count: 0 },
      { table_name: 'student_enrollments', row_count: 207 },
      { table_name: 'time_slots', row_count: 13 },
    ])
    expect(summary.total).toBe(239)
    expect(summary.kinds).toBe(3)
    expect(summary.groups.map((group) => group.module)).toEqual(['Santri', 'Kelas', 'Tahun Akademik'])
    expect(summary.groups[0].items).toEqual([
      { table: 'student_enrollments', label: 'Riwayat kelas santri', count: 207 },
    ])
    expect(summary.groups[1].total).toBe(19)
  })

  it('tabel asing dari RPC tetap tampil di grup Lainnya', () => {
    const summary = summarizeYearUsage([{ table_name: 'tabel_baru', row_count: 4 }])
    expect(summary.groups).toEqual([
      { module: 'Lainnya', total: 4, items: [{ table: 'tabel_baru', label: 'tabel_baru', count: 4 }] },
    ])
  })
})
