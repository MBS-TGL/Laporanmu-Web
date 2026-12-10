import { supabase } from '../../lib/supabase'
import type {
  HelpdeskComment,
  HelpdeskFormValues,
  HelpdeskStatus,
  HelpdeskTicket,
  StaffOption,
} from './types'

const SELECT =
  'id, title, description, category, priority, status, reported_at, resolved_at, resolution_note, requester:profiles!helpdesk_tickets_requester_id_fkey(id, name), assignee:profiles!helpdesk_tickets_assigned_to_fkey(id, name)'

export async function fetchHelpdeskTickets(): Promise<HelpdeskTicket[]> {
  const { data, error } = await supabase
    .from('helpdesk_tickets')
    .select(SELECT)
    .is('deleted_at', null)
    .order('reported_at', { ascending: false })
    .limit(500)
  if (error) throw error
  return (data ?? []) as unknown as HelpdeskTicket[]
}

export async function createHelpdeskTicket(values: HelpdeskFormValues): Promise<void> {
  const { data: userData } = await supabase.auth.getUser()
  const { error } = await supabase.from('helpdesk_tickets').insert({
    title: values.title.trim(),
    description: values.description?.trim() || null,
    category: values.category,
    priority: values.priority,
    requester_id: userData.user?.id ?? null,
  })
  if (error) throw error
}

export async function setHelpdeskStatus(
  id: string,
  status: HelpdeskStatus,
  note?: string | null,
): Promise<void> {
  const { error } = await supabase
    .from('helpdesk_tickets')
    .update({
      status,
      resolved_at: status === 'resolved' || status === 'closed' ? new Date().toISOString() : null,
      resolution_note: note?.trim() || null,
    })
    .eq('id', id)
  if (error) throw error
}

export async function softDeleteHelpdeskTicket(id: string): Promise<void> {
  const { error } = await supabase
    .from('helpdesk_tickets')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', id)
  if (error) throw error
}

// ─────────────────────────────────────────────────────────────
// Penugasan & komentar (0140)
// ─────────────────────────────────────────────────────────────
export async function fetchStaffOptions(): Promise<StaffOption[]> {
  const { data, error } = await supabase
    .from('profiles')
    .select('id, name, role')
    .neq('role', 'pending')
    .order('name')
  if (error) throw error
  return (data ?? []) as StaffOption[]
}

export async function assignHelpdeskTicket(id: string, profileId: string | null): Promise<void> {
  const { error } = await supabase
    .from('helpdesk_tickets')
    .update({ assigned_to: profileId })
    .eq('id', id)
  if (error) throw error
}

export async function fetchHelpdeskComments(ticketId: string): Promise<HelpdeskComment[]> {
  const { data, error } = await supabase
    .from('helpdesk_comments')
    .select('id, body, created_at, author:profiles(name)')
    .eq('ticket_id', ticketId)
    .is('deleted_at', null)
    .order('created_at')
  if (error) throw error
  return (data ?? []) as unknown as HelpdeskComment[]
}

export async function addHelpdeskComment(ticketId: string, body: string): Promise<void> {
  const { data: userData } = await supabase.auth.getUser()
  const { error } = await supabase.from('helpdesk_comments').insert({
    ticket_id: ticketId,
    author_id: userData.user?.id ?? null,
    body: body.trim(),
  })
  if (error) throw error
}

export async function softDeleteHelpdeskComment(id: string): Promise<void> {
  const { error } = await supabase
    .from('helpdesk_comments')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', id)
  if (error) throw error
}
