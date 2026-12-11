import { describe, expect, it } from 'vitest'
import migration from '../../../supabase/migrations/0155_academic_links.sql?raw'

/** Penjaga keterkaitan akademik: materi→mapel dan jadwal→sesi CBT. */
describe('migrasi 0155 — keterkaitan akademik', () => {
  it('materi LMS terikat ke mata pelajaran', () => {
    expect(migration).toContain('lms_materials')
    expect(migration).toContain('subject_id uuid')
    expect(migration).toContain('references public.subjects')
  })

  it('jadwal ujian bisa menunjuk sesi CBT', () => {
    expect(migration).toContain('exam_schedules')
    expect(migration).toContain('exam_id uuid')
    expect(migration).toContain('references public.cbt_exams')
  })

  it('penghapusan induk tidak menghapus riwayat', () => {
    expect((migration.match(/on delete set null/g) ?? []).length).toBeGreaterThanOrEqual(2)
  })
})
