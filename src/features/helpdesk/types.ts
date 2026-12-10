export type HelpdeskCategory = 'bug' | 'permintaan' | 'lainnya'
export type HelpdeskPriority = 'low' | 'normal' | 'high' | 'urgent'
export type HelpdeskStatus = 'open' | 'in_progress' | 'resolved' | 'closed'

export const HELPDESK_CATEGORY_LABEL: Record<HelpdeskCategory, string> = {
  bug: 'Gangguan',
  permintaan: 'Permintaan',
  lainnya: 'Lainnya',
}

export const HELPDESK_PRIORITY_LABEL: Record<HelpdeskPriority, string> = {
  low: 'Rendah',
  normal: 'Normal',
  high: 'Tinggi',
  urgent: 'Mendesak',
}

export const HELPDESK_STATUS_LABEL: Record<HelpdeskStatus, string> = {
  open: 'Baru',
  in_progress: 'Dikerjakan',
  resolved: 'Selesai',
  closed: 'Ditutup',
}

export interface HelpdeskTicket {
  id: string
  title: string
  description: string | null
  category: HelpdeskCategory
  priority: HelpdeskPriority
  status: HelpdeskStatus
  reported_at: string
  resolved_at: string | null
  resolution_note: string | null
  requester?: { id: string; name: string } | null
  assignee?: { id: string; name: string } | null
}

export interface HelpdeskFormValues {
  title: string
  description?: string
  category: HelpdeskCategory
  priority: HelpdeskPriority
}

export interface HelpdeskComment {
  id: string
  body: string
  created_at: string
  author?: { name: string } | null
}

export interface StaffOption {
  id: string
  name: string
  role: string
}
