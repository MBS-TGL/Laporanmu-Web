import { describe, expect, it } from 'vitest'
import migration from '../../../supabase/migrations/0150_cocurricular_reference.sql?raw'

/**
 * Penjaga isi 0150: seed sub dimensi standar, kunci baris, tabel nilai
 * per pertemuan, dan default mode penilaian. Regex cukup karena yang diuji
 * adalah isi daftar, bukan perilaku database.
 */
describe('referensi kokurikuler (0150)', () => {
  it('menyeed sub dimensi untuk delapan dimensi', () => {
    const rows = [...migration.matchAll(/^\s*\('([a-z_]+)',\s*'/gm)].map((m) => m[1])
    expect(rows.length).toBe(25)
    expect(new Set(rows)).toEqual(
      new Set([
        'keimanan',
        'kemandirian',
        'kesehatan',
        'kewargaan',
        'kolaborasi',
        'komunikasi',
        'kreativitas',
        'penalaran_kritis',
      ]),
    )
  })

  it('mengunci baris standar lewat trigger', () => {
    expect(migration).toContain('guard_locked_sub_dim')
    expect(migration).toContain('trg_cocurricular_sub_dims_lock')
    expect(migration).toContain('is_locked boolean not null default false')
  })

  it('menyiapkan nilai per pertemuan dengan penjaga tahun dan entity', () => {
    expect(migration).toContain('cocurricular_meeting_scores_unique')
    expect(migration).toContain("guard_year('meeting_date')")
    expect(migration).toContain('cocurricular_meeting_scores_year_idx')
    expect(migration).toContain('entity_scope')
    expect(migration).toContain('rbac_insert_cocurricular_meeting_scores')
  })

  it('menyeed mode penilaian default semester', () => {
    expect(migration).toContain("'cocurricular.mode'")
    expect(migration).toContain('"mode": "semester"')
  })
})
