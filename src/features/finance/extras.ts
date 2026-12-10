import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../../lib/supabase'
import { logAudit } from '../../shared/utils/auditLogger'

// ─── Tipe ───────────────────────────────────────────────────────────────────
export interface CoopProduct {
  id: string
  name: string
  sku: string | null
  price: number
  stock: number
  is_active: boolean
}

export interface CoopSale {
  id: string
  product_id: string
  quantity: number
  unit_price: number
  total: number
  sold_at: string
  note: string | null
  products?: { name: string } | null
  student?: { name: string } | null
}

export interface ZisDonation {
  id: string
  donor_name: string
  donor_type: 'wali' | 'santri' | 'umum'
  amount: number
  method: 'cash' | 'transfer'
  received_at: string
  note: string | null
}

export interface RkasItem {
  id: string
  category: string
  label: string
  planned_amount: number
  realized_amount: number
  started_at: string
  note: string | null
}

// ─── Koperasi: produk ──────────────────────────────────────────────────────
const PRODUCT_KEY = ['finance', 'coop-products']

export async function fetchCoopProducts(): Promise<CoopProduct[]> {
  const { data, error } = await supabase
    .from('coop_products')
    .select('id, name, sku, price, stock, is_active')
    .is('deleted_at', null)
    .order('name')
    .limit(500)
  if (error) throw error
  return (data ?? []) as CoopProduct[]
}

export function useCoopProducts() {
  return useQuery({ queryKey: PRODUCT_KEY, queryFn: fetchCoopProducts })
}

export function useCreateCoopProduct() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (values: { name: string; sku?: string; price: number; stock: number }) => {
      const { error } = await supabase.from('coop_products').insert({
        name: values.name.trim(),
        sku: values.sku?.trim() || null,
        price: values.price,
        stock: values.stock,
      })
      if (error) throw error
    },
    onSuccess: (_void, values) => {
      void qc.invalidateQueries({ queryKey: PRODUCT_KEY })
      void logAudit({
        action: 'INSERT',
        source: 'MASTER',
        tableName: 'coop_products',
        recordId: values.name,
      })
    },
  })
}

export function useDeleteCoopProduct() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('coop_products')
        .update({ deleted_at: new Date().toISOString() })
        .eq('id', id)
      if (error) throw error
    },
    onSuccess: (_void, id) => {
      void qc.invalidateQueries({ queryKey: PRODUCT_KEY })
      void logAudit({
        action: 'DELETE',
        source: 'MASTER',
        tableName: 'coop_products',
        recordId: id,
      })
    },
  })
}

// ─── Koperasi: penjualan ───────────────────────────────────────────────────
const SALE_KEY = ['finance', 'coop-sales']

export async function fetchCoopSales(): Promise<CoopSale[]> {
  const { data, error } = await supabase
    .from('coop_sales')
    .select('id, product_id, quantity, unit_price, total, sold_at, note, products:coop_products(name), student:students(name)')
    .is('deleted_at', null)
    .order('sold_at', { ascending: false })
    .limit(500)
  if (error) throw error
  return (data ?? []) as unknown as CoopSale[]
}

export function useCoopSales() {
  return useQuery({ queryKey: SALE_KEY, queryFn: fetchCoopSales })
}

export interface CoopCheckoutValues {
  product_id: string
  quantity: number
  student_id?: string | null
  use_savings: boolean
  sold_at: string
  note?: string
}

/**
 * Checkout lewat RPC: harga diambil dari server, stok dikurangi, dan bila
 * `use_savings` aktif tabungan santri dipotong dalam transaksi yang sama.
 */
export async function checkoutCoop(
  values: CoopCheckoutValues,
): Promise<{ total: number; savings_balance: number | null }> {
  const { data, error } = await supabase.rpc('coop_checkout', {
    p_product_id: values.product_id,
    p_quantity: values.quantity,
    p_student_id: values.student_id ?? null,
    p_use_savings: values.use_savings,
    p_note: values.note?.trim() || null,
    p_sold_at: values.sold_at,
  })
  if (error) throw error
  return data as { total: number; savings_balance: number | null }
}

