import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { logAudit } from '../../shared/utils/auditLogger'
import {
  createEmployeeCategory,
  createPayrollItem,
  createPayrollRun,
  createStaffDocument,
  createStaffLeave,
  createTeacher,
  deleteEmployeeCategory,
  fetchArchivedEmployees,
  fetchEmployeeCategories,
  fetchExistingNbms,
  fetchEmployees,
  fetchPayrollItems,
  fetchPayrollRuns,
  fetchStaffDocuments,
  fetchStaffLeaves,
  hardDeleteTeacher,
  hardDeleteEmployeesBulk,
  restoreTeacher,
  restoreEmployeesBulk,
  setEmployeePinned,
  setEmployeeStatusBulk,
  setPayrollRunStatus,
  setStaffLeaveStatus,
  softDeletePayrollItem,
  softDeleteStaffDocument,
  softDeleteStaffLeave,
  softDeleteTeacher,
  softDeleteEmployeesBulk,
  updateEmployeeCategory,
  updateStaffDocument,
  updateTeacher,
} from './api'
import type {
  EmployeeCategoryFormValues,
  Employee,
  TeacherFilters,
  EmployeeFormValues,
  EmployeeStatus,
  LeaveFormValues,
  LeaveStatus,
  PayrollFormValues,
  PayrollRunFormValues,
  PayrollRunStatus,
  StaffDocumentFormValues,
} from './types'

/** Data guru untuk audit — photo_url dibuang: tidak informatif & tadinya base64 membengkakkan log */
function auditTeacherData(teacher: Employee) {
  return { ...teacher, photo_url: undefined }
}

export function useEmployees(filters: TeacherFilters) {
  return useQuery({
    queryKey: ['employees', filters],
    queryFn: () => fetchEmployees(filters),
    placeholderData: keepPreviousData,
  })
}

/** Daftar guru di arsip (soft delete) + aksi pulihkan */
export function useArchivedEmployees(search?: string) {
  return useQuery({
    queryKey: ['employees', 'archived', search ?? ''],
    queryFn: () => fetchArchivedEmployees(search || undefined),
  })
}

export function useRestoreEmployee() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => restoreTeacher(id),
    onSuccess: (_void, id) => {
      void qc.invalidateQueries({ queryKey: ['employees'] })
      void qc.invalidateQueries({ queryKey: ['dashboard'] })
      void logAudit({
        action: 'UPDATE',
        source: 'MASTER',
        tableName: 'employees',
        recordId: id,
        newData: { restored: true },
      })
    },
  })
}

export function useBulkRestoreEmployees() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (ids: string[]) => restoreEmployeesBulk(ids),
    onSuccess: (_void, ids) => {
      void qc.invalidateQueries({ queryKey: ['employees'] })
      void qc.invalidateQueries({ queryKey: ['dashboard'] })
      void logAudit({
        action: 'UPDATE',
        source: 'MASTER',
        tableName: 'employees',
        newData: { bulk_restored: ids.length },
      })
    },
  })
}

export function useHardDeleteEmployee() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => hardDeleteTeacher(id),
    onSuccess: (_void, id) => {
      void qc.invalidateQueries({ queryKey: ['employees'] })
      void qc.invalidateQueries({ queryKey: ['dashboard'] })
      void logAudit({
        action: 'DELETE',
        source: 'MASTER',
        tableName: 'employees',
        recordId: id,
        newData: { permanent: true },
      })
    },
  })
}

export function useHardDeleteEmployeesBulk() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (ids: string[]) => hardDeleteEmployeesBulk(ids),
    onSuccess: (_void, ids) => {
      void qc.invalidateQueries({ queryKey: ['employees'] })
      void qc.invalidateQueries({ queryKey: ['dashboard'] })
      void logAudit({
        action: 'DELETE',
        source: 'MASTER',
        tableName: 'employees',
        recordId: null,
        newData: { bulk_permanent_deleted: ids.length },
      })
    },
  })
}

