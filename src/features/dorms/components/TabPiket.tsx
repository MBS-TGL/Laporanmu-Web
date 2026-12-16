import { useMemo, useState } from 'react'
import { App, Button, Card, Empty, Form, Popconfirm, Select, Space, Table, Tag, Typography, theme, type TableColumnsType } from 'antd'
import { EditOutlined, PlusOutlined, UserDeleteOutlined } from '@ant-design/icons'
import { AppModal } from '../../../shared/components/AppModal'
import { usePermissions } from '../../../shared/hooks/useProfile'
import { formatDisplayName } from '../../../shared/utils/displayName'
import { useDormPiket, useDormResidents, useDorms, useSetDormPiketDay } from '../hooks'
import type { DormPiket } from '../types'

const WEEKDAY_LABEL = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu']

const WEEKDAY_OPTIONS = WEEKDAY_LABEL.map((label, value) => ({ value, label }))

interface PiketForm {
  dorm_id: string
  weekday: number
  student_ids: string[]
}

interface PiketGroup {
  key: string
  dorm_id: string
  dormName: string
  weekday: number
  rows: DormPiket[]
  names: string[]
}

/** Tab piket mingguan kamar — satu hari bisa banyak petugas (1-5+ orang). */
export function TabPiket() {
  const { message } = App.useApp()
  const { token } = theme.useToken()
  const { canWrite, canDelete } = usePermissions()
  const dormsQuery = useDorms()
  const query = useDormPiket()
  const saveMutation = useSetDormPiketDay()
  const [form] = Form.useForm<PiketForm>()
  const watchedDorm = Form.useWatch('dorm_id', form)
  const residentsQuery = useDormResidents(watchedDorm ?? null)

  const [dormFilter, setDormFilter] = useState<string | undefined>()
  const [dayFilter, setDayFilter] = useState<number | undefined>()
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<PiketGroup | null>(null)

  const groups = useMemo<PiketGroup[]>(() => {
    const map = new Map<string, PiketGroup>()
    for (const row of query.data ?? []) {
      if (dormFilter && row.dorm_id !== dormFilter) continue
      if (dayFilter !== undefined && row.weekday !== dayFilter) continue
      const key = `${row.dorm_id}:${row.weekday}`
      const group = map.get(key) ?? {
        key,
        dorm_id: row.dorm_id,
        dormName: row.dorm?.name ? formatDisplayName(row.dorm.name) : '-',
        weekday: row.weekday,
        rows: [],
        names: [],
      }
      group.rows.push(row)
      if (row.student?.name) group.names.push(formatDisplayName(row.student.name))
      map.set(key, group)
    }
    return [...map.values()].sort(
      (a, b) => a.dormName.localeCompare(b.dormName) || a.weekday - b.weekday,
    )
  }, [query.data, dormFilter, dayFilter])

  const openModal = (group: PiketGroup | null) => {
    setEditing(group)
    form.resetFields()
    if (group) {
      form.setFieldsValue({
        dorm_id: group.dorm_id,
        weekday: group.weekday,
        student_ids: group.rows.map((r) => r.student_id),
      })
    }
    setModalOpen(true)
  }

  const handleSave = (values: PiketForm) => {
    saveMutation.mutate(
      {
        dormId: values.dorm_id,
        weekday: values.weekday,
        studentIds: values.student_ids ?? [],
      },
      {
        onSuccess: () => {
          message.success('Jadwal piket disimpan')
          setModalOpen(false)
        },
        onError: (err: Error) => message.error(err.message || 'Gagal menyimpan jadwal piket'),
      },
    )
  }

  const clearDay = (group: PiketGroup) => {
    saveMutation.mutate(
      { dormId: group.dorm_id, weekday: group.weekday, studentIds: [] },
      {
        onSuccess: () => message.success('Piket hari ini dikosongkan'),
        onError: (err: Error) => message.error(err.message || 'Gagal mengosongkan piket'),
      },
    )
  }

  const columns: TableColumnsType<PiketGroup> = [
    {
      title: 'Hari',
      key: 'weekday',
      width: 110,
      render: (_, row) => WEEKDAY_LABEL[row.weekday] ?? row.weekday,
    },
    {
      title: 'Kamar',
      key: 'dorm',
      width: 180,
      render: (_, row) => <span style={{ fontWeight: 500 }}>{row.dormName}</span>,
    },
    {
      title: 'Petugas Piket',
      key: 'students',
      render: (_, row) => (
        <Space size={4} wrap>
          {row.names.length === 0 ? (
            <Typography.Text type="secondary">-</Typography.Text>
          ) : (
            row.names.map((name, index) => <Tag key={`${row.key}-${index}`}>{name}</Tag>)
          )}
        </Space>
      ),
    },
    {
      title: 'Jumlah',
      key: 'count',
      width: 90,
      align: 'center',
      responsive: ['md'],
      render: (_, row) => row.names.length,
    },
    ...(canWrite || canDelete
      ? [
          {
            title: 'Aksi',
            key: 'actions',
            width: 110,
            render: (_: unknown, row: PiketGroup) => (
              <Space size="small">
                {canWrite && (
                  <Button
                    type="text"
                    size="small"
                    icon={<EditOutlined />}
                    aria-label={`Atur piket ${row.dormName} ${WEEKDAY_LABEL[row.weekday]}`}
                    onClick={() => openModal(row)}
                  />
                )}
                {canDelete && (
                  <Popconfirm
                    title="Kosongkan piket hari ini?"
                    description={`${row.names.length} petugas akan dilepas dari piket ${WEEKDAY_LABEL[row.weekday]} ${row.dormName}.`}
                    onConfirm={() => clearDay(row)}
                    okText="Kosongkan"
                    cancelText="Batal"
                  >
                    <Button
                      type="text"
                      danger
                      size="small"
                      icon={<UserDeleteOutlined />}
                      aria-label={`Kosongkan piket ${row.dormName} ${WEEKDAY_LABEL[row.weekday]}`}
                    />
                  </Popconfirm>
                )}
              </Space>
            ),
          } satisfies TableColumnsType<PiketGroup>[number],
        ]
      : []),
  ]

  return (
    <div>
      <Card>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            flexWrap: 'wrap',
            marginBottom: 14,
            paddingBottom: 14,
            borderBottom: `1px dashed ${token.colorBorderSecondary}`,
          }}
        >
          <Select
            placeholder="Filter kamar"
            allowClear
            showSearch
            optionFilterProp="label"
            style={{ flex: '1 1 0', minWidth: 150 }}
            value={dormFilter}
            onChange={setDormFilter}
            loading={dormsQuery.isLoading}
            options={(dormsQuery.data ?? []).map((d) => ({ value: d.id, label: formatDisplayName(d.name) }))}
          />
          <Select
            placeholder="Filter hari"
            allowClear
            style={{ flex: '1 1 0', minWidth: 120 }}
            value={dayFilter}
            onChange={setDayFilter}
            options={WEEKDAY_OPTIONS}
          />
          <Typography.Text type="secondary" style={{ fontSize: 12.5 }}>
            {groups.length} jadwal
          </Typography.Text>
          {canWrite && (
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => openModal(null)}
              style={{ marginInlineStart: 'auto' }}
            >
              Tambah Piket
            </Button>
          )}
        </div>

        <Table<PiketGroup>
          rowKey="key"
          columns={columns}
          dataSource={groups}
          loading={query.isPending}
          locale={{
            emptyText: (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description={
                  dormFilter || dayFilter !== undefined
                    ? 'Belum ada piket yang cocok dengan filter'
                    : 'Belum ada jadwal piket'
                }
              />
            ),
          }}
          pagination={{ pageSize: 10, showSizeChanger: false, hideOnSinglePage: true }}
          scroll={{ x: true }}
        />
      </Card>

      <AppModal
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        onOk={() => form.submit()}
        size="md"
        icon={<PlusOutlined />}
        title={editing ? 'Atur Piket' : 'Tambah Piket'}
        subtitle="Satu hari boleh lebih dari satu petugas (1-5 orang atau lebih)"
        okText="Simpan"
        confirmLoading={saveMutation.isPending}
        destroyOnHidden
      >
        <Form<PiketForm> form={form} layout="vertical" onFinish={handleSave}>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
              gap: 12,
            }}
          >
            <Form.Item
              name="dorm_id"
              label="Kamar"
              rules={[{ required: true, message: 'Kamar wajib dipilih' }]}
              style={{ marginBottom: 16 }}
            >
              <Select
                placeholder="Pilih kamar"
                showSearch
                optionFilterProp="label"
                loading={dormsQuery.isLoading}
                options={(dormsQuery.data ?? []).map((d) => ({ value: d.id, label: formatDisplayName(d.name) }))}
              />
            </Form.Item>
            <Form.Item
              name="weekday"
              label="Hari"
              rules={[{ required: true, message: 'Hari wajib dipilih' }]}
              style={{ marginBottom: 16 }}
            >
              <Select placeholder="Pilih hari" options={WEEKDAY_OPTIONS} />
            </Form.Item>
          </div>
          <Form.Item
            name="student_ids"
            label="Petugas Piket"
            rules={[
              {
                validator: (_, value: string[] | undefined) =>
                  value && value.length > 0
                    ? Promise.resolve()
                    : Promise.reject(new Error('Pilih minimal satu petugas')),
              },
            ]}
            extra={
              watchedDorm && (residentsQuery.data ?? []).length === 0
                ? 'Kamar ini belum punya penghuni.'
                : 'Pilih satu atau beberapa penghuni kamar. Gunakan tombol kosongkan di tabel untuk melepas semua petugas.'
            }
          >
            <Select
              mode="multiple"
              allowClear
              showSearch
              optionFilterProp="label"
              placeholder="Pilih penghuni (boleh lebih dari satu)"
              loading={residentsQuery.isPending}
              disabled={!watchedDorm}
              maxTagCount="responsive"
              options={(residentsQuery.data ?? []).map((s) => ({ value: s.id, label: formatDisplayName(s.name) }))}
            />
          </Form.Item>
        </Form>
      </AppModal>
    </div>
  )
}
