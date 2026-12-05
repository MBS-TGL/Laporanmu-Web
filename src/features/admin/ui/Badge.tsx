import { theme } from 'antd'
import type { ReactNode } from 'react'

export type BadgeTone = 'neutral' | 'success' | 'warning' | 'error' | 'primary'

const TONE_ALIAS: Record<BadgeTone, 'neutral' | 'success' | 'warning' | 'error' | 'primary'> = {
  neutral: 'neutral',
  success: 'success',
  warning: 'warning',
  error: 'error',
  primary: 'primary',
}

interface BadgeProps {
  tone?: BadgeTone
  /** Varian berbingkai (angka/mono) atau pil penuh (status). */
  variant?: 'pill' | 'outline'
  mono?: boolean
  children: ReactNode
}

/**
 * Pil status tenang. Warna hanya menandai status nyata (R-01: satu aksen),
 * jadi teks tetap terbaca tanpa harus mengandalkan warna (R-25).
 */
export function Badge({ tone = 'neutral', variant = 'pill', mono = false, children }: BadgeProps) {
  const { token } = theme.useToken()
  const resolved = TONE_ALIAS[tone]

  const palette: Record<typeof resolved, { bg: string; fg: string; border: string }> = {
    neutral: { bg: token.colorFillQuaternary, fg: token.colorTextSecondary, border: token.colorBorderSecondary },
    success: { bg: token.colorSuccessBg, fg: token.colorSuccessText, border: token.colorSuccessBorder },
    warning: { bg: token.colorWarningBg, fg: token.colorWarningText, border: token.colorWarningBorder },
    error: { bg: token.colorErrorBg, fg: token.colorErrorText, border: token.colorErrorBorder },
    primary: { bg: token.colorPrimaryBg, fg: token.colorPrimaryText, border: token.colorPrimaryBorder },
  }
  const c = palette[resolved]

  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 4,
        flexShrink: 0,
        padding: variant === 'pill' ? '1px 8px' : '0 6px',
        borderRadius: variant === 'pill' ? 999 : 6,
        border: `1px solid ${variant === 'pill' ? 'transparent' : c.border}`,
        background: variant === 'pill' ? c.bg : 'transparent',
        color: c.fg,
        fontSize: 11.5,
        fontWeight: 600,
        lineHeight: 1.5,
        whiteSpace: 'nowrap',
        fontVariantNumeric: mono ? 'tabular-nums' : undefined,
        fontFamily: mono ? 'ui-monospace, SFMono-Regular, Menlo, monospace' : undefined,
      }}
    >
      {children}
    </span>
  )
}
