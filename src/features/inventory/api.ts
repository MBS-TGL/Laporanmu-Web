import { supabase } from '../../lib/supabase'
import type {
  AssetLoan,
  AssetLoanFormValues,
  AssetMaintenance,
  AssetTicket,
  AssetTicketFormValues,
  AssetTicketStatus,
  ItemFormValues,
  InventoryItem,
  MaintenanceFormValues,
  MaintenanceStatus,
  ProcurementFormValues,
  ProcurementRequest,
  ProcurementStatus,
} from './types'

export async function fetchItems(): Promise<InventoryItem[]> {
  const { data, error } = await supabase
    .from('inventory_items')
    .select('*')
    .is('deleted_at', null)
    .order('name')
    .limit(1000)
  if (error) throw error
  return (data ?? []) as InventoryItem[]
}

export async function createItem(values: ItemFormValues): Promise<InventoryItem> {
  const { data, error } = await supabase
    .from('inventory_items')
    .insert({
      name: values.name.trim(),
      code: values.code?.trim() || null,
      category: values.category?.trim() || null,
      quantity: values.quantity ?? 0,
      unit: values.unit?.trim() || null,
      condition: values.condition,
      location: values.location?.trim() || null,
      min_quantity: values.min_quantity ?? 0,
      acquired_at: values.acquired_at || null,
      price: values.price ?? null,
      source: values.source?.trim() || null,
      notes: values.notes?.trim() || null,
    })
    .select('*')
    .single()
  if (error) throw error
  return data as InventoryItem
}

export async function updateItem(id: string, values: ItemFormValues): Promise<InventoryItem> {
  // Stok berjalan dikelola lewat inventory_movements; form edit tidak
  // mengirim quantity (field disabled), jadi jangan menimpanya dengan 0.
  const payload: Record<string, unknown> = {
    name: values.name.trim(),
    code: values.code?.trim() || null,
    category: values.category?.trim() || null,
    unit: values.unit?.trim() || null,
    condition: values.condition,
    location: values.location?.trim() || null,
    min_quantity: values.min_quantity ?? 0,
    acquired_at: values.acquired_at || null,
    price: values.price ?? null,
    source: values.source?.trim() || null,
    notes: values.notes?.trim() || null,
  }
  if (values.quantity !== undefined) payload.quantity = values.quantity

  const { data, error } = await supabase
    .from('inventory_items')
    .update(payload)
    .eq('id', id)
    .select('*')
    .single()
  if (error) throw error
  return data as InventoryItem
}

export async function softDeleteItem(id: string): Promise<void> {
  const { error } = await supabase
    .from('inventory_items')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', id)
  if (error) throw error
}

export async function itemCodeExists(code: string, excludeId?: string): Promise<boolean> {
  let query = supabase
    .from('inventory_items')
    .select('id', { count: 'exact', head: true })
    .eq('code', code)
    .is('deleted_at', null)
  if (excludeId) query = query.neq('id', excludeId)
  const { count, error } = await query
  if (error) throw error
  return (count ?? 0) > 0
}

// ─── Mutasi stok (0069) ─────────────────────────────────────────────────────
// quantity TIDAK lagi diedit langsung di form; perubahan lewat ledger
// inventory_movements agar ada riwayat masuk/keluar/rusak/hilang.

export type MovementKind = 'in' | 'out' | 'damage' | 'loss' | 'adjustment'

export const MOVEMENT_LABEL: Record<MovementKind, string> = {
  in: 'Barang Masuk',
  out: 'Barang Keluar',
  damage: 'Rusak',
  loss: 'Hilang',
  adjustment: 'Penyesuaian Stok',
}

export interface InventoryMovement {
  id: string
  item_id: string
  kind: MovementKind
  quantity: number
  note: string | null
  actor_id: string | null
  created_at: string
  profiles?: { name: string } | null
}

export async function fetchMovements(itemId: string): Promise<InventoryMovement[]> {
  const { data, error } = await supabase
    .from('inventory_movements')
    .select('id, item_id, kind, quantity, note, actor_id, created_at, profiles(name)')
    .eq('item_id', itemId)
    .order('created_at', { ascending: false })
    .limit(200)
  if (error) throw error
  return (data ?? []) as unknown as InventoryMovement[]
}

/** Riwayat mutasi lintas barang — bukan per item, untuk tab "Riwayat Mutasi". */
export interface InventoryMovementRow extends InventoryMovement {
  inventory_items?: { name: string } | null
}

export async function fetchAllMovements(limit = 300): Promise<InventoryMovementRow[]> {
  const { data, error } = await supabase
    .from('inventory_movements')
    .select('id, item_id, kind, quantity, note, actor_id, created_at, profiles(name), inventory_items(name)')
    .order('created_at', { ascending: false })
    .limit(limit)
  if (error) throw error
  return (data ?? []) as unknown as InventoryMovementRow[]
}

