import { useState } from 'react'
import {
  App,
  Button,
  Empty,
  Input,
  Popconfirm,
  Skeleton,
  Switch,
  Tooltip,
  Typography,
  theme,
} from 'antd'
import {
  ArrowDownOutlined,
  ArrowUpOutlined,
  AppstoreOutlined,
  DeleteOutlined,
  LockOutlined,
  PlusOutlined,
  SaveOutlined,
} from '@ant-design/icons'
import { AppModal } from '../../../shared/components/AppModal'
import {
  useCreateSubDim,
  useDeleteSubDim,
  useMoveSubDim,
  useSubDims,
  useUpdateSubDim,
} from '../hooks'
import type { CocurricularDim, SubDim } from '../api'

interface SubDimensionsModalProps {
  dimension: CocurricularDim | null
  open: boolean
  canWrite: boolean
  onClose: () => void
}

interface SubDraft {
  name: string
  description: string
}

/** CRUD sub dimensi milik satu dimensi. Aksi simpan langsung, tanpa batch. */
export function SubDimensionsModal({
  dimension,
  open,
  canWrite,
  onClose,
}: SubDimensionsModalProps) {
  const { message } = App.useApp()
  const { token } = theme.useToken()
  const dimensionCode = dimension?.code ?? null

  const [drafts, setDrafts] = useState<Record<string, SubDraft>>({})
  const [newName, setNewName] = useState('')
  const [newDescription, setNewDescription] = useState('')

  const query = useSubDims(dimensionCode)
  const createMutation = useCreateSubDim()
  const updateMutation = useUpdateSubDim()
  const deleteMutation = useDeleteSubDim()
  const moveMutation = useMoveSubDim()

  const rows = query.data ?? []

  const setDraft = (sub: SubDim, patch: Partial<SubDraft>) => {
    setDrafts((prev) => ({
      ...prev,
      [sub.id]: {
        ...(prev[sub.id] ?? { name: sub.name, description: sub.description }),
        ...patch,
      },
    }))
  }

  const clearDraft = (id: string) => {
    setDrafts((prev) => {
      if (!(id in prev)) return prev
      const next = { ...prev }
      delete next[id]
      return next
    })
  }

  const draftOf = (sub: SubDim): SubDraft => drafts[sub.id] ?? { name: sub.name, description: sub.description }

  const isDirty = (sub: SubDim): boolean => {
    const draft = drafts[sub.id]
    if (!draft) return false
    return draft.name !== sub.name || draft.description !== sub.description
  }

  const handleCreate = () => {
    if (!dimension) return
    const name = newName.trim()
    if (!name) {
      message.warning('Nama sub dimensi wajib diisi')
      return
    }
    createMutation.mutate(
      { dimension_code: dimension.code, name, description: newDescription.trim() },
      {
        onSuccess: () => {
          setNewName('')
          setNewDescription('')
          message.success('Sub dimensi ditambahkan')
        },
        onError: (err: Error) => message.error(err.message || 'Gagal menambah sub dimensi'),
      },
    )
  }

  const handleSave = (sub: SubDim) => {
    const draft = draftOf(sub)
    const name = draft.name.trim()
    if (!name) {
      message.warning('Nama sub dimensi tidak boleh kosong')
      return
    }
    updateMutation.mutate(
      {
        id: sub.id,
        dimensionCode: sub.dimension_code,
        values: { name, description: draft.description.trim(), is_active: sub.is_active },
      },
      {
        onSuccess: () => {
          clearDraft(sub.id)
          message.success('Sub dimensi diperbarui')
        },
        onError: (err: Error) => message.error(err.message || 'Gagal menyimpan sub dimensi'),
      },
    )
  }

  const handleToggle = (sub: SubDim, checked: boolean) => {
    const draft = draftOf(sub)
    const name = draft.name.trim() || sub.name
    updateMutation.mutate(
      {
        id: sub.id,
        dimensionCode: sub.dimension_code,
        values: { name, description: draft.description.trim(), is_active: checked },
      },
      {
        onSuccess: () => {
          clearDraft(sub.id)
          message.success(checked ? 'Sub dimensi diaktifkan' : 'Sub dimensi dinonaktifkan')
        },
        onError: (err: Error) => message.error(err.message || 'Gagal mengubah status sub dimensi'),
      },
    )
  }

  const handleDelete = (sub: SubDim) => {
    deleteMutation.mutate(
      { id: sub.id, dimensionCode: sub.dimension_code },
      {
        onSuccess: () => {
          clearDraft(sub.id)
          message.success('Sub dimensi dihapus')
        },
        onError: (err: Error) => message.error(err.message || 'Gagal menghapus sub dimensi'),
      },
    )
  }

  const handleMove = (sub: SubDim, dir: 'up' | 'down') => {
    moveMutation.mutate(
      { id: sub.id, dimensionCode: sub.dimension_code, dir },
      { onError: (err: Error) => message.error(err.message || 'Gagal mengubah urutan') },
    )
  }

  const rowBusy = (id: string) =>
    updateMutation.isPending && updateMutation.variables?.id === id

  return (
    <AppModal
      open={open}
      onCancel={onClose}
      title="Kelola Sub Dimensi"
      subtitle={dimension ? `${dimension.name} (${dimension.code})` : undefined}
      icon={<AppstoreOutlined />}
      size="lg"
      footer={null}
      destroyOnHidden
    >
      <div style={{ display: 'grid', gap: 12 }}>
        <div
          style={{
            display: 'grid',
            gap: 8,
            padding: 12,
            borderRadius: 10,
            background: token.colorFillQuaternary,
          }}
        >
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            Tambah sub dimensi
          </Typography.Text>
          <Input
            placeholder="Nama sub dimensi"
            value={newName}
            onChange={(event) => setNewName(event.target.value)}
            onPressEnter={handleCreate}
            disabled={!canWrite || createMutation.isPending}
            maxLength={160}
            aria-label="Nama sub dimensi baru"
          />
          <Input.TextArea
            placeholder="Deskripsi singkat (opsional)"
            value={newDescription}
            onChange={(event) => setNewDescription(event.target.value)}
            disabled={!canWrite || createMutation.isPending}
            autoSize={{ minRows: 2, maxRows: 3 }}
            maxLength={600}
            aria-label="Deskripsi sub dimensi baru"
          />
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={handleCreate}
            loading={createMutation.isPending}
            disabled={!canWrite}
          >
            Tambah
          </Button>
        </div>

        <Typography.Text type="secondary" style={{ fontSize: 12 }}>
          Baris bergembok adalah standar nasional. Hanya sub dimensi tambahan yang bisa diubah
          atau dihapus.
        </Typography.Text>

        {query.isError ? (
          <div style={{ display: 'grid', gap: 8, justifyItems: 'start' }}>
            <Typography.Text type="secondary">Gagal memuat sub dimensi.</Typography.Text>
            <Button size="small" onClick={() => void query.refetch()}>
              Coba lagi
            </Button>
          </div>
        ) : query.isPending ? (
          <div style={{ display: 'grid', gap: 10 }}>
            {Array.from({ length: 2 }).map((_, index) => (
              <Skeleton key={index} active paragraph={{ rows: 2 }} />
            ))}
          </div>
        ) : rows.length === 0 ? (
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description="Belum ada sub dimensi untuk dimensi ini"
          />
        ) : (
          <div style={{ display: 'grid', gap: 10 }}>
            {rows.map((sub, index) => {
              const draft = draftOf(sub)
              const dirty = isDirty(sub)
              const locked = sub.is_locked

              return (
                <div
                  key={sub.id}
                  style={{
                    display: 'grid',
                    gap: 8,
                    padding: 12,
                    border: `1px solid ${dirty ? token.colorWarningBorder : token.colorBorderSecondary}`,
                    borderRadius: 10,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span
                      style={{
                        minWidth: 24,
                        fontSize: 12,
                        fontWeight: 700,
                        color: token.colorTextTertiary,
                        fontVariantNumeric: 'tabular-nums',
                      }}
                    >
                      {index + 1}
                    </span>
                    <Tooltip title="Naikkan">
                      <Button
                        type="text"
                        size="small"
                        icon={<ArrowUpOutlined />}
                        disabled={!canWrite || locked || index === 0 || moveMutation.isPending}
                        onClick={() => handleMove(sub, 'up')}
                        aria-label={`Naikkan ${sub.name}`}
                      />
                    </Tooltip>
                    <Tooltip title="Turunkan">
                      <Button
                        type="text"
                        size="small"
                        icon={<ArrowDownOutlined />}
                        disabled={!canWrite || locked || index === rows.length - 1 || moveMutation.isPending}
                        onClick={() => handleMove(sub, 'down')}
                        aria-label={`Turunkan ${sub.name}`}
                      />
                    </Tooltip>
                    <span style={{ marginLeft: 'auto', fontSize: 12, color: token.colorTextSecondary }}>
                      Aktif
                    </span>
                    <Switch
                      checked={sub.is_active}
                      onChange={(checked) => handleToggle(sub, checked)}
                      disabled={!canWrite || locked}
                      loading={rowBusy(sub.id)}
                      aria-label={`Aktifkan ${sub.name}`}
                    />
                  </div>

                  <label style={{ display: 'grid', gap: 4 }}>
                    <Typography.Text type="secondary" style={{ fontSize: 11.5 }}>
                      Nama
                    </Typography.Text>
                    <Input
                      value={draft.name}
                      onChange={(event) => setDraft(sub, { name: event.target.value })}
                      disabled={!canWrite || locked}
                      maxLength={160}
                    />
                  </label>

                  <label style={{ display: 'grid', gap: 4 }}>
                    <Typography.Text type="secondary" style={{ fontSize: 11.5 }}>
                      Deskripsi
                    </Typography.Text>
                    <Input.TextArea
                      value={draft.description}
                      onChange={(event) => setDraft(sub, { description: event.target.value })}
                      disabled={!canWrite || locked}
                      autoSize={{ minRows: 2, maxRows: 4 }}
                      maxLength={600}
                    />
                  </label>

                  <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 8, minHeight: 24 }}>
                    {locked ? (
                      <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                        <LockOutlined /> Standar nasional
                      </Typography.Text>
                    ) : (
                      <>
                        <Button
                          icon={<SaveOutlined />}
                          size="small"
                          onClick={() => handleSave(sub)}
                          disabled={!canWrite || !dirty}
                          loading={rowBusy(sub.id)}
                        >
                          Simpan
                        </Button>
                        <Popconfirm
                          title="Hapus sub dimensi ini?"
                          description="Data penilaian yang mungkin merujuk sub dimensi ini tidak ikut terhapus."
                          onConfirm={() => handleDelete(sub)}
                          okText="Hapus"
                          cancelText="Batal"
                          okButtonProps={{ danger: true }}
                        >
                          <Button
                            size="small"
                            danger
                            icon={<DeleteOutlined />}
                            disabled={!canWrite}
                            loading={
                              deleteMutation.isPending && deleteMutation.variables?.id === sub.id
                            }
                          >
                            Hapus
                          </Button>
                        </Popconfirm>
                      </>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </AppModal>
  )
}
