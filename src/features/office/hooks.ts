import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { logAudit } from '../../shared/utils/auditLogger'
import {
  createNumberingRule,
  deleteLetter,
  deleteNumberingRule,
  fetchLetters,
  fetchNumberingRules,
  issueLetter,
  peekLetterNumber,
  updateNumberingRule,
} from './api'
import type { LetterPayload, NumberingRuleFormValues } from './types'
import { maybeSendLetterWa } from './waNotice'

export function useLetters() {
  return useQuery({ queryKey: ['official-letters'], queryFn: fetchLetters })
}

export function useIssueLetter() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (payload: LetterPayload) => issueLetter(payload),
    onSuccess: (data) => {
      void maybeSendLetterWa(data)
      void logAudit({
        action: 'INSERT',
        source: 'MASTER',
        tableName: 'official_letters',
        recordId: data.id,
        newData: { letter_no: data.letter_no, type: data.type, group_key: data.group_key },
      })
      void qc.invalidateQueries({ queryKey: ['official-letters'] })
    },
  })
}

export function useDeleteLetter() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => deleteLetter(id),
    onSuccess: (_void, id) => {
      void qc.invalidateQueries({ queryKey: ['official-letters'] })
      void logAudit({
        action: 'DELETE',
        source: 'MASTER',
        tableName: 'official_letters',
        recordId: id,
      })
    },
  })
}

/**
 * Pratinjau nomor. Bukan `useQuery` biasa: nilainya bergantung pada aturan
 * dan tanggal yang dipilih di form, dan tidak boleh di-cache lintas
 * pembukaan karena urutan bisa berubah setelah surat lain terbit.
 */
export function usePeekNumber() {
  return useMutation({
    mutationFn: ({ ruleId, date }: { ruleId: string; date: string }) =>
      peekLetterNumber(ruleId, date),
  })
}

export function useNumberingRules() {
  return useQuery({
    queryKey: ['numbering-rules'],
    queryFn: fetchNumberingRules,
    staleTime: 5 * 60 * 1000,
  })
}

export function useCreateNumberingRule() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (values: NumberingRuleFormValues) => createNumberingRule(values),
    onSuccess: (created) => {
      void qc.invalidateQueries({ queryKey: ['numbering-rules'] })
      void logAudit({
        action: 'INSERT',
        source: 'MASTER',
        tableName: 'numbering_rules',
        recordId: created.id,
        newData: created,
      })
    },
  })
}

export function useUpdateNumberingRule() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, values }: { id: string; values: NumberingRuleFormValues }) =>
      updateNumberingRule(id, values),
    onSuccess: (updated) => {
      void qc.invalidateQueries({ queryKey: ['numbering-rules'] })
      void logAudit({
        action: 'UPDATE',
        source: 'MASTER',
        tableName: 'numbering_rules',
        recordId: updated.id,
        newData: updated,
      })
    },
  })
}

export function useDeleteNumberingRule() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => deleteNumberingRule(id),
    onSuccess: (_void, id) => {
      void qc.invalidateQueries({ queryKey: ['numbering-rules'] })
      void logAudit({
        action: 'DELETE',
        source: 'MASTER',
        tableName: 'numbering_rules',
        recordId: id,
      })
    },
  })
}