// ─────────────────────────────────────────────────────────────
// Sarpras: tiket kerusakan (0131)
// ─────────────────────────────────────────────────────────────
const TICKET_SELECT =
  'id, item_id, title, description, priority, status, reported_at, resolved_at, resolution_note, items:inventory_items(id, name)'

export async function fetchAssetTickets(): Promise<AssetTicket[]> {
  const { data, error } = await supabase
    .from('asset_tickets')
    .select(TICKET_SELECT)
    .is('deleted_at', null)
    .order('reported_at', { ascending: false })
    .limit(500)
  if (error) throw error
  return (data ?? []) as unknown as AssetTicket[]
}

export async function createAssetTicket(values: AssetTicketFormValues): Promise<void> {
  const { error } = await supabase.from('asset_tickets').insert({
    item_id: values.item_id || null,
    title: values.title.trim(),
    description: values.description?.trim() || null,
    priority: values.priority,
  })
  if (error) throw error
}

export async function setAssetTicketStatus(
  id: string,
  status: AssetTicketStatus,
  resolutionNote?: string | null,
): Promise<void> {
  const { error } = await supabase
    .from('asset_tickets')
    .update({
      status,
      resolved_at: status === 'resolved' || status === 'rejected' ? new Date().toISOString() : null,
      resolution_note: resolutionNote?.trim() || null,
    })
    .eq('id', id)
  if (error) throw error
}

export async function softDeleteAssetTicket(id: string): Promise<void> {
  const { error } = await supabase
    .from('asset_tickets')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', id)
  if (error) throw error
}

// ─────────────────────────────────────────────────────────────
// Sarpras: peminjaman aset (0131)
// ─────────────────────────────────────────────────────────────
const ASSET_LOAN_SELECT =
  'id, item_id, borrower_id, quantity, borrowed_at, due_date, returned_at, note, status, items:inventory_items(id, name), borrower:employees(id, name)'

export async function fetchAssetLoans(): Promise<AssetLoan[]> {
  const { data, error } = await supabase
    .from('asset_loans')
    .select(ASSET_LOAN_SELECT)
    .is('deleted_at', null)
    .order('borrowed_at', { ascending: false })
    .limit(500)
  if (error) throw error
  return (data ?? []) as unknown as AssetLoan[]
}

export async function createAssetLoan(values: AssetLoanFormValues): Promise<void> {
  const { error } = await supabase.from('asset_loans').insert({
    item_id: values.item_id,
    borrower_id: values.borrower_id || null,
    quantity: values.quantity,
    borrowed_at: values.borrowed_at,
    due_date: values.due_date || null,
    note: values.note?.trim() || null,
  })
  if (error) throw error
}

export async function returnAssetLoan(id: string, returnedAt: string): Promise<void> {
  const { error } = await supabase
    .from('asset_loans')
    .update({ status: 'returned', returned_at: returnedAt })
    .eq('id', id)
  if (error) throw error
}

export async function softDeleteAssetLoan(id: string): Promise<void> {
  const { error } = await supabase
    .from('asset_loans')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', id)
  if (error) throw error
}

export async function createMovement(input: {
  itemId: string
  kind: MovementKind
  quantity: number
  note?: string | null
  actorId: string | null
}): Promise<void> {
  const { error } = await supabase.from('inventory_movements').insert({
    item_id: input.itemId,
    kind: input.kind,
    quantity: input.quantity,
    note: input.note?.trim() || null,
    actor_id: input.actorId,
  })
  if (error) throw error
}

// ─────────────────────────────────────────────────────────────
// Pengadaan (0142)
// ─────────────────────────────────────────────────────────────
const PROCUREMENT_SELECT =
  'id, title, description, item_name, category, quantity, unit_price, total, status, requested_at, rkas_item_id, rkas:rkas_items(label), requester:profiles(name), items:procurement_items(id, item_name, category, quantity, unit_price, total, received_at)'

export async function fetchProcurementRequests(): Promise<ProcurementRequest[]> {
  const { data, error } = await supabase
    .from('procurement_requests')
    .select(PROCUREMENT_SELECT)
    .is('deleted_at', null)
    .order('requested_at', { ascending: false })
    .limit(500)
  if (error) throw error
  return (data ?? []) as unknown as ProcurementRequest[]
}

