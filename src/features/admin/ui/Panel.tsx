import { theme } from 'antd'
import type { CSSProperties, ReactNode } from 'react'

interface PanelProps {
  title?: ReactNode
  description?: ReactNode
  /** Konten kanan header: tombol, filter, atau hitungan. */
  extra?: ReactNode
  /** Baris kaki dengan latar sama seperti header. */
  footer?: ReactNode
  /** Matikan padding isi (untuk tabel/grid yang menempel tepi). */
  flush?: boolean
  /**
   * Latar header lebih gelap. Default `true` karena seluruh referensi admin
   * memakai header berlatar abu muda — dan itu yang membuat `thead` tabel
   * (juga abu muda) menyatu dengan header panel di atasnya, bukan terlihat
   * sebagai bilah terlepas.
   */
  heading?: boolean
  style?: CSSProperties
  bodyStyle?: CSSProperties
  id?: string
  children?: ReactNode
}

/**
 * Panel admin: kartu berbingkai tanpa bayangan.
 *
 * Alasan (R-12): mockup memisahkan panel dengan bingkai 1px, bukan elevasi.
 * Bayangan di semua kartu membuat halaman terasa melayang, jadi di area admin
 * hierarki dibawa oleh garis dan bidang latar, bukan shadow.
 */
export function Panel({
  title,
  description,
  extra,
  footer,
  flush = false,
  heading = true,
  style,
  bodyStyle,
  id,
  children,
}: PanelProps) {
  const { token } = theme.useToken()
  const hasHeader = Boolean(title || description || extra)

  return (
    <section
      id={id}
      style={{
        display: 'flex',
        flexDirection: 'column',
        minWidth: 0,
        border: `1px solid ${token.colorBorderSecondary}`,
        borderRadius: 14,
        background: token.colorBgContainer,
        overflow: 'hidden',
        ...style,
      }}
    >
      {hasHeader && (
        <header
          className={heading ? 'panel-header panel-header--tint' : 'panel-header'}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            padding: '10px 14px',
            borderBottom: `1px solid ${token.colorBorderSecondary}`,
          }}
        >
          <div style={{ minWidth: 0, flex: '1 1 auto' }}>
            {title ? (
              <h2
                style={{
                  margin: 0,
                  fontSize: 13.5,
                  fontWeight: 600,
                  lineHeight: 1.35,
                  color: token.colorText,
                }}
              >
                {title}
              </h2>
            ) : null}
            {description ? (
              <p
                style={{
                  margin: title ? '2px 0 0' : 0,
                  fontSize: 12.5,
                  lineHeight: 1.5,
                  color: token.colorTextSecondary,
                }}
              >
                {description}
              </p>
            ) : null}
          </div>
          {extra ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0, flexWrap: 'nowrap' }}>
              {extra}
            </div>
          ) : null}
        </header>
      )}
      <div
        style={{
          flex: 1,
          minWidth: 0,
          padding: flush ? 0 : 14,
          ...bodyStyle,
        }}
      >
        {children}
      </div>
      {footer ? (
        <footer
          className={heading ? 'panel-footer--tint' : undefined}
          style={{
            padding: '8px 14px',
            borderTop: `1px solid ${token.colorBorderSecondary}`,
            fontSize: 12.5,
            color: token.colorTextSecondary,
          }}
        >
          {footer}
        </footer>
      ) : null}
    </section>
  )
}
