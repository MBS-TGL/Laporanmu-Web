/**
 * Ubah user-agent mentah menjadi label pendek yang bisa dibaca admin.
 *
 * `Mozilla/5.0 (Linux; Android 13; 2201117TY) AppleWebKit/537.36 (KHTML, like
 * Gecko) Chrome/120.0 Mobile Safari/537.36` tidak memberi informasi apa pun
 * saat dipindai sekilas. Yang berguna hanya: peramban apa, di sistem apa,
 * perangkat apa. Segmen yang tidak dikenali dibuang, bukan ditampilkan sebagai
 * tebakan — label yang salah lebih buruk daripada label yang ringkas.
 */
export function deviceLabel(userAgent: string | null | undefined): string {
  if (!userAgent) return '—'

  const ua = userAgent
  const parts: string[] = []

  // Urutan penting: Edge dan Opera juga menyertakan "Chrome/" di UA-nya, jadi
  // keduanya harus diperiksa lebih dulu. Begitu pula Chrome di iOS (CriOS)
  // memakai "Safari/" sehingga akan salah terbaca sebagai Safari.
  const browser =
    /\bEdg(?:e|A|iOS)?\//.test(ua) ? 'Edge'
    : /\bOPR\/|\bOpera\b/.test(ua) ? 'Opera'
    : /\bCriOS\//.test(ua) ? 'Chrome'
    : /\bFxiOS\/|\bFirefox\//.test(ua) ? 'Firefox'
    : /\bChrome\//.test(ua) ? 'Chrome'
    : /\bSafari\//.test(ua) ? 'Safari'
    : ''
  if (browser) parts.push(browser)

  if (/\biPhone\b|\biPad\b|\biPod\b/.test(ua)) parts.push('iOS')
  else if (/\bAndroid\b/.test(ua)) parts.push('Android')
  else if (/\bWindows\b/.test(ua)) parts.push('Windows')
  else if (/\bMac OS X\b|\bMacintosh\b/.test(ua)) parts.push('macOS')
  else if (/\bCrOS\b/.test(ua)) parts.push('ChromeOS')
  else if (/\bLinux\b/.test(ua)) parts.push('Linux')

  // Model perangkat Android menempati token setelah "Android <versi>;".
  // Hanya token alfanumerik/spasi yang dipakai; sisanya (mis. "wv", "K")
  // dibuang supaya tidak muncul potongan tanpa arti.
  const model = /Android[^;]*;\s*([^;)]+?)(?:\s+Build\/|\)|;|$)/.exec(ua)?.[1]?.trim()
  if (model && model.length <= 20 && !/^(wv|K|Mobile|Tablet)$/i.test(model)) {
    parts.push(model)
  }

  return parts.length > 0 ? parts.join(' · ') : 'Perangkat tidak dikenal'
}
