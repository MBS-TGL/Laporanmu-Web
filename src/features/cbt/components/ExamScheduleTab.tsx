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
  Popconfirm,
  Select,
  Space,
  Table,
  Tag,
  TimePicker,
  Tooltip,
  theme,
  type TableColumnsType,
} from 'antd'
import { DeleteOutlined, DownloadOutlined, EditOutlined, PlusOutlined, PrinterOutlined } from '@ant-design/icons'
import dayjs, { type Dayjs } from 'dayjs'
import { downloadCsvRows } from '../../../shared/import/readFile'
import { printTable } from '../../../shared/utils/printTable'
import { AppModal } from '../../../shared/components/AppModal'
import { CardList } from '../../../shared/components/CardList'
import { usePermissions } from '../../../shared/hooks/useProfile'
import { useClassesBrief } from '../../students/hooks'
import { useSubjectsBrief } from '../../subjects/hooks'
import { useEmployeesBrief } from '../../employees/hooks'
import { useCbtExams } from '../hooks'
import {
  EXAM_TYPE_LABEL,
  useCreateExamSchedule,
  useDeleteExamSchedule,
  useExamSchedules,
  useUpdateExamSchedule,
  type ExamSchedule,
  type ExamType,
} from '../examSchedule'

const TYPE_COLOR: Record<ExamType, string> = {
  pts: 'blue',
  pas: 'purple',
  sumatif: 'green',
  lainnya: 'default',
}

interface FormState {
  title: string
  exam_type: ExamType
  class_id?: string
  subject_id?: string
  exam_date: Dayjs
  start_time: Dayjs
  end_time: Dayjs
  room?: string
  supervisor_id?: string
  exam_id?: string
  note?: string
}

