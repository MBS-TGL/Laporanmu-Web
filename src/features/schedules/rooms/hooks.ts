import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { logAudit } from '../../../shared/utils/auditLogger'
import {
  createRoom,
  fetchRooms,
  setRoomsActive,
  softDeleteRoom,
  softDeleteRooms,
  updateRoom,
} from './api'
import type { RoomFormValues } from './types'

export function useRooms() {
  return useQuery({
    queryKey: ['rooms'],
    queryFn: fetchRooms,
    staleTime: 5 * 60 * 1000,
  })
}

export function useCreateRoom() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (values: RoomFormValues) => createRoom(values),
    onSuccess: (created) => {
      void qc.invalidateQueries({ queryKey: ['rooms'] })
      void logAudit({
        action: 'INSERT',
        source: 'MASTER',
        tableName: 'rooms',
        recordId: created.id,
        newData: created,
      })
    },
  })
}

export function useUpdateRoom() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, values }: { id: string; values: RoomFormValues }) => updateRoom(id, values),
    onSuccess: (updated) => {
      void qc.invalidateQueries({ queryKey: ['rooms'] })
      void logAudit({
        action: 'UPDATE',
        source: 'MASTER',
        tableName: 'rooms',
        recordId: updated.id,
        newData: updated,
      })
    },
  })
}

export function useDeleteRoom() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => softDeleteRoom(id),
    onSuccess: (_void, id) => {
      void qc.invalidateQueries({ queryKey: ['rooms'] })
      void logAudit({
        action: 'DELETE',
        source: 'MASTER',
        tableName: 'rooms',
        recordId: id,
      })
    },
  })
}

export function useBulkDeleteRooms() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: softDeleteRooms,
    onSuccess: (_void, ids) => {
      void qc.invalidateQueries({ queryKey: ['rooms'] })
      void logAudit({
        action: 'DELETE',
        source: 'MASTER',
        tableName: 'rooms',
        recordId: null,
        newData: { bulk_ids: ids.length },
      })
    },
  })
}

export function useBulkSetRoomsActive() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ ids, isActive }: { ids: string[]; isActive: boolean }) =>
      setRoomsActive(ids, isActive),
    onSuccess: (_void, { ids, isActive }) => {
      void qc.invalidateQueries({ queryKey: ['rooms'] })
      void logAudit({
        action: 'UPDATE',
        source: 'MASTER',
        tableName: 'rooms',
        recordId: null,
        newData: { bulk_active: { count: ids.length, is_active: isActive } },
      })
    },
  })
}
