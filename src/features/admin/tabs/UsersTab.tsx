import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  Alert,
  App,
  Button,
  Col,
  Grid,
  Row,
  Select,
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
import { AppModal } from '../../../shared/components/AppModal'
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
  useTeachersForLinking,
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
import type { TeacherLinkBrief } from '../api'

type LinkFilter = '' | 'linked' | 'unlinked'

export function UsersTab({ active }: { active: boolean }) {
  const { message, modal } = App.useApp()
  const { token } = theme.useToken()
  const { profile: myProfile } = useProfile()
  const roleMetas = useRoleMeta()
  const profilesQuery = useProfiles()
  const teachersQuery = useTeachersForLinking()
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
  const [bulkRole, setBulkRole] = useState<string>()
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
  const teachers = useMemo(() => teachersQuery.data ?? [], [teachersQuery.data])
  const lastLogins = lastLoginsQuery.data
  const teacherByProfileId = useMemo(
    () => new Map(teachers.filter((t) => t.profile_id).map((t) => [t.profile_id as string, t])),
    [teachers],
  )
  const unlinkedTeachers = useMemo(() => teachers.filter((t) => !t.profile_id), [teachers])
  const linkedProfileIds = useMemo(
    () => new Set(profiles.filter((p) => teacherByProfileId.has(p.id)).map((p) => p.id)),
    [profiles, teacherByProfileId],
  )

  const linkedOf = (p: AdminProfile): TeacherLinkBrief | null => teacherByProfileId.get(p.id) ?? null
  const disp = (email: string) =>
    isPrivacyMode ? `${email.charAt(0)}***${email.slice(email.indexOf('@'))}` : email

  const filtered = useMemo(() => {
    const term = debouncedSearch.trim().toLowerCase()
    return profiles.filter((p) => {
      if (roleFilter && p.role !== roleFilter) return false
      if (linkFilter === 'linked' && !teacherByProfileId.has(p.id)) return false
      if (linkFilter === 'unlinked' && teacherByProfileId.has(p.id)) return false
      if (!term) return true
      return [p.name, p.email, teacherByProfileId.get(p.id)?.name ?? ''].some((v) =>
        v.toLowerCase().includes(term),
      )
    })
  }, [profiles, debouncedSearch, roleFilter, linkFilter, teacherByProfileId])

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
    teachersByProfile: teacherByProfileId,
    selectedIds,
    setSelectedIds,
    bulkRole,
    setBulkRole,
    setBulkRoleOpen,
    selectablePageUsers,
    selectedPageIds,
    allPageSelected,
    editing: { id: editingId, name: editName, role: editRole },
    setEditingId,
    updateProfile: (input) => updateMutation.mutateAsync(input),
    bulkUpdateRoles: (input) => bulkUpdateMutation.mutateAsync(input),
    unlinkTeacher: (input) => linkMutation.mutateAsync(input),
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
      unlinked: unlinkedTeachers.length,
      pending: profiles.filter((p) => p.role === 'pending').length,
    }),
    [profiles, unlinkedTeachers],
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
        teacherByProfileId,
        disp,
        saving: updateMutation.isPending,
        onSave: handleSave,
        onResetPassword: handleResetPassword,
        onUnlink: handleUnlink,
        onLink: (p) => openLinkModal({ profile: p, teacher: null }),
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [token, canManage, myProfile?.id, editingId, editName, editRole, lastLogins, roleMetas, teacherByProfileId, updateMutation.isPending],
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
          teacherByProfileId.get(p.id)?.name ?? '',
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

      {(profilesQuery.isError || teachersQuery.isError) && (
        <Alert
          type="error"
          showIcon
          style={{ marginBottom: 16 }}
          message="Gagal memuat data"
          description={profilesQuery.isError ? 'Daftar akun tidak bisa diambil dari server.' : 'Data guru tidak bisa diambil dari server.'}
          action={
            <Button size="small" icon={<ReloadOutlined />} onClick={() => { void profilesQuery.refetch(); void teachersQuery.refetch() }}>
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
          loading={teachersQuery.isLoading}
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
          message={`${stats.pending} akun ber-role pending menunggu promosi — ubah role-nya langsung di tabel.`}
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
      <Row gutter={[16, 16]} align="top">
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
            onAdd={() => openLinkModal({ profile: null, teacher: null })}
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
                  message="Kamu sedang mengedit akun milikmu sendiri — berhati-hatilah mengubah role."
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
            teachers={unlinkedTeachers}
            loading={teachersQuery.isLoading}
            isError={teachersQuery.isError}
            onRetry={() => void teachersQuery.refetch()}
            canManage={canManage}
            onLink={(t) => openLinkModal({ profile: null, teacher: t })}
          />
        </Col>
      </Row>

      {/* ── Modal hubungkan guru ↔ akun (dua arah, bisa buat akun baru) ── */}
      {linkTarget && (
        <LinkModal
          target={linkTarget}
          profiles={profiles}
          unlinkedTeachers={unlinkedTeachers}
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
          openLinkModal({ profile: p, teacher: null })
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

      <AppModal
        open={bulkRoleOpen}
        onCancel={() => setBulkRoleOpen(false)}
        title="Ganti role akun"
        okText="Terapkan"
        okButtonProps={{ disabled: !bulkRole || bulkRole === 'developer' }}
        onOk={handleBulkRoleChange}
      >
        <Select
          placeholder="Pilih role baru"
          style={{ width: '100%' }}
          disabled={!canManage}
          onChange={(e) => setBulkRole(e.target.value as string)}
          options={roleMetas.map((r) => ({
            value: r.value,
            label: r.label,
            disabled: r.value === 'developer',
          }))}
        />
        <p style={{ margin: '12px 0', fontSize: 12.5, color: token.colorTextSecondary }}>
          Akun developer dan akun Anda sendiri tidak dapat diubah role-nya.
        </p>
      </AppModal>
    </div>
  )
}
