import {
  CheckCircleOutlined,
  CloseOutlined,
  ExportOutlined,
  ImportOutlined,
  PlusOutlined,
  ReloadOutlined,
  SlidersOutlined,
  ThunderboltOutlined,
} from '@ant-design/icons'
import type { ShortcutItem } from '../../../shared/hooks/useShortcuts'

interface YearShortcutOptions {
  canWrite: boolean
  onToggleAdvanced: () => void
  onSelectAll: () => void
  onClearFilters: () => void
  onCreate: () => void
  onExport: () => void
  onImport: () => void
  onRefresh: () => void
  onTogglePalette: () => void
}

export function buildYearShortcuts({
  canWrite,
  onToggleAdvanced,
  onSelectAll,
  onClearFilters,
  onCreate,
  onExport,
  onImport,
  onRefresh,
  onTogglePalette,
}: YearShortcutOptions): ShortcutItem[] {
  return [
    {
      keys: ['Ctrl', 'F'],
      label: 'Toggle filter lanjutan',
      group: 'Navigasi',
      icon: <SlidersOutlined />,
      run: onToggleAdvanced,
    },
    {
      keys: ['Ctrl', 'A'],
      label: 'Pilih semua hasil filter',
      group: 'Aksi',
      icon: <CheckCircleOutlined />,
      when: canWrite,
      run: onSelectAll,
    },
    {
      keys: ['Esc'],
      label: 'Tutup / clear',
      group: 'Navigasi',
      icon: <CloseOutlined />,
      run: onClearFilters,
    },
    {
      keys: ['N'],
      label: 'Tambah periode baru',
      group: 'Aksi',
      icon: <PlusOutlined />,
      when: canWrite,
      run: onCreate,
    },
    {
      keys: ['E'],
      label: 'Ekspor data periode',
      group: 'Aksi',
      icon: <ExportOutlined />,
      run: onExport,
    },
    {
      keys: ['I'],
      label: 'Impor periode dari file',
      group: 'Aksi',
      icon: <ImportOutlined />,
      when: canWrite,
      run: onImport,
    },
    {
      keys: ['R'],
      label: 'Muat ulang data',
      group: 'Tampilan',
      icon: <ReloadOutlined />,
      run: onRefresh,
    },
    {
      keys: ['?'],
      label: 'Toggle palet shortcut',
      group: 'Tampilan',
      icon: <ThunderboltOutlined />,
      run: onTogglePalette,
    },
  ]
}