/** Pra-cek duplikat NBM untuk modal impor — hanya aktif saat diminta */
export function useExistingNbms(enabled: boolean) {
  return useQuery({
    queryKey: ['employees', 'existing-nbms'],
    queryFn: fetchExistingNbms,
    enabled,
  })
}

export function useEmployeesBrief() {
  return useQuery({
    queryKey: ['employees', 'brief'],
    queryFn: async () => {
      const { data } = await fetchEmployees({ page: 1, pageSize: 500 })
      return data.map((t) => ({
        id: t.id,
        name: t.name,
        nbm: t.nbm,
        subject: t.subject,
        phone: t.phone,
      }))
    },
  })
}

export function useCreateEmployee() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (values: EmployeeFormValues) => createTeacher(values),
    onSuccess: (created) => {
      void qc.invalidateQueries({ queryKey: ['employees'] })
      void qc.invalidateQueries({ queryKey: ['dashboard'] })
      void logAudit({
        action: 'INSERT',
        source: 'MASTER',
        tableName: 'employees',
        recordId: created.id,
        newData: auditTeacherData(created),
      })
    },
  })
}

export function useUpdateEmployee() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, values }: { id: string; values: EmployeeFormValues }) =>
      updateTeacher(id, values),
    onSuccess: (updated) => {
      void qc.invalidateQueries({ queryKey: ['employees'] })
      void qc.invalidateQueries({ queryKey: ['dashboard'] })
      void logAudit({
        action: 'UPDATE',
        source: 'MASTER',
        tableName: 'employees',
        recordId: updated.id,
        newData: auditTeacherData(updated),
      })
    },
  })
}

export function useDeleteEmployee() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => softDeleteTeacher(id),
    onSuccess: (_void, id) => {
      void qc.invalidateQueries({ queryKey: ['employees'] })
      void qc.invalidateQueries({ queryKey: ['dashboard'] })
      void logAudit({
        action: 'DELETE',
        source: 'MASTER',
        tableName: 'employees',
        recordId: id,
      })
    },
  })
}

export function useBulkDeleteEmployees() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (ids: string[]) => softDeleteEmployeesBulk(ids),
    onSuccess: (_void, ids) => {
      void qc.invalidateQueries({ queryKey: ['employees'] })
      void qc.invalidateQueries({ queryKey: ['dashboard'] })
      void logAudit({
        action: 'DELETE',
        source: 'MASTER',
        tableName: 'employees',
        recordId: null,
        newData: { bulk_ids: ids },
      })
    },
  })
}

export function useSetEmployeeStatusBulk() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ ids, status }: { ids: string[]; status: EmployeeStatus }) =>
      setEmployeeStatusBulk(ids, status),
    onSuccess: (_void, vars) => {
      void qc.invalidateQueries({ queryKey: ['employees'] })
      void qc.invalidateQueries({ queryKey: ['dashboard'] })
      void logAudit({
        action: 'UPDATE',
        source: 'MASTER',
        tableName: 'employees',
        recordId: null,
        newData: { bulk_ids: vars.ids, status: vars.status },
      })
    },
  })
}

interface TeacherPageData {
  data: Employee[]
  total: number
}

export function useSetEmployeePinned() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, isPinned }: { id: string; isPinned: boolean }) =>
      setEmployeePinned(id, isPinned),
    // Optimistic: pin langsung terasa di daftar, rollback bila server menolak
    onMutate: async ({ id, isPinned }) => {
      await qc.cancelQueries({ queryKey: ['employees'] })
      const previous = qc.getQueriesData({ queryKey: ['employees'] })
      for (const [key, value] of previous) {
        const page = value as TeacherPageData | undefined
        if (!page?.data) continue
        qc.setQueryData(key, {
          ...page,
          data: page.data.map((t) => (t.id === id ? { ...t, is_pinned: isPinned } : t)),
        })
      }
      return { previous }
    },
    onError: (_err, _vars, context) => {
      for (const [key, value] of context?.previous ?? []) {
        qc.setQueryData(key, value)
      }
    },
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: ['employees'] })
    },
    onSuccess: (_void, vars) => {
      void logAudit({
        action: 'UPDATE',
        source: 'MASTER',
        tableName: 'employees',
        recordId: vars.id,
        newData: { is_pinned: vars.isPinned },
      })
    },
  })
}

