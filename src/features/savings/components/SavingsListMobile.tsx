import { Avatar, Button, Dropdown, Empty, Popconfirm, Skeleton, Tag, theme } from 'antd'
import {
  FallOutlined,
  MoreOutlined,
  RiseOutlined,
  StopOutlined,
  WalletOutlined,
} from '@ant-design/icons'
import dayjs from 'dayjs'
import { formatRupiah } from '../api'
import type { SavingsAccount } from '../types'

interface SavingsListMobileProps {
  rows: SavingsAccount[]
  loading: boolean
  canWrite: boolean
  hasFilters: boolean
  pendingCloseId?: string | null
  onLedger: (account: SavingsAccount) => void
  onOpenStudent: (studentId: string) => void
  onDeposit: (account: SavingsAccount) => void
  onWithdraw: (account: SavingsAccount) => void
  onCloseAccount: (account: SavingsAccount) => void
}

/**
 * Daftar rekening tabungan versi ponsel (docs/UI-PATTERN.md §8).
 *
 * Tabelnya lima kolom dengan lima ikon aksi per baris (buku tabungan, setor,
 * tarik, tutup, ditambah dua tautan di kolom santri). Di 390px hanya nama
 * santri yang terbaca dan ikon-ikon itu berdesakan.
 *
 * Kartu memisahkan tiga hal yang memang berbeda: identitas santri, saldo,
 * lalu aksi. Setor dan tarik adalah aksi utama (uang), jadi keduanya berlabel;
 * tutup rekening destruktif masuk menu.
 */
export function SavingsListMobile({
  rows,
  loading,
  canWrite,
  hasFilters,
  pendingCloseId,
  onLedger,
  onOpenStudent,
  onDeposit,
  onWithdraw,
  onCloseAccount,
}: SavingsListMobileProps) {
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

  if (rows.length === 0) {
    return (
      <Empty
        image={Empty.PRESENTED_IMAGE_SIMPLE}
        description={
          hasFilters
            ? 'Tidak ada rekening yang cocok dengan filter'
            : 'Belum ada rekening tabungan'
        }
      />
    )
  }

  return (
    <div style={{ display: 'grid', gap: 10 }}>
      {rows.map((row) => {
        const active = row.status === 'active'
        const name = row.students?.name ?? '-'
        const moreItems = [
          ...(active && canWrite
            ? [
                {
                  key: 'close',
                  icon: <StopOutlined />,
                  label: 'Tutup rekening',
                  danger: true,
                  onClick: () => onCloseAccount(row),
                },
              ]
            : []),
        ]

        return (
          <div
            key={row.id}
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
              padding: 12,
              borderRadius: 10,
              border: `1px solid ${token.colorBorderSecondary}`,
              background: token.colorBgContainer,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <Avatar
                size={32}
                style={{
                  background: token.colorPrimaryBg,
                  color: token.colorPrimary,
                  fontWeight: 700,
                  flexShrink: 0,
                }}
              >
                {name.charAt(0).toUpperCase()}
              </Avatar>
              <div style={{ minWidth: 0, flex: 1 }}>
                <Button
                  type="link"
                  onClick={() => onLedger(row)}
                  style={{ padding: 0, height: 'auto', fontWeight: 600, fontSize: 13.5 }}
                >
                  {name}
                </Button>
                <Button
                  type="link"
                  onClick={() => row.students && onOpenStudent(row.students.id)}
                  style={{ padding: 0, height: 'auto', fontSize: 11.5, display: 'block' }}
                >
                  {row.students?.registration_code}
                  {row.students?.classes?.name ? ` · ${row.students.classes.name}` : ''}
                </Button>
              </div>
              <div style={{ textAlign: 'right', flexShrink: 0 }}>
                <div
                  style={{
                    fontWeight: 700,
                    fontSize: 14,
                    color: token.colorSuccess,
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  {formatRupiah(row.balance)}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 4, justifyContent: 'flex-end' }}>
                  {active ? <Tag color="green" style={{ marginInlineEnd: 0 }}>Aktif</Tag> : <Tag style={{ marginInlineEnd: 0 }}>Ditutup</Tag>}
                  <span style={{ fontSize: 10.5, color: token.colorTextTertiary }}>
                    {dayjs(row.opened_at).format('DD MMM YY')}
                  </span>
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 6, justifyContent: 'flex-end' }}>
              <Button
                size="small"
                type="text"
                icon={<WalletOutlined />}
                onClick={() => onLedger(row)}
              >
                Buku
              </Button>
              {canWrite && active && (
                <>
                  <Button
                    size="small"
                    type="primary"
                    ghost
                    icon={<RiseOutlined />}
                    onClick={() => onDeposit(row)}
                  >
                    Setor
                  </Button>
                  <Button
                    size="small"
                    icon={<FallOutlined />}
                    disabled={row.balance <= 0}
                    onClick={() => onWithdraw(row)}
                  >
                    Tarik
                  </Button>
                </>
              )}
              {moreItems.length > 0 && (
                <Dropdown menu={{ items: moreItems }} trigger={['click']} placement="bottomRight">
                  <Button
                    type="text"
                    icon={<MoreOutlined />}
                    aria-label={`Aksi untuk rekening ${name}`}
                    loading={pendingCloseId === row.id}
                    style={{ minWidth: 44, height: 44 }}
                  />
                </Dropdown>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}

/** Konfirmasi tutup rekening, dipakai dari menu kartu. */
export function CloseAccountConfirm({
  account,
  pending,
  children,
  onConfirm,
}: {
  account: SavingsAccount
  pending: boolean
  children: React.ReactNode
  onConfirm: () => void
}) {
  return (
    <Popconfirm
      title="Tutup rekening ini?"
      description={
        account.balance > 0
          ? `Saldo masih ${formatRupiah(account.balance)}, tarik dulu sebelum menutup rekening.`
          : 'Riwayat transaksi tetap tersimpan.'
      }
      okText="Ya, Tutup Rekening"
      okButtonProps={{ danger: true, loading: pending }}
      onConfirm={onConfirm}
    >
      {children}
    </Popconfirm>
  )
}
