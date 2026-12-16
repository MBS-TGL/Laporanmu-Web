import { Button, Empty, Space } from 'antd'
import { CloseOutlined, ImportOutlined, PlusOutlined } from '@ant-design/icons'

interface YearEmptyProps {
  hasFilters: boolean
  canWrite: boolean
  onReset: () => void
  onCreate: () => void
  onImport: () => void
}

export function YearEmpty({ hasFilters, canWrite, onReset, onCreate, onImport }: YearEmptyProps) {
  if (hasFilters) {
    return (
      <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Tidak ada periode yang cocok dengan filter">
        <Button icon={<CloseOutlined />} onClick={onReset}>
          Reset filter
        </Button>
      </Empty>
    )
  }

  return (
    <Empty
      image={Empty.PRESENTED_IMAGE_SIMPLE}
      description="Belum ada tahun akademik, tambahkan periode pertama"
    >
      {canWrite && (
        <Space wrap>
          <Button type="primary" icon={<PlusOutlined />} onClick={onCreate}>
            Tambah Tahun Akademik
          </Button>
          <Button icon={<ImportOutlined />} onClick={onImport}>
            Impor
          </Button>
        </Space>
      )}
    </Empty>
  )
}
