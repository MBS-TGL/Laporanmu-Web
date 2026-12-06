import { Button, Dropdown, Empty, Popconfirm, Skeleton, Tag, theme } from 'antd'
import {
  BellOutlined,
  CheckCircleOutlined,
  DeleteOutlined,
  EditOutlined,
  MoreOutlined,
} from '@ant-design/icons'
import dayjs from 'dayjs'
import { StatusTag } from '../../../shared/components/StatusTag'
import { RETURN_CONDITION_LABEL } from '../types'
import { LOAN_STATUS_META, availabilityColor, formatRupiah, loanStatus } from '../meta'
import type { Book, BookLoan } from '../types'

interface BookListMobileProps {
  books: Book[]
  loading: boolean
  activeCountByBook: Map<string, number>
  canWrite: boolean
  canDelete: boolean
  hasFilters: boolean
  onEdit: (book: Book) => void
  onDelete: (id: string) => void
}

/**
 * Katalog buku versi ponsel (docs/UI-PATTERN.md §8).
 *
 * Tabel buku memuat lima kolom (judul + meta, kategori, rak, ketersediaan,
 * aksi). Di 390px hanya judul yang terbaca. Kartu menyusun hal yang sama
 * vertikal: judul + kode, penulis/penerbit/tahun, kategori & rak sebagai tag,
 * lalu ketersediaan sebagai angka berwarna.
 */
export function BookListMobile({
  books,
  loading,
  activeCountByBook,
  canWrite,
  canDelete,
  hasFilters,
  onEdit,
  onDelete,
}: BookListMobileProps) {
  const { token } = theme.useToken()

  if (loading) {
    return (
      <div style={{ display: 'grid', gap: 10 }}>
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} active paragraph={{ rows: 2 }} />
        ))}
      </div>
    )
  }

  if (books.length === 0) {
    return (
      <Empty
        image={Empty.PRESENTED_IMAGE_SIMPLE}
        description={hasFilters ? 'Tidak ada buku yang cocok dengan filter' : 'Belum ada buku'}
      />
    )
  }

  return (
    <div style={{ display: 'grid', gap: 10 }}>
      {books.map((book) => {
        const available = book.copies - (activeCountByBook.get(book.id) ?? 0)
        const { color } = availabilityColor(available, book.copies)
        const metaLine = [book.author, book.publisher, book.year].filter(Boolean).join(' · ')

        return (
          <div
            key={book.id}
            style={{
              display: 'flex',
              gap: 8,
              padding: 12,
              border: `1px solid ${token.colorBorderSecondary}`,
              borderRadius: 10,
              background: token.colorBgContainer,
            }}
          >
            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                <span style={{ fontWeight: 600, fontSize: 13.5 }}>{book.title}</span>
                {book.code && (
                  <Tag style={{ marginInlineEnd: 0, borderRadius: 6, fontSize: 11 }}>{book.code}</Tag>
                )}
              </div>
              {metaLine && (
                <div style={{ fontSize: 12, color: token.colorTextTertiary }}>{metaLine}</div>
              )}
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginTop: 4 }}>
                {book.category && <Tag style={{ marginInlineEnd: 0 }}>{book.category}</Tag>}
                {book.shelf && (
                  <span style={{ fontSize: 11.5, color: token.colorTextTertiary }}>
                    Rak {book.shelf}
                  </span>
                )}
                <span style={{ fontSize: 12, fontWeight: 600, color, fontVariantNumeric: 'tabular-nums' }}>
                  {available} / {book.copies} tersedia
                </span>
              </div>
            </div>

            {canDelete && (
              <Popconfirm
                title="Hapus buku ini?"
                description="Riwayat peminjaman lama tetap tersimpan."
                onConfirm={() => onDelete(book.id)}
                okText="Hapus"
                cancelText="Batal"
              >
                <Button
                  type="text"
                  danger
                  icon={<DeleteOutlined />}
                  aria-label={`Hapus buku ${book.title}`}
                  style={{ flexShrink: 0, minWidth: 44, height: 44, alignSelf: 'flex-start' }}
                />
              </Popconfirm>
            )}
            {canWrite && (
              <Button
                type="text"
                icon={<EditOutlined />}
                aria-label={`Edit buku ${book.title}`}
                onClick={() => onEdit(book)}
                style={{ flexShrink: 0, minWidth: 44, height: 44, alignSelf: 'flex-start' }}
              />
            )}
          </div>
        )
      })}
    </div>
  )
}

interface LoanListMobileProps {
  loans: BookLoan[]
  loading: boolean
  canWrite: boolean
  canDelete: boolean
  hasFilters: boolean
  returning?: string | null
  onReturn: (loan: BookLoan) => void
  onDelete: (id: string) => void
  onRemind: (loan: BookLoan) => void
  onOpenStudent: (studentId: string) => void
}

