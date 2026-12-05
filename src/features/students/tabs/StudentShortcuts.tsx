import type { Dispatch, SetStateAction } from 'react'
import {
  CameraOutlined,
  CheckSquareOutlined,
  CloseOutlined,
  ExportOutlined,
  FileExcelOutlined,
  EyeInvisibleOutlined,
  HistoryOutlined,
  IdcardOutlined,
  PlusOutlined,
  QrcodeOutlined,
  SlidersOutlined,
  SyncOutlined,
  ThunderboltOutlined,
  WhatsAppOutlined,
} from '@ant-design/icons'
import type { ShortcutItem } from '../../../shared/hooks/useShortcuts'

interface StudentShortcutsDeps {
  setShowAdvanced: Dispatch<SetStateAction<boolean>>
  clearAllFilters: () => void
  toggleSelectAll: () => void
  openExport: (scope: 'filtered' | 'selected') => void
  openCreate: () => void
  setImportOpen: Dispatch<SetStateAction<boolean>>
  setBulkPhotoOpen: Dispatch<SetStateAction<boolean>>
  setScanOpen: Dispatch<SetStateAction<boolean>>
  setBulkCardOpen: Dispatch<SetStateAction<boolean>>
  openWaSettings: () => void
  onNavigateTab: (tab: string) => void
  togglePrivacy: () => void
  handleRefresh: () => void
  toggleShortcuts: () => void
  canWrite: boolean
}

/** Shortcut keyboard tab Santri Aktif (juga menjadi isi palet "?") */
export function studentShortcuts({
  setShowAdvanced,
  clearAllFilters,
  toggleSelectAll,
  openExport,
  openCreate,
  setImportOpen,
  setBulkPhotoOpen,
  setScanOpen,
  setBulkCardOpen,
  openWaSettings,
  onNavigateTab,
  togglePrivacy,
  handleRefresh,
  toggleShortcuts,
  canWrite,
}: StudentShortcutsDeps): ShortcutItem[] {
  return [
    {
      keys: ['Ctrl', 'F'],
      label: 'Tampilkan filter lanjutan',
      group: 'Navigasi',
      icon: <SlidersOutlined />,
      run: () => setShowAdvanced((v) => !v),
    },
    {
      keys: ['Esc'],
      label: 'Tutup / clear / deselect',
      group: 'Navigasi',
      icon: <CloseOutlined />,
      run: clearAllFilters,
    },
    {
      keys: ['N'],
      label: 'Tambah santri baru',
      group: 'Aksi',
      icon: <PlusOutlined />,
      when: canWrite,
      run: openCreate,
    },
    {
      keys: ['Ctrl', 'A'],
      label: 'Pilih semua / deselect',
      group: 'Aksi',
      icon: <CheckSquareOutlined />,
      run: toggleSelectAll,
    },
    {
      keys: ['Ctrl', 'E'],
      label: 'Buka ekspor',
      group: 'Aksi',
      icon: <ExportOutlined />,
      run: () => openExport('filtered'),
    },
    {
      keys: ['I'],
      label: 'Impor data',
      group: 'Aksi',
      icon: <FileExcelOutlined />,
      when: canWrite,
      run: () => setImportOpen(true),
    },
    {
      keys: ['B'],
      label: 'Bulk foto via NISN',
      group: 'Aksi',
      icon: <CameraOutlined />,
      when: canWrite,
      run: () => setBulkPhotoOpen(true),
    },
    {
      keys: ['S'],
      label: 'Scan kartu santri',
      group: 'Aksi',
      icon: <QrcodeOutlined />,
      run: () => setScanOpen(true),
    },
    {
      keys: ['C'],
      label: 'Cetak kartu massal',
      group: 'Aksi',
      icon: <IdcardOutlined />,
      run: () => setBulkCardOpen(true),
    },
    {
      keys: ['W'],
      label: 'Pengaturan notifikasi',
      group: 'Aksi',
      icon: <WhatsAppOutlined />,
      when: canWrite,
      run: openWaSettings,
    },
    {
      keys: ['A'],
      label: 'Buka arsip santri',
      group: 'Aksi',
      icon: <HistoryOutlined />,
      run: () => onNavigateTab('archive'),
    },
    {
      keys: ['P'],
      label: 'Mode privasi',
      group: 'Tampilan',
      icon: <EyeInvisibleOutlined />,
      run: togglePrivacy,
    },
    {
      keys: ['R'],
      label: 'Muat ulang data',
      group: 'Tampilan',
      icon: <SyncOutlined />,
      run: handleRefresh,
    },
    {
      keys: ['?'],
      label: 'Buka palet pintasan',
      group: 'Tampilan',
      icon: <ThunderboltOutlined />,
      run: () => toggleShortcuts(),
    },
  ]
}
