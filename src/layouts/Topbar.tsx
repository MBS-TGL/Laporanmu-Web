import { Suspense, lazy, useEffect, useMemo, useRef, useState, type ComponentType, type CSSProperties } from 'react'
import {
  AutoComplete,
  Avatar,
  Badge,
  Button,
  Dropdown,
  Grid,
  Input,
  Layout,
  Popover,
  Space,
  Typography,
} from 'antd'
import {
  AppstoreOutlined,
  ArrowRightOutlined,
  BellOutlined,
  CheckOutlined,
  CloseCircleOutlined,
  CloseOutlined,
  DownOutlined,
  InfoCircleOutlined,
  LeftOutlined,
  LogoutOutlined,
  MenuFoldOutlined,
  MenuOutlined,
  MenuUnfoldOutlined,
  ReloadOutlined,
  RobotOutlined,
  SearchOutlined,
  UserOutlined,
  WarningOutlined,
} from '@ant-design/icons'
import { useLocation, useNavigate } from 'react-router-dom'
import { EntitySwitcher } from './EntitySwitcher'
import { AppLauncher } from './AppLauncher'
import {
  DASHBOARD_ITEM,
  NAV_GROUPS,
  filterNavGroups,
  type NavItem,
} from '../shared/constants/navItems'
import { useProfile } from '../shared/hooks/useProfile'
import { useRbac } from '../shared/rbac/useRbac'
import { useFlag, useFlagMap } from '../shared/hooks/useFeatureFlags'
import { useLogout } from '../features/auth/hooks'
import { useNotifications, type AppNotification } from '../shared/hooks/useNotifications'
import { useEntityScope } from '../features/entities/hooks'

// Lazy: chunk asisten chat hanya terunduh saat pertama dibuka.
const ChatAssistant = lazy(() =>
  import('./ChatAssistant').then((m) => ({ default: m.ChatAssistant })),
)

const { Header } = Layout

const ROLE_LABEL: Record<string, string> = {
  developer: 'Developer',
  admin: 'Admin',
  manager: 'Pengurus',
  teacher: 'Guru',
  pending: 'Pending',
}

const NOTIF_TYPE: Record<
  AppNotification['type'],
  { bg: string; border: string; color: string; Icon: ComponentType }
> = {
  error: { bg: '#fef2f2', border: '#fecaca', color: '#dc2626', Icon: CloseCircleOutlined },
  warning: { bg: '#fffbeb', border: '#fde68a', color: '#d97706', Icon: WarningOutlined },
  info: { bg: '#eff6ff', border: '#bfdbfe', color: '#2563eb', Icon: InfoCircleOutlined },
}

interface SearchItem extends NavItem {
  _groupLabel: string
}

interface SearchOption {
  value: string
  label: string
  desc?: string
  group: string
}

// ─── Style const kecil (menggantikan kelas CSS) ──────────────────────────────
/**
 * Tombol ikon Topbar. 36px terlihat pas di bar 56px, tapi target sentuh tetap
 * harus 44px — padding horizontal menambah area tekan tanpa mengubah ikon.
 * Minimal 44px itu aturan, bukan preferensi (R-03).
 */
const iconButtonStyle: CSSProperties = {
  width: 44,
  height: 44,
  color: '#64748b',
  flexShrink: 0,
}

const searchResultRowStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 10,
  padding: '6px 8px',
}

const searchResultIconStyle: CSSProperties = {
  display: 'flex',
  width: 30,
  height: 30,
  flexShrink: 0,
  alignItems: 'center',
  justifyContent: 'center',
  borderRadius: 8,
  background: '#f1f5f9',
  color: '#64748b',
  fontSize: 14,
}

const searchResultTextStyle: CSSProperties = {
  flex: 1,
  minWidth: 0,
  display: 'flex',
  flexDirection: 'column',
}

const searchResultLabelStyle: CSSProperties = {
  fontSize: 12.5,
  fontWeight: 700,
  color: '#0f172a',
  lineHeight: 1.3,
  whiteSpace: 'nowrap',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
}

const searchResultDescStyle: CSSProperties = {
  fontSize: 11.5,
  color: '#64748b',
  lineHeight: 1.35,
  whiteSpace: 'nowrap',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
}

const searchResultGroupStyle: CSSProperties = {
  fontSize: 10,
  fontWeight: 700,
  textTransform: 'uppercase',
  letterSpacing: '0.05em',
  color: '#64748b',
  background: '#f1f5f9',
  borderRadius: 6,
  padding: '2px 7px',
  flexShrink: 0,
}

