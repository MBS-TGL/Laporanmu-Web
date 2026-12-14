import { useMemo, useState } from 'react'
import {
  App,
  Button,
  Card,
  DatePicker,
  Empty,
  Form,
  Grid,
  Input,
  InputNumber,
  Segmented,
  Select,
  Space,
  Table,
  Tag,
  Tooltip,
  theme,
  type TableColumnsType,
} from 'antd'
import {
  EditOutlined,
  EyeOutlined,
  GiftOutlined,
  InboxOutlined,
  PlusOutlined,
  SearchOutlined,
  TeamOutlined,
} from '@ant-design/icons'
import dayjs, { type Dayjs } from 'dayjs'
import { AppModal } from '../../../shared/components/AppModal'
import { CardList, CardRow } from '../../../shared/components/CardList'
import { ClassChip } from '../../../shared/components/ClassChip'
import { SortIcon } from '../../../shared/components/SortIcon'
import { StatChip } from '../../../shared/components/StatChip'
import { StudentSelect } from '../../../shared/components/StudentSelect'
import { usePermissions } from '../../../shared/hooks/useProfile'
import { useTablePagination } from '../../../shared/hooks/useTablePagination'
import { useSearchField, useUrlView } from '../../../shared/view/useUrlView'
import { SCHOLARSHIPS_CODEC, SCHOLARSHIPS_VIEW_PARAMS } from '../scholarshipView'
import {
  useCreateScholarship,
  useDeleteScholarship,
  useScholarships,
  useUpdateScholarship,
  type Scholarship,
  type ScholarshipUpsert,
} from '../scholarship'
import { ScholarshipDrawer } from '../components/ScholarshipDrawer'
import {
  BENEFIT_OPTIONS,
  TARGET_OPTIONS,
  benefitText,
  type BenefitKind,
  type DiscountTarget,
} from '../scholarshipMeta'

interface FormState {
  student_id?: string
  name: string
  type: Scholarship['type']
  amount: number
  benefit_kind: BenefitKind
  discount_target: DiscountTarget
  period_start: Dayjs
  period_end?: Dayjs
  note?: string
}

const TYPE_FILTERS = [
  { label: 'Semua', value: '' },
  { label: 'Internal', value: 'internal' },
  { label: 'Eksternal', value: 'eksternal' },
]

const formatDate = (value: string) => dayjs(value).format('DD/MM/YYYY')

