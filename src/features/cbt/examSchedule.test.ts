import { describe, expect, it } from 'vitest'
import migration from '../../../supabase/migrations/0144_exam_schedules.sql?raw'

/** Penjaga jadwal ujian: waktu valid, arsip per tahun, izin modul jadwal. */
describe('migrasi 0144 — jadwal ujian', () => {
  it('jam selesai harus setelah jam mulai', () => {
    expect(migration).toContain('check (end_time > start_time)')
  })

  it('mengikuti kontrak arsip', () => {
    expect(migration).toContain('guard_year(')
    expect(migration).toContain('entity_scope')
    expect(migration).toContain('exam_schedules_year_idx')
  })

  it('tulis dibatasi izin schedules', () => {
    expect(migration).toContain("has_permission('schedules:create')")
    expect(migration).toContain("has_permission('schedules:update')")
  })

  it('menyimpan ruang dan pengawas', () => {
    expect(migration).toContain('room')
    expect(migration).toContain('supervisor_id')
  })
})