const kbdBadgeStyle: CSSProperties = {
  fontSize: 11,
  fontWeight: 700,
  color: '#64748b',
  background: '#fff',
  border: '1px solid #e2e8f0',
  borderRadius: 6,
  padding: '1px 6px',
  lineHeight: 1.4,
  userSelect: 'none',
}

const dropdownFooterStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  padding: '6px 14px',
  borderTop: '1px solid #eef2f7',
  fontSize: 11,
  fontWeight: 600,
  color: '#94a3b8',
}

const notifIconBoxStyle: CSSProperties = {
  display: 'flex',
  width: 26,
  height: 26,
  flexShrink: 0,
  alignItems: 'center',
  justifyContent: 'center',
  borderRadius: 8,
  background: '#fff',
  fontSize: 13,
  boxShadow: '0 1px 2px rgba(15, 23, 42, 0.08)',
}

function useProfileMenu(onAction?: () => void) {
  const navigate = useNavigate()
  const { profile } = useProfile()
  const logout = useLogout()
  const multiEntityEnabled = useFlag('system.multi_entity')
  const { entities, entityId, switchEntity } = useEntityScope()

  const activeEntities = (entities ?? []).filter((e) => e.is_active)
  const hasMultipleEntities = multiEntityEnabled && activeEntities.length > 1

  const entityMenuItems = hasMultipleEntities
    ? [
        {
          key: 'entities_header',
          type: 'group' as const,
          label: 'Pilih Lembaga',
          children: activeEntities.map((e) => ({
            key: `entity_${e.id}`,
            icon: e.id === entityId ? <CheckOutlined style={{ color: '#4f46e5' }} /> : <AppstoreOutlined />,
            label: e.name,
            style: e.id === entityId ? { fontWeight: 600, color: '#4f46e5' } : undefined,
          })),
        },
        { type: 'divider' as const },
      ]
    : []

  return {
    profile,
    menu: {
      items: [
        { key: 'name', label: profile?.name ?? '-', disabled: true },
        {
          key: 'role',
          label: `Role: ${ROLE_LABEL[profile?.role ?? ''] ?? profile?.role ?? '-'}`,
          disabled: true,
        },
        { type: 'divider' as const },
        ...entityMenuItems,
        { key: 'account', icon: <UserOutlined />, label: 'Akun Saya' },
        { key: 'logout', icon: <LogoutOutlined />, label: 'Keluar', danger: true },
      ],
      onClick: ({ key }: { key: string }) => {
        if (key === 'logout') {
          onAction?.()
          logout.mutate()
        } else if (key === 'account') {
          onAction?.()
          navigate('/account')
        } else if (key.startsWith('entity_')) {
          const targetId = key.replace('entity_', '')
          switchEntity(targetId)
        }
      },
    },
  }
}

interface TopbarProps {
  isMobile: boolean
  /** Keadaan sidebar desktop — menentukan ikon toggle (desktop saja) */
  collapsed: boolean
  onToggleCollapse: () => void
  /** Mobile: buka drawer menu */
  onOpenDrawer: () => void
  /** Dipanggil setelah logout — menutup drawer mobile */
  onCloseDrawer: () => void
}