/** Jadwal ujian terpusat: kelas, mapel, ruang, dan pengawas. */
export function ExamScheduleTab() {
  const { message } = App.useApp()
  const { token } = theme.useToken()
  const { canWrite, canDelete } = usePermissions()
  const screens = Grid.useBreakpoint()
  const isMobile = !screens.md

  const query = useExamSchedules()
  const classesQuery = useClassesBrief()
  const subjectsQuery = useSubjectsBrief()
  const employeesQuery = useEmployeesBrief()
  const examsQuery = useCbtExams()
  const createMutation = useCreateExamSchedule()
  const updateMutation = useUpdateExamSchedule()
  const deleteMutation = useDeleteExamSchedule()

  const [search, setSearch] = useState('')
  const [typeFilter, setTypeFilter] = useState<ExamType | undefined>()
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<ExamSchedule | null>(null)
  const [form] = Form.useForm<FormState>()

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase()
    return (query.data ?? []).filter((row) => {
      if (typeFilter && row.exam_type !== typeFilter) return false
      return !q
        ? true
        : `${row.title} ${row.classes?.name ?? ''} ${row.subjects?.name ?? ''} ${row.room ?? ''}`
            .toLowerCase()
            .includes(q)
    })
  }, [query.data, search, typeFilter])

  const exportRows = () => {
    downloadCsvRows(
      `jadwal-ujian-${dayjs().format('YYYYMMDD')}.csv`,
      ['Tanggal', 'Mulai', 'Selesai', 'Jenis', 'Kegiatan', 'Kelas', 'Mapel', 'Ruang', 'Pengawas'],
      rows.map((row) => [
        dayjs(row.exam_date).format('YYYY-MM-DD'),
        row.start_time.slice(0, 5),
        row.end_time.slice(0, 5),
        EXAM_TYPE_LABEL[row.exam_type],
        row.title,
        row.classes?.name ?? '',
        row.subjects?.name ?? '',
        row.room ?? '',
        row.supervisor?.name ?? '',
      ]),
    )
  }

  const printRows = () => {
    try {
      printTable(
        'Jadwal Ujian',
        `${rows.length} sesi`,
        [
          { label: 'Tanggal' },
          { label: 'Jam' },
          { label: 'Jenis' },
          { label: 'Kegiatan' },
          { label: 'Kelas' },
          { label: 'Mapel' },
          { label: 'Ruang' },
          { label: 'Pengawas' },
        ],
        rows.map((row) => [
          dayjs(row.exam_date).format('DD/MM/YYYY'),
          `${row.start_time.slice(0, 5)}-${row.end_time.slice(0, 5)}`,
          EXAM_TYPE_LABEL[row.exam_type],
          row.title,
          row.classes?.name ?? '',
          row.subjects?.name ?? '',
          row.room ?? '',
          row.supervisor?.name ?? '',
        ]),
      )
    } catch (err) {
      message.error(err instanceof Error ? err.message : 'Gagal mencetak')
    }
  }

  const classOptions = useMemo(
    () => (classesQuery.data ?? []).map((c) => ({ value: c.id, label: c.name })),
    [classesQuery.data],
  )
  const subjectOptions = useMemo(
    () => (subjectsQuery.data ?? []).map((s) => ({ value: s.id, label: s.name })),
    [subjectsQuery.data],
  )
  const employeeOptions = useMemo(
    () => (employeesQuery.data ?? []).map((e) => ({ value: e.id, label: e.name })),
    [employeesQuery.data],
  )

  const openCreate = () => {
    setEditing(null)
    form.resetFields()
    form.setFieldsValue({
      exam_type: 'pts',
      exam_date: dayjs(),
      start_time: dayjs().hour(7).minute(30).second(0),
      end_time: dayjs().hour(9).minute(0).second(0),
    })
    setOpen(true)
  }

  const openEdit = (row: ExamSchedule) => {
    setEditing(row)
    form.setFieldsValue({
      title: row.title,
      exam_type: row.exam_type,
      class_id: row.class_id ?? undefined,
      subject_id: row.subject_id ?? undefined,
      exam_date: dayjs(row.exam_date),
      start_time: dayjs(`2000-01-01T${row.start_time}`),
      end_time: dayjs(`2000-01-01T${row.end_time}`),
      room: row.room ?? undefined,
      supervisor_id: row.supervisor_id ?? undefined,
      exam_id: row.exam_id ?? undefined,
      note: row.note ?? undefined,
    })
    setOpen(true)
  }

  const submit = async () => {
    const values = await form.validateFields()
    const payload = {
      title: values.title,
      exam_type: values.exam_type,
      class_id: values.class_id,
      subject_id: values.subject_id,
      exam_date: values.exam_date.format('YYYY-MM-DD'),
      start_time: values.start_time.format('HH:mm:ss'),
      end_time: values.end_time.format('HH:mm:ss'),
      room: values.room,
      supervisor_id: values.supervisor_id,
      exam_id: values.exam_id,
      note: values.note,
    }

    if (values.end_time.isBefore(values.start_time)) {
      message.error('Jam selesai harus setelah jam mulai')
      return
    }

    const options = {
      onSuccess: () => {
        message.success(editing ? 'Jadwal diperbarui' : 'Jadwal dibuat')
        setOpen(false)
        setEditing(null)
        form.resetFields()
      },
      onError: (err: Error) => message.error(err.message || 'Gagal menyimpan jadwal'),
    }

    if (editing) updateMutation.mutate({ id: editing.id, values: payload }, options)
    else createMutation.mutate(payload, options)
  }

  const columns: TableColumnsType<ExamSchedule> = [
    {
      title: 'Tanggal',
      dataIndex: 'exam_date',
      key: 'exam_date',
      width: 120,
      render: (v: string) => dayjs(v).format('DD/MM/YYYY'),
    },
    {
      title: 'Jam',
      key: 'time',
      width: 110,
      render: (_, row) => `${row.start_time.slice(0, 5)}–${row.end_time.slice(0, 5)}`,
    },
    {
      title: 'Jenis',
      dataIndex: 'exam_type',
      key: 'exam_type',
      width: 100,
      render: (v: ExamType) => <Tag color={TYPE_COLOR[v]}>{EXAM_TYPE_LABEL[v]}</Tag>,
    },
    { title: 'Kegiatan', dataIndex: 'title', key: 'title' },
    { title: 'Kelas', key: 'class', width: 130, render: (_, row) => row.classes?.name ?? '—' },
    { title: 'Mapel', key: 'subject', width: 140, render: (_, row) => row.subjects?.name ?? '—' },
    { title: 'Ujian CBT', key: 'exam', width: 160, render: (_, row) => row.exam?.title ?? '—' },
    { title: 'Ruang', dataIndex: 'room', key: 'room', width: 100, render: (v: string | null) => v || '—' },
    {
      title: 'Pengawas',
      key: 'supervisor',
      width: 150,
      responsive: ['lg'],
      render: (_, row) => row.supervisor?.name ?? '—',
    },
    {
      title: 'Aksi',
      key: 'actions',
      width: 90,
      render: (_, row) => (
        <Space size={0}>
          {canWrite && (
            <Tooltip title="Ubah">
              <Button type="text" icon={<EditOutlined />} onClick={() => openEdit(row)} />
            </Tooltip>
          )}
          {canDelete && (
            <Popconfirm
              title="Hapus jadwal ini?"
              onConfirm={() =>
                deleteMutation.mutate(row.id, {
                  onSuccess: () => message.success('Dihapus'),
                  onError: (err: Error) => message.error(err.message || 'Gagal menghapus jadwal'),
                })
              }
              okText="Hapus"
              cancelText="Batal"
            >
              <Tooltip title="Hapus">
                <Button type="text" danger icon={<DeleteOutlined />} />
              </Tooltip>
            </Popconfirm>
          )}
        </Space>
      ),
    },
  ]

  return (
    <Card styles={{ body: { padding: 16 } }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
        <Input
          allowClear
          placeholder="Cari kegiatan, kelas, mapel, atau ruang…"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          style={{ flex: '1 1 220px', minWidth: 180 }}
        />
        <Select
          allowClear
          placeholder="Semua jenis"
          style={{ minWidth: 140 }}
          value={typeFilter}
          onChange={(value) => setTypeFilter(value ?? undefined)}
          options={(Object.keys(EXAM_TYPE_LABEL) as ExamType[]).map((key) => ({
            value: key,
            label: EXAM_TYPE_LABEL[key],
          }))}
        />
        <Button icon={<DownloadOutlined />} onClick={exportRows} disabled={rows.length === 0}>
          Ekspor
        </Button>
        <Button icon={<PrinterOutlined />} onClick={printRows} disabled={rows.length === 0}>
          Cetak
        </Button>
        {canWrite && (
          <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
            Jadwal Baru
          </Button>
        )}
      </div>

      {isMobile ? (
        <CardList
          flush
          items={rows}
          loading={query.isPending}
          getKey={(row) => row.id}
          pagination={{ pageSize: 8 }}
          emptyText={<Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Belum ada jadwal ujian" />}
          renderRow={(row) => (
            <div style={{ display: 'grid', gap: 4, padding: '10px 0' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                <span style={{ fontWeight: 600 }}>{row.title}</span>
                <Tag color={TYPE_COLOR[row.exam_type]} style={{ marginInlineEnd: 0 }}>
                  {EXAM_TYPE_LABEL[row.exam_type]}
                </Tag>
              </div>
              <div style={{ fontSize: 12.5, color: token.colorTextSecondary }}>
                {dayjs(row.exam_date).format('DD/MM/YYYY')} · {row.start_time.slice(0, 5)}–
                {row.end_time.slice(0, 5)}
                {row.classes?.name ? ` · ${row.classes.name}` : ''}
                {row.room ? ` · ${row.room}` : ''}
              </div>
              <Space size={4}>
                {canWrite && (
                  <Button size="small" icon={<EditOutlined />} onClick={() => openEdit(row)}>
                    Ubah
                  </Button>
                )}
                {canDelete && (
                  <Popconfirm
                    title="Hapus jadwal ini?"
                    onConfirm={() =>
                      deleteMutation.mutate(row.id, {
                        onSuccess: () => message.success('Dihapus'),
                        onError: (err: Error) => message.error(err.message || 'Gagal menghapus jadwal'),
                      })
                    }
                    okText="Hapus"
                    cancelText="Batal"
                  >
                    <Button size="small" danger icon={<DeleteOutlined />} />
                  </Popconfirm>
                )}
              </Space>
            </div>
          )}
        />
      ) : (
        <Table<ExamSchedule>
          rowKey="id"
          size="small"
          columns={columns}
          dataSource={rows}
          loading={query.isPending}
          scroll={{ x: true }}
          pagination={{ pageSize: 20, showSizeChanger: false }}
          locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Belum ada jadwal ujian" /> }}
        />
      )}

      <AppModal
        title={editing ? 'Ubah Jadwal Ujian' : 'Jadwal Ujian Baru'}
        subtitle="Untuk ujian tulis maupun CBT. Ruang dan pengawas opsional."
        icon={<PlusOutlined />}
        open={open}
        onCancel={() => {
          setOpen(false)
          setEditing(null)
        }}
        onOk={() => void submit()}
        okText="Simpan"
        cancelText="Batal"
        confirmLoading={createMutation.isPending || updateMutation.isPending}
        destroyOnHidden
      >
        <Form form={form} layout="vertical">
          <Form.Item name="title" label="Kegiatan" rules={[{ required: true, message: 'Isi kegiatan' }]}>
            <Input maxLength={160} placeholder="Contoh: PTS Matematika Kelas 8A" />
          </Form.Item>
          <Form.Item name="exam_type" label="Jenis" rules={[{ required: true }]}>
            <Select
              options={(Object.keys(EXAM_TYPE_LABEL) as ExamType[]).map((value) => ({
                value,
                label: EXAM_TYPE_LABEL[value],
              }))}
            />
          </Form.Item>
          <Form.Item name="class_id" label="Kelas">
            <Select allowClear showSearch optionFilterProp="label" options={classOptions} loading={classesQuery.isPending} />
          </Form.Item>
          <Form.Item name="subject_id" label="Mata pelajaran">
            <Select allowClear showSearch optionFilterProp="label" options={subjectOptions} loading={subjectsQuery.isPending} />
          </Form.Item>
          <Form.Item name="exam_id" label="Sesi CBT (opsional)">
            <Select
              allowClear
              showSearch
              optionFilterProp="label"
              placeholder="Tidak ditautkan"
              options={(examsQuery.data ?? []).map((exam) => ({ value: exam.id, label: exam.title }))}
              loading={examsQuery.isPending}
            />
          </Form.Item>
          <Form.Item name="exam_date" label="Tanggal" rules={[{ required: true }]}>
            <DatePicker format="DD-MM-YYYY" style={{ width: '100%' }} />
          </Form.Item>
          <Space size={12} style={{ display: 'flex' }}>
            <Form.Item name="start_time" label="Mulai" rules={[{ required: true }]} style={{ flex: 1 }}>
              <TimePicker format="HH:mm" minuteStep={5} style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item name="end_time" label="Selesai" rules={[{ required: true }]} style={{ flex: 1 }}>
              <TimePicker format="HH:mm" minuteStep={5} style={{ width: '100%' }} />
            </Form.Item>
          </Space>
          <Form.Item name="room" label="Ruang">
            <Input maxLength={60} placeholder="Contoh: Lab Komputer 1" />
          </Form.Item>
          <Form.Item name="supervisor_id" label="Pengawas">
            <Select
              allowClear
              showSearch
              optionFilterProp="label"
              options={employeeOptions}
              loading={employeesQuery.isPending}
            />
          </Form.Item>
          <Form.Item name="note" label="Catatan">
            <Input.TextArea rows={2} maxLength={300} />
          </Form.Item>
        </Form>
      </AppModal>
    </Card>
  )
}
