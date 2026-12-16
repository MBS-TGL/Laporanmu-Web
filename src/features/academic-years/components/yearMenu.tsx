import type { MenuProps } from 'antd'
import { ExportOutlined, ImportOutlined, ReloadOutlined } from '@ant-design/icons'
import { Kbd } from '../../../shared/components/ShortcutsModal'

interface YearHeaderMenuOptions {
  canWrite: boolean
  onImport: () => void
  onExport: () => void
  onRefresh: () => void
}

export function buildYearHeaderMenu({
  canWrite,
  onImport,
  onExport,
  onRefresh,
}: YearHeaderMenuOptions): { items: MenuProps['items'] } {
  return {
    items: [
      ...(canWrite
        ? [
            {
              key: 'import',
              icon: <ImportOutlined />,
              label: (
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span>
                    <div style={{ fontWeight: 600 }}>Impor Data</div>
                    <div style={{ fontSize: 12, opacity: 0.65 }}>Tambah periode dari Excel/CSV</div>
                  </span>
                  <span style={{ marginLeft: 'auto', display: 'inline-flex', gap: 4 }}>
                    <Kbd>I</Kbd>
                  </span>
                </div>
              ),
              onClick: onImport,
            },
          ]
        : []),
      {
        key: 'export',
        icon: <ExportOutlined />,
        label: (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span>
              <div style={{ fontWeight: 600 }}>Ekspor Data</div>
              <div style={{ fontSize: 12, opacity: 0.65 }}>Unduh daftar periode</div>
            </span>
            <span style={{ marginLeft: 'auto', display: 'inline-flex', gap: 4 }}>
              <Kbd>E</Kbd>
            </span>
          </div>
        ),
        onClick: onExport,
      },
      { type: 'divider' as const },
      {
        key: 'refresh',
        icon: <ReloadOutlined />,
        label: (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span>
              <div style={{ fontWeight: 600 }}>Muat Ulang</div>
              <div style={{ fontSize: 12, opacity: 0.65 }}>Segarkan daftar periode</div>
            </span>
            <span style={{ marginLeft: 'auto', display: 'inline-flex', gap: 4 }}>
              <Kbd>R</Kbd>
            </span>
          </div>
        ),
        onClick: onRefresh,
      },
    ],
  }
}
