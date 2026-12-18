import type { CSSProperties, ReactNode } from 'react'

/**
 * Ikon inline untuk landing page. Sengaja tidak memakai @ant-design/icons:
 * landing harus tetap ringan tanpa library UI apa pun.
 */
function Svg({
  size = 16,
  strokeWidth = 2,
  fill = 'none',
  children,
  style,
  className,
}: {
  size?: number
  strokeWidth?: number
  fill?: string
  children: ReactNode
  style?: CSSProperties
  className?: string
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={fill}
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      style={{ flexShrink: 0, ...style }}
      className={className}
    >
      {children}
    </svg>
  )
}

export function IconSearch(p: { size?: number; style?: CSSProperties }) {
  return (
    <Svg {...p}>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.6-3.6" />
    </Svg>
  )
}

export function IconLock(p: { size?: number; style?: CSSProperties }) {
  return (
    <Svg {...p}>
      <rect x="4.5" y="10.5" width="15" height="10" rx="2" />
      <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" />
    </Svg>
  )
}

export function IconCheck(p: { size?: number; style?: CSSProperties; className?: string }) {
  return (
    <Svg {...p} strokeWidth={2.5}>
      <path d="m20 6.5-9.5 9.5L5 10.5" />
    </Svg>
  )
}

export function IconChevronDown(p: { size?: number; style?: CSSProperties }) {
  return (
    <Svg {...p}>
      <path d="m6 9 6 6 6-6" />
    </Svg>
  )
}

export function IconArrowRight(p: { size?: number; style?: CSSProperties }) {
  return (
    <Svg {...p}>
      <path d="M4 12h15" />
      <path d="m13 6 6 6-6 6" />
    </Svg>
  )
}

export function IconMenu(p: { size?: number; style?: CSSProperties }) {
  return (
    <Svg {...p}>
      <path d="M4 6h16M4 12h16M4 18h16" />
    </Svg>
  )
}

export function IconClose(p: { size?: number; style?: CSSProperties }) {
  return (
    <Svg {...p}>
      <path d="M6 6l12 12M18 6 6 18" />
    </Svg>
  )
}

export function IconPlusCircle(p: { size?: number; style?: CSSProperties }) {
  return (
    <Svg {...p}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 8v8M8 12h8" />
    </Svg>
  )
}

export function IconMinusCircle(p: { size?: number; style?: CSSProperties }) {
  return (
    <Svg {...p}>
      <circle cx="12" cy="12" r="9" />
      <path d="M8 12h8" />
    </Svg>
  )
}

export function IconQr(p: { size?: number; style?: CSSProperties }) {
  return (
    <Svg {...p}>
      <rect x="3.5" y="3.5" width="6.5" height="6.5" rx="1" />
      <rect x="14" y="3.5" width="6.5" height="6.5" rx="1" />
      <rect x="3.5" y="14" width="6.5" height="6.5" rx="1" />
      <path d="M14 14h2.5v2.5H14zM20.5 20.5H21M17.5 20.5h-1v-1" />
    </Svg>
  )
}

export function IconUsers(p: { size?: number; style?: CSSProperties }) {
  return (
    <Svg {...p}>
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </Svg>
  )
}

export function IconAudit(p: { size?: number; style?: CSSProperties }) {
  return (
    <Svg {...p}>
      <rect x="5" y="4" width="14" height="17" rx="2" />
      <path d="M9 4V3h6v1M9 10h6M9 14h4M9 18h3" />
    </Svg>
  )
}

export function IconShield(p: { size?: number; style?: CSSProperties }) {
  return (
    <Svg {...p}>
      <path d="M12 3l7 3v5.5c0 4.4-2.9 7.5-7 9.5-4.1-2-7-5.1-7-9.5V6z" />
      <path d="m9 12 2 2 4-4" />
    </Svg>
  )
}

export function IconKey(p: { size?: number; style?: CSSProperties }) {
  return (
    <Svg {...p}>
      <circle cx="8" cy="15" r="4" />
      <path d="m11 12 8-8M16 4h4v4" />
    </Svg>
  )
}

export function IconFileShield(p: { size?: number; style?: CSSProperties }) {
  return (
    <Svg {...p}>
      <path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z" />
      <path d="M14 3v6h6M9 15l2 2 3-3" />
    </Svg>
  )
}

export function IconFileCheck(p: { size?: number; style?: CSSProperties }) {
  return (
    <Svg {...p}>
      <path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z" />
      <path d="M14 3v6h6M8 14h5M8 17h3" />
    </Svg>
  )
}

export function IconCalendar(p: { size?: number; style?: CSSProperties }) {
  return (
    <Svg {...p}>
      <rect x="3.5" y="5" width="17" height="16" rx="2" />
      <path d="M8 3v4M16 3v4M3.5 10h17" />
    </Svg>
  )
}

export function IconWallet(p: { size?: number; style?: CSSProperties }) {
  return (
    <Svg {...p}>
      <path d="M3 7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
      <path d="M16 12h4" />
      <circle cx="16" cy="12" r="1" fill="currentColor" stroke="none" />
    </Svg>
  )
}
