import dayjs from 'dayjs'
import { supabase } from '../../lib/supabase'
import type { TaskSnapshot } from './types'

export const taskDate = () => dayjs().format('YYYY-MM-DD')

export async function fetchTaskCenter(): Promise<TaskSnapshot> {
  const { data, error } = await supabase.rpc('task_center')
  if (error) throw error
  return data as TaskSnapshot
}

export async function fetchTaskDismissals(): Promise<string[]> {
  const { data, error } = await supabase
    .from('task_dismissals')
    .select('task_key')
    .eq('task_date', taskDate())
  if (error) throw error
  return ((data ?? []) as { task_key: string }[]).map((row) => row.task_key)
}

export async function dismissTask(taskKey: string): Promise<void> {
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) throw new Error('Sesi tidak ditemukan')

  const { error } = await supabase.from('task_dismissals').upsert(
    {
      user_id: user.id,
      task_key: taskKey,
      task_date: taskDate(),
    },
    { onConflict: 'user_id,task_key,task_date', ignoreDuplicates: true },
  )
  if (error) throw error
}

export async function restoreTask(taskKey: string): Promise<void> {
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) throw new Error('Sesi tidak ditemukan')

  const { error } = await supabase
    .from('task_dismissals')
    .delete()
    .eq('user_id', user.id)
    .eq('task_key', taskKey)
    .eq('task_date', taskDate())
  if (error) throw error
}
