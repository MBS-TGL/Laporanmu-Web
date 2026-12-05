import type { ReactNode } from 'react'
import { ConfigProvider, Grid, Typography } from 'antd'
import type { ThemeConfig } from 'antd'
import { Link } from 'react-router-dom'
import './auth.css'

export const FONT_FAMILY =
  "'Plus Jakarta Sans Variable', 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif"

export const authTheme: ThemeConfig = {
  token: {
    colorPrimary: '#4f46e5',
    colorSuccess: '#16a34a',
    colorError: '#dc2626',
    colorTextHeading: '#0f172a',
    colorText: '#1e293b',
    colorTextSecondary: '#64748b',
    colorBgBase: '#ffffff',
    colorBorderSecondary: '#e2e8f0',
    borderRadius: 8,
    borderRadiusLG: 12,
    fontFamily: FONT_FAMILY,
  },
}

/**
 * Logo Icon SVG Vektor Resmi (Opsi 5: Isometric Monogram L & Verification Spark)
 */
export function LogoIcon({ size = 34 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 512 512"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      style={{ display: 'block', flexShrink: 0 }}
      aria-hidden="true"
    >
      {/* Squircle Container */}
      <rect width="512" height="512" rx="128" ry="128" fill="#4f46e5" />

      {/* Ambient fold / ribbon shadow */}
      <path
        d="M160 352 L352 352 C369.67 352 384 337.67 384 320 C384 302.33 369.67 288 352 288 L232 288 C214.33 288 200 273.67 200 256 L200 160 C200 142.33 185.67 128 168 128 C150.33 128 136 142.33 136 160 L136 328 C136 341.25 146.75 352 160 352 Z"
        fill="#ffffff"
        fillOpacity="0.22"
      />

      {/* Isometric Prism folding into ascending 'L' */}
      <path d="M168 128 L232 176 L232 320 L168 352 Z" fill="#ffffff" />
      <path d="M232 256 L376 256 L344 320 L168 352 Z" fill="#e0e7ff" />
      <polygon points="168,128 232,176 200,192 148,148" fill="#c7d2fe" />

      {/* Verification Spark Badge (Cyan + White Checkmark) */}
      <circle cx="376" cy="208" r="28" fill="#38bdf8" stroke="#ffffff" strokeWidth="8" />
      <path
        d="M366 208 L374 216 L388 198"
        fill="none"
        stroke="#ffffff"
        strokeWidth="6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export interface AuthFooterLink {
  to: string
  label: string
}

interface AuthLayoutProps {
  /** Teks kecil di bawah logo. */
  subtitle: string
  /** Lebar maksimum konten (px). Default 420. */
  maxWidth?: number
  /** Link navigasi di footer. Kirim semua link kecuali halaman yang sedang dibuka. */
  footerLinks?: AuthFooterLink[]
  children: ReactNode
}

/**
 * Kerangka bersama untuk halaman publik/auth (Login, Check, Verify):
 * theme antd, latar grid, header brand, dan footer navigasi.
 */
export function AuthLayout({ subtitle, maxWidth = 420, footerLinks = [], children }: AuthLayoutProps) {
  const isMobile = Grid.useBreakpoint().md === false

  return (
    <ConfigProvider theme={authTheme}>
      <div
        className="auth-bg"
        style={{
          padding: isMobile ? '24px 16px' : '48px 24px',
          boxSizing: 'border-box',
          fontFamily: FONT_FAMILY,
        }}
      >
        <div style={{ width: '100%', maxWidth }}>
          {/* Header Brand */}
          <div style={{ textAlign: 'center', marginBottom: 24 }}>
            <Link
              to="/"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 10,
                textDecoration: 'none',
                marginBottom: 6,
              }}
              aria-label="Laporanmu, kembali ke beranda"
            >
              <LogoIcon size={34} />
              <span
                style={{
                  fontSize: 22,
                  fontWeight: 800,
                  letterSpacing: '-0.035em',
                  color: '#0f172a',
                  fontFamily: FONT_FAMILY,
                }}
              >
                Laporan<span style={{ color: '#4f46e5' }}>mu</span>
              </span>
            </Link>

            <Typography.Paragraph
              style={{
                fontSize: 13,
                color: '#64748b',
                margin: 0,
                lineHeight: 1.5,
                fontFamily: FONT_FAMILY,
              }}
            >
              {subtitle}
            </Typography.Paragraph>
          </div>

          {children}

          {/* Footer Navigasi */}
          {footerLinks.length > 0 && (
            <nav
              className="no-print"
              aria-label="Navigasi"
              style={{
                marginTop: 20,
                textAlign: 'center',
                fontSize: 12,
                color: '#64748b',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
                flexWrap: 'wrap',
              }}
            >
              {footerLinks.map((link, i) => (
                <span key={link.to} style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                  {i > 0 && <span style={{ color: '#cbd5e1' }}>•</span>}
                  <Link to={link.to} style={{ color: '#64748b', textDecoration: 'none' }}>
                    {link.label}
                  </Link>
                </span>
              ))}
            </nav>
          )}
        </div>
      </div>
    </ConfigProvider>
  )
}
