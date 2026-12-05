import { useMemo, useState } from 'react'
import { Button, Grid, Popover, Tooltip, theme } from 'antd'
import { UnorderedListOutlined } from '@ant-design/icons'
import { useNavigate } from 'react-router-dom'
import { NAV_GROUPS, filterNavGroups } from '../shared/constants/navItems'
import { useProfile } from '../shared/hooks/useProfile'
import { useFlagMap } from '../shared/hooks/useFeatureFlags'
import { useRbac } from '../shared/rbac/useRbac'

/**
 * Peluncur menu — pintu cepat ke semua kategori dari Topbar.
 *
 * Sengaja BUKAN mode sub-app: klik kategori langsung membuka halaman pertama
 * kategori itu, sidebar tetap utuh. Dengan begitu Favorit, Ctrl+K, penanda
 * aktif, dan 60+ alias lama tetap bekerja; tidak ada state mode baru yang
 * harus ikut di URL. Kategori diambil dari NAV_GROUPS sehingga otomatis
 * patuh RBAC, feature flag, dan urutan sidebar.
 */
export function AppLauncher() {
  const { token } = theme.useToken()
  const navigate = useNavigate()
  const { profile } = useProfile()
  const flagMap = useFlagMap()
  const { can } = useRbac()
  const screens = Grid.useBreakpoint()
  const isMobile = !screens.lg
  const [open, setOpen] = useState(false)

  const groups = useMemo(
    () => filterNavGroups(NAV_GROUPS, profile?.role ?? null, flagMap, can),
    [profile?.role, flagMap, can],
  )

  // Kategori tanpa item yang lolos izin tidak ditampilkan sama sekali.
  if (groups.length === 0) return null

  const goTo = (to: string) => {
    setOpen(false)
    navigate(to)
  }

  const content = (
    <div
      role="menu"
      aria-label="Semua kategori menu"
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(2, minmax(148px, 1fr))',
        gap: 2,
        padding: 2,
      }}
    >
      {groups.map((group) => {
        const Icon = group.icon
        const first = group.items[0]
        return (
          <button
            key={group.key}
            type="button"
            role="menuitem"
            onClick={() => goTo(first.to)}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              padding: '10px 12px',
              border: 'none',
              borderRadius: 10,
              background: 'transparent',
              cursor: 'pointer',
              textAlign: 'left',
              color: token.colorText,
            }}
            onMouseEnter={(event) => {
              event.currentTarget.style.background = token.colorFillTertiary
            }}
            onMouseLeave={(event) => {
              event.currentTarget.style.background = 'transparent'
            }}
          >
            <Icon aria-hidden="true" style={{ fontSize: 17, color: token.colorTextSecondary, flexShrink: 0 }} />
            <span style={{ fontSize: 13, fontWeight: 600, lineHeight: 1.3, whiteSpace: 'nowrap' }}>
              {group.label}
            </span>
          </button>
        )
      })}
    </div>
  )

  return (
    <Popover
      trigger={['click']}
      // Desktop: menempel kanan tombol (ia duduk di deret kanan Topbar).
      // Mobile: tombol bergeser ke tengah deret, jadi dipusatkan agar tidak
      // menggantung di bawah tombol yang salah.
      placement={isMobile ? 'bottom' : 'bottomRight'}
      arrow={false}
      open={open}
      onOpenChange={setOpen}
      styles={{
        // Grid 2x148px bisa melebihi layar sempit; biarkan menyusut.
        root: { maxWidth: 'calc(100vw - 24px)' },
        container: { padding: 6 },
      }}
      content={content}
    >
      <Tooltip title="Semua kategori" placement="bottom">
        {/* Ikon daftar, bukan kotak-kotak: AppstoreOutlined sudah dipakai
            EntitySwitcher tepat di sebelah tombol ini. */}
        <Button
          type="text"
          icon={<UnorderedListOutlined style={{ fontSize: 16 }} />}
          aria-label="Buka semua kategori menu"
          aria-haspopup="menu"
          aria-expanded={open}
          style={{ width: 36, height: 36, color: '#64748b', flexShrink: 0 }}
        />
      </Tooltip>
    </Popover>
  )
}
