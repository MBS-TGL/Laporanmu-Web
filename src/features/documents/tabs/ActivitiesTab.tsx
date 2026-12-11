import { useMemo, useState } from 'react'
import {
  App,
  Button,
  Card,
  Empty,
  Grid,
  Input,
  Popconfirm,
  Select,
  Space,
  Table,
  Tag,
  Tooltip,
  Typography,
  type TableColumnsType,
} from 'antd'
import {
  CalendarOutlined,
  DeleteOutlined,
  EditOutlined,
  PlusOutlined,
  SearchOutlined,
  SyncOutlined,
} from '@ant-design/icons'
import { useTabActions } from '../../../shared/components/ActionsSlot'
import { usePermissions } from '../../../shared/hooks/useProfile'
import { useEmployeesBrief } from '../../employees/hooks'
import { useReportCardClasses } from '../../report-cards/hooks'
import { useActiveAcademicYear } from '../hooks'
import {
  useAllSubDims,
  useCocurricularActivities,
  useCreateActivity,
  useCocurricularDims,
  useDeleteActivity,
  useUpdateActivity,
} from '../hooks'
import { ActivityModal, type ActivitySubmitValues } from '../components/ActivityModal'
import type { ActivityInput, CocurricularActivity } from '../api'

type Semester = 'Odd' | 'Even'

