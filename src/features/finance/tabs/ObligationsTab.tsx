import { useMemo, useState } from 'react'
import { App, Button, Grid, Input, Popconfirm, Segmented, Select, Space, Table, Tooltip, Typography, theme } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import {
  DeleteOutlined,
  EditOutlined,
  ExportOutlined,
  PlusOutlined,
  ReloadOutlined,
  TagsOutlined,
  ThunderboltOutlined,
  WalletOutlined,
} from '@ant-design/icons'
import { ShellItem } from '../../../shared/components/ShellMotion'
import { StatChip } from '../../../shared/components/StatChip'
import { useTabActions } from '../../../shared/components/ActionsSlot'
import { usePermissions } from '../../../shared/hooks/useProfile'
import { useTablePagination } from '../../../shared/hooks/useTablePagination'
import { useSearchField, useUrlView } from '../../../shared/view/useUrlView'
import { OBLIGATIONS_CODEC, OBLIGATIONS_VIEW_PARAMS } from '../obligationsView'
import { useActiveYear } from '../../../shared/hooks/useActiveYear'
import { useAcademicYearsBrief } from '../../classes/hooks'
import {
  useApplyScholarshipDiscounts,
  useCreateSppComponent,
  useDeleteSppComponent,
  useDeleteSppObligation,
  useSppComponents,
  useSppWithPayments,
  useUpdateSppComponent,
} from '../hooks'
import { formatRupiah, obligationStatus, outstandingOf, periodLabel, type ObligationStatus as Status } from '../sppUtil'
import { SPP_STATUS_META } from '../financeMeta'
import { SppStatusTag } from '../SppStatusTag'
import { ObligationCards } from '../components/FinanceCards'
import { FREQUENCY_LABEL, CATEGORY_LABEL, type ComponentFormValues, type SppComponent, type SppObligation } from '../types'
import { ComponentModal } from '../components/ComponentModal'
import { GenerateObligationsModal } from '../components/GenerateObligationsModal'
import { ExportModal } from '../components/ExportModal'

// SPP_STATUS_META dan SppStatusTag dipakai juga oleh ArrearsTab dan kartu
// ponsel, jadi tinggal di ../meta agar tidak ada impor melingkar tab <-> kartu.