// ------------------------------------------------------------
// Kategori pegawai (master employee_categories, 0110)
// ------------------------------------------------------------

const EMPLOYEE_CATEGORY_KEY = ['employee-categories'] as const

export function useEmployeeCategories() {
  return useQuery({
    queryKey: [...EMPLOYEE_CATEGORY_KEY],
    queryFn: fetchEmployeeCategories,
    staleTime: 60_000,
  })
}

export function useCreateEmployeeCategory() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (values: EmployeeCategoryFormValues) => createEmployeeCategory(values),
    onSuccess: (created) => {
      void qc.invalidateQueries({ queryKey: EMPLOYEE_CATEGORY_KEY })
      void qc.invalidateQueries({ queryKey: ['employees'] })
      void logAudit({
        action: 'INSERT',
        source: 'MASTER',
        tableName: 'employee_categories',
        recordId: created.key,
        newData: created,
      })
    },
  })
}

export function useUpdateEmployeeCategory() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ key, values }: { key: string; values: EmployeeCategoryFormValues }) =>
      updateEmployeeCategory(key, values),
    onSuccess: (_void, vars) => {
      void qc.invalidateQueries({ queryKey: EMPLOYEE_CATEGORY_KEY })
      void qc.invalidateQueries({ queryKey: ['employees'] })
      void logAudit({
        action: 'UPDATE',
        source: 'MASTER',
        tableName: 'employee_categories',
        recordId: vars.key,
        newData: vars.values,
      })
    },
  })
}

export function useDeleteEmployeeCategory() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (key: string) => deleteEmployeeCategory(key),
    onSuccess: (_void, key) => {
      void qc.invalidateQueries({ queryKey: EMPLOYEE_CATEGORY_KEY })
      void qc.invalidateQueries({ queryKey: ['employees'] })
      void logAudit({
        action: 'DELETE',
        source: 'MASTER',
        tableName: 'employee_categories',
        recordId: key,
      })
    },
  })
}

// ─────────────────────────────────────────────────────────────
// Cuti & Izin pegawai (0130)
// ─────────────────────────────────────────────────────────────
export function useStaffLeaves() {
  return useQuery({ queryKey: ['staff-leaves'], queryFn: fetchStaffLeaves })
}

export function useCreateStaffLeave() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (values: LeaveFormValues) => createStaffLeave(values),
    onSuccess: (_void, values) => {
      void qc.invalidateQueries({ queryKey: ['staff-leaves'] })
      void logAudit({
        action: 'INSERT',
        source: 'MASTER',
        tableName: 'staff_leaves',
        recordId: values.employee_id,
        newData: { kind: values.kind, start_date: values.start_date, end_date: values.end_date },
      })
    },
  })
}

export function useSetStaffLeaveStatus() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (input: { id: string; status: LeaveStatus; decidedBy: string | null; note?: string | null }) =>
      setStaffLeaveStatus(input.id, input.status, input.decidedBy, input.note),
    onSuccess: (_void, input) => {
      void qc.invalidateQueries({ queryKey: ['staff-leaves'] })
      void logAudit({
        action: 'UPDATE',
        source: 'MASTER',
        tableName: 'staff_leaves',
        recordId: input.id,
        newData: { status: input.status },
      })
    },
  })
}

export function useDeleteStaffLeave() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => softDeleteStaffLeave(id),
    onSuccess: (_void, id) => {
      void qc.invalidateQueries({ queryKey: ['staff-leaves'] })
      void logAudit({ action: 'DELETE', source: 'MASTER', tableName: 'staff_leaves', recordId: id })
    },
  })
}

