const MAX_BYTES = 320 * 1024
const MAX_WIDTH = 640
const MAX_HEIGHT = 280

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = () => reject(new Error('Gagal membaca berkas gambar'))
    reader.readAsDataURL(file)
  })
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Format gambar tidak didukung'))
    img.src = src
  })
}

function base64Bytes(dataUrl: string): number {
  const base64 = dataUrl.split(',')[1] ?? ''
  return Math.round((base64.length * 3) / 4)
}

function render(img: HTMLImageElement, scale: number, preserveAlpha: boolean): string {
  const fit = Math.min(
    1,
    MAX_WIDTH / Math.max(1, img.naturalWidth),
    MAX_HEIGHT / Math.max(1, img.naturalHeight),
  )
  const factor = fit * scale
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(img.naturalWidth * factor))
  canvas.height = Math.max(1, Math.round(img.naturalHeight * factor))
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas tidak tersedia')
  if (!preserveAlpha) {
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
  }
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
  return preserveAlpha ? canvas.toDataURL('image/png') : canvas.toDataURL('image/jpeg', 0.85)
}

/** Kompres spesimen TTD; PNG dipertahankan transparansinya. */
export async function compressSignatureImage(file: File): Promise<string> {
  if (!/^image\/(png|jpeg|webp)$/.test(file.type)) {
    throw new Error('Gunakan gambar PNG, JPG, atau WEBP')
  }
  if (file.size > 3 * 1024 * 1024) throw new Error('Ukuran gambar maksimal 3 MB')

  const source = await readAsDataUrl(file)
  const img = await loadImage(source)
  const preserveAlpha = file.type === 'image/png'
  const scales = [1, 0.8, 0.65, 0.5, 0.4, 0.3]
  let fallback = ''

  for (const scale of scales) {
    const dataUrl = render(img, scale, preserveAlpha)
    if (!fallback) fallback = dataUrl
    if (base64Bytes(dataUrl) <= MAX_BYTES) return dataUrl
  }

  if (base64Bytes(fallback) > MAX_BYTES) {
    throw new Error('Gambar terlalu besar. Gunakan gambar yang lebih sederhana atau lebih kecil.')
  }
  return fallback
}
