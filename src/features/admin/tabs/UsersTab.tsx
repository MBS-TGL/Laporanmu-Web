import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  Alert,
  App,
  Button,
  Col,
  Grid,
  Row,
  Tooltip,
  theme,
} from 'antd'
import {
  ExportOutlined,
  EyeInvisibleOutlined,
  EyeOutlined,
  ReloadOutlined,
  SafetyCertificateOutlined,
  UserDeleteOutlined,
  UserOutlined,
} from '@ant-design/icons'
import dayjs from 'dayjs'
import { BulkRoleModal } from '../components/BulkRoleModal'
import { ActionBar } from '../../../shared/components/ActionBar'
import { FilterChips } from '../../../shared/components/FilterChips'
import { StatChip } from '../../../shared/components/StatChip'
import { useTabActions } from '../../../shared/components/ActionsSlot'
import { useDebounce } from '../../../shared/hooks/useDebounce'
import { useProfile } from '../../../shared/hooks/useProfile'
import { useTablePagination } from '../../../shared/hooks/useTablePagination'
import { logAudit } from '../../../shared/utils/auditLogger'
import { downloadXlsx } from '../../../shared/export/download'
import {
  useLastLogins,
  useProfiles,
  useSendPasswordReset,
  useSetTeacherLink,
  useEmployeesForLinking,
  useUpdateProfile,
  useUpdateProfilesRole,
} from '../hooks'
import { UserDrawer } from '../components/UserDrawer'
import { buildUserColumns } from '../components/UserColumns'
import { UserPanel } from '../components/UserPanel'
import { useUserActions } from '../hooks/useUserActions'
import { LinkModal, type LinkTarget } from '../components/LinkModal'
import { UnlinkedCard } from '../components/UnlinkedCard'
import { UserListMobile } from '../components/UserListMobile'
import { useRoleMeta, roleMetaOf } from '../usersMeta'
import type { AdminProfile } from '../types'
import type { EmployeeLinkBrief } from '../api'

type LinkFilter = '' | 'linked' | 'unlinked'

