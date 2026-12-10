import { Checkbox, type TableProps } from 'antd'
import type { AdminProfile } from '../types'
import type { EmployeeLinkBrief } from '../api'

interface UseUserActionsArgs {
  canManage: boolean
  myId: string | undefined
  profiles: AdminProfile[]
  employeesByProfile: Map<string, EmployeeLinkBrief>
  selectedIds: string[]
  setSelectedIds: (updater: (ids: string[]) => string[]) => void
  setBulkRoleOpen: (open: boolean) => void
  selectablePageUsers: AdminProfile[]
  selectedPageIds: string[]
  allPageSelected: boolean
  editing: { id: string | null; name: string; role: string | undefined }
  setEditingId: (id: string | null) => void
  updateProfile: (input: { id: string; updates: { name?: string; role?: string } }) => Promise<void>
  bulkUpdateRoles: (input: { ids: string[]; role: string }) => Promise<string[]>
  unlinkEmployee: (input: { employeeId: string; profileId: null }) => Promise<void>
  sendResetPassword: (email: string) => Promise<void>
  notify: {
    success: (msg: string) => void
    error: (msg: string) => void
    warning: (msg: string) => void
  }
  confirm: (options: {
    title: string
    content: string
    okText: string
    cancelText?: string
    danger?: boolean
    onOk: () => Promise<void>
  }) => void
  audit: (entry: {
    action: string
    source: string
    tableName: string
    recordId: string
    oldData?: Record<string, unknown>
    newData?: Record<string, unknown>
  }) => void
}

/**
 * Aksi akun pengguna: simpan edit, lepas link guru, kirim email pemulihan,
 * ubah role massal, dan seleksi baris. Diekstrak dari `UsersTab` agar file tab
 * tetap ramping (AGENTS.md aturan 7), mengikuti pola `useStudentActions`.
 */
export function useUserActions({
  canManage,
  myId,
  profiles,
  employeesByProfile,
  selectedIds,
  setSelectedIds,
  setBulkRoleOpen,
  selectablePageUsers,
  selectedPageIds,
  allPageSelected,
  editing,
  setEditingId,
  updateProfile,
  bulkUpdateRoles,
  unlinkEmployee,
  sendResetPassword,
  notify,
  confirm,
  audit,
}: UseUserActionsArgs) {
  const toggleUserSelection = (id: string, checked: boolean) => {
    setSelectedIds((ids) => (checked ? [...new Set([...ids, id])] : ids.filter((value) => value !== id)))
  }

  const togglePageSelection = (checked: boolean) => {
    const pageIds = new Set(selectablePageUsers.map((profile) => profile.id))
    setSelectedIds((ids) => (checked ? [...new Set([...ids, ...pageIds])] : ids.filter((id) => !pageIds.has(id))))
  }

  /** Simpan edit nama/role. Role akun sendiri sengaja dikunci (guard keras). */
  const save = async (record: AdminProfile) => {
    const updates: { name?: string; role?: string } = {}
    if (editing.name !== record.name) updates.name = editing.name
    if (editing.role !== undefined && editing.role !== record.role) updates.role = editing.role
    if (Object.keys(updates).length === 0) {
      setEditingId(null)
      return
    }
    if (record.id === myId && updates.role !== undefined) {
      notify.error('Role akun sendiri tidak bisa diubah. Minta developer/admin lain.')
      return
    }
    try {
      await updateProfile({ id: record.id, updates })
      notify.success('Pengguna diperbarui')
      setEditingId(null)
      audit({
        action: 'UPDATE',
        source: 'SECURITY',
        tableName: 'profiles',
        recordId: record.id,
        oldData: { name: record.name, role: record.role },
        newData: updates,
      })
    } catch (err) {
      notify.error(err instanceof Error ? err.message : 'Gagal memperbarui pengguna')
    }
  }

  const unlink = (profile: AdminProfile) => {
    const employee = employeesByProfile.get(profile.id)
    if (!employee) return
    confirm({
      title: `Lepas link ${employee.name}?`,
      content: 'Akun tetap ada, hanya keterhubungan dengan data guru yang dilepas.',
      okText: 'Lepas',
      danger: true,
      onOk: async () => {
        await unlinkEmployee({ employeeId: employee.id, profileId: null })
        notify.success('Link guru dilepas')
        audit({
          action: 'UPDATE',
          source: 'SECURITY',
          tableName: 'employees',
          recordId: employee.id,
          oldData: { profile_id: profile.id, name: employee.name },
          newData: { profile_id: null },
        })
      },
    })
  }

  const resetPassword = (profile: AdminProfile) => {
    confirm({
      title: 'Kirim email pemulihan password?',
      content: `Tautan ganti password akan dikirim ke ${profile.email}.`,
      okText: 'Kirim',
      onOk: async () => {
        await sendResetPassword(profile.email)
        notify.success(`Email pemulihan dikirim ke ${profile.email}`)
        audit({
          action: 'UPDATE',
          source: 'SECURITY',
          tableName: 'profiles',
          recordId: profile.id,
          newData: { password_reset_email: true, email: profile.email },
        })
      },
    })
  }

  /** Ubah role massal; akun developer & akun sendiri selalu dilewati. */
  const bulkRoleChange = async (role: string) => {
    if (!canManage || !myId || !role || role === 'developer') return
    const eligibleIds = selectedIds.filter((id) => {
      const profile = profiles.find((item) => item.id === id)
      return profile && profile.id !== myId && profile.role !== 'developer'
    })
    if (!eligibleIds.length) {
      notify.warning('Tidak ada akun yang dapat diubah dari pilihan ini.')
      return
    }
    try {
      const updatedIds = await bulkUpdateRoles({ ids: eligibleIds, role })
      notify.success(`${updatedIds.length} akun diperbarui`)
      for (const id of updatedIds) {
        const previous = profiles.find((profile) => profile.id === id)
        audit({
          action: 'UPDATE',
          source: 'SECURITY',
          tableName: 'profiles',
          recordId: id,
          oldData: { role: previous?.role },
          newData: { role },
        })
      }
      setSelectedIds(() => [])
      setBulkRoleOpen(false)
    } catch (err) {
      notify.error(err instanceof Error ? err.message : 'Gagal mengubah role akun')
    }
  }

  const rowSelection: TableProps<AdminProfile>['rowSelection'] = canManage
    ? {
        selectedRowKeys: selectedIds,
        onChange: (keys) => setSelectedIds(() => keys.map(String)),
        getCheckboxProps: (profile) => ({
          disabled: profile.role === 'developer' || profile.id === myId,
          'aria-label': `Pilih ${profile.name}`,
        }),
        columnTitle: (
          <Checkbox
            checked={allPageSelected}
            indeterminate={selectedPageIds.length > 0 && !allPageSelected}
            onChange={(event) => togglePageSelection(event.target.checked)}
            aria-label="Pilih akun di halaman ini"
          />
        ),
      }
    : undefined

  return { toggleUserSelection, togglePageSelection, save, unlink, resetPassword, bulkRoleChange, rowSelection }
}
