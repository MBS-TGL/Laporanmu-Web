import { Button, Dropdown, Pagination, Popconfirm, Progress, theme } from 'antd'
import { DeleteOutlined, MoreOutlined, PrinterOutlined } from '@ant-design/icons'
import type { ReactNode } from 'react'
import { SppStatusTag } from '../SppStatusTag'
import { formatRupiah, periodLabel } from '../sppUtil'
import { METHOD_LABEL, type SppObligation, type SppPayment } from '../types'

interface FinanceCardsProps<T> {
  rows: T[]
  emptyText: string
  loading: boolean
  /**
   * Halaman dari `useTablePagination` yang sama dengan tabel. Kartu tidak
   * membawa paginasi internal seperti tabel, jadi tanpa ini semua baris
   * dirender sekaligus dan halaman ponsel jadi sangat panjang.
   */
  page: number
  pageSize: number
  onPageChange: (page: number) => void
}

/** Potong baris sesuai halaman aktif; total tetap dari daftar penuh. */
function slicePage<T>(rows: T[], page: number, pageSize: number) {
  return rows.slice((page - 1) * pageSize, page * pageSize)
}

/** Paginasi seragam untuk semua kartu keuangan. */
function CardPager({
  total,
  page,
  pageSize,
  onPageChange,
}: {
  total: number
  page: number
  pageSize: number
  onPageChange: (page: number) => void
}) {
  if (total <= pageSize) return null
  return (
    <Pagination
      simple
      current={page}
      pageSize={pageSize}
      total={total}
      onChange={onPageChange}
      style={{ display: 'flex', justifyContent: 'center', marginTop: 12 }}
    />
  )
}

interface PaymentCardsProps extends FinanceCardsProps<SppPayment> {
  canDelete: boolean
  onReceipt: (payment: SppPayment) => void
  onDelete: (payment: SppPayment) => void
  deleting: boolean
}

/**
 * Riwayat pembayaran sebagai kartu ponsel (docs/UI-PATTERN.md §8).
 *
 * Tabelnya sepuluh kolom. Di 390px yang terbaca hanya tanggal dan nama, padahal
 * yang dicari saat menagih adalah nominal dan siapa yang membayar. Kartu
 * menaruh keduanya di baris atas, komponen dan periode di bawahnya.
 *
 * Nominal selalu memakai `formatRupiah` + `tabular-nums`: angka uang tidak boleh
 * dirangkai manual atau rata kiri, karena digitnya harus sejajar saat dipindai.
 */
export function PaymentCards({
  rows,
  emptyText,
  loading,
  canDelete,
  onReceipt,
  onDelete,
  deleting,
  page,
  pageSize,
  onPageChange,
}: PaymentCardsProps) {
  const { token } = theme.useToken()
  const visible = slicePage(rows, page, pageSize)

  if (loading) {
    return <div style={{ padding: 16, fontSize: 13, color: token.colorTextSecondary }}>Memuat pembayaran…</div>
  }
  if (rows.length === 0) {
    return <div style={{ padding: 24, textAlign: 'center', fontSize: 13, color: token.colorTextSecondary }}>{emptyText}</div>
  }

  return (
    <>
      <div style={{ display: 'grid', gap: 10 }}>
        {visible.map((p) => (
        <div
          key={p.id}
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 6,
            padding: 12,
            borderRadius: 10,
            border: `1px solid ${token.colorBorderSecondary}`,
            background: token.colorBgContainer,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ fontWeight: 600, fontSize: 13.5 }}>
                {p.obligation?.student?.name ?? '-'}
              </div>
              <div style={{ fontSize: 11.5, color: token.colorTextTertiary }}>
                {[p.obligation?.student?.class?.name, p.paid_at].filter(Boolean).join(' · ')}
              </div>
            </div>
            <div
              style={{
                fontWeight: 700,
                fontSize: 14,
                fontVariantNumeric: 'tabular-nums',
                color: token.colorSuccess,
                flexShrink: 0,
              }}
            >
              {formatRupiah(p.amount)}
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '2px 12px',
              fontSize: 11.5,
              color: token.colorTextSecondary,
            }}
          >
            <span>{p.obligation?.component?.name ?? '-'}</span>
            <span>Periode {periodLabel(p.obligation?.period ?? '')}</span>
            <span>{METHOD_LABEL[p.method] ?? p.method}</span>
            {p.creator?.name && <span>oleh {p.creator.name}</span>}
          </div>

          {p.note && <div style={{ fontSize: 11.5, color: token.colorTextTertiary }}>{p.note}</div>}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 4 }}>
            <Button
              type="text"
              icon={<PrinterOutlined />}
              aria-label={`Kwitansi pembayaran ${p.obligation?.student?.name ?? ''}`}
              onClick={() => onReceipt(p)}
              style={{ minWidth: 44, height: 44 }}
            />
            {canDelete && (
              <Popconfirm
                title="Hapus catatan pembayaran ini?"
                description="Tunggakan santri akan bertambah kembali."
                okText="Ya, Hapus"
                cancelText="Batal"
                okButtonProps={{ loading: deleting }}
                onConfirm={() => onDelete(p)}
              >
                <Button
                  type="text"
                  danger
                  icon={<DeleteOutlined />}
                  aria-label={`Hapus pembayaran ${p.obligation?.student?.name ?? ''}`}
                  style={{ minWidth: 44, height: 44 }}
                />
              </Popconfirm>
            )}
          </div>
        </div>
      ))}
      </div>
      <CardPager total={rows.length} page={page} pageSize={pageSize} onPageChange={onPageChange} />
    </>
  )
}

