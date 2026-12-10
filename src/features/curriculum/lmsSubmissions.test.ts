import { describe, expect, it } from 'vitest'
import migration from '../../../supabase/migrations/0138_lms_submissions.sql?raw'

/**
 * Penjaga regresi pengumpulan tugas: jalur publik wajib memakai PIN yang
 * sudah ada, dibatasi rate limit, dan tidak membuka tabel ke anon.
 */
describe('migrasi 0138 — pengumpulan tugas', () => {
  it('satu pengumpulan per tugas dan santri', () => {
    expect(migration).toContain('unique (material_id, student_id)')
  })

  it('memakai kode registrasi + PIN yang sama dengan portal wali', () => {
    expect(migration).toContain('upper(trim(registration_code)) = v_prefix')
    expect(migration).toContain('pin = trim(p_pin)')
    expect(migration).toContain('guardian_login_attempts')
  })

  it('percobaan gagal dicatat dan dibatasi', () => {
    expect(migration).toContain('_guardian_log_failure')
    expect(migration).toContain('Terlalu banyak percobaan')
  })

  it('anon hanya boleh memanggil RPC, bukan tabel', () => {
    expect(migration).toContain('grant execute on function public.lms_submit_assignment')
    expect(migration).toContain('grant execute on function public.lms_public_assignments')
  })

  it('tugas yang dinilai bisa dikumpulkan ulang', () => {
    expect(migration).toContain('on conflict (material_id, student_id) do update')
  })
})
