import { supabase } from '../../lib/supabase'

const BUCKET = 'achievement-files'
const MAX_BYTES = 5 * 1024 * 1024
const ACCEPTED = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf']

/** Validasi yang sama dipakai form sebelum unggah, supaya pesan muncul lebih awal. */
export function validateAchievementFile(file: File): string | null {
  if (file.size > MAX_BYTES) return 'Ukuran lampiran maksimal 5 MB.'
  if (!ACCEPTED.includes(file.type)) return 'Lampiran harus JPG, PNG, WebP, atau PDF.'
  return null
}

/** Unggah lampiran prestasi ke bucket publik; mengembalikan URL publiknya. */
export async function uploadAchievementFile(file: File): Promise<string> {
  const invalid = validateAchievementFile(file)
  if (invalid) throw new Error(invalid)

  const extension = file.name.split('.').pop()?.toLowerCase().replace(/[^a-z0-9]/g, '') || 'bin'
  const path = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${extension.slice(0, 5)}`
  const { error } = await supabase.storage.from(BUCKET).upload(path, file, {
    contentType: file.type,
    cacheControl: '3600',
    upsert: false,
  })
  if (error) {
    throw new Error(
      /bucket/i.test(error.message)
        ? 'Bucket lampiran belum tersedia. Jalankan migrasi 0159 lalu coba lagi.'
        : error.message,
    )
  }
  const { data } = supabase.storage.from(BUCKET).getPublicUrl(path)
  return data.publicUrl
}

/** Nama berkas untuk ditampilkan dari URL lampiran yang sudah tersimpan. */
export function attachmentName(url: string): string {
  try {
    const name = decodeURIComponent(new URL(url).pathname.split('/').pop() ?? '')
    return name || 'Lampiran'
  } catch {
    return 'Lampiran'
  }
}

const IMAGE_EXTENSIONS = ['jpg', 'jpeg', 'png', 'webp']

/**
 * Jenis lampiran dari ekstensi URL publik, dipakai memilih antara thumbnail
 * gambar dan kartu berkas. URL tanpa ekstensi dikenal diperlakukan sebagai
 * berkas biasa supaya tidak ada <img> rusak.
 */
export function attachmentKind(url: string): 'image' | 'pdf' | 'other' {
  try {
    const extension = new URL(url).pathname.split('.').pop()?.toLowerCase() ?? ''
    if (IMAGE_EXTENSIONS.includes(extension)) return 'image'
    if (extension === 'pdf') return 'pdf'
  } catch {
    // URL tidak valid: jatuh ke berkas biasa
  }
  return 'other'
}
