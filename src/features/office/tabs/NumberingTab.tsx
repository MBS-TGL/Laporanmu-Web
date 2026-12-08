import { useMemo, useState } from 'react'
import {
  App,
  Button,
  Card,
  Empty,
  Form,
  Grid,
  Input,
  Popconfirm,
  Select,
  Space,
  Table,
  Tag,
  Tooltip,
  Typography,
  theme,
  type TableColumnsType,
} from 'antd'
import {
  DeleteOutlined,
  EditOutlined,
  PlusOutlined,
  ReloadOutlined,
  SettingOutlined,
} from '@ant-design/icons'
import { AppModal } from '../../../shared/components/AppModal'
import { useTabActions } from '../../../shared/components/ActionsSlot'
import { usePermissions } from '../../../shared/hooks/useProfile'
import { letterErrorMessage } from '../api'
import {
  useCreateNumberingRule,
  useDeleteNumberingRule,
  useNumberingRules,
  useUpdateNumberingRule,
} from '../hooks'
import { LETTER_GROUP_META, LETTER_SPECS, specFor } from '../letters'
import { NUMBER_PLACEHOLDERS, formatLetterNumber, isValidFormat } from '../letterNumber'
import { NumberingListMobile } from '../components/NumberingListMobile'
import type { LetterGroup, LetterType, NumberingRule, NumberingRuleFormValues } from '../types'

interface RuleFormValues {
  name: string
  unit_code: string
  letter_type: LetterType
  code: string
  format: string
  reset_period: 'year' | 'month' | 'never'
}

const DEFAULT_FORM: RuleFormValues = {
  name: '',
  unit_code: '',
  letter_type: 'umum',
  code: 'SU',
  format: '{seq:3}/{code}/{unit}/{roman_month}/{year}',
  reset_period: 'year',
}

const TYPE_OPTIONS = LETTER_SPECS.map((spec) => ({
  value: spec.type,
  label: `${LETTER_GROUP_META[spec.group].label} · ${spec.label}`,
}))