/** Tab Kewajiban: master komponen biaya + daftar kewajiban per santri. */
export function ObligationsTab({ active }: { active: boolean }) {
  const { message } = App.useApp()
  const { token } = theme.useToken()
  const screens = Grid.useBreakpoint()
  const isMobile = !screens.md
  const { canWrite } = usePermissions()
  const { year: selectedYear, years, setYear } = useActiveYear()
  const componentsQuery = useSppComponents(selectedYear?.id)
  const { obligations, loading, isError, refetch } = useSppWithPayments(selectedYear?.id)
  const createComponent = useCreateSppComponent()
  const updateComponent = useUpdateSppComponent()
  const deleteComponent = useDeleteSppComponent()
  const deleteObligation = useDeleteSppObligation()
  const applyDiscounts = useApplyScholarshipDiscounts()

  const [componentModal, setComponentModal] = useState<{ open: boolean; initial: SppComponent | null }>({
    open: false,
    initial: null,
  })
  const [generateOpen, setGenerateOpen] = useState(false)
  const [exportOpen, setExportOpen] = useState(false)
  // Filter hidup di URL (docs/UI-PATTERN.md §11). Kunci `qq`/`sstatus`/`shal`
  // berbeda dari tab Tunggakan yang berbagi route ini.
  const { view, setView } = useUrlView(OBLIGATIONS_CODEC, {
    ownedParams: OBLIGATIONS_VIEW_PARAMS,
    persistKey: 'finance-obligations-view',
  })
  const { search, setSearch } = useSearchField(view.search, setView)
  const statusFilter = view.status

  const rows = useMemo(() => {
    let list = obligations
    if (view.search) {
      const s = view.search.toLowerCase()
      list = list.filter(
        (o) => o.student?.name?.toLowerCase().includes(s) || o.student?.registration_code?.toLowerCase().includes(s),
      )
    }
    if (statusFilter !== 'semua') {
      list = list.filter((o) => {
        const status = obligationStatus({ amount: o.amount, paid: o.paid ?? 0 })
        return statusFilter === 'tunggakan' ? status !== 'lunas' : status === statusFilter
      })
    }
    return list
  }, [obligations, view.search, statusFilter])

  const pg = useTablePagination(rows.length, {
    label: 'kewajiban',
    showSizeChanger: false,
    defaultPageSize: 15,
    page: view.page,
    onPageChange: (page) => setView({ page }),
  })

  const summary = useMemo(() => {
    const total = obligations.reduce((s, o) => s + o.amount, 0)
    const paid = obligations.reduce((s, o) => s + Math.min(o.paid ?? 0, o.amount), 0)
    return { total, paid, outstanding: total - paid }
  }, [obligations])

  const yearsQuery = useAcademicYearsBrief()
  const activeYear = useMemo(
    () => selectedYear ?? yearsQuery.data?.find((y) => y.is_active) ?? yearsQuery.data?.[0],
    [selectedYear, yearsQuery.data],
  )

  const handleSaveComponent = async (values: ComponentFormValues, id?: string) => {
    try {
      if (id) {
        await updateComponent.mutateAsync({ id, values })
      } else {
        if (!activeYear) throw new Error('Tahun ajaran aktif tidak ditemukan')
        await createComponent.mutateAsync({ values, academicYearId: activeYear.id })
      }
      message.success(id ? 'Komponen diperbarui' : 'Komponen ditambahkan')
      setComponentModal({ open: false, initial: null })
    } catch (err) {
      message.error((err as Error).message)
    }
  }

  const componentColumns: ColumnsType<SppComponent> = [
    { title: 'Komponen', dataIndex: 'name' },
    {
      title: 'Nominal',
      width: 140,
      align: 'right',
      render: (_, c) => <span style={{ fontVariantNumeric: 'tabular-nums' }}>{formatRupiah(c.amount)}</span>,
    },
    { title: 'Frekuensi', width: 120, render: (_, c) => FREQUENCY_LABEL[c.frequency] },
    {
      title: 'Kategori',
      width: 120,
      render: (_, c) => (c.category ? CATEGORY_LABEL[c.category] : '-'),
    },
    { title: 'Tingkat', width: 90, render: (_, c) => (c.grade ? `Kelas ${c.grade}` : 'Semua') },
  ]

  if (canWrite) {
    componentColumns.push({
      title: '',
      key: 'aksi',
      width: 100,
      render: (_, c) => (
        <Space size={0}>
          <Button
            type="text"
            size="small"
            icon={<EditOutlined />}
            title="Ubah komponen"
            onClick={() => setComponentModal({ open: true, initial: c })}
          />
          <Popconfirm
            title="Arsipkan komponen ini?"
            description="Kewajiban yang sudah dibuat tetap tersimpan."
            okText="Ya, Arsipkan"
            cancelText="Batal"
            okButtonProps={{ loading: deleteComponent.isPending }}
            onConfirm={async () => {
              try {
                await deleteComponent.mutateAsync(c.id)
                message.success('Komponen diarsipkan')
              } catch (err) {
                message.error((err as Error).message)
              }
            }}
          >
            <Button type="text" size="small" danger icon={<DeleteOutlined />} title="Arsipkan komponen" />
          </Popconfirm>
        </Space>
      ),
    })
  }

  const obligationColumns: ColumnsType<SppObligation> = useMemo(() => {
    const cols: ColumnsType<SppObligation> = [
    { title: 'Santri', render: (_, o) => o.student?.name ?? '-' },
    { title: 'Kelas', width: 140, render: (_, o) => o.student?.class?.name ?? '-' },
    { title: 'Komponen', width: 160, render: (_, o) => o.component?.name ?? '-' },
    { title: 'Periode', width: 110, render: (_, o) => periodLabel(o.period ?? '') },
    {
      title: 'Nominal',
      width: 160,
      align: 'right',
      render: (_, o) => {
        const gross = o.gross_amount ?? o.amount
        const discount = o.discount_amount ?? 0
        return (
          <div style={{ fontVariantNumeric: 'tabular-nums' }}>
            <div>{formatRupiah(gross)}</div>
            {discount > 0 && (
              <div style={{ fontSize: 11.5, color: token.colorSuccess }}>
                − {formatRupiah(discount)} beasiswa
              </div>
            )}
          </div>
        )
      },
    },
    {
      title: 'Terbayar',
      width: 130,
      align: 'right',
      render: (_, o) => <span style={{ fontVariantNumeric: 'tabular-nums' }}>{formatRupiah(Math.min(o.paid ?? 0, o.amount))}</span>,
    },
    {
      title: 'Sisa',
      width: 130,
      align: 'right',
      render: (_, o) => (
        <span style={{ fontVariantNumeric: 'tabular-nums', fontWeight: 600 }}>
          {formatRupiah(o.amount - Math.min(o.paid ?? 0, o.amount))}
        </span>
      ),
    },
    {
      title: 'Status',
      width: 110,
      render: (_, o) => <SppStatusTag status={obligationStatus({ amount: o.amount, paid: o.paid ?? 0 })} />,
    },
    ]

    if (canWrite) {
      cols.push({
      title: '',
      key: 'aksi',
      width: 70,
      render: (_, o) => (
        <Popconfirm
          title="Hapus kewajiban ini?"
          description="Riwayat pembayaran kewajiban ini ikut terhapus."
          okText="Ya, Hapus"
          cancelText="Batal"
          okButtonProps={{ loading: deleteObligation.isPending }}
          onConfirm={async () => {
            try {
              await deleteObligation.mutateAsync(o.id)
              message.success('Kewajiban dihapus')
            } catch (err) {
              message.error((err as Error).message)
            }
          }}
        >
          <Button type="text" size="small" danger icon={<DeleteOutlined />} title="Hapus kewajiban" />
        </Popconfirm>
      ),
    })
    }
    return cols
  }, [canWrite, deleteObligation.isPending, deleteObligation.mutateAsync, message, token.colorSuccess])

  const node = (
    <Space size={8} wrap>
      <Tooltip title="Muat ulang">
        <Button icon={<ReloadOutlined />} onClick={refetch} />
      </Tooltip>
      <Tooltip title="Ekspor kewajiban">
        <Button icon={<ExportOutlined />} onClick={() => setExportOpen(true)} />
      </Tooltip>
      <Popconfirm
        title="Terapkan beasiswa?"
        description="Potongan dihitung ulang untuk seluruh tagihan tahun ajaran ini."
        okText="Terapkan"
        cancelText="Batal"
        disabled={!canWrite || !selectedYear}
        onConfirm={() => {
          if (!selectedYear) return
          applyDiscounts.mutate(selectedYear.id, {
            onSuccess: (updated) =>
              message.success(
                updated === 0
                  ? 'Tidak ada tagihan yang perlu diubah'
                  : `${updated} tagihan diperbarui`,
              ),
            onError: (err: Error) => message.error(err.message || 'Gagal menerapkan beasiswa'),
          })
        }}
      >
        <Button
          icon={<TagsOutlined />}
          loading={applyDiscounts.isPending}
          disabled={!canWrite || !selectedYear}
        >
          Terapkan Beasiswa
        </Button>
      </Popconfirm>
      <Tooltip title="Buat kewajiban massal dari komponen">
        <span>
          <Button icon={<ThunderboltOutlined />} onClick={() => setGenerateOpen(true)} disabled={!canWrite}>
            Buat Kewajiban
          </Button>
        </span>
      </Tooltip>
      <Tooltip title="Tambah komponen biaya">
        <span>
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => setComponentModal({ open: true, initial: null })}
            disabled={!canWrite}
          >
            Tambah Komponen
          </Button>
        </span>
      </Tooltip>
    </Space>
  )
  const actions = useTabActions(active, node)

  return (
    <ShellItem>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginBottom: 16 }}>
        <StatChip icon={<WalletOutlined />} label="Total Kewajiban" value={formatRupiah(summary.total)} loading={loading} />
        <StatChip icon={<ExportOutlined />} label="Terbayar" value={formatRupiah(summary.paid)} color="emerald" />
        <StatChip icon={<EditOutlined />} label="Tunggakan" value={formatRupiah(summary.outstanding)} color="rose" />
      </div>

      <Typography.Title level={5} style={{ marginBottom: 8 }}>
        Komponen Biaya
      </Typography.Title>
      <Table<SppComponent>
        rowKey="id"
        size="small"
        loading={componentsQuery.isPending}
        columns={componentColumns}
        dataSource={componentsQuery.data ?? []}
        pagination={false}
        scroll={{ x: 'max-content' }}
        locale={{ emptyText: 'Belum ada komponen. Tambah komponen lalu buat kewajiban massal.' }}
        style={{ marginBottom: 24 }}
      />

      <Typography.Title level={5} style={{ marginBottom: 8 }}>
        Kewajiban Santri
      </Typography.Title>
      <Space size={12} wrap style={{ marginBottom: 12 }}>
        <Select
          style={{ minWidth: 190 }}
          placeholder="Tahun ajaran"
          value={selectedYear?.id}
          onChange={(v) => setYear(v)}
          options={years.map((y) => ({ value: y.id, label: y.name }))}
        />
        <Segmented
          value={statusFilter}
          onChange={(v) => setView({ status: v as Status | 'semua' | 'tunggakan', page: 1 })}
          options={[
            { value: 'semua', label: 'Semua' },
            { value: 'tunggakan', label: 'Tunggakan' },
            { value: 'belum', label: SPP_STATUS_META.belum.label },
            { value: 'kurang', label: SPP_STATUS_META.kurang.label },
            { value: 'lunas', label: SPP_STATUS_META.lunas.label },
          ]}
        />
        <Input.Search
          allowClear
          placeholder="Cari santri / kode"
          style={{ width: 240 }}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </Space>
      {isMobile ? (
        <ObligationCards
          rows={rows}
          loading={loading}
          emptyText={
            isError
              ? 'Gagal memuat kewajiban. Coba muat ulang.'
              : 'Belum ada kewajiban. Gunakan "Buat Kewajiban" dari komponen biaya.'
          }
          page={pg.page}
          pageSize={pg.pageSize}
          onPageChange={pg.setPage}
          remainderOf={(o) => outstandingOf({ amount: o.amount, paid: o.paid ?? 0 })}
          statusOf={(o) => obligationStatus({ amount: o.amount, paid: o.paid ?? 0 })}
          actions={(o) =>
            canWrite ? (
              <Popconfirm
                title="Hapus kewajiban ini?"
                description="Riwayat pembayaran kewajiban ini ikut terhapus."
                okText="Ya, Hapus"
                cancelText="Batal"
                okButtonProps={{ loading: deleteObligation.isPending }}
                onConfirm={async () => {
                  try {
                    await deleteObligation.mutateAsync(o.id)
                    message.success('Kewajiban dihapus')
                  } catch (err) {
                    message.error((err as Error).message)
                  }
                }}
              >
                <Button
                  type="text"
                  danger
                  icon={<DeleteOutlined />}
                  aria-label={`Hapus kewajiban ${o.student?.name ?? 'santri'}`}
                  style={{ minWidth: 44, height: 44 }}
                />
              </Popconfirm>
            ) : null
          }
        />
      ) : (
      <Table<SppObligation>
        rowKey="id"
        size="middle"
        loading={loading}
        columns={obligationColumns}
        dataSource={rows}
        pagination={pg.pagination}
        scroll={{ x: 'max-content' }}
        locale={
          isError
            ? { emptyText: 'Gagal memuat kewajiban — coba muat ulang.' }
            : { emptyText: 'Belum ada kewajiban. Gunakan "Buat Kewajiban" dari komponen biaya.' }
        }
      />
      )}

      <ComponentModal
        open={componentModal.open}
        initial={componentModal.initial}
        onClose={() => setComponentModal({ open: false, initial: null })}
        onSave={handleSaveComponent}
      />
      <GenerateObligationsModal open={generateOpen} onClose={() => setGenerateOpen(false)} />
      <ExportModal<SppObligation>
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        title="Export Kewajiban Tagihan"
        filename="Kewajiban SPP"
        auditTable="spp_obligations"
        rows={rows}
        columns={[
          { header: 'Santri', value: (o) => o.student?.name ?? '' },
          { header: 'Kelas', value: (o) => o.student?.class?.name ?? '' },
          { header: 'Komponen', value: (o) => o.component?.name ?? '' },
          { header: 'Periode', value: (o) => periodLabel(o.period ?? '') },
          { header: 'Nominal', value: (o) => o.amount },
          { header: 'Nominal Dasar', value: (o) => o.gross_amount ?? o.amount },
          { header: 'Potongan Beasiswa', value: (o) => o.discount_amount ?? 0 },
          { header: 'Terbayar', value: (o) => o.paid ?? 0 },
          { header: 'Status', value: (o) => SPP_STATUS_META[obligationStatus({ amount: o.amount, paid: o.paid ?? 0 })].label },
        ]}
      />
      {actions}
    </ShellItem>
  )
}
