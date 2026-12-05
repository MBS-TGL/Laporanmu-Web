import { describe, expect, it } from 'vitest'
import { deviceLabel } from './deviceLabel'

const UA = {
  chromeAndroid:
    'Mozilla/5.0 (Linux; Android 13; 2201117TY) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36',
  safariIos:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.1 Mobile/15E148 Safari/604.1',
  edgeWindows:
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 Edg/120.0.0.0',
  opera:
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/119.0 Safari/537.36 OPR/105.0',
  chromeIos:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/120.0 Mobile/15E148 Safari/604.1',
}

describe('deviceLabel', () => {
  it('memisahkan peramban, sistem, dan model Android', () => {
    expect(deviceLabel(UA.chromeAndroid)).toBe('Chrome · Android · 2201117TY')
  })

  it('mengenali iPhone sebagai iOS', () => {
    expect(deviceLabel(UA.safariIos)).toBe('Safari · iOS')
  })

  it('mendahulukan Edge meski UA juga memuat Chrome', () => {
    expect(deviceLabel(UA.edgeWindows)).toBe('Edge · Windows')
  })

  it('mendahulukan Opera meski UA juga memuat Chrome', () => {
    expect(deviceLabel(UA.opera)).toBe('Opera · Windows')
  })

  it('mendahulukan Chrome di iOS, bukan Safari', () => {
    expect(deviceLabel(UA.chromeIos)).toBe('Chrome · iOS')
  })

  it('mengembalikan tanda pisah untuk UA kosong', () => {
    expect(deviceLabel(null)).toBe('—')
    expect(deviceLabel('')).toBe('—')
  })

  it('tidak menebak saat UA tidak dikenal', () => {
    expect(deviceLabel('curl/8.4.0')).toBe('Perangkat tidak dikenal')
  })
})
