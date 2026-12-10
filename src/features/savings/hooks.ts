import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { logAudit } from '../../shared/utils/auditLogger'
import {
  applyTxn,
  createAccount,
  fetchAccounts,
  fetchAllTxns,
  fetchTxns,
  setAccountStatus,
} from './api'
import type { AccountFormValues, SavingsStatus, SavingsTxnKind, TxnValues } from './types'
import { maybeSendSavingsWa } from './waAuto'

export function useSavingsAccounts() {
  return useQuery({
    queryKey: ['savings', 'accounts'],
    queryFn: fetchAccounts,
  })
}

/** Transaksi lintas rekening (tab "Transaksi"). */
export function useAllSavingsTxns() {
  return useQuery({
    queryKey: ['savings', 'txns', 'all'],
    queryFn: () => fetchAllTxns(),
  })
}

export function useSavingsTxns(accountId: string | undefined, academicYearId?: string) {
  return useQuery({
    queryKey: ['savings', 'txns', accountId, academicYearId ?? 'all'],
    queryFn: () => fetchTxns(accountId as string, 100, academicYearId),
    enabled: !!accountId,
  })
}

export function useCreateAccount() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (values: AccountFormValues) => createAccount(values),
    onSuccess: (account) => {
      void logAudit({
        action: 'INSERT',
        source: 'OPERATIONAL',
        tableName: 'savings_accounts',
        recordId: account.id,
        newData: { student_id: account.student_id },
      })
      void qc.invalidateQueries({ queryKey: ['savings'] })
      void qc.invalidateQueries({ queryKey: ['dashboard'] })
    },
  })
}

export function useSetAccountStatus() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: SavingsStatus }) =>
      setAccountStatus(id, status),
    onSuccess: (_data, vars) => {
      void logAudit({
        action: 'UPDATE',
        source: 'OPERATIONAL',
        tableName: 'savings_accounts',
        recordId: vars.id,
        newData: { status: vars.status },
      })
      void qc.invalidateQueries({ queryKey: ['savings'] })
    },
  })
}

export function useApplyTxn() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ accountId, values }: { accountId: string; values: TxnValues }) =>
      applyTxn(accountId, values),
    onSuccess: (account, vars) => {
      void maybeSendSavingsWa(account, vars.values.kind as SavingsTxnKind, vars.values.amount)
      void logAudit({
        action: 'INSERT',
        source: 'OPERATIONAL',
        tableName: 'savings_transactions',
        newData: {
          account_id: vars.accountId,
          kind: vars.values.kind as SavingsTxnKind,
          amount: vars.values.amount,
        },
      })
      void qc.invalidateQueries({ queryKey: ['savings'] })
    },
  })
}
