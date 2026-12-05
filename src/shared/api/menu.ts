import { supabase } from '../../lib/supabase'

/**
 * Angka "butuh tindakan" per menu. Kunci mengikuti `NavItem.badge` di
 * `navItems.tsx`. RPC hanya mengembalikan kunci yang nilainya > 0.
 *
 * Sumber angka: RPC `nav_badges()` (0085, diperluas 0095). Sebagian besar
 * nilainya dibaca dari `task_center()` (0082) supaya sidebar dan Pusat Tugas
 * tidak pernah menampilkan angka berbeda. Jangan menambah query duplikat di
 * sini — tambahkan field di `task_center()` lalu petakan di `nav_badges()`.
 */
export type NavBadges = Record<string, number>

export async function fetchNavBadges(): Promise<NavBadges> {
  const { data, error } = await supabase.rpc('nav_badges')
  if (error) throw error
  return (data ?? {}) as NavBadges
}

export async function fetchMenuFavorites(): Promise<string[]> {
  const { data, error } = await supabase.from('menu_favorites').select('item_to')
  if (error) throw error
  return ((data ?? []) as { item_to: string }[]).map((row) => row.item_to)
}

export async function pinMenu(itemTo: string): Promise<void> {
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) throw new Error('Sesi tidak ditemukan')
  const { error } = await supabase
    .from('menu_favorites')
    .upsert({ user_id: user.id, item_to: itemTo }, { onConflict: 'user_id,item_to' })
  if (error) throw error
}

export async function unpinMenu(itemTo: string): Promise<void> {
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) throw new Error('Sesi tidak ditemukan')
  const { error } = await supabase
    .from('menu_favorites')
    .delete()
    .eq('user_id', user.id)
    .eq('item_to', itemTo)
  if (error) throw error
}