/** Kelola aturan penomoran surat. Satu aturan untuk satu jenis surat. */
export function NumberingTab({ active }: { active: boolean }) {
  const { message } = App.useApp()
  const { token } = theme.useToken()
  const { canWrite, canDelete } = usePermissions()
  const screens = Grid.useBreakpoint()

  const rulesQuery = useNumberingRules()
  const createMutation = useCreateNumberingRule()
  const updateMutation = useUpdateNumberingRule()
  const deleteMutation = useDeleteNumberingRule()

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<NumberingRule | null>(null)
  const [form] = Form.useForm<RuleFormValues>()

  const rules = useMemo(() => rulesQuery.data ?? [], [rulesQuery.data])

  // Satu handler hapus untuk tabel dan kartu.
  const handleDelete = (rule: NumberingRule) => {
    deleteMutation
      .mutateAsync(rule.id)
      .then(() => message.success('Aturan dihapus'))
      .catch((err: unknown) => message.error(letterErrorMessage(err)))
  }

  const openCreate = () => {
    setEditing(null)
    // Semua jenis surat wajib punya tepat satu aturan (unique index
    // entity_id + letter_type). Jenis yang belum punya aturan lebih berguna
    // daripada selalu 'umum'.
    const configured = new Set(rules.map((rule) => rule.letter_type))
    const next = LETTER_SPECS.find((spec) => !configured.has(spec.type)) ?? LETTER_SPECS[0]
    form.setFieldsValue({
      ...DEFAULT_FORM,
      letter_type: next.type,
      code: next.prefix,
      name: `Penomoran ${next.label}`,
    })
    setFormOpen(true)
  }

  const openEdit = (rule: NumberingRule) => {
    setEditing(rule)
    form.setFieldsValue({
      name: rule.name,
      unit_code: rule.unit_code,
      letter_type: rule.letter_type,
      code: rule.code,
      format: rule.format,
      reset_period: rule.reset_period,
    })
    setFormOpen(true)
  }

  /** Saat jenis surat berganti, prefix dan kelompok ikut menyesuaikan. */
  const handleTypeChange = (type: LetterType) => {
    const spec = specFor(type)
    form.setFieldsValue({ code: spec.prefix, name: `Penomoran ${spec.label}` })
  }

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields()
      const payload: NumberingRuleFormValues = {
        ...values,
        group_key: specFor(values.letter_type).group as LetterGroup,
      }
      if (editing) {
        await updateMutation.mutateAsync({ id: editing.id, values: payload })
        message.success('Aturan penomoran diperbarui')
      } else {
        await createMutation.mutateAsync(payload)
        message.success('Aturan penomoran ditambahkan')
      }
      setFormOpen(false)
    } catch (err) {
      if (err instanceof Error) message.error(letterErrorMessage(err))
      // Bukan Error = kegagalan validasi field, sudah ditandai antd.
    }
  }

  const columns: TableColumnsType<NumberingRule> = [
    {
      title: 'Jenis Surat',
      key: 'type',
      width: 230,
      render: (_, row) => (
        <div>
          <span style={{ fontWeight: 600 }}>{specFor(row.letter_type).label}</span>
          <div style={{ fontSize: 11.5, color: token.colorTextTertiary }}>
            {LETTER_GROUP_META[row.group_key].label}
          </div>
        </div>
      ),
    },
    {
      title: 'Format',
      key: 'format',
      render: (_, row) => (
        <Typography.Text code style={{ fontSize: 12 }}>
          {row.format}
        </Typography.Text>
      ),
    },
    {
      title: 'Contoh',
      key: 'preview',
      width: 220,
      render: (_, row) => (
        <Typography.Text style={{ fontSize: 12.5, fontVariantNumeric: 'tabular-nums' }}>
          {formatLetterNumber(row.format, {
            seq: 1,
            code: row.code,
            unit: row.unit_code,
            month: new Date().getMonth() + 1,
            year: new Date().getFullYear(),
          })}
        </Typography.Text>
      ),
    },
    {
      title: 'Reset',
      key: 'reset',
      width: 100,
      responsive: ['lg'],
      render: (_, row) => RESET_LABEL[row.reset_period],
    },
    {
      title: 'Aksi',
      key: 'actions',
      width: 100,
      align: 'right',
      render: (_, row) =>
        canWrite || canDelete ? (
          <Space size={0}>
            {canWrite && (
              <Tooltip title="Ubah aturan">
                <Button
                  type="text"
                  size="small"
                  icon={<EditOutlined />}
                  aria-label={`Ubah aturan ${specFor(row.letter_type).label}`}
                  onClick={() => openEdit(row)}
                />
              </Tooltip>
            )}
            {canDelete && (
              <Popconfirm
                title="Hapus aturan ini?"
                description="Nomor yang sudah terpakai tetap tersimpan di riwayat surat, tetapi jenis surat ini tidak bisa diterbitkan sampai aturan baru dibuat."
                okText="Ya, Hapus"
                okButtonProps={{ danger: true }}
                cancelText="Batal"
                onConfirm={() => handleDelete(row)}
              >
                <Button
                  type="text"
                  size="small"
                  danger
                  icon={<DeleteOutlined />}
                  aria-label={`Hapus aturan ${specFor(row.letter_type).label}`}
                />
              </Popconfirm>
            )}
          </Space>
        ) : (
          <span style={{ color: token.colorTextQuaternary }}>—</span>
        ),
    },
  ]

  const tabActions = useTabActions(
    active,
    <Space wrap>
      <Tooltip title="Muat ulang">
        <Button icon={<ReloadOutlined spin={rulesQuery.isFetching} />} onClick={() => void rulesQuery.refetch()} />
      </Tooltip>
      {canWrite && (
        <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
          Tambah Aturan
        </Button>
      )}
    </Space>,
  )

  const formatValue = Form.useWatch('format', form) ?? DEFAULT_FORM.format
  const codeValue = Form.useWatch('code', form) ?? ''
  const unitValue = Form.useWatch('unit_code', form) ?? ''
  const resetValue = Form.useWatch('reset_period', form) ?? 'year'

  // Jenis yang belum punya aturan: surat jenis itu tidak bisa diterbitkan.
  const configured = useMemo(() => new Set(rules.map((rule) => rule.letter_type)), [rules])
  const missing = LETTER_SPECS.filter((spec) => !configured.has(spec.type))

  return (
    <div>
      {tabActions}

      <Card
        style={{ marginBottom: 16 }}
        size="small"
        styles={{ body: { display: 'flex', gap: 10, alignItems: 'flex-start' } }}
      >
        <SettingOutlined style={{ color: token.colorTextTertiary, marginTop: 3 }} aria-hidden="true" />
        <div>
          <Typography.Text type="secondary" style={{ fontSize: 12.5, lineHeight: 1.6 }}>
            Nomor surat diambil dari penghitung di basis data, bukan dihitung di browser. Dua orang
            yang menerbitkan surat pada saat bersamaan tetap mendapat nomor berbeda, dan nomor tidak
            terpakai saat form dibatalkan.
          </Typography.Text>
          {missing.length > 0 && (
            <Typography.Text style={{ display: 'block', fontSize: 12.5, marginTop: 4 }}>
              Belum punya aturan: {missing.map((spec) => spec.label).join(', ')}.
            </Typography.Text>
          )}
        </div>
      </Card>

      <Card>
        {screens.md === false ? (
          <NumberingListMobile
            rows={rules}
            loading={rulesQuery.isPending}
            canWrite={canWrite}
            canDelete={canDelete}
            onEdit={openEdit}
            onDelete={handleDelete}
          />
        ) : (
          <Table<NumberingRule>
            rowKey="id"
            size="middle"
            columns={columns}
            dataSource={rules}
            loading={rulesQuery.isPending}
            pagination={false}
            scroll={{ x: 'max-content' }}
            locale={{
              emptyText: (
                <Empty
                  image={Empty.PRESENTED_IMAGE_SIMPLE}
                  description="Belum ada aturan penomoran. Surat tidak bisa diterbitkan sebelum aturan dibuat."
                />
              ),
            }}
          />
        )}
      </Card>

      <AppModal
        open={formOpen}
        title={editing ? 'Ubah Aturan Penomoran' : 'Tambah Aturan Penomoran'}
        subtitle="Satu aturan berlaku untuk satu jenis surat"
        icon={<SettingOutlined />}
        onCancel={() => setFormOpen(false)}
        onOk={() => void handleSubmit()}
        confirmLoading={createMutation.isPending || updateMutation.isPending}
        size="sm"
        destroyOnHidden
      >
        <Form<RuleFormValues> form={form} layout="vertical" initialValues={DEFAULT_FORM}>
          <Form.Item
            name="letter_type"
            label="Jenis Surat"
            rules={[{ required: true, message: 'Pilih jenis surat' }]}
          >
            <Select options={TYPE_OPTIONS} onChange={handleTypeChange} />
          </Form.Item>

          <Form.Item
            name="name"
            label="Nama Aturan"
            rules={[{ required: true, message: 'Nama aturan wajib diisi' }]}
          >
            <Input maxLength={80} />
          </Form.Item>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 12px' }}>
            <Form.Item
              name="code"
              label="Kode Jenis Surat"
              rules={[{ required: true, message: 'Kode wajib diisi' }]}
              extra="Muncul di nomor sebagai {code}."
            >
              <Input placeholder="Contoh: SKET" maxLength={20} />
            </Form.Item>
            <Form.Item
              name="unit_code"
              label="Kode Unit"
              rules={[{ required: true, message: 'Kode unit wajib diisi' }]}
            >
              <Input placeholder="Contoh: MBS-TANGGUL" maxLength={40} />
            </Form.Item>
          </div>

          <Form.Item
            name="format"
            label="Format Nomor"
            rules={[
              { required: true, message: 'Format wajib diisi' },
              {
                validator: (_rule, value: string) =>
                  isValidFormat(value)
                    ? Promise.resolve()
                    : Promise.reject(new Error('Format wajib memuat {seq} atau {seq:3}')),
              },
            ]}
            extra={
              <span style={{ fontSize: 12 }}>
                Pratinjau:{' '}
                <b style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {formatLetterNumber(formatValue, {
                    seq: 1,
                    code: codeValue || 'KODE',
                    unit: unitValue || 'UNIT',
                    month: new Date().getMonth() + 1,
                    year: new Date().getFullYear(),
                  })}
                </b>
              </span>
            }
          >
            <Input placeholder="{seq:3}/{code}/{unit}/{roman_month}/{year}" />
          </Form.Item>

          <Typography.Text type="secondary" style={{ fontSize: 12, display: 'block', marginBottom: 8 }}>
            Penanda yang tersedia:
          </Typography.Text>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 14 }}>
            {NUMBER_PLACEHOLDERS.map((item) => (
              <Tag key={item.token} style={{ fontSize: 11, marginInlineEnd: 0 }}>
                <code>{item.token}</code> {item.label}
              </Tag>
            ))}
          </div>

          <Form.Item name="reset_period" label="Urutan Direset">
            <Select
              options={[
                { value: 'year', label: 'Setiap tahun' },
                { value: 'month', label: 'Setiap bulan' },
                { value: 'never', label: 'Tidak pernah' },
              ]}
            />
          </Form.Item>

          {resetValue === 'month' && (
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
              Nomor akan kembali ke 1 setiap awal bulan.
            </Typography.Text>
          )}
        </Form>
      </AppModal>
    </div>
  )
}

const RESET_LABEL: Record<NumberingRule['reset_period'], string> = {
  year: 'Tahunan',
  month: 'Bulanan',
  never: 'Tidak pernah',
}