/** Beasiswa santri: sumber, bentuk bantuan, dan masa berlaku. */
export function ScholarshipTab() {
  const { message, modal } = App.useApp()
  const { token } = theme.useToken()
  const { canWrite, canDelete } = usePermissions()
  const screens = Grid.useBreakpoint()
  const isMobile = !screens.md

  const query = useScholarships()
  const createMutation = useCreateScholarship()
  const updateMutation = useUpdateScholarship()
  const deleteMutation = useDeleteScholarship()

  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<Scholarship | null>(null)
  const [detailRow, setDetailRow] = useState<Scholarship | null>(null)
  const [form] = Form.useForm<FormState>()
  const benefitKind = Form.useWatch('benefit_kind', form)

  // Filter hidup di URL (docs/UI-PATTERN.md §11) agar tautan bisa dibagikan.
  const { view, setView } = useUrlView(SCHOLARSHIPS_CODEC, {
    ownedParams: SCHOLARSHIPS_VIEW_PARAMS,
    persistKey: 'students-scholarships-view',
  })
  const { search, setSearch } = useSearchField(view.search, setView)
  const typeFilter = view.type

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase()
    return (query.data ?? []).filter((row) => {
      if (typeFilter && row.type !== typeFilter) return false
      return !q ? true : `${row.student?.name ?? ''} ${row.name}`.toLowerCase().includes(q)
    })
  }, [query.data, search, typeFilter])

  const pg = useTablePagination(rows.length, {
    label: 'beasiswa',
    defaultPageSize: 10,
    page: view.page,
    onPageChange: (page) => setView({ page }),
  })

  const openCreate = () => {
    setEditing(null)
    setOpen(true)
  }

  const openEdit = (row: Scholarship) => {
    setEditing(row)
    setDetailRow(null)
    setOpen(true)
  }

  const closeModal = () => {
    setOpen(false)
    setEditing(null)
    form.resetFields()
  }

  const archiveRow = (row: Scholarship) => {
    deleteMutation.mutate(row.id, {
      onSuccess: () => {
        setDetailRow(null)
        message.success('Beasiswa diarsipkan')
      },
      onError: (err: Error) => message.error(err.message || 'Gagal mengarsipkan beasiswa'),
    })
  }

  const confirmArchive = (row: Scholarship) => {
    modal.confirm({
      title: 'Arsipkan beasiswa ini?',
      content: `${row.name} milik ${row.student?.name ?? 'santri'} akan hilang dari daftar dan tetap tersimpan sebagai arsip.`,
      okText: 'Ya, Arsipkan',
      cancelText: 'Batal',
      onOk: () => archiveRow(row),
    })
  }

  const sortIcon = ({ sortOrder }: { sortOrder?: 'ascend' | 'descend' | null }) => (
    <SortIcon sortOrder={sortOrder} />
  )

  const columns: TableColumnsType<Scholarship> = [
    {
      title: 'Santri',
      key: 'student',
      sorter: (a, b) => (a.student?.name ?? '').localeCompare(b.student?.name ?? ''),
      sortIcon,
      render: (_, row) => (
        <div style={{ minWidth: 0 }}>
          <div
            title={row.student?.name ?? undefined}
            style={{
              fontWeight: 600,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {row.student?.name ?? '—'}
          </div>
          {row.student?.classes?.name && (
            <div style={{ marginTop: 4 }}>
              <ClassChip name={row.student.classes.name} />
            </div>
          )}
        </div>
      ),
    },
    {
      title: 'Beasiswa',
      dataIndex: 'name',
      key: 'name',
      ellipsis: true,
      sorter: (a, b) => a.name.localeCompare(b.name),
      sortIcon,
    },
    {
      title: 'Jenis',
      dataIndex: 'type',
      key: 'type',
      width: 104,
      sorter: (a, b) => a.type.localeCompare(b.type),
      sortIcon,
      render: (value: Scholarship['type']) => (
        <Tag>{value === 'internal' ? 'Internal' : 'Eksternal'}</Tag>
      ),
    },
    {
      title: 'Bantuan',
      key: 'benefit',
      width: 190,
      ellipsis: true,
      render: (_, row) => (
        <span style={{ fontVariantNumeric: 'tabular-nums' }}>{benefitText(row)}</span>
      ),
    },
    {
      title: 'Periode',
      key: 'period',
      width: 200,
      sorter: (a, b) => a.period_start.localeCompare(b.period_start),
      sortIcon,
      render: (_, row) =>
        `${formatDate(row.period_start)}${row.period_end ? ` – ${formatDate(row.period_end)}` : ''}`,
    },
    {
      title: 'Aksi',
      key: 'actions',
      // Tiga tombol ikon 32px + padding sel 16px kiri-kanan = 128px. Lebih
      // sempit dari ini membuat isi sel meluber ke kanan melewati kartu.
      width: 132,
      align: 'right',
      render: (_, row) => (
        <Space size={0}>
          <Tooltip title="Lihat detail">
            <Button
              type="text"
              aria-label="Lihat detail beasiswa"
              icon={<EyeOutlined />}
              onClick={() => setDetailRow(row)}
            />
          </Tooltip>
          {canWrite && (
            <Tooltip title="Edit beasiswa">
              <Button
                type="text"
                aria-label="Edit beasiswa"
                icon={<EditOutlined />}
                onClick={() => openEdit(row)}
              />
            </Tooltip>
          )}
          {canDelete && (
            <Tooltip title="Arsipkan beasiswa">
              <Button
                type="text"
                aria-label="Arsipkan beasiswa"
                icon={<InboxOutlined />}
                onClick={() => confirmArchive(row)}
              />
            </Tooltip>
          )}
        </Space>
      ),
    },
  ]

  const submit = async () => {
    const values = await form.validateFields()
    const full = values.benefit_kind === 'full'
    const payload: ScholarshipUpsert = {
      student_id: values.student_id as string,
      name: values.name,
      type: values.type,
      amount: full ? 0 : values.amount,
      benefit_kind: values.benefit_kind,
      discount_target: full ? 'all' : values.discount_target,
      period_start: values.period_start.format('YYYY-MM-DD'),
      period_end: values.period_end?.format('YYYY-MM-DD'),
      note: values.note,
    }
    const onSuccess = () => {
      message.success(editing ? 'Beasiswa diperbarui' : 'Beasiswa dicatat')
      closeModal()
    }
    const onError = (err: Error) => message.error(err.message || 'Gagal menyimpan beasiswa')
    if (editing) {
      updateMutation.mutate({ id: editing.id, values: payload }, { onSuccess, onError })
    } else {
      createMutation.mutate(payload, { onSuccess, onError })
    }
  }

  const total = rows.length
  const recipients = new Set(rows.map((row) => row.student_id)).size
  const emptyText = search || typeFilter ? 'Tidak ada yang cocok' : 'Belum ada beasiswa'
  const saving = createMutation.isPending || updateMutation.isPending

  // Form di-remount per baris edit agar nilai awal ikut baris yang dipilih.
  const formInitialValues: Partial<FormState> = editing
    ? {
        student_id: editing.student_id,
        name: editing.name,
        type: editing.type,
        amount: editing.amount,
        benefit_kind: editing.benefit_kind,
        discount_target: editing.discount_target,
        period_start: dayjs(editing.period_start),
        period_end: editing.period_end ? dayjs(editing.period_end) : undefined,
        note: editing.note ?? undefined,
      }
    : {
        type: 'internal',
        benefit_kind: 'nominal',
        discount_target: 'all',
        period_start: dayjs(),
      }

  return (
    <div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
        <StatChip
          icon={<GiftOutlined />}
          label="Total Beasiswa"
          value={total}
          color="indigo"
          loading={query.isPending}
          error={query.isError}
        />
        <StatChip
          icon={<TeamOutlined />}
          label="Santri Penerima"
          value={recipients}
          color="emerald"
          loading={query.isPending}
          error={query.isError}
        />
      </div>

      <Card style={{ borderColor: token.colorBorderSecondary }}>
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 12,
            alignItems: 'center',
            paddingBottom: 14,
            marginBottom: 14,
            borderBottom: `1px dashed ${token.colorBorderSecondary}`,
          }}
        >
          <Segmented
            options={TYPE_FILTERS}
            value={typeFilter}
            onChange={(value) => setView({ type: String(value), page: 1 })}
          />
          <Input
            allowClear
            prefix={<SearchOutlined style={{ color: token.colorTextTertiary }} />}
            placeholder="Cari santri atau nama beasiswa…"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            style={{ flex: '1 1 220px', minWidth: 180 }}
          />
          {canWrite && (
            <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
              Tambah Beasiswa
            </Button>
          )}
        </div>

        {query.isError ? (
          <Empty description="Gagal memuat beasiswa. Periksa koneksi lalu coba lagi.">
            <Button onClick={() => void query.refetch()}>Coba lagi</Button>
          </Empty>
        ) : isMobile ? (
          <CardList
            flush
            items={rows}
            loading={query.isPending}
            getKey={(row) => row.id}
            pagination={{ pageSize: pg.pageSize, page: pg.page, onPageChange: pg.setPage }}
            emptyText={emptyText}
            renderRow={(row) => (
              <CardRow
                title={row.student?.name ?? '—'}
                subtitle={row.name}
                badge={
                  <>
                    <Tag style={{ marginInlineEnd: 0 }}>
                      {row.type === 'internal' ? 'Internal' : 'Eksternal'}
                    </Tag>
                    <Tag
                      color={row.status === 'active' ? 'green' : 'default'}
                      style={{ marginInlineEnd: 0 }}
                    >
                      {row.status === 'active' ? 'Aktif' : 'Selesai'}
                    </Tag>
                  </>
                }
                fields={[
                  {
                    label: 'Bantuan',
                    value: <span style={{ fontVariantNumeric: 'tabular-nums' }}>{benefitText(row)}</span>,
                  },
                  {
                    label: 'Periode',
                    value: `${formatDate(row.period_start)}${row.period_end ? ` – ${formatDate(row.period_end)}` : ''}`,
                  },
                ]}
                actions={
                  <Space size={0}>
                    <Button
                      type="text"
                      aria-label="Lihat detail beasiswa"
                      icon={<EyeOutlined />}
                      onClick={() => setDetailRow(row)}
                    />
                    {canWrite && (
                      <Button
                        type="text"
                        aria-label="Edit beasiswa"
                        icon={<EditOutlined />}
                        onClick={() => openEdit(row)}
                      />
                    )}
                    {canDelete && (
                      <Button
                        type="text"
                        aria-label="Arsipkan beasiswa"
                        icon={<InboxOutlined />}
                        onClick={() => confirmArchive(row)}
                      />
                    )}
                  </Space>
                }
              />
            )}
          />
        ) : (
          <Table<Scholarship>
            rowKey="id"
            className="students-table"
            columns={columns}
            dataSource={rows}
            loading={query.isPending}
            pagination={pg.pagination}
            showSorterTooltip={false}
            tableLayout="fixed"
            onChange={(_pagination, _filters, _sorter, extra) => {
              if (extra.action === 'sort') pg.reset()
            }}
            scroll={{ x: true }}
            locale={{ emptyText: <Empty description={emptyText} /> }}
          />
        )}
      </Card>

      <AppModal
        title={editing ? 'Edit Beasiswa' : 'Tambah Beasiswa'}
        subtitle="Catat sumber, bentuk bantuan, dan masa berlaku"
        icon={editing ? <EditOutlined /> : <PlusOutlined />}
        open={open}
        onCancel={closeModal}
        onOk={() => void submit()}
        okText="Simpan"
        cancelText="Batal"
        confirmLoading={saving}
        destroyOnHidden
      >
        <Form
          key={editing?.id ?? 'new'}
          form={form}
          layout="vertical"
          initialValues={formInitialValues}
        >
          <Form.Item
            name="student_id"
            label="Santri"
            rules={[{ required: true, message: 'Pilih santri' }]}
          >
            <StudentSelect
              initialOptions={
                editing
                  ? [{ value: editing.student_id, label: editing.student?.name ?? 'Santri' }]
                  : undefined
              }
            />
          </Form.Item>
          <Form.Item
            name="name"
            label="Nama beasiswa"
            rules={[{ required: true, message: 'Isi nama' }]}
          >
            <Input maxLength={120} />
          </Form.Item>
          <Form.Item name="type" label="Jenis" rules={[{ required: true }]}>
            <Select
              options={[
                { value: 'internal', label: 'Internal' },
                { value: 'eksternal', label: 'Eksternal' },
              ]}
            />
          </Form.Item>
          <Form.Item name="benefit_kind" label="Bentuk bantuan" rules={[{ required: true }]}>
            <Segmented block options={BENEFIT_OPTIONS} />
          </Form.Item>
          {benefitKind !== 'full' && (
            <>
              {benefitKind === 'percent' ? (
                <Form.Item
                  name="amount"
                  label="Persentase (%)"
                  rules={[
                    { required: true, message: 'Isi persentase' },
                    { type: 'number', min: 1, max: 100, message: 'Isi 1 sampai 100' },
                  ]}
                >
                  <InputNumber min={1} max={100} style={{ width: '100%' }} />
                </Form.Item>
              ) : (
                <Form.Item
                  name="amount"
                  label="Nominal (Rp)"
                  rules={[
                    { required: true, message: 'Isi nominal' },
                    { type: 'number', min: 1, message: 'Nominal harus lebih dari 0' },
                  ]}
                >
                  <InputNumber min={1} style={{ width: '100%' }} />
                </Form.Item>
              )}
              <Form.Item name="discount_target" label="Berlaku untuk" rules={[{ required: true }]}>
                <Select options={TARGET_OPTIONS} />
              </Form.Item>
            </>
          )}
          <Form.Item name="period_start" label="Mulai" rules={[{ required: true }]}>
            <DatePicker format="DD-MM-YYYY" style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="period_end" label="Selesai">
            <DatePicker format="DD-MM-YYYY" style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="note" label="Catatan">
            <Input.TextArea rows={2} maxLength={300} />
          </Form.Item>
        </Form>
      </AppModal>

      <ScholarshipDrawer
        scholarship={detailRow}
        onClose={() => setDetailRow(null)}
        canWrite={canWrite}
        canDelete={canDelete}
        archiving={deleteMutation.isPending}
        onEdit={openEdit}
        onArchive={archiveRow}
      />
    </div>
  )
}
