import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { Grid, theme } from 'antd'

export interface TabBarItem {
  key: string
  label: string
  /** Angka di samping label (mis. jumlah arsip). Nol atau kosong tidak ditampilkan. */
  count?: number
  /** id panel yang dikontrol; kosongkan bila bar ini bukan pemilik panel. */
  panelId?: string
}

interface TabBarProps {
  items: TabBarItem[]
  value: string
  onChange: (key: string) => void
  /** Nama grup untuk pembaca layar, mis. "Bagian Data & Penyimpanan". */
  label: string
  /** `underline` untuk tab utama, `pill` untuk sub-tab. */
  variant: 'underline' | 'pill'
  /** Prefiks id untuk relasi aria-controls / aria-labelledby. */
  idPrefix: string
}

/**
 * Bar tab yang bisa di-scroll horizontal di semua lebar layar. Dipakai untuk
 * tab utama (gaya underline) dan sub-tab (gaya pill) supaya perilaku mobile
 * sama: tidak ada tab yang menghilang ke menu "..." seperti bawaan AntD Tabs.
 *
 * Keyboard: Tab masuk ke tab aktif (roving tabindex), ArrowLeft/ArrowRight
 * berpindah tab, Home/End ke ujung (R-32).
 */
export function TabBar({ items, value, onChange, label, variant, idPrefix }: TabBarProps) {
  const { token } = theme.useToken()
  const screens = Grid.useBreakpoint()
  const isMobile = !screens.md
  const [hovered, setHovered] = useState<string | null>(null)
  const listRef = useRef<HTMLDivElement | null>(null)

  // Tab aktif selalu ditarik ke tengah supaya tidak terpotong saat bar
  // di-scroll. `inline: 'nearest'` dihormati agar render awal tidak melompat.
  useEffect(() => {
    listRef.current
      ?.querySelector<HTMLElement>(`[data-tab-key="${CSS.escape(value)}"]`)
      ?.scrollIntoView({ inline: 'center', block: 'nearest' })
  }, [value])

  const focusTab = (key: string) => {
    listRef.current?.querySelector<HTMLElement>(`[data-tab-key="${CSS.escape(key)}"]`)?.focus()
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const index = items.findIndex((item) => item.key === value)
    if (index < 0) return
    let next: number
    if (event.key === 'ArrowRight') next = (index + 1) % items.length
    else if (event.key === 'ArrowLeft') next = (index - 1 + items.length) % items.length
    else if (event.key === 'Home') next = 0
    else if (event.key === 'End') next = items.length - 1
    else return
    event.preventDefault()
    const target = items[next].key
    onChange(target)
    focusTab(target)
  }

  return (
    <div
      ref={listRef}
      role="tablist"
      aria-label={label}
      aria-orientation="horizontal"
      onKeyDown={handleKeyDown}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: variant === 'pill' ? 8 : isMobile ? 16 : 24,
        overflowX: 'auto',
        whiteSpace: 'nowrap',
        flexShrink: 0,
        scrollPaddingInline: 16,
        ...(variant === 'underline'
          ? {
              borderBottom: `1px solid ${token.colorBorderSecondary}`,
              marginBottom: 20,
            }
          : { paddingBottom: 14, marginBottom: 16 }),
      }}
    >
      {items.map((item) => {
        const active = item.key === value
        const hover = hovered === item.key && !active
        const underline = variant === 'underline'
        return (
          <button
            key={item.key}
            type="button"
            role="tab"
            id={`${idPrefix}-tab-${item.key}`}
            data-tab-key={item.key}
            aria-selected={active}
            aria-controls={item.panelId}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(item.key)}
            onMouseEnter={() => setHovered(item.key)}
            onMouseLeave={() => setHovered((prev) => (prev === item.key ? null : prev))}
        style={{
          flexShrink: 0,
          ...(underline
            ? {
                minHeight: isMobile ? 44 : 38,
                padding: '0 2px',
                border: 'none',
                borderBottom: `2px solid ${active ? token.colorPrimary : 'transparent'}`,
                background: 'transparent',
                color: active ? token.colorPrimary : hover ? token.colorText : token.colorTextSecondary,
                font: 'inherit',
                fontSize: 13.5,
                fontWeight: active ? 600 : 500,
                lineHeight: 1.4,
                cursor: 'pointer',
                transition: 'color .15s, border-color .15s',
              }
            : {
                minHeight: isMobile ? 44 : 32,
                padding: isMobile ? '8px 16px' : '5px 14px',
                borderRadius: 999,
                border: `1px solid ${active ? token.colorPrimary : hover ? token.colorPrimaryHover : token.colorBorder}`,
                background: active ? token.colorPrimaryBg : token.colorBgContainer,
                color: active ? token.colorPrimary : hover ? token.colorText : token.colorTextSecondary,
                font: 'inherit',
                fontSize: 13,
                fontWeight: active ? 600 : 500,
                lineHeight: 1.4,
                cursor: 'pointer',
                transition: 'border-color .15s, background .15s, color .15s',
              }),
          // Highlight ketuk bawaan browser berbentuk KOTAK dan mengabaikan
          // border-radius, sehingga pil tampak punya kotak abu-abu saat diklik.
          // Matikan; fokus keyboard tetap terlihat lewat :focus-visible di index.css.
          WebkitTapHighlightColor: 'transparent',
          outlineOffset: 2,
        }}
          >
            {item.label}
            {item.count !== undefined && item.count > 0 && (
              <span
                style={{
                  marginLeft: 6,
                  padding: '0 6px',
                  borderRadius: 999,
                  background: active ? token.colorPrimaryBg : token.colorFillSecondary,
                  color: active ? token.colorPrimary : token.colorTextSecondary,
                  fontSize: 11,
                  fontWeight: 600,
                  lineHeight: '16px',
                  fontVariantNumeric: 'tabular-nums',
                  display: 'inline-block',
                  verticalAlign: 'middle',
                }}
              >
                {item.count.toLocaleString('id')}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}
