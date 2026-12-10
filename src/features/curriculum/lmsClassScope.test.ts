import { describe, expect, it } from 'vitest'
import migration from '../../../supabase/migrations/0141_lms_class_scope.sql?raw'

/** Penjaga: tugas hanya terlihat dan bisa dikumpulkan oleh kelasnya. */
describe('migrasi 0141 — LMS per kelas', () => {
  it('materi punya kelas opsional', () => {
    expect(migration).toContain('add column if not exists class_id')
  })

  it('daftar tugas memakai kode + PIN, bukan daftar global', () => {
    expect(migration).toContain('lms_student_assignments')
    expect(migration).toContain('drop function if exists public.lms_public_assignments()')
  })

  it('tugas lintas kelas ditolak saat dikumpulkan', () => {
    expect(migration).toContain('Tugas ini bukan untuk kelasmu')
    expect(migration).toContain('v_material.class_id is distinct from v_student.class_id')
  })

  it('kelas kosong berarti untuk semua kelas', () => {
    expect(migration).toContain('m.class_id is null or m.class_id = v_student.class_id')
  })
})