export async function createProcurementRequest(values: ProcurementFormValues): Promise<void> {
  const { data: userData } = await supabase.auth.getUser()
  const items = values.items.map((item) => {
    const quantity = Math.max(1, Number(item.quantity) || 1)
    const unitPrice = Number(item.unit_price) || 0
    return {
      item_name: item.item_name.trim(),
      category: item.category?.trim() || null,
      quantity,
      unit_price: unitPrice,
      total: quantity * unitPrice,
    }
  })

  const total = items.reduce((sum, item) => sum + item.total, 0)
  const quantity = items.reduce((sum, item) => sum + item.quantity, 0)
  const first = items[0]

  const { data, error } = await supabase
    .from('procurement_requests')
    .insert({
      title: values.title.trim(),
      description: values.description?.trim() || null,
      item_name: first?.item_name ?? values.title.trim(),
      category: first?.category ?? null,
      quantity,
      unit_price: first?.unit_price ?? 0,
      total,
      rkas_item_id: values.rkas_item_id || null,
      status: 'submitted',
      requested_by: userData.user?.id ?? null,
    })
    .select('id')
    .single()
  if (error) throw error

  const requestId = (data as { id: string }).id
  const { error: itemsError } = await supabase
    .from('procurement_items')
    .insert(items.map((item) => ({ ...item, request_id: requestId })))

  if (itemsError) {
    // Jangan tinggalkan usulan tanpa barang — soft delete, bukan hard delete.
    await supabase
      .from('procurement_requests')
      .update({ deleted_at: new Date().toISOString() })
      .eq('id', requestId)
    throw itemsError
  }
}

export async function setProcurementStatus(
  id: string,
  status: ProcurementStatus,
): Promise<void> {
  const { data: userData } = await supabase.auth.getUser()
  const approved = status === 'approved' || status === 'rejected'
  const { error } = await supabase
    .from('procurement_requests')
    .update({
      status,
      approved_by: approved ? userData.user?.id ?? null : null,
      approved_at: approved ? new Date().toISOString() : null,
    })
    .eq('id', id)
  if (error) throw error
}

export async function receiveProcurement(id: string, itemIds?: string[]): Promise<void> {
  const { error } = await supabase.rpc('procurement_receive', {
    p_id: id,
    p_item_ids: itemIds && itemIds.length > 0 ? itemIds : null,
  })
  if (error) throw error
}

/** Ubah usulan yang belum disetujui: induk + ganti seluruh baris barang. */
export async function updateProcurementRequest(
  id: string,
  values: ProcurementFormValues,
): Promise<void> {
  const items = values.items.map((item) => {
    const quantity = Math.max(1, Number(item.quantity) || 1)
    const unitPrice = Number(item.unit_price) || 0
    return {
      item_name: item.item_name.trim(),
      category: item.category?.trim() || null,
      quantity,
      unit_price: unitPrice,
      total: quantity * unitPrice,
    }
  })
  const total = items.reduce((sum, item) => sum + item.total, 0)
  const quantity = items.reduce((sum, item) => sum + item.quantity, 0)
  const first = items[0]

  const { error } = await supabase
    .from('procurement_requests')
    .update({
      title: values.title.trim(),
      description: values.description?.trim() || null,
      item_name: first?.item_name ?? values.title.trim(),
      category: first?.category ?? null,
      quantity,
      unit_price: first?.unit_price ?? 0,
      total,
      rkas_item_id: values.rkas_item_id || null,
    })
    .eq('id', id)
  if (error) throw error

  const { error: deleteError } = await supabase
    .from('procurement_items')
    .delete()
    .eq('request_id', id)
  if (deleteError) throw deleteError

  const { error: insertError } = await supabase
    .from('procurement_items')
    .insert(items.map((item) => ({ ...item, request_id: id })))
  if (insertError) throw insertError
}

export async function softDeleteProcurement(id: string): Promise<void> {
  const { error } = await supabase
    .from('procurement_requests')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', id)
  if (error) throw error
}

// ─────────────────────────────────────────────────────────────
// Perawatan aset (0142)
// ─────────────────────────────────────────────────────────────
const MAINTENANCE_SELECT =
  'id, item_id, title, scheduled_at, completed_at, status, assignee_id, cost, note, items:inventory_items(name), assignee:employees(name)'

export async function fetchAssetMaintenance(): Promise<AssetMaintenance[]> {
  const { data, error } = await supabase
    .from('asset_maintenance')
    .select(MAINTENANCE_SELECT)
    .is('deleted_at', null)
    .order('scheduled_at', { ascending: true })
    .limit(500)
  if (error) throw error
  return (data ?? []) as unknown as AssetMaintenance[]
}

export async function createAssetMaintenance(values: MaintenanceFormValues): Promise<void> {
  const { error } = await supabase.from('asset_maintenance').insert({
    item_id: values.item_id,
    title: values.title.trim(),
    scheduled_at: values.scheduled_at,
    assignee_id: values.assignee_id || null,
    cost: Number(values.cost) || 0,
    note: values.note?.trim() || null,
  })
  if (error) throw error
}

export async function setMaintenanceStatus(
  id: string,
  status: MaintenanceStatus,
): Promise<void> {
  const { error } = await supabase
    .from('asset_maintenance')
    .update({
      status,
      completed_at: status === 'done' ? new Date().toISOString() : null,
    })
    .eq('id', id)
  if (error) throw error
}

export async function softDeleteMaintenance(id: string): Promise<void> {
  const { error } = await supabase
    .from('asset_maintenance')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', id)
  if (error) throw error
}