export function useCoopCheckout() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (values: CoopCheckoutValues) => checkoutCoop(values),
    onSuccess: (_data, values) => {
      void qc.invalidateQueries({ queryKey: SALE_KEY })
      void qc.invalidateQueries({ queryKey: PRODUCT_KEY })
      void qc.invalidateQueries({ queryKey: ['savings'] })
      void qc.invalidateQueries({ queryKey: ['dashboard'] })
      void logAudit({
        action: 'INSERT',
        source: 'MASTER',
        tableName: 'coop_sales',
        recordId: values.product_id,
        newData: { quantity: values.quantity, use_savings: values.use_savings },
      })
    },
  })
}

// ─── ZIS ───────────────────────────────────────────────────────────────────
const ZIS_KEY = ['finance', 'zis']

export async function fetchZisDonations(): Promise<ZisDonation[]> {
  const { data, error } = await supabase
    .from('zis_donations')
    .select('id, donor_name, donor_type, amount, method, received_at, note')
    .is('deleted_at', null)
    .order('received_at', { ascending: false })
    .limit(500)
  if (error) throw error
  return (data ?? []) as ZisDonation[]
}

export function useZisDonations() {
  return useQuery({ queryKey: ZIS_KEY, queryFn: fetchZisDonations })
}

export function useCreateZisDonation() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (values: {
      donor_name: string
      donor_type: ZisDonation['donor_type']
      amount: number
      method: ZisDonation['method']
      received_at: string
      note?: string
    }) => {
      const { error } = await supabase.from('zis_donations').insert({
        donor_name: values.donor_name.trim(),
        donor_type: values.donor_type,
        amount: values.amount,
        method: values.method,
        received_at: values.received_at,
        note: values.note?.trim() || null,
      })
      if (error) throw error
    },
    onSuccess: (_void, values) => {
      void qc.invalidateQueries({ queryKey: ZIS_KEY })
      void logAudit({
        action: 'INSERT',
        source: 'MASTER',
        tableName: 'zis_donations',
        recordId: values.donor_name,
        newData: { amount: values.amount },
      })
    },
  })
}

// ─── RKAS ──────────────────────────────────────────────────────────────────
const RKAS_KEY = ['finance', 'rkas']

export async function fetchRkasItems(): Promise<RkasItem[]> {
  const { data, error } = await supabase
    .from('rkas_items')
    .select('id, category, label, planned_amount, realized_amount, started_at, note')
    .is('deleted_at', null)
    .order('started_at', { ascending: false })
    .limit(500)
  if (error) throw error
  return (data ?? []) as RkasItem[]
}

export function useRkasItems() {
  return useQuery({ queryKey: RKAS_KEY, queryFn: fetchRkasItems })
}

export function useCreateRkasItem() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (values: {
      category: string
      label: string
      planned_amount: number
      started_at: string
      note?: string
    }) => {
      const { error } = await supabase.from('rkas_items').insert({
        category: values.category.trim() || 'operasional',
        label: values.label.trim(),
        planned_amount: values.planned_amount,
        started_at: values.started_at,
        note: values.note?.trim() || null,
      })
      if (error) throw error
    },
    onSuccess: (_void, values) => {
      void qc.invalidateQueries({ queryKey: RKAS_KEY })
      void logAudit({
        action: 'INSERT',
        source: 'MASTER',
        tableName: 'rkas_items',
        recordId: values.label,
      })
    },
  })
}

export function useUpdateRkasRealized() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: { id: string; realized_amount: number }) => {
      const { error } = await supabase
        .from('rkas_items')
        .update({ realized_amount: input.realized_amount })
        .eq('id', input.id)
      if (error) throw error
    },
    onSuccess: (_void, input) => {
      void qc.invalidateQueries({ queryKey: RKAS_KEY })
      void logAudit({
        action: 'UPDATE',
        source: 'MASTER',
        tableName: 'rkas_items',
        recordId: input.id,
        newData: { realized_amount: input.realized_amount },
      })
    },
  })
}