export function Topbar({
  isMobile,
  collapsed,
  onToggleCollapse,
  onOpenDrawer,
  onCloseDrawer,
}: TopbarProps) {
  const navigate = useNavigate()
  const location = useLocation()
  const screens = Grid.useBreakpoint()
  // Di ponsel, bottom nav ("Lainnya") sudah membuka drawer menu yang sama,
  // jadi hamburger di topbar hanya duplikat dan memakan lebar. Di tablet
  // (768-991) bottom nav tidak dirender, sehingga hamburger tetap perlu.
  const hasBottomNav = screens.md === false
  const { profile } = useProfile()
  const { menu: profileMenu } = useProfileMenu(onCloseDrawer)
  const { notifications, loading, refreshing, dismiss, refresh } = useNotifications()

  const role = profile?.role ?? null
  const flagMap = useFlagMap()
  const { can } = useRbac()

  // ── Pencarian halaman (AutoComplete — keyboard nav & klik-luar bawaan antd) ──
  const [searchQuery, setSearchQuery] = useState('')
  const [searchFocused, setSearchFocused] = useState(false)
  const searchWrapRef = useRef<HTMLDivElement>(null)

  const searchItems = useMemo<SearchItem[]>(() => {
    const items: SearchItem[] = [{ ...DASHBOARD_ITEM, _groupLabel: '' }]
    filterNavGroups(NAV_GROUPS, role, flagMap, can).forEach((group) => {
      group.items.forEach((item) => items.push({ ...item, _groupLabel: group.label }))
    })
    return items
  }, [role, flagMap, can])

  const searchOptions = useMemo<SearchOption[]>(
    () =>
      searchItems.map((item) => ({
        value: item.to,
        label: item.label,
        desc: item.desc,
        group: item._groupLabel,
      })),
    [searchItems],
  )

  const itemByPath = useMemo(() => new Map(searchItems.map((item) => [item.to, item])), [searchItems])

  const filterSearchOption = (input: string, option?: { value?: string }): boolean => {
    const query = input.trim().toLowerCase()
    if (!query) return false
    const item = option ? itemByPath.get(String(option.value)) : undefined
    if (!item) return false
    return (
      item.label.toLowerCase().includes(query) ||
      (item.desc?.toLowerCase().includes(query) ?? false)
    )
  }

  // Bersihkan pencarian saat pindah halaman
  const [prevPath, setPrevPath] = useState(location.pathname)
  if (location.pathname !== prevPath) {
    setPrevPath(location.pathname)
    setSearchQuery('')
    setSearchFocused(false)
  }

  // Shortcut Ctrl+K / Cmd+K untuk fokus ke pencarian
  const isMac = typeof navigator !== 'undefined' && /Mac/i.test(navigator.platform)
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setSearchFocused(true)
        searchWrapRef.current?.querySelector('input')?.focus()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const handleSearchNavigate = (to: string) => {
    setSearchQuery('')
    setSearchFocused(false)
    navigate(to)
  }

  // ── Notifikasi ────────────────────────────────────────────────────────────
  const [notifOpen, setNotifOpen] = useState(false)
  const urgentCount = notifications.filter((n) => n.type === 'error' || n.type === 'warning').length
  const badgeCount = urgentCount || notifications.length

  // ── Asisten AI ────────────────────────────────────────────────────────────
  const [chatOpen, setChatOpen] = useState(false)
  // Mount sekali setelah pertama dibuka: chunk lazy terunduh belakangan,
  // animasi Drawer antd tetap utuh di buka/tutup berikutnya.
  const [chatMounted, setChatMounted] = useState(false)
  if (chatOpen && !chatMounted) setChatMounted(true)

  const initials = (profile?.name ?? '?')
    .split(' ')
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join('')

  const headerStyle = useMemo(
    () => ({
      background: '#fff',
      padding: isMobile ? '0 12px' : '0 16px',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
      borderBottom: '1px solid #eef2f7',
      height: 56,
      lineHeight: 'normal',
      position: 'sticky' as const,
      top: 0,
      zIndex: 20,
    }),
    [isMobile],
  )

  // Elemen statis di-memo: mengetik di pencarian hanya me-render ulang input,
  // bukan avatar/profil dan panel notifikasi (yang cukup berat).
  const profileTrigger = useMemo(() => isMobile ? (
    <Avatar
      shape="square"
      size={34}
      src={profile?.avatar_url ?? undefined}
      style={{ background: '#4f46e5', color: '#fff', fontWeight: 600, fontSize: 13, borderRadius: 10, cursor: 'pointer' }}
    >
      {profile ? initials : <UserOutlined />}
    </Avatar>
  ) : (
    <Space size={10} style={{ cursor: 'pointer', padding: '4px 8px', borderRadius: 10 }}>
      <Avatar
        shape="square"
        size={34}
        src={profile?.avatar_url ?? undefined}
        style={{ background: '#4f46e5', color: '#fff', fontWeight: 600, fontSize: 13, borderRadius: 10 }}
      >
        {profile ? initials : <UserOutlined />}
      </Avatar>
      <div style={{ lineHeight: 1.3, textAlign: 'left' }}>
        <Typography.Text strong style={{ fontSize: 13, display: 'block' }}>
          {profile?.name ?? 'Pengguna'}
        </Typography.Text>
        <Typography.Text
          type="secondary"
          style={{ fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}
        >
          {ROLE_LABEL[profile?.role ?? '']?.toLowerCase() ?? profile?.role ?? ''}
        </Typography.Text>
      </div>
      <DownOutlined style={{ fontSize: 10, color: '#94a3b8' }} />
    </Space>
  ), [isMobile, profile, initials])

  // Konten panel notifikasi (dirender di dalam Popover)
  const notifContent = useMemo(() => (
    <div style={{ display: 'flex', flexDirection: 'column' }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          padding: '10px 12px',
          borderBottom: '1px solid #eef2f7',
          fontSize: 12,
          fontWeight: 600,
          color: '#0f172a',
        }}
      >
        <BellOutlined style={{ color: '#4f46e5', fontSize: 13 }} />
        <span>Notifikasi</span>
        <Button
          type="text"
          size="small"
          icon={<ReloadOutlined spin={refreshing} />}
          onClick={refresh}
          disabled={refreshing}
          aria-label="Muat ulang notifikasi"
          style={{ marginLeft: 'auto', width: 24, height: 24 }}
        />
      </div>

      <div
        style={{
          maxHeight: 340,
          padding: 8,
          display: 'flex',
          flexDirection: 'column',
          gap: 8,
          overflowY: 'auto',
          scrollbarWidth: 'none',
        }}
      >
        {loading ? (
          <div style={{ padding: '28px 16px', textAlign: 'center', fontSize: 12, color: '#64748b' }}>
            Memuat notifikasi…
          </div>
        ) : notifications.length === 0 ? (
          <div
            style={{
              padding: '28px 16px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 4,
              textAlign: 'center',
              color: '#64748b',
              fontSize: 12,
            }}
          >
            <BellOutlined style={{ fontSize: 30, opacity: 0.15 }} />
            <div style={{ fontWeight: 700, color: '#334155' }}>Tidak ada notifikasi</div>
            <div>Semua aman, tidak ada yang perlu ditindak.</div>
          </div>
        ) : (
          notifications.map((notif) => {
            const type = NOTIF_TYPE[notif.type]
            const Icon = type.Icon
            return (
              <div
                key={notif.id}
                style={{
                  position: 'relative',
                  display: 'flex',
                  gap: 8,
                  padding: 10,
                  border: `1px solid ${type.border}`,
                  borderRadius: 10,
                  background: type.bg,
                }}
              >
                <span style={{ ...notifIconBoxStyle, color: type.color }}>
                  <Icon />
                </span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: '#0f172a', lineHeight: 1.3 }}>
                    {notif.title}
                  </div>
                  <div style={{ fontSize: 11.5, color: '#475569', lineHeight: 1.4, marginTop: 2 }}>
                    {notif.body}
                  </div>
                  {notif.action && (
                    <Button
                      type="link"
                      size="small"
                      icon={<ArrowRightOutlined />}
                      iconPosition="end"
                      onClick={() => {
                        setNotifOpen(false)
                        navigate(notif.action!.route)
                      }}
                      style={{ padding: 0, marginTop: 4, height: 'auto', fontSize: 10.5, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', color: type.color }}
                    >
                      {notif.action.label}
                    </Button>
                  )}
                </div>
                <Button
                  type="text"
                  size="small"
                  icon={<CloseOutlined style={{ fontSize: 11 }} />}
                  onClick={() => dismiss(notif.id)}
                  aria-label="Tutup notifikasi"
                  style={{ position: 'absolute', top: 6, right: 6, width: 20, height: 20, minWidth: 20, color: '#94a3b8' }}
                />
              </div>
            )
          })
        )}
      </div>

      <div
        style={{
          padding: '7px 12px',
          background: '#f8fafc',
          borderTop: '1px solid #eef2f7',
          fontSize: 10.5,
          fontWeight: 600,
          textTransform: 'uppercase',
          letterSpacing: '0.04em',
          color: '#94a3b8',
        }}
      >
        Diperbarui otomatis tiap 5 menit
      </div>
    </div>
  ), [dismiss, loading, navigate, notifications, refreshing, refresh])

  return (
    <>
      <Header style={headerStyle}>
        {/* Mobile Full Search Overlay saat searchFocused aktif */}
        {isMobile && searchFocused ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, width: '100%', height: '100%' }}>
            <Button
              type="text"
              icon={<LeftOutlined style={{ fontSize: 15 }} />}
              onClick={() => {
                setSearchQuery('')
                setSearchFocused(false)
              }}
              aria-label="Kembali"
              style={iconButtonStyle}
            />
            <div ref={searchWrapRef} style={{ flex: 1, minWidth: 0 }}>
              <AutoComplete
                value={searchQuery}
                onChange={(value) => setSearchQuery(typeof value === 'string' ? value : '')}
                onSelect={(value) => handleSearchNavigate(String(value))}
                options={searchOptions}
                showSearch={{ filterOption: filterSearchOption }}
                open={searchQuery.trim().length > 0}
                popupMatchSelectWidth={false}
                popupClassName="mobile-search-dropdown"
                notFoundContent={
                  <div style={{ padding: '20px 16px', textAlign: 'center', fontSize: 12.5, color: '#64748b' }}>
                    Tidak ada halaman yang cocok dengan “{searchQuery.trim()}”
                  </div>
                }
                optionRender={(option) => {
                  const item = itemByPath.get(String(option.value))
                  if (!item) return null
                  const Icon = item.icon
                  return (
                    <div style={searchResultRowStyle}>
                      <span style={searchResultIconStyle}>
                        <Icon />
                      </span>
                      <span style={searchResultTextStyle}>
                        <span style={searchResultLabelStyle}>{item.label}</span>
                        <span style={searchResultDescStyle}>{item.desc}</span>
                      </span>
                      {item._groupLabel && (
                        <span style={searchResultGroupStyle}>{item._groupLabel}</span>
                      )}
                    </div>
                  )
                }}
                style={{ width: '100%' }}
              >
                <Input
                  autoFocus
                  placeholder="Ketik nama halaman…"
                  aria-label="Cari halaman"
                  prefix={<SearchOutlined style={{ color: '#64748b', fontSize: 15 }} />}
                  suffix={
                    searchQuery ? (
                      <Button
                        type="text"
                        size="small"
                        icon={<CloseOutlined style={{ fontSize: 12 }} />}
                        onClick={() => setSearchQuery('')}
                        aria-label="Hapus teks"
                        style={{ width: 22, height: 22, minWidth: 22, color: '#94a3b8' }}
                      />
                    ) : null
                  }
                  style={{ height: 38, borderRadius: 10 }}
                />
              </AutoComplete>
            </div>
          </div>
        ) : (
          <>
            {/* ── Kiri: toggle, logo/brand, pencarian desktop ── */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flex: 1, minWidth: 0 }}>
              {isMobile ? (
                // Mobile: logo ikon + nama brand ringkas
                <Space size={6} align="center">
                  {!hasBottomNav && (
                    <Button
                      type="text"
                      icon={<MenuOutlined />}
                      onClick={onOpenDrawer}
                      aria-label="Buka menu"
                      style={iconButtonStyle}
                    />
                  )}
                  <img
                    src="/logo-icon.png"
                    alt="Logo Laporanmu"
                    width={24}
                    height={24}
                    style={{ borderRadius: 6 }}
                  />
                  <Typography.Text
                    strong
                    className="tb-wordmark"
                    style={{ fontSize: 14, letterSpacing: '-0.02em', color: '#1e293b' }}
                  >
                    Laporanmu
                  </Typography.Text>
                </Space>
              ) : (
                <>
                  <Button
                    type="text"
                    icon={collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
                    onClick={onToggleCollapse}
                    title={collapsed ? 'Perluas sidebar' : 'Ciutkan sidebar'}
                    aria-label={collapsed ? 'Perluas sidebar' : 'Ciutkan sidebar'}
                    style={iconButtonStyle}
                  />
                  <Button
                    type="text"
                    icon={<LeftOutlined />}
                    onClick={() => navigate(-1)}
                    title="Kembali"
                    aria-label="Kembali"
                    style={iconButtonStyle}
                  />
                  <div
                    ref={searchWrapRef}
                    onKeyDown={(event) => {
                      if (event.key === 'Escape') setSearchQuery('')
                    }}
                    style={{ position: 'relative', flex: 1, minWidth: 0, maxWidth: 520 }}
                  >
                    <AutoComplete
                      value={searchQuery}
                      onChange={(value) => setSearchQuery(typeof value === 'string' ? value : '')}
                      onSelect={(value) => handleSearchNavigate(String(value))}
                      options={searchOptions}
                      showSearch={{ filterOption: filterSearchOption }}
                      open={searchFocused && searchQuery.trim().length > 0}
                      onOpenChange={(open) => {
                        if (!open) setSearchFocused(false)
                      }}
                      onFocus={() => setSearchFocused(true)}
                      onBlur={() => setSearchFocused(false)}
                      popupMatchSelectWidth={520}
                      notFoundContent={
                        <div
                          style={{ padding: '22px 16px', textAlign: 'center', fontSize: 12.5, color: '#64748b' }}
                        >
                          Tidak ada halaman yang cocok dengan “{searchQuery.trim()}”
                        </div>
                      }
                      popupRender={(menu) => (
                        <>
                          {menu}
                          <div style={dropdownFooterStyle}>
                            <span>↑↓ Navigasi</span>
                            <span>↵ Buka</span>
                            <span>Esc Tutup</span>
                          </div>
                        </>
                      )}
                      optionRender={(option) => {
                        const item = itemByPath.get(String(option.value))
                        if (!item) return null
                        const Icon = item.icon
                        return (
                          <div style={searchResultRowStyle}>
                            <span style={searchResultIconStyle}>
                              <Icon />
                            </span>
                            <span style={searchResultTextStyle}>
                              <span style={searchResultLabelStyle}>{item.label}</span>
                              <span style={searchResultDescStyle}>{item.desc}</span>
                            </span>
                            {item._groupLabel && (
                              <span style={searchResultGroupStyle}>{item._groupLabel}</span>
                            )}
                          </div>
                        )
                      }}
                      style={{ width: '100%' }}
                    >
                      <Input
                        placeholder="Cari halaman…"
                        aria-label="Cari halaman"
                        prefix={<SearchOutlined style={{ color: '#64748b', fontSize: 15 }} />}
                        suffix={
                          searchFocused ? (
                            <Button
                              type="text"
                              size="small"
                              icon={<CloseOutlined style={{ fontSize: 12 }} />}
                              onClick={() => {
                                setSearchQuery('')
                                setSearchFocused(false)
                              }}
                              aria-label="Tutup pencarian"
                              style={{ width: 22, height: 22, minWidth: 22, color: '#94a3b8' }}
                            />
                          ) : (
                            <span style={kbdBadgeStyle}>{isMac ? '⌘ K' : 'Ctrl K'}</span>
                          )
                        }
                      />
                    </AutoComplete>
                  </div>
                </>
              )}
            </div>

            {/* ── Kanan: search icon (mobile), entity (desktop), asisten AI, notifikasi, profil ── */}
            <div style={{ display: 'flex', alignItems: 'center', gap: isMobile ? 6 : 8, flexShrink: 0 }}>
              {isMobile && (
                <Button
                  type="text"
                  icon={<SearchOutlined style={{ fontSize: 16 }} />}
                  onClick={() => setSearchFocused(true)}
                  aria-label="Cari halaman"
                  style={iconButtonStyle}
                />
              )}

              {/* Entity hanya di desktop. Di mobile pindah ke drawer menu & dropdown profil */}
              {!isMobile && <EntitySwitcher />}

              <AppLauncher />

              <Button
                icon={<RobotOutlined style={{ fontSize: 14 }} />}
                onClick={() => setChatOpen(true)}
                aria-label="Asisten AI"
                style={{
                  height: 44,
                  borderRadius: 10,
                  fontSize: 12.5,
                  fontWeight: 600,
                  paddingInline: isMobile ? 0 : 12,
                  color: '#475569',
                  flexShrink: 0,
                  width: isMobile ? 44 : undefined,
                }}
              >
                {!isMobile && <span>Asisten AI</span>}
              </Button>

              <Popover
                trigger={['click']}
                placement="bottomRight"
                arrow={false}
                open={notifOpen}
                onOpenChange={setNotifOpen}
                styles={{
                  root: { width: 330, maxWidth: 'calc(100vw - 24px)' },
                  container: { padding: 0, overflow: 'hidden' },
                }}
                content={notifContent}
              >
                <Badge count={badgeCount} overflowCount={9} color="#ef4444">
                  <Button
                    type="text"
                    icon={
                      <BellOutlined
                        className={urgentCount > 0 ? 'tb-bell-shake' : undefined}
                        style={{ fontSize: 17 }}
                      />
                    }
                    aria-label="Notifikasi"
                    style={iconButtonStyle}
                  />
                </Badge>
              </Popover>

              {!isMobile && <div style={{ width: 1, height: 24, background: '#e2e8f0', margin: '0 6px' }} />}

              <Dropdown menu={profileMenu} placement="bottomRight" trigger={['click']}>
                {profileTrigger}
              </Dropdown>
            </div>
          </>
        )}
      </Header>

      {chatMounted && (
        <Suspense fallback={null}>
          <ChatAssistant open={chatOpen} onClose={() => setChatOpen(false)} />
        </Suspense>
      )}
    </>
  )
}
