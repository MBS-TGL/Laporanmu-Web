import { supabase } from '../../../lib/supabase'
import { compressImage } from '../../../shared/utils/imageCompress'
import type { LogoSlot } from '../print/logo'

const BUCKET = 'report-logos'

function dataUrlToBlob(dataUrl: string): Blob {
  const [header, payload] = dataUrl.split(',')
  const mime = header.match(/data:([^;]+)/)?.[1] ?? 'image/jpeg'
  const binary = atob(payload)
  const bytes = new Uint8Array(binary.length)
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index)
  return new Blob([bytes], { type: mime })
}

/** Kompres lalu unggah logo ke bucket publik; mengembalikan URL publik. */
export async function uploadReportLogo(slot: LogoSlot, file: File): Promise<string> {
  const dataUrl = await compressImage(file)
  const blob = dataUrlToBlob(dataUrl)
  const extension = blob.type === 'image/png' ? 'png' : 'jpg'
  const path = `${slot}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${extension}`
  const { error } = await supabase.storage.from(BUCKET).upload(path, blob, {
    contentType: blob.type,
    cacheControl: '3600',
    upsert: false,
  })
  if (error) throw error
  const { data } = supabase.storage.from(BUCKET).getPublicUrl(path)
  return data.publicUrl
}