interface ObligationCardsProps extends FinanceCardsProps<SppObligation> {
  /** Nominal di kanan = sisa tunggakan; progres hanya bila ada pembayaran. */
  remainderOf: (o: SppObligation) => number
  statusOf: (o: SppObligation) => Parameters<typeof SppStatusTag>[0]['status']
  /**
   * Aksi per baris. Diberikan pemanggil karena dua tab memakainya untuk hal
   * berbeda: Tunggakan punya Bayar + Pengingat, Tagihan hanya Hapus. Card tidak
   * menebak, supaya tidak memunculkan tombol yang tidak berlaku.
   */
  actions: (o: SppObligation) => ReactNode
}

/**
 * Kewajiban atau tunggakan sebagai kartu ponsel.
 *
 * Dipakai dua tab sekaligus (Tagihan dan Tunggakan) karena keduanya
 * menampilkan baris yang sama dengan kolom yang sama; hanya filter dan
 * aksinya yang berbeda. Satu bentuk berarti tidak ada dua gaya untuk satu
 * jenis data.
 */
export function ObligationCards({
  rows,
  emptyText,
  loading,
  actions,
  remainderOf,
  statusOf,
  page,
  pageSize,
  onPageChange,
}: ObligationCardsProps) {
  const { token } = theme.useToken()
  const visible = slicePage(rows, page, pageSize)

  if (loading) {
    return <div style={{ padding: 16, fontSize: 13, color: token.colorTextSecondary }}>Memuat tagihan…</div>
  }
  if (rows.length === 0) {
    return <div style={{ padding: 24, textAlign: 'center', fontSize: 13, color: token.colorTextSecondary }}>{emptyText}</div>
  }

  return (
    <>
      <div style={{ display: 'grid', gap: 10 }}>
        {visible.map((o) => {
        const sisa = remainderOf(o)
        const paid = o.paid ?? 0
        const pct = o.amount > 0 ? Math.min(100, Math.round((paid / o.amount) * 100)) : 0

        return (
          <div
            key={o.id}
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 6,
              padding: 12,
              borderRadius: 10,
              border: `1px solid ${sisa > 0 ? token.colorWarningBorder : token.colorBorderSecondary}`,
              background: token.colorBgContainer,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{ fontWeight: 600, fontSize: 13.5 }}>{o.student?.name ?? '-'}</div>
                <div style={{ fontSize: 11.5, color: token.colorTextTertiary }}>
                  {[o.student?.class?.name, o.component?.name].filter(Boolean).join(' · ')}
                </div>
              </div>
              <div style={{ textAlign: 'right', flexShrink: 0 }}>
                <div style={{ fontWeight: 700, fontSize: 14, fontVariantNumeric: 'tabular-nums' }}>
                  {formatRupiah(sisa)}
                </div>
                <div style={{ fontSize: 10.5, color: token.colorTextTertiary }}>sisa</div>
              </div>
            </div>

            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                gap: '2px 12px',
                fontSize: 11.5,
                color: token.colorTextSecondary,
              }}
            >
              <span>Periode {periodLabel(o.period ?? '')}</span>
              <span style={{ fontVariantNumeric: 'tabular-nums' }}>
                {formatRupiah(paid)} / {formatRupiah(o.amount)}
              </span>
              <SppStatusTag status={statusOf(o)} />
            </div>

            {(o.discount_amount ?? 0) > 0 && (
              <div
                style={{
                  fontSize: 11.5,
                  color: token.colorSuccess,
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                Beasiswa − {formatRupiah(o.discount_amount ?? 0)}
              </div>
            )}

            {paid > 0 && (
              <Progress
                percent={pct}
                size="small"
                showInfo={false}
                strokeColor={pct >= 100 ? token.colorSuccess : token.colorWarning}
                style={{ margin: 0 }}
              />
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 4 }}>
              {actions(o)}
            </div>
          </div>
        )
      })}
      </div>
      <CardPager total={rows.length} page={page} pageSize={pageSize} onPageChange={onPageChange} />
    </>
  )
}

/** Menu aksi ringkas untuk kartu yang butuh lebih dari dua aksi. */
export function CardActionMenu({ items }: { items: { key: string; label: string; danger?: boolean; onClick: () => void }[] }) {
  return (
    <Dropdown
      trigger={['click']}
      placement="bottomRight"
      menu={{ items: items.map((i) => ({ key: i.key, label: i.label, danger: i.danger })), onClick: ({ key }) => items.find((i) => i.key === key)?.onClick() }}
    >
      <Button type="text" icon={<MoreOutlined />} aria-label="Aksi lain" style={{ minWidth: 44, height: 44 }} />
    </Dropdown>
  )
}
