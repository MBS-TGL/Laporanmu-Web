import { useState, type ReactNode } from 'react'
import { Empty, Pagination, Skeleton, theme } from 'antd'

export interface CardListPagination {
  /** Jumlah baris per halaman. Default 10. */
  pageSize?: number
  /** Halaman aktif terkendali (mis. dari useTablePagination). */
  page?: number
  /** Dipanggil saat pindah halaman; wajib bila `page` diberikan. */
  onPageChange?: (page: number) => void
}

interface CardListProps<T> {
  items: T[]
  getKey: (item: T) => string
  renderRow: (item: T) => ReactNode
  loading?: boolean
  /** Kosong karena filter vs kosong karena belum ada data dibedakan di sini. */
  emptyText?: ReactNode
  pagination?: CardListPagination | false
  /**
   * Hilangkan padding bawaan saat daftar sudah berada di dalam wadah ber-padding
   * (mis. `Card`). Tanpa ini padding bertumpuk 20 + 12 = 32px di ponsel.
   */
  flush?: boolean
}

/**
 * Daftar kartu untuk layar di bawah `md` (docs/UI-PATTERN.md §8).
 *
 * Tabel dengan `scroll.x` di 390px hanya menghasilkan gulir horizontal, dan
 * kolom pinggir tidak pernah terbaca. Di sini tiap baris menjadi kartu
 * bertumpuk selebar layar, lengkap dengan paginasinya sendiri: tabel membawa
 * paginasi internal, kartu tidak, dan kalau itu dilupakan hanya 10 dari N baris
 * yang bisa dijangkau di ponsel.
 *
 * Kontainer ini hanya mengurus bingkai, keadaan, dan halaman. Isi kartu tetap
 * milik halamannya lewat `CardRow`, supaya tiap halaman bisa menampilkan field
 * yang benar-benar dipakai di sana.
 */
export function CardList<T>({
  items,
  getKey,
  renderRow,
  loading,
  emptyText,
  pagination = false,
  flush = false,
}: CardListProps<T>) {
  const pageSize = pagination ? (pagination.pageSize ?? 10) : items.length || 1
  const [internalPage, setInternalPage] = useState(1)
  // Daftar berubah (filter/pencarian) mengembalikan ke halaman pertama.
  const [prevItems, setPrevItems] = useState(items)
  if (items !== prevItems) {
    setPrevItems(items)
    setInternalPage(1)
  }
  const isControlled = pagination !== false && pagination.page !== undefined
  const page = isControlled ? (pagination.page as number) : internalPage
  const setPage = isControlled ? (pagination.onPageChange ?? (() => {})) : setInternalPage

  if (loading) {
    return (
      <div style={{ display: 'grid', gap: 10, padding: flush ? 0 : 12 }}>
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} active paragraph={{ rows: 2 }} />
        ))}
      </div>
    )
  }

  if (items.length === 0) {
    return (
      <div style={{ padding: flush ? 0 : 24 }}>
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={emptyText ?? 'Tidak ada data'} />
      </div>
    )
  }

  const start = (page - 1) * pageSize
  const pageItems = pagination ? items.slice(start, start + pageSize) : items

  return (
    <div style={{ padding: flush ? 0 : 12 }}>
      <div style={{ display: 'grid', gap: 10 }}>
        {pageItems.map((item) => (
          <div key={getKey(item)}>{renderRow(item)}</div>
        ))}
      </div>
      {pagination && items.length > pageSize && (
        <Pagination
          simple
          current={page}
          pageSize={pageSize}
          total={items.length}
          onChange={setPage}
          style={{ display: 'flex', justifyContent: 'center', marginTop: 12 }}
        />
      )}
    </div>
  )
}

export interface CardField {
  label: string
  value: ReactNode
}

interface CardRowProps {
  title: ReactNode
  /** Baris kedua: keterangan pendukung, mis. kelas atau kode. */
  subtitle?: ReactNode
  /** Kanan atas: waktu, ukuran, atau hitungan. */
  meta?: ReactNode
  /** Pil status di bawah judul. */
  badge?: ReactNode
  /**
   * Pasangan label-nilai untuk data yang tidak muat di subtitle, mis. asal
   * sekolah dan nomor wali. Mengalir dua kolom agar tidak memakan tinggi.
   */
  fields?: CardField[]
  /** Aksi di dasar kartu; target sentuh minimal 44px. */
  actions?: ReactNode
  /** Penanda risiko: bingkai mengikuti token error, bukan merah terang. */
  tone?: 'default' | 'risk'
  onClick?: () => void
}

/**
 * Satu kartu baris data. Judul dan meta berbagi satu baris, keterangan di
 * bawahnya, aksi di dasar kartu supaya sejajar antar kartu.
 */
export function CardRow({
  title,
  subtitle,
  meta,
  badge,
  fields,
  actions,
  tone = 'default',
  onClick,
}: CardRowProps) {
  const { token } = theme.useToken()

  return (
    <div
      onClick={onClick}
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 4,
        padding: 12,
        border: `1px solid ${tone === 'risk' ? token.colorErrorBorder : token.colorBorderSecondary}`,
        borderRadius: 10,
        background: token.colorBgContainer,
        cursor: onClick ? 'pointer' : undefined,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, minWidth: 0 }}>
        <div style={{ minWidth: 0, flex: 1 }}>
          <div
            style={{
              fontSize: 13,
              fontWeight: 600,
              color: token.colorText,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {title}
          </div>
          {subtitle !== undefined && (
            <div
              style={{
                marginTop: 1,
                fontSize: 12,
                color: token.colorTextSecondary,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {subtitle}
            </div>
          )}
        </div>
        {meta !== undefined && (
          <div
            style={{
              flexShrink: 0,
              fontSize: 11.5,
              color: token.colorTextTertiary,
              fontVariantNumeric: 'tabular-nums',
              textAlign: 'right',
            }}
          >
            {meta}
          </div>
        )}
      </div>
      {badge !== undefined && <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>{badge}</div>}
      {fields && fields.length > 0 && (
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '2px 14px',
            fontSize: 11.5,
            color: token.colorTextSecondary,
          }}
        >
          {fields.map((field) => (
            <span key={field.label}>
              <span style={{ color: token.colorTextTertiary }}>{field.label}: </span>
              {field.value}
            </span>
          ))}
        </div>
      )}
      {actions !== undefined && (
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 4, marginTop: 2 }}>
          {actions}
        </div>
      )}
    </div>
  )
}
