export type ItemCondition = 'good' | 'light_damaged' | 'heavy_damaged' | 'lost'

export type MovementKind = 'in' | 'out' | 'damage' | 'loss' | 'adjustment'

export interface InventoryItem {
  id: string
  code: string | null
  name: string
  category: string | null
  quantity: number
  unit: string | null
  condition: ItemCondition
  location: string | null
  min_quantity: number
  acquired_at: string | null
  price: number | null
  source: string | null
  notes: string | null
  deleted_at: string | null
  created_at?: string
  updated_at?: string
}

export interface ItemFormValues {
  name: string
  code?: string
  category?: string
  quantity: number
  unit?: string
  condition: ItemCondition
  location?: string
  min_quantity: number
  acquired_at?: string
  price?: number
  source?: string
  notes?: string
}

// ─── Sarpras: tiket kerusakan & peminjaman aset (0131) ──────────────────────
export type AssetTicketPriority = 'low' | 'normal' | 'high' | 'urgent'
export type AssetTicketStatus = 'open' | 'in_progress' | 'resolved' | 'rejected'

export const TICKET_PRIORITY_LABEL: Record<AssetTicketPriority, string> = {
  low: 'Rendah',
  normal: 'Normal',
  high: 'Tinggi',
  urgent: 'Mendesak',
}

export const TICKET_STATUS_LABEL: Record<AssetTicketStatus, string> = {
  open: 'Baru',
  in_progress: 'Dikerjakan',
  resolved: 'Selesai',
  rejected: 'Ditolak',
}

export interface AssetTicket {
  id: string
  item_id: string | null
  title: string
  description: string | null
  priority: AssetTicketPriority
  status: AssetTicketStatus
  reported_at: string
  resolved_at: string | null
  resolution_note: string | null
  items?: { id: string; name: string } | null
}

export interface AssetTicketFormValues {
  item_id?: string
  title: string
  description?: string
  priority: AssetTicketPriority
}

export type AssetLoanStatus = 'borrowed' | 'returned'

export interface AssetLoan {
  id: string
  item_id: string
  borrower_id: string | null
  quantity: number
  borrowed_at: string
  due_date: string | null
  returned_at: string | null
  note: string | null
  status: AssetLoanStatus
  items?: { id: string; name: string } | null
  borrower?: { id: string; name: string } | null
}

export interface AssetLoanFormValues {
  item_id: string
  borrower_id?: string
  quantity: number
  borrowed_at: string
  due_date?: string
  note?: string
}

// ─── Pengadaan (0142) ──────────────────────────────────────────────────────
export type ProcurementStatus = 'draft' | 'submitted' | 'approved' | 'rejected' | 'purchased'

export const PROCUREMENT_STATUS_LABEL: Record<ProcurementStatus, string> = {
  draft: 'Draf',
  submitted: 'Diajukan',
  approved: 'Disetujui',
  rejected: 'Ditolak',
  purchased: 'Diterima',
}

export interface ProcurementItem {
  id: string
  item_name: string
  category: string | null
  quantity: number
  unit_price: number
  total: number
  received_at: string | null
}

export interface ProcurementRequest {
  id: string
  title: string
  description: string | null
  item_name: string
  category: string | null
  quantity: number
  unit_price: number
  total: number
  status: ProcurementStatus
  requested_at: string
  rkas_item_id: string | null
  rkas?: { label: string } | null
  requester?: { name: string } | null
  items?: ProcurementItem[]
}

export interface ProcurementItemInput {
  item_name: string
  category?: string
  quantity: number
  unit_price: number
}

export interface ProcurementFormValues {
  title: string
  description?: string
  rkas_item_id?: string
  items: ProcurementItemInput[]
}

// ─── Perawatan aset (0142) ─────────────────────────────────────────────────
export type MaintenanceStatus = 'scheduled' | 'done' | 'skipped'

export const MAINTENANCE_STATUS_LABEL: Record<MaintenanceStatus, string> = {
  scheduled: 'Terjadwal',
  done: 'Selesai',
  skipped: 'Dilewati',
}

export interface AssetMaintenance {
  id: string
  item_id: string
  title: string
  scheduled_at: string
  completed_at: string | null
  status: MaintenanceStatus
  assignee_id: string | null
  cost: number
  note: string | null
  items?: { name: string } | null
  assignee?: { name: string } | null
}

export interface MaintenanceFormValues {
  item_id: string
  title: string
  scheduled_at: string
  assignee_id?: string
  cost?: number
  note?: string
}
