import { useEffect, useMemo, useState } from 'react'
import { useBlocker } from 'react-router-dom'
import {
  App,
  Button,
  Card,
  Empty,
  Grid,
  Input,
  Space,
  Switch,
  Table,
  Tooltip,
  Typography,
  type TableColumnsType,
} from 'antd'
import {
  QuestionCircleOutlined,
  SaveOutlined,
  SyncOutlined,
  UnorderedListOutlined,
} from '@ant-design/icons'
import { useTabActions } from '../../../shared/components/ActionsSlot'
import { ShortcutsModal } from '../../../shared/components/ShortcutsModal'
import { useShortcuts, type ShortcutItem } from '../../../shared/hooks/useShortcuts'
import { usePermissions } from '../../../shared/hooks/useProfile'
import { useCocurricularDims, useSaveDims } from '../hooks'
import {
  buildDimensionPayload,
  dimensionFields,
  isDimensionDirty,
  type DimensionFields,
} from '../dimensions'
import { DimensionsListMobile } from '../components/DimensionsListMobile'
import { SubDimensionsModal } from '../components/SubDimensionsModal'
import type { CocurricularDim } from '../api'

interface DimensionsTabProps {
  /** true saat tab ini aktif — wajib untuk gate portal aksi & shortcut keyboard */
  active: boolean
}