// ─────────────────────────────────────────────────────────────
// Dokumen & Kontrak pegawai (0130)
// ─────────────────────────────────────────────────────────────
export function useStaffDocuments() {
  return useQuery({ queryKey: ['staff-documents'], queryFn: fetchStaffDocuments })
}

export function useCreateStaffDocument() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (values: StaffDocumentFormValues) => createStaffDocument(values),
    onSuccess: (_void, values) => {
      void qc.invalidateQueries({ queryKey: ['staff-documents'] })
      void logAudit({
        action: 'INSERT',
        source: 'MASTER',
        tableName: 'staff_documents',
        recordId: values.employee_id,
        newData: { kind: values.kind, title: values.title },
      })
    },
  })
}

export function useUpdateStaffDocument() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (input: { id: string; values: StaffDocumentFormValues }) =>
      updateStaffDocument(input.id, input.values),
    onSuccess: (_void, input) => {
      void qc.invalidateQueries({ queryKey: ['staff-documents'] })
      void logAudit({
        action: 'UPDATE',
        source: 'MASTER',
        tableName: 'staff_documents',
        recordId: input.id,
      })
    },
  })
}

export function useDeleteStaffDocument() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => softDeleteStaffDocument(id),
    onSuccess: (_void, id) => {
      void qc.invalidateQueries({ queryKey: ['staff-documents'] })
      void logAudit({ action: 'DELETE', source: 'MASTER', tableName: 'staff_documents', recordId: id })
    },
  })
}

// ─────────────────────────────────────────────────────────────
// Payroll pegawai (0132)
// ─────────────────────────────────────────────────────────────
const PAYROLL_KEY = ['payroll', 'items']
const PAYROLL_RUN_KEY = ['payroll', 'runs']

export function usePayrollItems() {
  return useQuery({ queryKey: PAYROLL_KEY, queryFn: fetchPayrollItems })
}

export function useCreatePayrollItem() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (values: PayrollFormValues) => createPayrollItem(values),
    onSuccess: (_void, values) => {
      void qc.invalidateQueries({ queryKey: PAYROLL_KEY })
      void logAudit({
        action: 'INSERT',
        source: 'MASTER',
        tableName: 'payroll_items',
        recordId: values.employee_id,
        newData: { period_start: values.period_start },
      })
    },
  })
}

export function useDeletePayrollItem() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => softDeletePayrollItem(id),
    onSuccess: (_void, id) => {
      void qc.invalidateQueries({ queryKey: PAYROLL_KEY })
      void qc.invalidateQueries({ queryKey: PAYROLL_RUN_KEY })
      void logAudit({ action: 'DELETE', source: 'MASTER', tableName: 'payroll_items', recordId: id })
    },
  })
}

// ─────────────────────────────────────────────────────────────
// Periode payroll (0137)
// ─────────────────────────────────────────────────────────────

export function usePayrollRuns() {
  return useQuery({ queryKey: PAYROLL_RUN_KEY, queryFn: fetchPayrollRuns })
}

export function useCreatePayrollRun() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (values: PayrollRunFormValues) => createPayrollRun(values),
    onSuccess: (_void, values) => {
      void qc.invalidateQueries({ queryKey: PAYROLL_RUN_KEY })
      void logAudit({
        action: 'INSERT',
        source: 'MASTER',
        tableName: 'payroll_runs',
        recordId: values.period_start,
      })
    },
  })
}

export function useSetPayrollRunStatus() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (input: { id: string; status: PayrollRunStatus }) =>
      setPayrollRunStatus(input.id, input.status),
    onSuccess: (_void, input) => {
      void qc.invalidateQueries({ queryKey: PAYROLL_RUN_KEY })
      void qc.invalidateQueries({ queryKey: PAYROLL_KEY })
      void logAudit({
        action: 'UPDATE',
        source: 'MASTER',
        tableName: 'payroll_runs',
        recordId: input.id,
        newData: { status: input.status },
      })
    },
  })
}