function formatDate(value: string): string {
  return new Date(`${value}T00:00:00`).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

/** Jurnal kegiatan kokurikuler: peserta sub kelas + sub dimensi yang dinilai. */
export function ActivitiesTab({ active }: { active: boolean }) {
  const { message } = App.useApp()
  const { canWrite, canDelete } = usePermissions()
  const screens = Grid.useBreakpoint()

  const [semester, setSemester] = useState<Semester>('Odd')
  const [search, setSearch] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<CocurricularActivity | null>(null)

  const activeYear = useActiveAcademicYear()
  const ayId = activeYear.data?.id
  const activitiesQuery = useCocurricularActivities(ayId, semester)
  const classesQuery = useReportCardClasses()
  const dimsQuery = useCocurricularDims()
  const subDimsQuery = useAllSubDims()
  const employeesQuery = useEmployeesBrief()

  const createMutation = useCreateActivity()
  const updateMutation = useUpdateActivity()
  const deleteMutation = useDeleteActivity()

  const classes = useMemo(() => classesQuery.data ?? [], [classesQuery.data])
  const dims = useMemo(() => dimsQuery.data ?? [], [dimsQuery.data])
  const subDims = useMemo(() => subDimsQuery.data ?? [], [subDimsQuery.data])
  const classesById = useMemo(
    () => new Map(classes.map((item) => [item.id, item.name])),
    [classes],
  )
  const subDimsById = useMemo(
    () => new Map(subDims.map((item) => [item.id, item.name])),
    [subDims],
  )

  const activities = useMemo(() => {
    const term = search.trim().toLowerCase()
    const rows = activitiesQuery.data ?? []
    if (!term) return rows
    return rows.filter((row) =>
      `${row.title} ${row.description}`.toLowerCase().includes(term),
    )
  }, [activitiesQuery.data, search])

  const openCreate = () => {
    setEditing(null)
    setModalOpen(true)
  }

  const openEdit = (activity: CocurricularActivity) => {
    setEditing(activity)
    setModalOpen(true)
  }

  const handleSubmit = (values: ActivitySubmitValues) => {
    if (!ayId) return
    const input: ActivityInput = {
      ...values,
      academic_year_id: ayId,
      semester,
    }
    const onError = (err: Error) => message.error(err.message || 'Gagal menyimpan kegiatan')
    if (editing) {
      updateMutation.mutate(
        { id: editing.id, values: input },
        {
          onSuccess: () => {
            message.success('Kegiatan diperbarui')
            setModalOpen(false)
          },
          onError,
        },
      )
      return
    }
    createMutation.mutate(input, {
      onSuccess: () => {
        message.success('Kegiatan ditambahkan')
        setModalOpen(false)
      },
      onError,
    })
  }

  const handleDelete = (id: string) => {
    deleteMutation.mutate(id, {
      onSuccess: () => message.success('Kegiatan dihapus'),
      onError: (err: Error) => message.error(err.message || 'Gagal menghapus kegiatan'),
    })
  }

  const classNameList = (activity: CocurricularActivity) =>
    activity.cocurricular_activity_classes
      .map((row) => classesById.get(row.class_id))
      .filter(Boolean)
      .join(', ')

  const columns: TableColumnsType<CocurricularActivity> = [
    {
      title: 'Kegiatan',
      key: 'title',
      render: (_, row) => (
        <div>
          <div style={{ fontWeight: 600 }}>{row.title}</div>
          {row.description && (
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
              {row.description}
            </Typography.Text>
          )}
        </div>
      ),
    },
    {
      title: 'Tanggal',
      dataIndex: 'activity_date',
      key: 'activity_date',
      width: 140,
      render: (value: string) => formatDate(value),
    },
    {
      title: 'Kelas',
      key: 'classes',
      width: 90,
      render: (_, row) => {
        const names = classNameList(row)
        return (
          <Tooltip title={names || undefined}>
            <Tag>{row.cocurricular_activity_classes.length}</Tag>
          </Tooltip>
        )
      },
    },
    {
      title: 'Sub Dimensi',
      key: 'sub_dims',
      width: 120,
      render: (_, row) => {
        const names = row.cocurricular_activity_sub_dims
          .map((item) => subDimsById.get(item.sub_dim_id))
          .filter(Boolean)
          .join(', ')
        return (
          <Tooltip title={names || undefined}>
            <Tag>{row.cocurricular_activity_sub_dims.length}</Tag>
          </Tooltip>
        )
      },
    },
    {
      title: 'Pembina',
      key: 'supervisor',
      width: 180,
      render: (_, row) => row.supervisor?.name ?? '-',
    },
    {
      title: 'Status',
      key: 'is_active',
      width: 100,
      render: (_, row) => (
        <Tag color={row.is_active ? 'green' : 'default'}>
          {row.is_active ? 'Aktif' : 'Nonaktif'}
        </Tag>
      ),
    },
    {
      title: 'Aksi',
      key: 'actions',
      width: 110,
      render: (_, row) =>
        canWrite || canDelete ? (
          <Space size="small">
            {canWrite && (
              <Tooltip title="Ubah">
                <Button
                  type="text"
                  size="small"
                  icon={<EditOutlined />}
                  onClick={() => openEdit(row)}
                  aria-label={`Ubah ${row.title}`}
                />
              </Tooltip>
            )}
            {canDelete && (
              <Popconfirm
                title="Hapus kegiatan ini?"
                onConfirm={() => handleDelete(row.id)}
                okText="Hapus"
                cancelText="Batal"
                okButtonProps={{ danger: true }}
              >
                <Tooltip title="Hapus">
                  <Button
                    type="text"
                    danger
                    size="small"
                    icon={<DeleteOutlined />}
                    loading={deleteMutation.isPending && deleteMutation.variables === row.id}
                    aria-label={`Hapus ${row.title}`}
                  />
                </Tooltip>
              </Popconfirm>
            )}
          </Space>
        ) : (
          <span style={{ color: '#bbb' }}>-</span>
        ),
    },
  ]

  const tabActions = useTabActions(
    active,
    <Space wrap>
      <Tooltip title="Muat ulang">
        <Button
          icon={<SyncOutlined spin={activitiesQuery.isFetching} />}
          onClick={() => void activitiesQuery.refetch()}
        />
      </Tooltip>
      {canWrite && (
        <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
          Tambah Kegiatan
        </Button>
      )}
    </Space>,
  )

  if (!ayId) {
    return <Empty description="Belum ada tahun ajaran aktif. Aktifkan satu di menu Tahun Akademik." />
  }

  return (
    <div style={{ display: 'grid', gap: 14 }}>
      {tabActions}

      <Card styles={{ body: { padding: '12px 16px' } }}>
        <Space wrap size={10} align="center">
          <Select
            style={{ width: 170 }}
            value={semester}
            options={[
              { value: 'Odd', label: 'Semester Ganjil' },
              { value: 'Even', label: 'Semester Genap' },
            ]}
            onChange={(value) => setSemester(value as Semester)}
            aria-label="Pilih semester"
          />
          <Input
            allowClear
            prefix={<SearchOutlined />}
            placeholder="Cari nama kegiatan atau keterangan"
            style={{ minWidth: 260 }}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            aria-label="Cari kegiatan"
          />
          <Tag>{activities.length} kegiatan</Tag>
        </Space>
        <Typography.Text type="secondary" style={{ display: 'block', marginTop: 8, fontSize: 12 }}>
          Kegiatan menjadi jurnal pelaksanaan. Penilaian santri tetap diisi di tab Nilai Kokurikuler.
        </Typography.Text>
      </Card>

      {activitiesQuery.isError ? (
        <Card>
          <Typography.Text type="secondary">Gagal memuat kegiatan kokurikuler.</Typography.Text>
          <div style={{ marginTop: 8 }}>
            <Button size="small" onClick={() => void activitiesQuery.refetch()}>
              Coba lagi
            </Button>
          </div>
        </Card>
      ) : screens.md === false ? (
        <div style={{ display: 'grid', gap: 10 }}>
          {activities.length === 0 && !activitiesQuery.isPending && (
            <Card>
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description="Belum ada kegiatan pada semester ini"
              />
            </Card>
          )}
          {activities.map((activity) => (
            <Card key={activity.id} size="small">
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 600 }}>{activity.title}</div>
                  <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                    <CalendarOutlined /> {formatDate(activity.activity_date)}
                  </Typography.Text>
                </div>
                <Tag color={activity.is_active ? 'green' : 'default'}>
                  {activity.is_active ? 'Aktif' : 'Nonaktif'}
                </Tag>
              </div>
              {activity.description && (
                <Typography.Paragraph type="secondary" style={{ margin: '8px 0 0', fontSize: 12 }}>
                  {activity.description}
                </Typography.Paragraph>
              )}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
                <Tag>{activity.cocurricular_activity_classes.length} kelas</Tag>
                <Tag>{activity.cocurricular_activity_sub_dims.length} sub dimensi</Tag>
                {activity.supervisor?.name && <Tag>{activity.supervisor.name}</Tag>}
              </div>
              {(canWrite || canDelete) && (
                <Space style={{ marginTop: 10 }}>
                  {canWrite && (
                    <Button size="small" icon={<EditOutlined />} onClick={() => openEdit(activity)}>
                      Ubah
                    </Button>
                  )}
                  {canDelete && (
                    <Popconfirm
                      title="Hapus kegiatan ini?"
                      onConfirm={() => handleDelete(activity.id)}
                      okText="Hapus"
                      cancelText="Batal"
                      okButtonProps={{ danger: true }}
                    >
                      <Button size="small" danger icon={<DeleteOutlined />}>
                        Hapus
                      </Button>
                    </Popconfirm>
                  )}
                </Space>
              )}
            </Card>
          ))}
        </div>
      ) : (
        <Card styles={{ body: { padding: 0 } }}>
          <Table<CocurricularActivity>
            rowKey="id"
            columns={columns}
            dataSource={activities}
            loading={activitiesQuery.isPending}
            pagination={{ pageSize: 15, hideOnSinglePage: true }}
            locale={{
              emptyText: (
                <Empty
                  image={Empty.PRESENTED_IMAGE_SIMPLE}
                  description="Belum ada kegiatan pada semester ini"
                />
              ),
            }}
          />
        </Card>
      )}

      <ActivityModal
        open={modalOpen}
        activity={editing}
        saving={createMutation.isPending || updateMutation.isPending}
        canWrite={canWrite}
        classes={classes.map((item) => ({ id: item.id, name: item.name, grade: item.grade }))}
        dims={dims}
        subDims={subDims}
        supervisors={employeesQuery.data ?? []}
        onCancel={() => setModalOpen(false)}
        onSubmit={handleSubmit}
      />
    </div>
  )
}