/** Tab "Profil Lulusan" — editor batch delapan dimensi kokurikuler. */
export function DimensionsTab({ active }: DimensionsTabProps) {
  const { message, modal } = App.useApp()
  const { canWrite } = usePermissions()
  const screens = Grid.useBreakpoint()

  const [drafts, setDrafts] = useState<Record<string, DimensionFields>>({})
  const [managing, setManaging] = useState<CocurricularDim | null>(null)
  const [subOpen, setSubOpen] = useState(false)

  const dimsQuery = useCocurricularDims()
  const saveMutation = useSaveDims()

  const dims = useMemo(() => dimsQuery.data ?? [], [dimsQuery.data])
  const dirtyRows = useMemo(() => buildDimensionPayload(dims, drafts), [dims, drafts])
  const hasDraft = dirtyRows.length > 0

  const updateDraft = (dim: CocurricularDim, patch: Partial<DimensionFields>) => {
    setDrafts((prev) => {
      const current = prev[dim.code] ?? dimensionFields(dim)
      const next = { ...current, ...patch }
      if (!isDimensionDirty(dim, next)) {
        if (!(dim.code in prev)) return prev
        const copy = { ...prev }
        delete copy[dim.code]
        return copy
      }
      return { ...prev, [dim.code]: next }
    })
  }

  const draftOf = (dim: CocurricularDim): DimensionFields =>
    drafts[dim.code] ?? dimensionFields(dim)

  const handleSave = () => {
    if (dirtyRows.length === 0) return
    if (dirtyRows.some((row) => !row.name)) {
      message.warning('Nama resmi dimensi tidak boleh kosong')
      return
    }
    saveMutation.mutate(dirtyRows, {
      onSuccess: (result) => {
        setDrafts((prev) => {
          const next = { ...prev }
          for (const code of result.updated) delete next[code]
          return next
        })
        if (result.failed.length === 0) {
          message.success(`${result.updated.length} dimensi tersimpan`)
          return
        }
        message.warning(
          `${result.updated.length} tersimpan, ${result.failed.length} gagal: ${result.failed
            .map((row) => row.name)
            .join(', ')}`,
        )
      },
      onError: (err: Error) => message.error(err.message || 'Gagal menyimpan dimensi'),
    })
  }

  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      hasDraft && currentLocation.pathname !== nextLocation.pathname,
  )
  const blocked = blocker.state === 'blocked'
  const { proceed, reset } = blocker

  useEffect(() => {
    if (!blocked) return
    modal.confirm({
      title: 'Perubahan belum disimpan',
      content: 'Ada perubahan dimensi yang belum disimpan. Tinggalkan halaman ini?',
      okText: 'Tinggalkan',
      okButtonProps: { danger: true },
      cancelText: 'Tetap di sini',
      onOk: () => proceed?.(),
      onCancel: () => reset?.(),
    })
  }, [blocked, modal, proceed, reset])

  const shortcutItems: ShortcutItem[] = [
    {
      keys: ['R'],
      label: 'Muat ulang data',
      group: 'Tampilan',
      icon: <SyncOutlined />,
      run: () => void dimsQuery.refetch(),
    },
    {
      keys: ['?'],
      label: 'Palet shortcut',
      group: 'Bantuan',
      icon: <QuestionCircleOutlined />,
      run: () => shortcuts.toggle(),
    },
  ]

  const shortcuts = useShortcuts({
    items: shortcutItems,
    isBlocked: !active || subOpen,
  })

  const openSub = (dim: CocurricularDim) => {
    setManaging(dim)
    setSubOpen(true)
  }

  const columns: TableColumnsType<CocurricularDim> = [
    {
      title: 'Kode',
      dataIndex: 'code',
      key: 'code',
      width: 140,
      render: (code: string) => (
        <span style={{ fontWeight: 700, fontSize: 12.5 }}>{code}</span>
      ),
    },
    {
      title: 'Nama Resmi',
      key: 'name',
      width: 360,
      render: (_, dim) => (
        <Input
          value={draftOf(dim).name}
          onChange={(event) => updateDraft(dim, { name: event.target.value })}
          disabled={!canWrite}
          maxLength={160}
          title={draftOf(dim).name}
          aria-label={`Nama resmi ${dim.code}`}
        />
      ),
    },
    {
      title: 'Deskripsi Singkat',
      key: 'description',
      render: (_, dim) => (
        <Input.TextArea
          value={draftOf(dim).description}
          onChange={(event) => updateDraft(dim, { description: event.target.value })}
          disabled={!canWrite}
          autoSize={{ minRows: 2, maxRows: 4 }}
          maxLength={600}
          aria-label={`Deskripsi ${dim.code}`}
        />
      ),
    },
    {
      title: 'Aktif',
      key: 'is_active',
      width: 70,
      align: 'center',
      render: (_, dim) => (
        <Switch
          checked={draftOf(dim).is_active}
          onChange={(checked) => updateDraft(dim, { is_active: checked })}
          disabled={!canWrite}
          aria-label={`Aktifkan ${dim.code}`}
        />
      ),
    },
    {
      title: 'Sub Dimensi',
      key: 'sub-dimensions',
      width: 120,
      render: (_, dim) => (
        <Button icon={<UnorderedListOutlined />} onClick={() => openSub(dim)}>
          Kelola
        </Button>
      ),
    },
  ]

  const tabActions = useTabActions(
    active,
    <Space wrap>
      <Tooltip title="Muat ulang (R)">
        <Button
          icon={<SyncOutlined spin={dimsQuery.isFetching} />}
          onClick={() => void dimsQuery.refetch()}
        />
      </Tooltip>
      <Tooltip title="Palet shortcut (?)">
        <Button icon={<QuestionCircleOutlined />} onClick={shortcuts.open} />
      </Tooltip>
      {canWrite && (
        <Button
          type="primary"
          icon={<SaveOutlined />}
          onClick={handleSave}
          disabled={!hasDraft}
          loading={saveMutation.isPending}
        >
          Simpan Perubahan{hasDraft ? ` (${dirtyRows.length})` : ''}
        </Button>
      )}
    </Space>,
  )

  return (
    <div>
      {tabActions}

      <Card title="Dimensi Profil Lulusan">
        <Typography.Paragraph type="secondary" style={{ marginTop: 0, fontSize: 13 }}>
          Dimensi ini merupakan standar nasional. Admin boleh mengedit nama tampilan dan
          deskripsi untuk membantu guru, serta menonaktifkan sementara jika tidak digunakan.
        </Typography.Paragraph>

        {dimsQuery.isError ? (
          <div style={{ display: 'grid', gap: 8, justifyItems: 'start' }}>
            <Typography.Text type="secondary">
              Gagal memuat dimensi profil lulusan.
            </Typography.Text>
            <Button size="small" onClick={() => void dimsQuery.refetch()}>
              Coba lagi
            </Button>
          </div>
        ) : screens.md === false ? (
          <DimensionsListMobile
            rows={dims}
            drafts={drafts}
            loading={dimsQuery.isPending}
            canWrite={canWrite}
            onChange={updateDraft}
            onManage={openSub}
          />
        ) : (
          <Table<CocurricularDim>
            rowKey="id"
            columns={columns}
            dataSource={dims}
            loading={dimsQuery.isPending}
            pagination={false}
            scroll={{ x: true }}
            locale={{
              emptyText: (
                <Empty
                  image={Empty.PRESENTED_IMAGE_SIMPLE}
                  description="Belum ada dimensi profil lulusan. Terapkan migrasi 0146 untuk mengisi delapan dimensi standar."
                />
              ),
            }}
          />
        )}
      </Card>

      <SubDimensionsModal
        key={managing?.code ?? 'none'}
        dimension={managing}
        open={subOpen}
        canWrite={canWrite}
        onClose={() => setSubOpen(false)}
      />

      <ShortcutsModal
        open={shortcuts.isOpen}
        onClose={shortcuts.close}
        sections={shortcuts.sections}
      />
    </div>
  )
}
