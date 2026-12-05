import { describe, expect, it } from 'vitest'
import { defaultLogoConfig, resolveLogoConfig, resolveLogoSource } from './logo'

describe('defaultLogoConfig', () => {
  it('memakai dua logo untuk tipe selain umum', () => {
    for (const type of ['bulanan', 'pondok_lisan', 'pondok_mapel'] as const) {
      const config = defaultLogoConfig(type)
      expect(config.unit.mode).toBe('local')
      expect(config.pondok.mode).toBe('local')
    }
  })

  it('umum menyembunyikan logo pondok', () => {
    const config = defaultLogoConfig('umum')
    expect(config.unit.mode).toBe('local')
    expect(config.pondok.mode).toBe('hidden')
    expect(resolveLogoSource('pondok', config.pondok)).toBeNull()
  })
})

describe('resolveLogoConfig', () => {
  it('default saat jsonb kosong', () => {
    expect(resolveLogoConfig(null, 'bulanan')).toEqual(defaultLogoConfig('bulanan'))
    expect(resolveLogoConfig({}, 'umum')).toEqual(defaultLogoConfig('umum'))
  })

  it('override global menang atas default', () => {
    const saved = { logo: { pondok: { mode: 'url', value: 'https://contoh/logo.png' } } }
    const config = resolveLogoConfig(saved, 'bulanan')
    expect(config.pondok).toEqual({ mode: 'url', value: 'https://contoh/logo.png' })
  })

  it('override tipe menang atas global', () => {
    const saved = {
      logo: { pondok: { mode: 'url', value: 'https://contoh/global.png' } },
      labelByType: {
        pondok_lisan: { logo: { pondok: { mode: 'hidden' } } },
      },
    }
    expect(resolveLogoConfig(saved, 'pondok_lisan').pondok.mode).toBe('hidden')
    expect(resolveLogoConfig(saved, 'bulanan').pondok.mode).toBe('url')
  })

  it('tipe tanpa override tetap memakai default umum', () => {
    expect(resolveLogoConfig({ labelByType: {} }, 'umum').pondok.mode).toBe('hidden')
  })

  it('logo_url lama dipakai sebagai fallback', () => {
    const config = resolveLogoConfig({}, 'bulanan', 'https://cdn/logo-lama.png')
    expect(config.pondok).toEqual({ mode: 'url', value: 'https://cdn/logo-lama.png' })
    expect(resolveLogoConfig({}, 'umum', 'https://cdn/logo-lama.png').pondok.mode).toBe('hidden')
  })
})

describe('resolveLogoSource', () => {
  it('memilih logo unit berdasarkan kelas', () => {
    expect(resolveLogoSource('unit', { mode: 'local' }, 'XII IPA 1')).toBe('/logos/logo-sma.jpg')
    expect(resolveLogoSource('unit', { mode: 'local' }, 'VII A')).toBe('/logos/logo-smp.png')
  })

  it('mode url memakai nilai apa adanya', () => {
    expect(resolveLogoSource('pondok', { mode: 'url', value: 'https://cdn/logo.png' }))
      .toBe('https://cdn/logo.png')
  })

  it('mode hidden tidak menghasilkan sumber', () => {
    expect(resolveLogoSource('unit', { mode: 'hidden', value: '/logos/logo-sma.jpg' })).toBeNull()
  })
})
