import { useMemo, useState } from 'react'
import { App, Alert, Button, Grid, Popconfirm, Space, Table, Tooltip } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { DeleteOutlined, ExportOutlined, PlusOutlined, PrinterOutlined, ReloadOutlined } from '@ant-design/icons'
import { ShellItem } from '../../../shared/components/ShellMotion'
import { StatChip } from '../../../shared/components/StatChip'
import { useTabActions } from '../../../shared/components/ActionsSlot'
import { usePermissions } from '../../../shared/hooks/useProfile'
import { useTablePagination } from '../../../shared/hooks/useTablePagination'
import { useDeleteSppPayment, useSppWithPayments } from '../hooks'
import { formatRupiah, overpaidObligations, periodLabel } from '../sppUtil'
import { METHOD_LABEL, type SppPayment } from '../types'
import { PaymentModal } from '../components/PaymentModal'
import { PaymentCards } from '../components/FinanceCards'
import { ExportModal } from '../components/ExportModal'
import { ReceiptModal } from '../components/ReceiptModal'

/** Tab Pembayaran: riwayat pembayaran SPP + input kas masuk. */
export function PaymentsTab({ active }: { active: boolean }) {
  const { message } = App.useApp()
  const screens = Grid.useBreakpoint()
  const isMobile = !screens.md
  const { canWrite, canDelete } = usePermissions()
  const { payments, loading, isError, refetch } = useSppWithPayments()
  const deletePayment = useDeleteSppPayment()

  const [modalOpen, setModalOpen] = useState(false)
  const [exportOpen, setExportOpen] = useState(false)
  const [receiptId, setReceiptId] = useState<string | null>(null)

  const total = useMemo(() => payments.reduce((s, p) => s + p.amount, 0), [payments])

  // Rekonsiliasi: kewajiban yang total bayarnya melebihi tagihan.
  const overpaid = useMemo(() => overpaidObligations(payments), [payments])
  const excessTotal = overpaid.reduce((sum, row) => sum + (row.paid - row.amount), 0)
  const pg = useTablePagination(payments.length, { label: 'pembayaran', showSizeChanger: false, defaultPageSize: 15 })

  const receiptPayment = payments.find((p) => p.id === receiptId) ?? null
  const paidForObligation = receiptPayment
    ? payments
        .filter((p) => p.obligation_id === receiptPayment.obligation_id)
        .reduce((sum, p) => sum + p.amount, 0)
    : 0
  const outstandingAfter = receiptPayment
    ? (receiptPayment.obligation?.amount ?? 0) - paidForObligation
    : null

  const columns: ColumnsType<SppPayment> = [
    { title: 'Tanggal', width: 110, render: (_, p) => p.paid_at },
    {
      title: 'Santri',
      render: (_, p) => p.obligation?.student?.name ?? '-',
    },
    { title: 'Kelas', width: 140, render: (_, p) => p.obligation?.student?.class?.name ?? '-' },
    {
      title: 'Komponen',
      width: 150,
      render: (_, p) =>
        p.obligation?.component?.name ?? '-',
    },
    { title: 'Periode', width: 100, render: (_, p) => periodLabel(p.obligation?.period ?? '') },
    {
      title: 'Nominal',
      width: 130,
      align: 'right',
      render: (_, p) => <span style={{ fontVariantNumeric: 'tabular-nums', fontWeight: 600 }}>{formatRupiah(p.amount)}</span>,
    },
    { title: 'Metode', width: 100, render: (_, p) => METHOD_LABEL[p.method] ?? p.method },
    { title: 'Petugas', width: 130, render: (_, p) => p.creator?.name ?? '-' },
    { title: 'Catatan', render: (_, p) => p.note ?? '—' },
  ]

  columns.push({
    title: '',
    key: 'kwitansi',
    width: 60,
    render: (_, p) => (
      <Tooltip title="Kwitansi pembayaran">
        <Button
          type="text"
          size="small"
          icon={<PrinterOutlined />}
          onClick={() => setReceiptId(p.id)}
          aria-label={`Kwitansi pembayaran ${p.obligation?.student?.name ?? ''}`}
        />
      </Tooltip>
    ),
  })

  if (canDelete) {
    columns.push({
      title: '',
      key: 'aksi',
      width: 70,
      render: (_, p) => (
        <Popconfirm
          title="Hapus catatan pembayaran ini?"
          description="Tunggakan santri akan bertambah kembali."
          okText="Ya, Hapus"
          cancelText="Batal"
          okButtonProps={{ loading: deletePayment.isPending }}
          onConfirm={async () => {
            try {
              await deletePayment.mutateAsync(p.id)
              message.success('Catatan pembayaran dihapus')
            } catch (err) {
              message.error((err as Error).message)
            }
          }}
        >
          <Button type="text" size="small" danger icon={<DeleteOutlined />} title="Hapus pembayaran" />
        </Popconfirm>
      ),
    })
  }

  const node = (
    <Space size={8} wrap>
      <Tooltip title="Muat ulang">
        <Button icon={<ReloadOutlined />} onClick={refetch} />
      </Tooltip>
      <Tooltip title="Ekspor pembayaran">
        <Button icon={<ExportOutlined />} onClick={() => setExportOpen(true)} />
      </Tooltip>
      <Tooltip title="Catat pembayaran tagihan">
        <span>
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setModalOpen(true)} disabled={!canWrite}>
            Catat Pembayaran
          </Button>
        </span>
      </Tooltip>
    </Space>
  )
  const actions = useTabActions(active, node)

  return (
    <ShellItem>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginBottom: 16 }}>
        <StatChip icon={<ExportOutlined />} label="Total Pemasukan" value={formatRupiah(total)} loading={loading} />
        <StatChip icon={<PlusOutlined />} label="Transaksi" value={payments.length} color="sky" />
      </div>

      {overpaid.length > 0 && (
        <Alert
          type="warning"
          showIcon
          style={{ marginBottom: 12 }}
          message={`Rekonsiliasi: ${overpaid.length} kewajiban dibayar melebihi tagihan (${formatRupiah(excessTotal)})`}
          description={
            <div style={{ fontSize: 12.5 }}>
              {overpaid.slice(0, 5).map((row) => (
                <div key={`${row.name}-${row.component}`}>
                  {row.name} · {row.component}: lebih {formatRupiah(row.paid - row.amount)}
                </div>
              ))}
              {overpaid.length > 5 && <div>…dan {overpaid.length - 5} lainnya</div>}
            </div>
          }
        />
      )}

      {isMobile ? (
        <PaymentCards
          rows={payments}
          loading={loading}
          emptyText={
            isError
              ? 'Gagal memuat pembayaran. Coba muat ulang.'
              : 'Belum ada pembayaran tercatat. Gunakan "Catat Pembayaran".'
          }
          canDelete={canDelete}
          page={pg.page}
          pageSize={pg.pageSize}
          onPageChange={pg.setPage}
          onReceipt={(p) => setReceiptId(p.id)}
          onDelete={async (p) => {
            try {
              await deletePayment.mutateAsync(p.id)
              message.success('Catatan pembayaran dihapus')
            } catch (err) {
              message.error((err as Error).message)
            }
          }}
          deleting={deletePayment.isPending}
        />
      ) : (
      <Table<SppPayment>
        rowKey="id"
        size="middle"
        loading={loading}
        columns={columns}
        dataSource={payments}
        pagination={pg.pagination}
        scroll={{ x: 'max-content' }}
        locale={
          isError
            ? { emptyText: 'Gagal memuat pembayaran — coba muat ulang.' }
            : { emptyText: 'Belum ada pembayaran tercatat. Gunakan "Catat Pembayaran".' }
        }
      />
      )}

      <PaymentModal open={modalOpen} onClose={() => setModalOpen(false)} />
      <ReceiptModal
        open={receiptId !== null}
        payment={receiptPayment}
        outstandingAfter={outstandingAfter}
        onClose={() => setReceiptId(null)}
      />
      <ExportModal<SppPayment>
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        title="Export Pembayaran Tagihan"
        filename="pembayaran-spp"
        auditTable="spp_payments"
        rows={payments}
        columns={[
          { header: 'Tanggal', value: (p) => p.paid_at },
          { header: 'Santri', value: (p) => p.obligation?.student?.name ?? '' },
          { header: 'Kelas', value: (p) => p.obligation?.student?.class?.name ?? '' },
          { header: 'Komponen', value: (p) => p.obligation?.component?.name ?? '' },
          { header: 'Periode', value: (p) => periodLabel(p.obligation?.period ?? '') },
          { header: 'Nominal', value: (p) => p.amount },
          { header: 'Metode', value: (p) => METHOD_LABEL[p.method] ?? p.method },
          { header: 'Petugas', value: (p) => p.creator?.name ?? '' },
        ]}
      />
      {actions}
    </ShellItem>
  )
}
