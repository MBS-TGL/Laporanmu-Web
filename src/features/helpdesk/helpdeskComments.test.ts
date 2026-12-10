import { describe, expect, it } from 'vitest'
import migration from '../../../supabase/migrations/0140_helpdesk_comments.sql?raw'
import { DEFAULT_ROLES } from '../../shared/rbac/permissions'

/** Penjaga: utas helpdesk dan izin guru untuk membalas. */
describe('migrasi 0140 — komentar helpdesk', () => {
  it('komentar terikat tiket dan entity', () => {
    expect(migration).toContain('helpdesk_comments')
    expect(migration).toContain('ticket_id  uuid not null references public.helpdesk_tickets')
    expect(migration).toContain('entity_scope')
  })

  it('tulis dibatasi izin helpdesk', () => {
    expect(migration).toContain("has_permission('helpdesk:create')")
  })

  it('policy insert tiket ikut mengizinkan guru', () => {
    expect(migration).toContain('drop policy if exists helpdesk_tickets_insert')
    expect(migration).toContain('public.is_staff() and public.has_permission')
  })

  it('guru boleh membuat tiket dan membalas', () => {
    expect(DEFAULT_ROLES.teacher).toContain('helpdesk:create')
    expect(migration).toContain("values ('teacher', 'helpdesk:create')")
  })
})