/**
 * Daftar peminjaman versi ponsel.
 *
 * Tabel peminjaman punya delapan kolom; di ponsel kartu menyimpan hal yang
 * menentukan tindakan: siapa meminjam apa, sejak kapan, batas kembali, status,
 * dan denda bila ada. Aksi utama (`Kembali`) berupa tombol berlabel; pengingat
 * WA dan hapus masuk menu agar tidak ada tiga ikon setara.
 */
export function LoanListMobile({
  loans,
  loading,
  canWrite,
  canDelete,
  hasFilters,
  returning,
  onReturn,
  onDelete,
  onRemind,
  onOpenStudent,
}: LoanListMobileProps) {
  const { token } = theme.useToken()

  if (loading) {
    return (
      <div style={{ display: 'grid', gap: 10 }}>
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} active paragraph={{ rows: 2 }} />
        ))}
      </div>
    )
  }

  if (loans.length === 0) {
    return (
      <Empty
        image={Empty.PRESENTED_IMAGE_SIMPLE}
        description={hasFilters ? 'Tidak ada peminjaman yang cocok' : 'Belum ada peminjaman'}
      />
    )
  }

  return (
    <div style={{ display: 'grid', gap: 10 }}>
      {loans.map((loan) => {
        const status = loanStatus(loan)
        const meta = LOAN_STATUS_META[status]
        const moreItems = [
          ...(canWrite && status === 'overdue'
            ? [
                {
                  key: 'remind',
                  icon: <BellOutlined />,
                  label: 'Kirim pengingat WA',
                  onClick: () => onRemind(loan),
                },
              ]
            : []),
          ...(canDelete
            ? [
                {
                  key: 'delete',
                  icon: <DeleteOutlined />,
                  label: 'Hapus catatan',
                  danger: true,
                  onClick: () => onDelete(loan.id),
                },
              ]
            : []),
        ]

        return (
          <div
            key={loan.id}
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 6,
              padding: 12,
              border: `1px solid ${
                status === 'overdue' ? token.colorErrorBorder : token.colorBorderSecondary
              }`,
              borderRadius: 10,
              background: token.colorBgContainer,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{ fontWeight: 600, fontSize: 13.5 }}>{loan.books?.title ?? '-'}</div>
                <Button
                  type="link"
                  onClick={() => loan.students && onOpenStudent(loan.students.id)}
                  style={{ padding: 0, height: 'auto', fontSize: 12.5, fontWeight: 500 }}
                >
                  {loan.students?.name ?? '-'}
                </Button>
                <div style={{ fontSize: 11.5, color: token.colorTextTertiary }}>
                  {loan.students?.registration_code}
                  {loan.students?.classes?.name ? ` · ${loan.students.classes.name}` : ''}
                </div>
              </div>
              <StatusTag color={meta.color}>{meta.label}</StatusTag>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '2px 12px', fontSize: 11.5, color: token.colorTextSecondary }}>
              <span>Dipinjam {dayjs(loan.borrowed_at).format('DD MMM YYYY')}</span>
              {loan.due_date && <span>Batas {dayjs(loan.due_date).format('DD MMM YYYY')}</span>}
              {loan.fine_amount ? (
                <Tag color={loan.fine_paid ? 'green' : 'red'} style={{ marginInlineEnd: 0 }}>
                  {formatRupiah(loan.fine_amount)}
                  {loan.fine_paid ? ' · lunas' : ''}
                </Tag>
              ) : null}
              {loan.condition_on_return && (
                <Tag style={{ marginInlineEnd: 0 }}>
                  {RETURN_CONDITION_LABEL[loan.condition_on_return]}
                </Tag>
              )}
            </div>

            {(canWrite && status !== 'returned') || (canDelete && moreItems.length > 0) ? (
              <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 4 }}>
                {canWrite && status !== 'returned' && (
                  <Button
                    size="small"
                    type="primary"
                    ghost
                    icon={<CheckCircleOutlined />}
                    loading={returning === loan.id}
                    onClick={() => onReturn(loan)}
                  >
                    Kembali
                  </Button>
                )}
                {moreItems.length > 0 && (
                  <Dropdown menu={{ items: moreItems }} trigger={['click']} placement="bottomRight">
                    <Button
                      type="text"
                      icon={<MoreOutlined />}
                      aria-label={`Aksi untuk peminjaman ${loan.books?.title ?? ''}`}
                      style={{ minWidth: 44, height: 44 }}
                    />
                  </Dropdown>
                )}
              </div>
            ) : null}
          </div>
        )
      })}
    </div>
  )
}
