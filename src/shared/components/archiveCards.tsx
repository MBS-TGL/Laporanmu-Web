import dayjs from 'dayjs'
import { DeleteOutlined, ReloadOutlined } from '@ant-design/icons'

/** Sub-teks standar "diarsipkan sejak" — satu format untuk tiga halaman arsip. */
export function archivedSince(deletedAt: string | null): string | undefined {
  return deletedAt ? `Diarsipkan ${dayjs(deletedAt).format('DD MMM YYYY')}` : undefined
}

/** Baris aksi massal yang sama untuk tiga halaman arsip. */
export function archiveBulkActions(opts: {
  count: number
  canWrite: boolean
  canDelete: boolean
  restoreLoading: boolean
  deleteLoading: boolean
  onRestore: () => void
  onHardDelete: () => void
}) {
  return [
    {
      key: 'restore',
      label: 'Pulihkan',
      icon: <ReloadOutlined />,
      hidden: !opts.canWrite,
      loading: opts.restoreLoading,
      confirm: {
        title: `Pulihkan ${opts.count} data terpilih?`,
        description: 'Semua data terpilih akan aktif kembali.',
        okText: 'Ya, Pulihkan',
      },
      onClick: opts.onRestore,
    },
    {
      key: 'hard-delete',
      label: 'Hapus Permanen',
      icon: <DeleteOutlined />,
      variant: 'danger' as const,
      hidden: !opts.canDelete,
      loading: opts.deleteLoading,
      confirm: {
        title: `Hapus permanen ${opts.count} data terpilih?`,
        description: 'Data terpilih akan dihapus permanen dan tidak bisa dipulihkan lagi.',
        okText: 'Ya, Hapus Permanen',
      },
      onClick: opts.onHardDelete,
    },
  ]
}
