import { describe, expect, it } from 'vitest'
import migration from '../../../supabase/migrations/0156_cocurricular_activities.sql?raw'

/** Penjaga isi 0156: tabel jurnal, junction, dan penjaga arsip/entity. */
describe('jurnal kegiatan kokurikuler (0156)', () => {
  it('membuat tabel kegiatan dan dua junction', () => {
    expect(migration).toContain('create table if not exists public.cocurricular_activities')
    expect(migration).toContain('cocurricular_activity_classes')
    expect(migration).toContain('cocurricular_activity_sub_dims')
  })

  it('kegiatan mengikuti kontrak arsip: index tahun + guard_year', () => {
    expect(migration).toContain('cocurricular_activities_year_idx')
    expect(migration).toContain("guard_year('activity_date')")
  })

  it('memakai entity scope dan izin modul documents', () => {
    expect(migration).toContain('entity_scope')
    expect(migration).toContain("has_permission('documents:create')")
    expect(migration).toContain("has_permission('documents:delete')")
  })
})
