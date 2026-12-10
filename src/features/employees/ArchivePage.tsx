import { useState } from 'react'
import { App, Button, Card, Grid, Input, Popconfirm, Space, Table } from 'antd'
import { DeleteOutlined, ReloadOutlined, SearchOutlined } from '@ant-design/icons'
import dayjs from 'dayjs'
import { hardDeleteErrorMessage } from '../../shared/api/crud'
import { ActionBar } from '../../shared/components/ActionBar'
import { ArchiveCardList } from '../../shared/components/ArchiveCardList'
import { archiveBulkActions, archivedSince } from '../../shared/components/archiveCards'
import { StatusTag } from '../../shared/components/StatusTag'
import { usePermissions } from '../../shared/hooks/useProfile'
import { useTablePagination } from '../../shared/hooks/useTablePagination'
import {
  useArchivedEmployees,
  useBulkRestoreEmployees,
  useHardDeleteEmployee,
  useHardDeleteEmployeesBulk,
  useRestoreEmployee,
} from './hooks'
import type { Employee } from './types'

/** Daftar guru yang sudah di-soft delete + aksi pulihkan & hapus permanen */
export function ArchivePage() {
  const { message, modal } = App.useApp()
  const screens = Grid.useBreakpoint()
  const isMobile = !screens.md
  const { canWrite, canDelete } = usePermissions()
  const [search, setSearch] = useState('')
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const archivedQuery = useArchivedEmployees(search)
  const pg = useTablePagination(archivedQuery.data?.length ?? 0, {
    defaultPageSize: 10,
    showSizeChanger: false,
    hideOnSinglePage: true,
  })
  const restoreMutation = useRestoreEmployee()
  const bulkRestoreMutation = useBulkRestoreEmployees()
  const hardDeleteMutation = useHardDeleteEmployee()
  const bulkHardDeleteMutation = useHardDeleteEmployeesBulk()

  const handleRestore = (teacher: Employee) => {
    restoreMutation.mutate(teacher.id, {
      onSuccess: () => message.success(`${teacher.name} dipulihkan`),
      onError: (err: Error) => message.error(err.message || 'Gagal memulihkan pegawai'),
    })
  }

  const handleHardDelete = (teacher: Employee) => {
    hardDeleteMutation.mutate(teacher.id, {
      onSuccess: () => message.success(`${teacher.name} dihapus permanen`),
      onError: (err: unknown) => message.error(hardDeleteErrorMessage(err)),
    })
  }

  const bulkRestore = () =>
    bulkRestoreMutation.mutate(selectedIds, {
      onSuccess: () => {
        message.success(`${selectedIds.length} pegawai dipulihkan`)
        setSelectedIds([])
      },
      onError: (err: Error) => message.error(err.message || 'Gagal memulihkan pegawai'),
    })

  const bulkHardDelete = () =>
    bulkHardDeleteMutation.mutate(selectedIds, {
      onSuccess: () => {
        message.success(`${selectedIds.length} pegawai dihapus permanen`)
        setSelectedIds([])
      },
      onError: (err: unknown) => message.error(hardDeleteErrorMessage(err)),
    })

  // Kartu tidak bisa memakai Popconfirm, jadi hapus permanen lewat modal.
  const confirmHardDelete = (teacher: Employee) =>
    modal.confirm({
      title: 'Hapus permanen pegawai ini?',
      content: `${teacher.name} akan dihapus permanen dari database dan tidak bisa dipulihkan lagi.`,
      okText: 'Ya, Hapus Permanen',
      okButtonProps: { danger: true },
      cancelText: 'Batal',
      onOk: () => handleHardDelete(teacher),
    })

  const cards = (archivedQuery.data ?? []).map((t) => ({
    id: t.id,
    title: t.name,
    subtitle: t.nbm ? `NBM ${t.nbm}` : undefined,
    meta: archivedSince(t.deleted_at),
    fields: t.subject ? [{ label: 'Mapel', value: t.subject }] : undefined,
  }))

  return (
    <div>
      <Card>
        <Input
          placeholder="Cari nama / NBM / mapel"
          prefix={<SearchOutlined />}
          allowClear
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{ marginBottom: 16, maxWidth: 360 }}
        />

        {isMobile ? (
          <ArchiveCardList
            items={cards}
            loading={archivedQuery.isPending}
            emptyText="Tidak ada guru di arsip"
            canWrite={canWrite}
            canDelete={canDelete}
            selectedIds={selectedIds}
            onSelect={setSelectedIds}
            page={pg.page}
            pageSize={pg.pageSize}
            onPageChange={pg.setPage}
            onRestore={(id) => {
              const teacher = (archivedQuery.data ?? []).find((t) => t.id === id)
              if (teacher) handleRestore(teacher)
            }}
            onHardDelete={(id) => {
              const teacher = (archivedQuery.data ?? []).find((t) => t.id === id)
              if (teacher) confirmHardDelete(teacher)
            }}
            restoringId={restoreMutation.isPending ? restoreMutation.variables ?? null : null}
            deletingId={hardDeleteMutation.isPending ? hardDeleteMutation.variables ?? null : null}
          />
        ) : (
        <Table<Employee>
          rowKey="id"
          loading={archivedQuery.isPending}
          dataSource={archivedQuery.data ?? []}
          scroll={{ x: 'max-content' }}
          locale={{ emptyText: 'Tidak ada guru di arsip' }}
          pagination={pg.pagination}
          rowSelection={
            canWrite
              ? {
                  selectedRowKeys: selectedIds,
                  onChange: (keys) => setSelectedIds(keys as string[]),
                }
              : undefined
          }
          columns={[
            {
              title: 'Pegawai',
              key: 'name',
              render: (_, row) => (
                <div>
                  <div style={{ fontWeight: 600, fontSize: 13.5 }}>{row.name}</div>
                  <div style={{ fontSize: 12, color: '#888' }}>{row.nbm || '-'}</div>
                </div>
              ),
            },
            {
              title: 'Mapel',
              key: 'subject',
              render: (_, row) => row.subject || '-',
            },
            {
              title: 'Status',
              dataIndex: 'status',
              key: 'status',
              width: 120,
              // Semua baris di arsip adalah soft-deleted — status aslinya tak relevan
              render: () => <StatusTag color="default">Terarsip</StatusTag>,
            },
            {
              title: 'Dihapus',
              dataIndex: 'deleted_at',
              key: 'deleted_at',
              width: 170,
              render: (v: string | null) => (v ? dayjs(v).format('DD MMM YYYY HH:mm') : '-'),
            },
            {
              title: '',
              key: 'action',
              width: 150,
              align: 'right',
              render: (_, row) => (
                <Space size={4}>
                  <Popconfirm
                    title="Pulihkan pegawai ini?"
                    description="Data akan aktif kembali."
                    onConfirm={() => handleRestore(row)}
                    okText="Ya, Pulihkan"
                    cancelText="Batal"
                  >
                    <Button
                      size="small"
                      icon={<ReloadOutlined />}
                      loading={restoreMutation.isPending && restoreMutation.variables === row.id}
                    >
                      Pulihkan
                    </Button>
                  </Popconfirm>
                  {canDelete && (
                    <Popconfirm
                      title="Hapus permanen pegawai ini?"
                      description={`${row.name} akan dihapus permanen dari database dan tidak bisa dipulihkan lagi.`}
                      okText="Ya, Hapus Permanen"
                      okButtonProps={{ danger: true }}
                      cancelText="Batal"
                      onConfirm={() => handleHardDelete(row)}
                    >
                      <Button
                        size="small"
                        type="text"
                        danger
                        icon={<DeleteOutlined />}
                        loading={
                          hardDeleteMutation.isPending && hardDeleteMutation.variables === row.id
                        }
                      />
                    </Popconfirm>
                  )}
                </Space>
              ),
            },
          ]}
        />
        )}
      </Card>

      <ActionBar
        count={selectedIds.length}
        onClear={() => setSelectedIds([])}
        actions={archiveBulkActions({
          count: selectedIds.length,
          canWrite,
          canDelete,
          restoreLoading: bulkRestoreMutation.isPending,
          deleteLoading: bulkHardDeleteMutation.isPending,
          onRestore: bulkRestore,
          onHardDelete: bulkHardDelete,
        })}
      />
    </div>
  )
}
