import { useState, useMemo } from 'react'
import { App, Button, Card, Empty, Grid, Input, Popconfirm, Space, Table, Tag, theme, type TableColumnsType } from 'antd'
import { DeleteOutlined, EditOutlined, PlusOutlined, SearchOutlined } from '@ant-design/icons'
import { usePermissions } from '../../../shared/hooks/useProfile'
import { useTabActions } from '../../../shared/components/ActionsSlot'
import { useUrlFilter } from '../../../shared/hooks/useUrlFilter'
import { filterByName } from './filterByName'
import { useCreateShift, useDeleteShift, useShifts, useUpdateShift } from './hooks'
import type { AttendanceShift, AttendanceShiftFormValues } from './types'
import { ShiftModal } from './ShiftModal'
import { ShiftsListMobile } from './ShiftsListMobile'

const fmt = (v: string | null) => (v ? v.slice(0, 5) : '—')

/** Daftar shift presensi; nilai waktu dipakai `scan_attendance_qr` untuk telat/pulang awal. */
export function ShiftTab({ active }: { active: boolean }) {
  const { message } = App.useApp()
  const { token } = theme.useToken()
  const { canWrite } = usePermissions()
  const screens = Grid.useBreakpoint()

  const shiftsQuery = useShifts()
  const createMutation = useCreateShift()
  const updateMutation = useUpdateShift()
  const deleteMutation = useDeleteShift()

  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<AttendanceShift | null>(null)
  const [search, setSearch] = useUrlFilter('shiftSearch')

  const rows = useMemo(() => filterByName(shiftsQuery.data ?? [], search), [shiftsQuery.data, search])

  // Satu handler hapus untuk tabel dan kartu.
  const handleDelete = (id: string) => {
    deleteMutation.mutate(id, {
      onSuccess: () => message.success('Shift dihapus'),
      onError: (err: Error) => message.error(err.message || 'Gagal menghapus'),
    })
  }

  const submit = (values: AttendanceShiftFormValues) => {
    const onError = (err: Error) => message.error(err.message || 'Gagal menyimpan shift')
    if (editing) {
      updateMutation.mutate(
        { id: editing.id, values },
        { onSuccess: () => { message.success('Shift diperbarui'); setOpen(false) }, onError },
      )
    } else {
      createMutation.mutate(values, {
        onSuccess: () => { message.success('Shift ditambahkan'); setOpen(false) },
        onError,
      })
    }
  }

  const columns: TableColumnsType<AttendanceShift> = [
    { title: 'Nama Jadwal', dataIndex: 'name', key: 'name', render: (v: string) => <span style={{ fontWeight: 600 }}>{v}</span> },
    {
      title: 'Senin - Kamis',
      key: 'mon_thu',
      render: (_, r) => `${fmt(r.mon_thu_late)} / ${fmt(r.mon_thu_early)}`,
    },
    { title: 'Jumat', key: 'fri', render: (_, r) => `${fmt(r.fri_late)} / ${fmt(r.fri_early)}` },
    { title: 'Sabtu - Minggu', key: 'sat_sun', render: (_, r) => `${fmt(r.sat_sun_late)} / ${fmt(r.sat_sun_early)}` },
    {
      title: 'Status',
      dataIndex: 'is_active',
      key: 'active',
      width: 100,
      align: 'center',
      render: (v: boolean) => (v ? <Tag color="success">Aktif</Tag> : <Tag>Nonaktif</Tag>),
    },
    {
      title: 'Aksi',
      key: 'actions',
      width: 100,
      align: 'right',
      render: (_, r) => (
        <Space size={2}>
          {canWrite && (
            <Button type="text" size="small" icon={<EditOutlined />} onClick={() => { setEditing(r); setOpen(true) }} />
          )}
          {canWrite && (
            <Popconfirm
              title="Hapus shift ini?"
              okText="Hapus"
              cancelText="Batal"
              onConfirm={() => handleDelete(r.id)}
            >
              <Button type="text" size="small" danger icon={<DeleteOutlined />} />
            </Popconfirm>
          )}
        </Space>
      ),
    },
  ]

  // `active` wajib: panel sub-tab lain tetap ter-mount, jadi tanpa gerbang ini
  // tombol "Tambah Jadwal" ikut tampil di sub-tab lain.
  const tabActions = useTabActions(
    active,
    canWrite ? (
      <Button type="primary" icon={<PlusOutlined />} onClick={() => { setEditing(null); setOpen(true) }}>
        Tambah Jadwal
      </Button>
    ) : null,
  )

  return (
    <div style={{ display: 'grid', gap: 14 }}>
      {tabActions}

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
          <span style={{ fontSize: 12.5, color: token.colorTextSecondary, flex: '1 1 260px' }}>
            Format kolom: batas telat / jam pulang awal. Dipakai menghitung status event QR.
          </span>
          <Input
            allowClear
            prefix={<SearchOutlined style={{ color: token.colorTextTertiary }} />}
            placeholder="Cari nama jadwal…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ flex: '0 1 240px', minWidth: 180 }}
          />
        </div>

        {shiftsQuery.isError ? (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 10,
              padding: '32px 0',
              borderRadius: 10,
              background: token.colorErrorBg,
            }}
          >
            <span style={{ color: token.colorErrorText, fontSize: 13 }}>
              Gagal memuat shift presensi. Periksa koneksi lalu coba lagi.
            </span>
            <Button onClick={() => void shiftsQuery.refetch()}>Coba lagi</Button>
          </div>
        ) : screens.md === false ? (
          <ShiftsListMobile
            rows={rows}
            loading={shiftsQuery.isPending}
            canWrite={canWrite}
            isEmptySource={(shiftsQuery.data ?? []).length === 0}
            onEdit={(shift) => {
              setEditing(shift)
              setOpen(true)
            }}
            onDelete={handleDelete}
          />
        ) : (
          <Table<AttendanceShift>
            rowKey="id"
            size="middle"
            columns={columns}
            dataSource={rows}
            loading={shiftsQuery.isPending}
            pagination={false}
            scroll={{ x: 'max-content' }}
            locale={{
              emptyText: (
                <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Belum ada jadwal presensi">
                  {canWrite && (
                    <Button
                      type="primary"
                      icon={<PlusOutlined />}
                      onClick={() => { setEditing(null); setOpen(true) }}
                    >
                      Tambah Jadwal Pertama
                    </Button>
                  )}
                </Empty>
              ),
            }}
          />
        )}
      </Card>

      {open && (
        <ShiftModal
          open
          shift={editing}
          saving={createMutation.isPending || updateMutation.isPending}
          onClose={() => setOpen(false)}
          onSubmit={submit}
        />
      )}
    </div>
  )
}