export function UsersTab({ active }: { active: boolean }) {
  const { message, modal } = App.useApp()
  const { token } = theme.useToken()
  const { profile: myProfile } = useProfile()
  const roleMetas = useRoleMeta()
  const profilesQuery = useProfiles()
  const employeesQuery = useEmployeesForLinking()
  const lastLoginsQuery = useLastLogins()
  const updateMutation = useUpdateProfile()
  const linkMutation = useSetTeacherLink()
  const resetPwMutation = useSendPasswordReset()

  const [searchParams, setSearchParams] = useSearchParams()
  const querySearch = searchParams.get('q') ?? ''
  const queryRole = searchParams.get('role') ?? undefined
  const [search, setSearch] = useState(querySearch)
  const debouncedSearch = useDebounce(search, 300)
  const [roleFilter, setRoleFilter] = useState<string | undefined>(queryRole)
  const [linkFilter, setLinkFilter] = useState<LinkFilter>('')
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [bulkRoleOpen, setBulkRoleOpen] = useState(false)
  const bulkUpdateMutation = useUpdateProfilesRole()
  const screens = Grid.useBreakpoint()
  const isMobile = screens.md === false
  const [isPrivacyMode, setIsPrivacyMode] = useState(false)
  const [detailProfile, setDetailProfile] = useState<AdminProfile | null>(null)
  const [linkTarget, setLinkTarget] = useState<LinkTarget | null>(null)

  // Edit inline (nama & role) — pola lama dipertahankan
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editName, setEditName] = useState('')
  const [editRole, setEditRole] = useState<string>()

  const profiles = useMemo(() => profilesQuery.data ?? [], [profilesQuery.data])
  const employees = useMemo(() => employeesQuery.data ?? [], [employeesQuery.data])
  const lastLogins = lastLoginsQuery.data
  const employeeByProfileId = useMemo(
    () => new Map(employees.filter((t) => t.profile_id).map((t) => [t.profile_id as string, t])),
    [employees],
  )
  const unlinkedEmployees = useMemo(() => employees.filter((t) => !t.profile_id), [employees])
  const linkedProfileIds = useMemo(
    () => new Set(profiles.filter((p) => employeeByProfileId.has(p.id)).map((p) => p.id)),
    [profiles, employeeByProfileId],
  )

  const linkedOf = (p: AdminProfile): EmployeeLinkBrief | null => employeeByProfileId.get(p.id) ?? null
  const disp = (email: string) =>
    isPrivacyMode ? `${email.charAt(0)}***${email.slice(email.indexOf('@'))}` : email

  const filtered = useMemo(() => {
    const term = debouncedSearch.trim().toLowerCase()
    return profiles.filter((p) => {
      if (roleFilter && p.role !== roleFilter) return false
      if (linkFilter === 'linked' && !employeeByProfileId.has(p.id)) return false
      if (linkFilter === 'unlinked' && employeeByProfileId.has(p.id)) return false
      if (!term) return true
      return [p.name, p.email, employeeByProfileId.get(p.id)?.name ?? ''].some((v) =>
        v.toLowerCase().includes(term),
      )
    })
  }, [profiles, debouncedSearch, roleFilter, linkFilter, employeeByProfileId])

  const pg = useTablePagination(filtered.length, { label: 'akun', showSizeChanger: false, defaultPageSize: 15 })

  const canManage = myProfile?.role === 'developer' || myProfile?.role === 'admin'
  const hasFilters = Boolean(search || roleFilter || linkFilter)
  const writeFiltersToUrl = (nextSearch: string, nextRole?: string) => {
    const next = new URLSearchParams(searchParams)
    if (nextSearch) next.set('q', nextSearch)
    else next.delete('q')
    if (nextRole) next.set('role', nextRole)
    else next.delete('role')
    setSearchParams(next, { replace: true })
  }

  const handleSearchChange = (value: string) => {
    setSearch(value)
    writeFiltersToUrl(value, roleFilter)
  }

  const handleRoleChange = (value?: string) => {
    setRoleFilter(value)
    writeFiltersToUrl(search, value)
  }

  const resetFilters = () => {
    setSearch('')
    setRoleFilter(undefined)
    setLinkFilter('')
    writeFiltersToUrl('', undefined)
  }

  const currentPageUsers = filtered.slice((pg.page - 1) * pg.pageSize, pg.page * pg.pageSize)
  const selectableIds = useMemo(
    () =>
      filtered
        .filter((profile) => profile.role !== 'developer' && profile.id !== myProfile?.id)
        .map((profile) => profile.id),
    [filtered, myProfile?.id],
  )
  const selectablePageUsers = currentPageUsers.filter((profile) => profile.role !== 'developer' && profile.id !== myProfile?.id)
  const selectedPageIds = selectablePageUsers.filter((profile) => selectedIds.includes(profile.id)).map((profile) => profile.id)
  const allPageSelected = selectablePageUsers.length > 0 && selectedPageIds.length === selectablePageUsers.length

  const {
    toggleUserSelection,
    save: handleSave,
    unlink: handleUnlink,
    resetPassword: handleResetPassword,
    bulkRoleChange: handleBulkRoleChange,
    rowSelection,
  } = useUserActions({
    canManage,
    myId: myProfile?.id,
    profiles,
    employeesByProfile: employeeByProfileId,
    selectedIds,
    setSelectedIds,
    setBulkRoleOpen,
    selectablePageUsers,
    selectedPageIds,
    allPageSelected,
    editing: { id: editingId, name: editName, role: editRole },
    setEditingId,
    updateProfile: (input) => updateMutation.mutateAsync(input),
    bulkUpdateRoles: (input) => bulkUpdateMutation.mutateAsync(input),
    unlinkEmployee: (input) => linkMutation.mutateAsync(input),
    sendResetPassword: (email) => resetPwMutation.mutateAsync(email),
    notify: {
      success: (msg) => message.success(msg),
      error: (msg) => message.error(msg),
      warning: (msg) => message.warning(msg),
    },
    confirm: ({ title, content, okText, cancelText = 'Batal', danger, onOk }) =>
      modal.confirm({
        title,
        content,
        okText,
        cancelText,
        okButtonProps: danger ? { danger: true } : undefined,
        onOk,
      }),
    audit: (entry) => void logAudit(entry as Parameters<typeof logAudit>[0]),
  })

  const stats = useMemo(
    () => ({
      total: profiles.length,
      staff: profiles.filter((p) => ['developer', 'admin', 'manager', 'teacher'].includes(p.role)).length,
      unlinked: unlinkedEmployees.length,
      pending: profiles.filter((p) => p.role === 'pending').length,
    }),
    [profiles, unlinkedEmployees],
  )

  const openLinkModal = (target: LinkTarget) => {
    setLinkTarget(target)
  }

  // ── Kolom tabel ─────────────────────────────────────────────────────────────
  const columns = useMemo(
    () =>
      buildUserColumns({
        token,
        canManage,
        myId: myProfile?.id,
        editingId,
        editName,
        editRole,
        setEditName,
        setEditRole,
        setEditingId,
        setDetailProfile,
        lastLogins,
        roleMetas,
        employeeByProfileId,
        disp,
        saving: updateMutation.isPending,
        onSave: handleSave,
        onResetPassword: handleResetPassword,
        onUnlink: handleUnlink,
        onLink: (p) => openLinkModal({ profile: p, employee: null }),
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [token, canManage, myProfile?.id, editingId, editName, editRole, lastLogins, roleMetas, employeeByProfileId, updateMutation.isPending],
  )

  const activeFilterChips = [
    ...(search ? [{ key: 'search', label: `Cari: ${search}`, onClear: () => handleSearchChange('') }] : []),
    ...(roleFilter
      ? [{ key: 'role', label: `Role: ${roleMetaOf(roleFilter, roleMetas).label}`, onClear: () => handleRoleChange(undefined) }]
      : []),
    ...(linkFilter
      ? [
          {
            key: 'link',
            label: linkFilter === 'linked' ? 'Terhubung guru' : 'Belum terhubung',
            onClear: () => setLinkFilter(''),
          },
        ]
      : []),
  ]

  const [exporting, setExporting] = useState(false)
  const handleExportAccounts = async () => {
    setExporting(true)
    try {
      await downloadXlsx(
        `daftar-pengguna-${dayjs().format('YYYY-MM-DD')}.xlsx`,
        'Pengguna',
        ['Nama', 'Email', 'Role', 'Guru Terhubung', 'Login Terakhir', 'Dibuat'],
        profiles.map((p) => [
          p.name,
          p.email,
          p.role,
          employeeByProfileId.get(p.id)?.name ?? '',
          lastLogins?.[p.id] ? dayjs(lastLogins[p.id]).format('DD MMM YYYY HH:mm') : '',
          p.created_at ? dayjs(p.created_at).format('DD MMM YYYY') : '',
        ]),
      )
      void logAudit({
        action: 'EXPORT',
        source: 'SECURITY',
        tableName: 'profiles',
        newData: { rows: profiles.length, format: 'xlsx' },
      })
      message.success(`${profiles.length} akun diekspor`)
    } catch (err) {
      message.error(err instanceof Error ? err.message : 'Gagal mengekspor daftar pengguna')
    } finally {
      setExporting(false)
    }
  }

  // Aksi tab diportal ke kanan judul shell — hasil WAJIB dirender di JSX.
  // Berlabel, bukan ikon telanjang: halaman ini dipakai tiap hari, teks lebih
  // cepat dipindai daripada menebak arti ikon.
  const actions = useTabActions(
    active,
    <>
      <Tooltip title={isPrivacyMode ? 'Tampilkan email' : 'Sembunyikan email (mode privasi)'}>
        <Button
          icon={isPrivacyMode ? <EyeInvisibleOutlined /> : <EyeOutlined />}
          aria-label={isPrivacyMode ? 'Tampilkan email' : 'Sembunyikan email (mode privasi)'}
          onClick={() => setIsPrivacyMode((v) => !v)}
          style={isMobile ? { width: 44, height: 44 } : undefined}
        >
          {isMobile ? null : isPrivacyMode ? 'Tampilkan Email' : 'Samarkan Email'}
        </Button>
      </Tooltip>
      <Tooltip title="Ekspor daftar akun (XLSX)">
        <Button
          type="primary"
          icon={<ExportOutlined />}
          aria-label="Ekspor daftar akun"
          loading={exporting}
          disabled={profiles.length === 0}
          onClick={() => void handleExportAccounts()}
          style={isMobile ? { width: 44, height: 44 } : undefined}
        >
          {isMobile ? null : 'Ekspor XLSX'}
        </Button>
      </Tooltip>
    </>,
  )

  return (
    <div>
      {actions}
      {!canManage && (
        <Alert
          type="warning"
          showIcon
          message="Hanya Developer & Admin yang dapat mengubah pengguna."
          style={{ marginBottom: 16 }}
        />
      )}

      {(profilesQuery.isError || employeesQuery.isError) && (
        <Alert
          type="error"
          showIcon
          style={{ marginBottom: 16 }}
          message="Gagal memuat data"
          description={profilesQuery.isError ? 'Daftar akun tidak bisa diambil dari server.' : 'Data guru tidak bisa diambil dari server.'}
          action={
            <Button size="small" icon={<ReloadOutlined />} onClick={() => { void profilesQuery.refetch(); void employeesQuery.refetch() }}>
              Coba lagi
            </Button>
          }
        />
      )}

      {/* Tiga chip ringkas persis mockup. "Menunggu Promosi" tetap bisa
          difilter lewat alert di bawah, jadi tidak perlu chip keempat. */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
        <StatChip
          icon={<UserOutlined />}
          label="Total Akun"
          value={stats.total}
          color="indigo"
          loading={profilesQuery.isLoading}
          active={!roleFilter && !linkFilter && !search}
          onClick={resetFilters}
        />
        <StatChip
          icon={<SafetyCertificateOutlined />}
          label="Staf Aktif"
          value={stats.staff}
          color="emerald"
          loading={profilesQuery.isLoading}
        />
        <StatChip
          icon={<UserDeleteOutlined />}
          label="Guru Belum Tertaut"
          value={stats.unlinked}
          color="amber"
          loading={employeesQuery.isLoading}
          active={linkFilter === 'unlinked'}
          hideIfZero
          onClick={() => setLinkFilter(linkFilter === 'unlinked' ? '' : 'unlinked')}
        />
      </div>

      {canManage && stats.pending > 0 && roleFilter !== 'pending' && (
        <Alert
          type="info"
          showIcon
          style={{ marginBottom: 16 }}
          message={`${stats.pending} akun ber-role pending menunggu promosi. Ubah role-nya langsung di tabel.`}
          action={
            <Button size="small" onClick={() => handleRoleChange('pending')}>
              Lihat
            </Button>
          }
        />
      )}

      {/* ── Layout utama: tabel akun + panel antrian guru berdampingan.
          `lg` (bukan `xl`) supaya proporsi 8:4 sudah aktif di lebar tablet —
          pada `xl` kedua kolom menumpuk penuh di 992–1199px. ── */}
      <Row gutter={[12, 12]} align="top">
        <Col xs={24} lg={16}>
          <UserPanel
            canManage={canManage}
            isMobile={isMobile}
            count={filtered.length}
            hasFilters={hasFilters}
            search={search}
            onSearchChange={handleSearchChange}
            roleFilter={roleFilter}
            onRoleChange={handleRoleChange}
            linkFilter={linkFilter}
            onLinkChange={setLinkFilter}
            roleOptions={roleMetas.map((r) => ({ value: r.value, label: r.label }))}
            onAdd={() => openLinkModal({ profile: null, employee: null })}
            chips={<FilterChips chips={activeFilterChips} marginTop={0} marginBottom={0} />}
            bulkBar={
              selectedIds.length > 0 ? (
                <ActionBar
                  count={selectedIds.length}
                  onClear={() => setSelectedIds([])}
                  actions={[
                    {
                      key: 'bulk-role-change',
                      label: 'Ubah role',
                      onClick: () => setBulkRoleOpen(true),
                    },
                  ]}
                />
              ) : undefined
            }
            notice={
              editingId && editingId === myProfile?.id ? (
                <Alert
                  type="warning"
                  showIcon
                  message="Kamu sedang mengedit akun milikmu sendiri. Berhati-hatilah mengubah role."
                />
              ) : undefined
            }
            columns={columns}
            rowSelection={rowSelection}
            dataSource={filtered}
            loading={profilesQuery.isLoading}
            pagination={pg.pagination}
            rangeStart={(pg.page - 1) * pg.pageSize + 1}
            rangeEnd={Math.min(pg.page * pg.pageSize, filtered.length)}
            mobileList={
              <UserListMobile
                users={currentPageUsers}
                loading={profilesQuery.isLoading}
                selectedIds={selectedIds}
                selectableIds={selectableIds}
                page={pg.page}
                pageSize={pg.pageSize}
                total={filtered.length}
                roleMetas={roleMetas}
                showSelection={canManage}
                onSelectionChange={toggleUserSelection}
                onOpen={setDetailProfile}
                onPageChange={pg.setPage}
              />
            }
          />
        </Col>
        <Col xs={24} lg={8}>
          <UnlinkedCard
            employees={unlinkedEmployees}
            loading={employeesQuery.isLoading}
            isError={employeesQuery.isError}
            onRetry={() => void employeesQuery.refetch()}
            canManage={canManage}
            onLink={(t) => openLinkModal({ profile: null, employee: t })}
          />
        </Col>
      </Row>

      {/* ── Modal hubungkan guru ↔ akun (dua arah, bisa buat akun baru) ── */}
      {linkTarget && (
        <LinkModal
          target={linkTarget}
          profiles={profiles}
          unlinkedEmployees={unlinkedEmployees}
          linkedProfileIds={linkedProfileIds}
          myRole={myProfile?.role ?? null}
          onClose={() => setLinkTarget(null)}
        />
      )}

      <UserDrawer
        profile={detailProfile}
        linkedTeacher={detailProfile ? linkedOf(detailProfile) : null}
        canManage={canManage}
        onClose={() => setDetailProfile(null)}
        onEdit={(p) => {
          setDetailProfile(null)
          setEditingId(p.id)
          setEditName(p.name)
          setEditRole(undefined)
        }}
        onLink={(p) => {
          setDetailProfile(null)
          openLinkModal({ profile: p, employee: null })
        }}
        onUnlink={(p) => {
          setDetailProfile(null)
          handleUnlink(p)
        }}
        onResetPassword={(p) => {
          setDetailProfile(null)
          handleResetPassword(p)
        }}
      />

      <BulkRoleModal
        open={bulkRoleOpen}
        roles={roleMetas.map((r) => ({ value: r.value, label: r.label }))}
        disabled={!canManage}
        saving={bulkUpdateMutation.isPending}
        onCancel={() => setBulkRoleOpen(false)}
        onApply={handleBulkRoleChange}
      />
    </div>
  )
}
