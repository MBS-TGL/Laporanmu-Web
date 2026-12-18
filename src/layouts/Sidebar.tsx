import { memo, useCallback, useEffect, useId, useMemo, useRef, useState, type Ref } from 'react'
import { Button, Popover, Tooltip, theme } from 'antd'
import { useQuery } from '@tanstack/react-query'
import { DownOutlined, StarFilled, StarOutlined } from '@ant-design/icons'
import { useLocation, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import {
  DASHBOARD_ITEM,
  NAV_GROUPS,
  filterNavGroups,
  filterNavItems,
  matchesLocation,
  type NavGroup,
  type NavItem,
} from '../shared/constants/navItems'
import { useProfile } from '../shared/hooks/useProfile'
import { useRbac } from '../shared/rbac/useRbac'
import { useFlagMap } from '../shared/hooks/useFeatureFlags'
import { useMenuFavorites, useNavBadges, useToggleMenuFavorite } from '../shared/hooks/useMenu'
import { collapseTransition, collapseVariants, railTransition } from '../shared/motion'
import { EntitySwitcher } from './EntitySwitcher'
import { supabase } from '../lib/supabase'

/** Tahun akademik aktif untuk subjudul brand di sidebar (mis. "TA 2026/2027"). */
function useActiveAcademicYear() {
  return useQuery({
    queryKey: ['active-academic-year'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('academic_years')
        .select('name')
        .eq('is_active', true)
        .is('deleted_at', null)
        .maybeSingle()
      if (error) throw error
      return (data as { name: string } | null)?.name ?? null
    },
    staleTime: 5 * 60 * 1000,
    retry: false,
  })
}

// ─── Persistensi grup terbuka ───────────────────────────────────────────────
// Default: semua grup terbuka (key yang belum pernah di-toggle dianggap terbuka).
// Key tidak dinaikkan agar preferensi pengguna yang sudah ada tetap dipakai.
const GROUPS_KEY = 'sidebar-groups-open-v4'

function getInitialGroupsOpen(): Record<string, boolean> {
  try {
    const stored = localStorage.getItem(GROUPS_KEY)
    return stored ? (JSON.parse(stored) as Record<string, boolean>) : {}
  } catch {
    return {}
  }
}

// ─── Badge angka ────────────────────────────────────────────────────────────
/**
 * Pil angka kecil. Digambar manual agar DOM ringan dan tinggi baris tetap.
 * `pinned` = ada tombol bintang di kanan; pil digeser agar tidak bertumpuk.
 */
function CountPill({ value, reserve }: { value: number; reserve: boolean }) {
  if (value <= 0) return null
  return (
    <span
      style={{
        minWidth: 18,
        height: 18,
        padding: '0 5px',
        marginLeft: 8,
        marginRight: reserve ? 22 : 0,
        borderRadius: 999,
        background: '#e11d48',
        color: '#fff',
        fontSize: 10.5,
        fontWeight: 700,
        lineHeight: 1,
        fontVariantNumeric: 'tabular-nums',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
      }}
    >
      {value > 99 ? '99+' : value}
    </span>
  )
}

// ─── Satu baris navigasi ────────────────────────────────────────────────────
interface NavItemButtonProps {
  item: NavItem
  active: boolean
  /** Rail ciut: hanya ikon, label disembunyikan */
  iconOnly?: boolean
  /** Anak grup: indikator aktif menempel ke guide line */
  inGroup?: boolean
  /** layoutId rail indigo — satu id per instance Sidebar */
  railId?: string
  /** Jumlah butuh tindakan; >0 menampilkan pil angka */
  badgeCount?: number
  /** Titik kecil di ikon (dipakai rail untuk menandai grup berisi item) */
  dot?: boolean
  /** Tombol sematkan; disembunyikan sampai hover/fokus agar baris tenang */
  onTogglePin?: (itemTo: string, pinned: boolean) => void
  /** Izin sematkan tersedia (favorit sudah termuat & rail tidak ciut). */
  canPin?: boolean
  pinned?: boolean
  onNavigate: (to: string) => void
  /** Baris setinggi 44px untuk drawer ponsel (target sentuh minimum). */
  tall?: boolean
  /** Dipakai Tooltip/Popover antd — wajib diteruskan ke elemen DOM. */
  ref?: Ref<HTMLDivElement>
}

// memo + callback stabil: pindah route hanya me-render ulang item aktif/nonaktif,
// bukan ~38 baris navigasi sekaligus (penting di perangkat kelas bawah).
const NavItemButton = memo(function NavItemButton({
  item,
  active,
  iconOnly = false,
  inGroup = false,
  railId,
  badgeCount = 0,
  dot = false,
  onTogglePin,
  canPin = false,
  pinned = false,
  onNavigate,
  tall = false,
  ref,
}: NavItemButtonProps) {
  const { token } = theme.useToken()
  const [hovered, setHovered] = useState(false)
  const [focused, setFocused] = useState(false)
  const Icon = item.icon
  // Tombol pin hanya terlihat saat baris disentuh atau sedang fokus keyboard.
  const pinVisible = pinned || hovered || focused

  return (
    <div
      ref={ref}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={{ position: 'relative' }}
    >
      {/* Rail aktif: bar tipis di tepi kiri, melompat antar item via layoutId */}
      {active && railId && (
        <motion.span
          aria-hidden="true"
          layoutId={railId}
          transition={railTransition}
          style={{
            position: 'absolute',
            top: 5,
            bottom: 5,
            left: inGroup ? -4 : 0,
            width: 3,
            borderRadius: 999,
            background: token.colorPrimary,
            zIndex: 1,
          }}
        />
      )}

      <Button
        type="text"
        onClick={() => onNavigate(item.to)}
        aria-label={iconOnly ? item.label : undefined}
        aria-current={active ? 'page' : undefined}
        style={{
          position: 'relative',
          width: '100%',
          height: tall ? 44 : 38,
          paddingInline: iconOnly ? 0 : 12,
          justifyContent: iconOnly ? 'center' : 'flex-start',
          textAlign: 'left',
          gap: iconOnly ? 0 : 10,
          fontSize: 14,
          fontWeight: active ? 650 : 500,
          color: active ? token.colorPrimary : token.colorText,
          background: active ? token.colorPrimaryBg : hovered ? token.colorFillTertiary : undefined,
          borderRadius: 9,
          minWidth: 0,
        }}
      >
        {/* Titik notifikasi khusus rail ikon: di sudut kanan atas tombol, bukan
            menempel di ikon, agar ikon tetap terbaca. */}
        {iconOnly && dot && (
          <span
            aria-hidden="true"
            style={{
              position: 'absolute',
              top: 7,
              right: 7,
              width: 7,
              height: 7,
              borderRadius: 999,
              background: '#e11d48',
              boxShadow: `0 0 0 2px ${token.colorBgContainer}`,
            }}
          />
        )}
        <span
          style={{
            position: 'relative',
            display: 'flex',
            width: 18,
            flexShrink: 0,
            alignItems: 'center',
            justifyContent: 'center',
            color: active ? token.colorPrimary : token.colorTextSecondary,
          }}
        >
          <Icon aria-hidden="true" style={{ fontSize: 17 }} />
        </span>

        {!iconOnly && (
          <>
            <span
              style={{
                flex: 1,
                minWidth: 0,
                textAlign: 'left',
                lineHeight: '20px',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {item.label}
            </span>
            <CountPill value={badgeCount} reserve={canPin} />
          </>
        )}
      </Button>

      {/* Pin di luar <Button>: kontrol interaktif tidak boleh bersarang (a11y).
          Saat tidak tampil, pointer-events dimatikan agar tidak mencuri klik. */}
      {!iconOnly && canPin && (
        <button
          type="button"
          aria-label={pinned ? `Lepas favorit ${item.label}` : `Sematkan ${item.label}`}
          aria-pressed={pinned}
          title={pinned ? 'Lepas dari favorit' : 'Sematkan ke favorit'}
          onClick={(event) => {
            event.stopPropagation()
            onTogglePin?.(item.to, pinned)
          }}
          style={{
            position: 'absolute',
            right: 6,
            top: '50%',
            transform: 'translateY(-50%)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: 24,
            height: 24,
            padding: 0,
            border: 'none',
            borderRadius: 6,
            background: 'transparent',
            cursor: 'pointer',
            color: pinned ? '#d97706' : token.colorTextTertiary,
            opacity: pinVisible ? 1 : 0,
            pointerEvents: pinVisible ? 'auto' : 'none',
            transition: 'opacity 0.15s ease',
          }}
        >
          {pinned ? <StarFilled style={{ fontSize: 12 }} /> : <StarOutlined style={{ fontSize: 12 }} />}
        </button>
      )}
    </div>
  )
})

interface SidebarProps {
  /** Rail ciut: ikon per kategori dengan flyout */
  collapsed?: boolean
  /** Dipanggil setelah item diklik — dipakai drawer mobile untuk menutup diri */
  onNavigate?: () => void
  /** Tampilkan pemilih lembaga di bawah brand (dipakai drawer mobile). */
  showEntity?: boolean
  /** Baris 44px: dipakai drawer ponsel agar target sentuh memenuhi minimum. */
  tallRows?: boolean
}

export function Sidebar({ collapsed = false, onNavigate, showEntity = false, tallRows = false }: SidebarProps) {
  const { token } = theme.useToken()
  const navigate = useNavigate()
  const location = useLocation()
  const { profile } = useProfile()
  const activeYear = useActiveAcademicYear()
  const role = profile?.role ?? null
  // Unik per instance Sidebar — Sider desktop & Drawer mobile tidak share layoutId
  const railId = useId()
  const flagMap = useFlagMap()
  const { can } = useRbac()
  const badgesQuery = useNavBadges()
  const favoritesQuery = useMenuFavorites()
  const toggleFavorite = useToggleMenuFavorite()
  const badges = badgesQuery.data
  const favorites = useMemo(() => new Set(favoritesQuery.data ?? []), [favoritesQuery.data])

  const visibleGroups = useMemo(
    () => filterNavGroups(NAV_GROUPS, role, flagMap, can),
    [role, flagMap, can],
  )
  const visibleDashboard = useMemo(
    () => filterNavItems([DASHBOARD_ITEM], role, flagMap, can)[0] ?? DASHBOARD_ITEM,
    [role, flagMap, can],
  )

  const allItems = useMemo(
    () => [visibleDashboard, ...visibleGroups.flatMap((group) => group.items)],
    [visibleDashboard, visibleGroups],
  )

  // Item paling spesifik yang cocok dengan path saat ini (/rapor/arsip > /rapor)
  const activeItem = useMemo(() => {
    const matches = allItems.filter((item) => matchesLocation(item.to, location.pathname, location.search))
    // Item bertab (mis. /employees?tab=workload) menang atas item path polos.
    return matches.sort((a, b) => {
      const tabRank = Number(b.to.includes('?')) - Number(a.to.includes('?'))
      return tabRank || b.to.length - a.to.length
    })[0] ?? null
  }, [allItems, location.pathname, location.search])

  const activeGroupKey = useMemo(
    () =>
      visibleGroups.find((group) => group.items.some((item) => item.to === activeItem?.to))?.key ??
      null,
    [visibleGroups, activeItem],
  )

  const [groupsOpen, setGroupsOpen] = useState(getInitialGroupsOpen)
  // Rail ciut: grup yang flyout-nya sedang terbuka
  const [railOpenKey, setRailOpenKey] = useState<string | null>(null)

  useEffect(() => {
    try {
      localStorage.setItem(GROUPS_KEY, JSON.stringify(groupsOpen))
    } catch {
      /* ignore */
    }
  }, [groupsOpen])

  // Saat pindah ke halaman di grup yang sedang tertutup, buka grup itu.
  const [prevGroupKey, setPrevGroupKey] = useState<string | null>(null)
  if (activeGroupKey && activeGroupKey !== prevGroupKey) {
    setPrevGroupKey(activeGroupKey)
    if (groupsOpen[activeGroupKey] === false) setGroupsOpen({ ...groupsOpen, [activeGroupKey]: true })
  }

  // Tutup flyout rail saat pindah halaman
  const [prevPath, setPrevPath] = useState(location.pathname)
  if (location.pathname !== prevPath) {
    setPrevPath(location.pathname)
    if (railOpenKey !== null) setRailOpenKey(null)
  }

  const toggleGroup = (key: string) =>
    setGroupsOpen((prev) => ({ ...prev, [key]: !(prev[key] ?? true) }))

  // onNavigate dari MainLayout sering berupa arrow baru (drawer mobile). Ref
  // menjaga identitas goTo stabil agar memo NavItemButton tetap efektif.
  const onNavigateRef = useRef(onNavigate)
  useEffect(() => {
    onNavigateRef.current = onNavigate
  }, [onNavigate])
  const goTo = useCallback(
    (to: string) => {
      navigate(to)
      onNavigateRef.current?.()
    },
    [navigate],
  )
  const toggleFavoriteMutate = toggleFavorite.mutate
  const pinFavorite = useCallback(
    (itemTo: string, pinned: boolean) => toggleFavoriteMutate({ itemTo, pinned }),
    [toggleFavoriteMutate],
  )

  const badgeFor = (item: NavItem) => (item.badge ? (badges?.[item.badge] ?? 0) : 0)

  const renderNavItem = (item: NavItem, inGroup = false) => {
    const pinned = favorites.has(item.to)
    const button = (
      <NavItemButton
        item={item}
        active={activeItem?.to === item.to}
        iconOnly={collapsed}
        inGroup={inGroup}
        tall={tallRows}
        railId={railId}
        badgeCount={badgeFor(item)}
        pinned={pinned}
        canPin={!collapsed && favoritesQuery.isSuccess}
        onTogglePin={pinFavorite}
        onNavigate={goTo}
      />
    )
    return collapsed ? (
      <Tooltip key={item.to} title={item.label} placement="right" mouseEnterDelay={0.15}>
        {button}
      </Tooltip>
    ) : (
      <div key={item.to}>{button}</div>
    )
  }

  const favoriteItems = allItems.filter((item) => favorites.has(item.to))

  // ─── Brand ────────────────────────────────────────────────────────────────
  const brand = (
    <div
      style={{
        height: 56,
        flexShrink: 0,
        display: 'flex',
        alignItems: 'center',
        gap: 10,
        justifyContent: collapsed ? 'center' : 'flex-start',
        padding: collapsed ? 0 : '0 12px',
        borderBottom: `1px solid ${token.colorBorderSecondary}`,
      }}
    >
      <img
        src="/logo-icon.png"
        alt="Logo Laporanmu"
        width={34}
        height={34}
        style={{ borderRadius: 9, flexShrink: 0 }}
      />
      {!collapsed && (
        <div style={{ minWidth: 0, lineHeight: 1.3 }}>
          <div
            style={{
              fontSize: 14,
              fontWeight: 700,
              color: token.colorTextHeading,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            Laporanmu
          </div>
          <div
            style={{
              fontSize: 11.5,
              fontWeight: 600,
              letterSpacing: '0.02em',
              color: token.colorTextSecondary,
            }}
          >
            {activeYear.data ? `TA ${activeYear.data}` : 'Panel Staf'}
          </div>
        </div>
      )}
    </div>
  )

  // ─── Navigasi ─────────────────────────────────────────────────────────────
  const nav = (
    <nav
      aria-label="Navigasi utama"
      style={{
        flex: 1,
        minHeight: 0,
        overflowY: 'auto',
        overflowX: 'hidden',
        // Jangan set `scrollbarWidth: 'thin'` di sini: index.css sudah
        // menyembunyikan scrollbar global (::-webkit-scrollbar + *), dan nilai
        // inline ini menimpanya sehingga bar muncul lagi.
        padding: collapsed ? '8px 6px' : 10,
        display: 'flex',
        flexDirection: 'column',
        gap: 2,
      }}
    >
      {renderNavItem(visibleDashboard)}

      {/* Favorit: pintasan ke halaman yang disematkan. Hanya item yang masih
          lolos filter izin/flag yang dirender. */}
      {favoriteItems.length > 0 && (
        <>
          {!collapsed && (
            <div
              style={{
                fontSize: 11,
                fontWeight: 700,
                letterSpacing: '0.06em',
                textTransform: 'uppercase',
                color: token.colorTextTertiary,
                padding: '10px 12px 4px',
              }}
            >
              Favorit
            </div>
          )}
          {favoriteItems.map((item) => renderNavItem(item))}
        </>
      )}

      {!collapsed && (
        <>
          <div
            aria-hidden="true"
            style={{
              height: 1,
              background: token.colorBorderSecondary,
              margin: '8px 4px 4px',
              flexShrink: 0,
            }}
          />

          {visibleGroups.map((group: NavGroup) => {
            const showChildren = groupsOpen[group.key] ?? true
            return (
              <div
                key={group.key}
                style={{ display: 'flex', flexDirection: 'column', flexShrink: 0 }}
              >
                <Button
                  type="text"
                  onClick={() => toggleGroup(group.key)}
                  aria-expanded={showChildren}
                  style={{
                    width: '100%',
                    height: tallRows ? 44 : 34,
                    marginTop: 4,
                    paddingInline: 12,
                    justifyContent: 'space-between',
                    borderRadius: 9,
                    color: token.colorTextSecondary,
                  }}
                >
                  <span
                    style={{
                      fontSize: 11.5,
                      fontWeight: 700,
                      letterSpacing: '0.06em',
                      textTransform: 'uppercase',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {group.label}
                  </span>
                  <DownOutlined
                    style={{
                      fontSize: 10,
                      opacity: 0.55,
                      flexShrink: 0,
                      transform: showChildren ? 'rotate(0deg)' : 'rotate(-90deg)',
                      transition: 'transform 0.2s ease',
                    }}
                  />
                </Button>

                {/* Anak grup: indent + guide line hierarki, dianimasikan agar
                    daftar berubah kontinu (bukan pop). */}
                <AnimatePresence initial={false}>
                  {showChildren && (
                    <motion.div
                      initial="initial"
                      animate="animate"
                      exit="exit"
                      variants={collapseVariants}
                      transition={collapseTransition}
                      style={{
                        margin: '2px 4px 0 10px',
                        padding: '2px 0 2px 4px',
                        borderLeft: `1px solid ${token.colorBorderSecondary}`,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 2,
                        overflow: 'hidden',
                      }}
                    >
                      {group.items.map((item) => renderNavItem(item, true))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )
          })}
        </>
      )}

      {/* Rail ciut: satu ikon per kategori; hover membuka flyout itemnya. */}
      {collapsed &&
        visibleGroups.map((group: NavGroup) => {
          const hasActive = activeGroupKey === group.key
          const groupBadge = group.items.reduce((sum, item) => sum + badgeFor(item), 0)
          return (
            <Popover
              key={group.key}
              placement="rightTop"
              trigger={['hover', 'click']}
              mouseEnterDelay={0.1}
              mouseLeaveDelay={0.15}
              arrow={false}
              open={railOpenKey === group.key}
              onOpenChange={(open) => setRailOpenKey(open ? group.key : null)}
              styles={{ container: { padding: 6, minWidth: 216 } }}
              content={
                <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <div
                    style={{
                      fontSize: 11,
                      fontWeight: 700,
                      letterSpacing: '0.06em',
                      textTransform: 'uppercase',
                      color: token.colorTextTertiary,
                      padding: '4px 12px 6px',
                    }}
                  >
                    {group.label}
                  </div>
                  {group.items.map((item) => (
                    <NavItemButton
                      key={item.to}
                      item={item}
                      active={activeItem?.to === item.to}
                      badgeCount={badgeFor(item)}
                      onNavigate={(to) => {
                        goTo(to)
                        setRailOpenKey(null)
                      }}
                    />
                  ))}
                </div>
              }
            >
              <NavItemButton
                item={{ to: group.key, label: group.label, icon: group.icon, desc: '' }}
                active={hasActive}
                iconOnly
                railId={railId}
                dot={groupBadge > 0}
                onNavigate={() => setRailOpenKey(railOpenKey === group.key ? null : group.key)}
              />
            </Popover>
          )
        })}
    </nav>
  )

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      {brand}
      {showEntity && !collapsed && <EntitySwitcher fullWidth />}
      {nav}
    </div>
  )
}
