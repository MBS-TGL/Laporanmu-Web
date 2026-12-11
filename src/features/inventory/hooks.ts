import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { logAudit } from '../../shared/utils/auditLogger'
import { createItem, createMovement, fetchAllMovements, fetchItems, fetchMovements, softDeleteItem, updateItem } from './api'
import {
  createAssetLoan,
  createAssetMaintenance,
  createAssetTicket,
  createProcurementRequest,
  fetchAssetLoans,
  fetchAssetMaintenance,
  fetchAssetTickets,
  fetchProcurementRequests,
  receiveProcurement,
  returnAssetLoan,
  setAssetTicketStatus,
  setMaintenanceStatus,
  setProcurementStatus,
  softDeleteAssetLoan,
  softDeleteAssetTicket,
  softDeleteMaintenance,
  softDeleteProcurement,
  updateProcurementRequest,
} from './api'
import type {
  AssetLoanFormValues,
  AssetTicketFormValues,
  AssetTicketStatus,
  ItemFormValues,
  MaintenanceFormValues,
  MaintenanceStatus,
  MovementKind,
  ProcurementFormValues,
  ProcurementStatus,
} from './types'

export function useItems() {
  return useQuery({
    queryKey: ['inventory', 'list'],
    queryFn: fetchItems,
  })
}

export function useCreateItem() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (values: ItemFormValues) => createItem(values),
    onSuccess: (item) => {
      void logAudit({
        action: 'INSERT',
        source: 'MASTER',
        tableName: 'inventory_items',
        recordId: item.id,
        newData: { name: item.name, quantity: item.quantity },
      })
      void qc.invalidateQueries({ queryKey: ['inventory'] })
      void qc.invalidateQueries({ queryKey: ['dashboard'] })
    },
  })
}

export function useUpdateItem() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, values }: { id: string; values: ItemFormValues }) => updateItem(id, values),
    onSuccess: (item) => {
      void logAudit({
        action: 'UPDATE',
        source: 'MASTER',
        tableName: 'inventory_items',
        recordId: item.id,
      })
      void qc.invalidateQueries({ queryKey: ['inventory'] })
    },
  })
}

export function useDeleteItem() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => softDeleteItem(id),
    onSuccess: (_data, id) => {
      void logAudit({ action: 'DELETE', source: 'MASTER', tableName: 'inventory_items', recordId: id })
      void qc.invalidateQueries({ queryKey: ['inventory'] })
      void qc.invalidateQueries({ queryKey: ['dashboard'] })
    },
  })
}

export function useMovements(itemId: string | null) {
  return useQuery({
    queryKey: ['inventory', 'movements', itemId],
    queryFn: () => fetchMovements(itemId as string),
    enabled: Boolean(itemId),
  })
}

/** Riwayat mutasi lintas barang (tab "Riwayat Mutasi"). */
export function useAllMovements() {
  return useQuery({
    queryKey: ['inventory', 'movements', 'all'],
    queryFn: () => fetchAllMovements(),
  })
}

export function useCreateMovement() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (input: { itemId: string; kind: MovementKind; quantity: number; note?: string | null; actorId: string | null }) =>
      createMovement(input),
    onSuccess: (_d, input) => {
      void logAudit({
        action: 'UPDATE',
        source: 'MASTER',
        tableName: 'inventory_movements',
        recordId: input.itemId,
        newData: { kind: input.kind, quantity: input.quantity },
      })
      void qc.invalidateQueries({ queryKey: ['inventory'] })
      void qc.invalidateQueries({ queryKey: ['dashboard'] })
    },
  })
}

// ─── Sarpras: tiket kerusakan (0131) ────────────────────────────────────────
const TICKET_KEY = ['inventory', 'tickets']

export function useAssetTickets() {
  return useQuery({ queryKey: TICKET_KEY, queryFn: fetchAssetTickets })
}

export function useCreateAssetTicket() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (values: AssetTicketFormValues) => createAssetTicket(values),
    onSuccess: (_void, values) => {
      void qc.invalidateQueries({ queryKey: TICKET_KEY })
      void logAudit({
        action: 'INSERT',
        source: 'MASTER',
        tableName: 'asset_tickets',
        recordId: values.title,
        newData: { priority: values.priority },
      })
    },
  })
}

export function useSetAssetTicketStatus() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (input: { id: string; status: AssetTicketStatus; note?: string | null }) =>
      setAssetTicketStatus(input.id, input.status, input.note),
    onSuccess: (_void, input) => {
      void qc.invalidateQueries({ queryKey: TICKET_KEY })
      void logAudit({
        action: 'UPDATE',
        source: 'MASTER',
        tableName: 'asset_tickets',
        recordId: input.id,
        newData: { status: input.status },
      })
    },
  })
}

export function useDeleteAssetTicket() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => softDeleteAssetTicket(id),
    onSuccess: (_void, id) => {
      void qc.invalidateQueries({ queryKey: TICKET_KEY })
      void logAudit({ action: 'DELETE', source: 'MASTER', tableName: 'asset_tickets', recordId: id })
    },
  })
}

// ─── Sarpras: peminjaman aset (0131) ────────────────────────────────────────
const ASSET_LOAN_KEY = ['inventory', 'asset-loans']

export function useAssetLoans() {
  return useQuery({ queryKey: ASSET_LOAN_KEY, queryFn: fetchAssetLoans })
}

