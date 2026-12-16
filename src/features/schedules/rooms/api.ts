import { supabase } from '../../../lib/supabase'
import { softDelete, softDeleteMany } from '../../../shared/api/crud'
import type { Room, RoomFormValues } from './types'

export async function fetchRooms(): Promise<Room[]> {
  const { data, error } = await supabase
    .from('rooms')
    .select('*')
    .is('deleted_at', null)
    .order('name')
  if (error) throw error
  return (data ?? []) as Room[]
}

export async function createRoom(values: RoomFormValues): Promise<Room> {
  const { data, error } = await supabase
    .from('rooms')
    .insert({
      name: values.name.trim(),
      code: values.code?.trim() || null,
      capacity: values.capacity ?? null,
      notes: values.notes?.trim() || null,
      is_active: values.is_active,
    })
    .select('*')
    .single()
  if (error) throw error
  return data as Room
}

export async function updateRoom(id: string, values: RoomFormValues): Promise<Room> {
  const { data, error } = await supabase
    .from('rooms')
    .update({
      name: values.name.trim(),
      code: values.code?.trim() || null,
      capacity: values.capacity ?? null,
      notes: values.notes?.trim() || null,
      is_active: values.is_active,
    })
    .eq('id', id)
    .select('*')
    .single()
  if (error) throw error
  return data as Room
}

export async function softDeleteRoom(id: string): Promise<void> {
  return softDelete('rooms', id)
}

export async function softDeleteRooms(ids: string[]): Promise<void> {
  return softDeleteMany('rooms', ids)
}

export async function setRoomsActive(ids: string[], isActive: boolean): Promise<void> {
  if (ids.length === 0) return
  const { error } = await supabase.from('rooms').update({ is_active: isActive }).in('id', ids)
  if (error) throw error
}
