import { describe, expect, it } from 'vitest'
import migration from '../../../supabase/migrations/0149_portal_extras.sql?raw'

/** Penjaga portal wali: identitas wajib, isi ringkasan, dan grant anon. */
describe('migrasi 0149 — ringkasan portal wali', () => {
  it('memakai kode registrasi + PIN dengan rate limit yang sama', () => {
    expect(migration).toContain('portal_extras')
    expect(migration).toContain('guardian_login_attempts')
    expect(migration).toContain('pin = trim(p_pin)')
  })

  it('hanya pengumuman publik yang terbit', () => {
    expect(migration).toContain('where is_published and is_public')
  })

  it('tugas menyaring kelas dan yang belum dikumpulkan', () => {
    expect(migration).toContain('m.class_id is null or m.class_id = v_student.class_id')
    expect(migration).toContain('not exists (')
    expect(migration).toContain('lms_submissions')
  })

  it('tagihan hanya yang belum lunas', () => {
    expect(migration).toContain('having o.amount > coalesce(sum(p.amount), 0)')
  })

  it('boleh dipanggil anon', () => {
    expect(migration).toContain('grant execute on function public.portal_extras(text, text) to anon, authenticated')
  })
})
