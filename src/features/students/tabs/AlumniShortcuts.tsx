import type { Dispatch, SetStateAction } from 'react'
import {
  CheckSquareOutlined,
  CloseOutlined,
  EyeInvisibleOutlined,
  ExportOutlined,
  ReloadOutlined,
  SearchOutlined,
  ThunderboltOutlined,
} from '@ant-design/icons'
import type { ShortcutItem } from '../../../shared/hooks/useShortcuts'

interface AlumniShortcutDeps {
  setShowAdvanced: Dispatch<SetStateAction<boolean>>
  clearAllFilters: () => void
  toggleSelectAll: () => void
  openExport: (scope: 'filtered' | 'selected') => void
  togglePrivacy: () => void
  refetchAlumni: () => void | Promise<unknown>
  toggleShortcuts: () => void
}

/** Item shortcut tab Alumni, dipakai AlumniPage via useShortcuts */
export function alumniShortcuts({
  setShowAdvanced,
  clearAllFilters,
  toggleSelectAll,
  openExport,
  togglePrivacy,
  refetchAlumni,
  toggleShortcuts,
}: AlumniShortcutDeps): ShortcutItem[] {
  return [
    {
      keys: ['Ctrl', 'F'],
      label: 'Tampilkan filter lanjutan',
      group: 'Navigasi',
      icon: <SearchOutlined />,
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
      icon: <ReloadOutlined />,
      run: () => void refetchAlumni(),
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
