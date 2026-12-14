import { describe, expect, it } from 'vitest'
import payroll from '../../../supabase/migrations/0160_payroll_rkas.sql?raw'
import lms from '../../../supabase/migrations/0161_lms_class_subject.sql?raw'
import roles from '../../../supabase/migrations/0162_roles_as_data.sql?raw'

describe('migrasi 0160 — payroll ke RKAS', () => {
  it('mata anggaran tersimpan di periode', () => {
    expect(payroll).toContain('rkas_item_id')
    expect(payroll).toContain('references public.rkas_items')
  })

  it('finalisasi menambah realisasi, buka kembali mengurangi', () => {
    expect(payroll).toContain('realized_amount = realized_amount + v_total')
    expect(payroll).toContain('greatest(0, realized_amount - v_total)')
  })
})

describe('migrasi 0161 — LMS ke class_subject', () => {
  it('trigger mengisi class_subject dari kelas + mapel', () => {
    expect(lms).toContain('class_subject_id')
    expect(lms).toContain('set_lms_class_subject')
    expect(lms).toContain('from public.class_subjects')
  })

  it('materi lama di-backfill', () => {
    expect(lms).toContain('update public.lms_materials m')
  })
})

describe('migrasi 0162 — role sebagai data', () => {
  it('backfill baris roles dari profil', () => {
    expect(roles).toContain('insert into public.roles')
    expect(roles).toContain('from public.profiles p')
  })

  it('FK profiles.role ke roles, aman untuk data lama', () => {
    expect(roles).toContain('profiles_role_fkey')
    expect(roles).toContain('not valid')
    expect(roles).toContain('validate constraint')
  })
})
