import { describe, expect, it, vi } from 'vitest'

// Modul ini mengimpor klien Supabase yang butuh env saat dimuat.
vi.mock('../../lib/supabase', () => ({ supabase: {} }))

import { attachmentKind, attachmentName } from './achievementFile'

const URL_BASE = 'https://example.supabase.co/storage/v1/object/public/achievement-files/'

describe('attachmentKind', () => {
  it('mengenali foto sebagai gambar', () => {
    expect(attachmentKind(`${URL_BASE}cert.jpg`)).toBe('image')
    expect(attachmentKind(`${URL_BASE}cert.JPEG`)).toBe('image')
    expect(attachmentKind(`${URL_BASE}cert.png`)).toBe('image')
    expect(attachmentKind(`${URL_BASE}cert.webp`)).toBe('image')
  })

  it('mengenali PDF', () => {
    expect(attachmentKind(`${URL_BASE}sertifikat.pdf`)).toBe('pdf')
  })

  it('URL tanpa ekstensi dikenal diperlakukan sebagai berkas biasa', () => {
    expect(attachmentKind(`${URL_BASE}berkas`)).toBe('other')
    expect(attachmentKind('bukan-url')).toBe('other')
  })

  it('querystring tidak mengubah jenis berkas', () => {
    expect(attachmentKind(`${URL_BASE}cert.png?token=abc`)).toBe('image')
  })
})

describe('attachmentName', () => {
  it('mengambil nama berkas dari URL', () => {
    expect(attachmentName(`${URL_BASE}1712345-ab12cd.png`)).toBe('1712345-ab12cd.png')
  })

  it('memberi nama cadangan untuk URL rusak', () => {
    expect(attachmentName('bukan-url')).toBe('Lampiran')
  })
})
