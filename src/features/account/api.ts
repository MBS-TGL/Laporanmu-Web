import { supabase } from '../../lib/supabase'
import { compressImage } from '../../shared/utils/imageCompress'

const AVATAR_BUCKET = 'avatars'

export interface MyProfileInput {
  name: string
  phone: string | null
  avatarUrl: string | null
}

export async function updateMyProfile(input: MyProfileInput): Promise<void> {
  const { error } = await supabase.rpc('update_my_profile', {
    p_name: input.name,
    p_phone: input.phone,
    p_avatar_url: input.avatarUrl,
  })
  if (error) throw error
}

/**
 * Kompres di klien lalu unggah ke bucket `avatars` pada folder user.
 * URL publik diberi query versi agar cache browser tidak menahan foto lama.
 */
export async function uploadMyAvatar(userId: string, file: File): Promise<string> {
  const dataUrl = await compressImage(file)
  const blob = await (await fetch(dataUrl)).blob()
  const path = `${userId}/avatar.jpg`

  const { error } = await supabase.storage.from(AVATAR_BUCKET).upload(path, blob, {
    contentType: 'image/jpeg',
    cacheControl: '3600',
    upsert: true,
  })
  if (error) throw error

  const { data } = supabase.storage.from(AVATAR_BUCKET).getPublicUrl(path)
  return `${data.publicUrl}?v=${Date.now()}`
}

export async function changePassword(
  email: string,
  currentPassword: string,
  newPassword: string,
): Promise<void> {
  const { error: verifyError } = await supabase.auth.signInWithPassword({
    email,
    password: currentPassword,
  })
  if (verifyError) throw new Error('Kata sandi saat ini salah')

  const { error } = await supabase.auth.updateUser({ password: newPassword })
  if (error) throw error
}

export async function signOutEverywhere(): Promise<void> {
  const { error } = await supabase.auth.signOut({ scope: 'global' })
  if (error) throw error
}
