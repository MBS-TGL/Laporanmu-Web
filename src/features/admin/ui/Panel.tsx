import { theme } from 'antd'
import type { CSSProperties, ReactNode } from 'react'

interface PanelProps {
  title?: ReactNode
  description?: ReactNode
  /** Konten kanan header: tombol, filter, atau hitungan. */
  extra?: ReactNode
  /** Baris kaki di bawah isi, dipisah garis atas. */
  footer?: ReactNode
  /** Matikan padding isi (untuk tabel/grid yang menempel tepi). */
  flush?: boolean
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
          className="panel-header"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            // 8/12 bukan 10/14: halaman admin dibaca sebagai satu layar penuh,
            // dan header yang lebih tipis membuat ruang untuk isi tanpa
            // mengecilkan tipografi apa pun (R-05 kerapatan, bukan R-39).
            padding: '8px 12px',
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
                  lineHeight: 1.3,
                  color: token.colorText,
                }}
              >
                {title}
              </h2>
            ) : null}
            {description ? (
              <p
                style={{
                  margin: title ? '1px 0 0' : 0,
                  fontSize: 12,
                  lineHeight: 1.45,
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
          padding: flush ? 0 : 12,
          ...bodyStyle,
        }}
      >
        {children}
      </div>
      {footer ? (
        <footer
          style={{
            padding: '6px 12px',
            borderTop: `1px solid ${token.colorBorderSecondary}`,
            fontSize: 12,
            color: token.colorTextSecondary,
          }}
        >
          {footer}
        </footer>
      ) : null}
    </section>
  )
}