export function useCreateAssetLoan() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (values: AssetLoanFormValues) => createAssetLoan(values),
    onSuccess: (_void, values) => {
      void qc.invalidateQueries({ queryKey: ASSET_LOAN_KEY })
      void qc.invalidateQueries({ queryKey: ['inventory'] })
      void qc.invalidateQueries({ queryKey: ['dashboard'] })
      void logAudit({
        action: 'INSERT',
        source: 'MASTER',
        tableName: 'asset_loans',
        recordId: values.item_id,
        newData: { quantity: values.quantity },
      })
    },
  })
}

export function useReturnAssetLoan() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (input: { id: string; returnedAt: string }) =>
      returnAssetLoan(input.id, input.returnedAt),
    onSuccess: (_void, input) => {
      void qc.invalidateQueries({ queryKey: ASSET_LOAN_KEY })
      void qc.invalidateQueries({ queryKey: ['inventory'] })
      void qc.invalidateQueries({ queryKey: ['dashboard'] })
      void logAudit({
        action: 'UPDATE',
        source: 'MASTER',
        tableName: 'asset_loans',
        recordId: input.id,
        newData: { status: 'returned' },
      })
    },
  })
}

export function useDeleteAssetLoan() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => softDeleteAssetLoan(id),
    onSuccess: (_void, id) => {
      void qc.invalidateQueries({ queryKey: ASSET_LOAN_KEY })
      void qc.invalidateQueries({ queryKey: ['inventory'] })
      void logAudit({ action: 'DELETE', source: 'MASTER', tableName: 'asset_loans', recordId: id })
    },
  })
}

// ─── Pengadaan (0142) ──────────────────────────────────────────────────────
const PROCUREMENT_KEY = ['inventory', 'procurement']

export function useProcurementRequests() {
  return useQuery({ queryKey: PROCUREMENT_KEY, queryFn: fetchProcurementRequests })
}

export function useCreateProcurement() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (values: ProcurementFormValues) => createProcurementRequest(values),
    onSuccess: (_void, values) => {
      void qc.invalidateQueries({ queryKey: PROCUREMENT_KEY })
      void logAudit({
        action: 'INSERT',
        source: 'MASTER',
        tableName: 'procurement_requests',
        recordId: values.title,
        newData: { item_count: values.items.length },
      })
    },
  })
}

export function useSetProcurementStatus() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (input: { id: string; status: ProcurementStatus }) =>
      setProcurementStatus(input.id, input.status),
    onSuccess: (_void, input) => {
      void qc.invalidateQueries({ queryKey: PROCUREMENT_KEY })
      void logAudit({
        action: 'UPDATE',
        source: 'MASTER',
        tableName: 'procurement_requests',
        recordId: input.id,
        newData: { status: input.status },
      })
    },
  })
}

export function useReceiveProcurement() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (input: { id: string; itemIds?: string[] }) =>
      receiveProcurement(input.id, input.itemIds),
    onSuccess: (_void, input) => {
      void qc.invalidateQueries({ queryKey: PROCUREMENT_KEY })
      void qc.invalidateQueries({ queryKey: ['inventory'] })
      void qc.invalidateQueries({ queryKey: ['finance'] })
      void qc.invalidateQueries({ queryKey: ['dashboard'] })
      void logAudit({
        action: 'UPDATE',
        source: 'MASTER',
        tableName: 'procurement_requests',
        recordId: input.id,
        newData: { received_items: input.itemIds?.length ?? 'all' },
      })
    },
  })
}

export function useUpdateProcurement() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (input: { id: string; values: ProcurementFormValues }) =>
      updateProcurementRequest(input.id, input.values),
    onSuccess: (_void, input) => {
      void qc.invalidateQueries({ queryKey: PROCUREMENT_KEY })
      void qc.invalidateQueries({ queryKey: ['inventory'] })
      void logAudit({
        action: 'UPDATE',
        source: 'MASTER',
        tableName: 'procurement_requests',
        recordId: input.id,
      })
    },
  })
}

export function useDeleteProcurement() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => softDeleteProcurement(id),
    onSuccess: (_void, id) => {
      void qc.invalidateQueries({ queryKey: PROCUREMENT_KEY })
      void logAudit({
        action: 'DELETE',
        source: 'MASTER',
        tableName: 'procurement_requests',
        recordId: id,
      })
    },
  })
}

// ─── Perawatan aset (0142) ─────────────────────────────────────────────────
const MAINTENANCE_KEY = ['inventory', 'maintenance']

export function useAssetMaintenance() {
  return useQuery({ queryKey: MAINTENANCE_KEY, queryFn: fetchAssetMaintenance })
}

export function useCreateMaintenance() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (values: MaintenanceFormValues) => createAssetMaintenance(values),
    onSuccess: (_void, values) => {
      void qc.invalidateQueries({ queryKey: MAINTENANCE_KEY })
      void logAudit({
        action: 'INSERT',
        source: 'MASTER',
        tableName: 'asset_maintenance',
        recordId: values.title,
        newData: { scheduled_at: values.scheduled_at },
      })
    },
  })
}

export function useSetMaintenanceStatus() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (input: { id: string; status: MaintenanceStatus }) =>
      setMaintenanceStatus(input.id, input.status),
    onSuccess: (_void, input) => {
      void qc.invalidateQueries({ queryKey: MAINTENANCE_KEY })
      void logAudit({
        action: 'UPDATE',
        source: 'MASTER',
        tableName: 'asset_maintenance',
        recordId: input.id,
        newData: { status: input.status },
      })
    },
  })
}

export function useDeleteMaintenance() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => softDeleteMaintenance(id),
    onSuccess: (_void, id) => {
      void qc.invalidateQueries({ queryKey: MAINTENANCE_KEY })
      void logAudit({
        action: 'DELETE',
        source: 'MASTER',
        tableName: 'asset_maintenance',
        recordId: id,
      })
    },
  })
}
