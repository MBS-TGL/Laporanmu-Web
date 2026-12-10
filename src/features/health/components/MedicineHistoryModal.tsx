import { Table, Tag, Typography } from 'antd'
import { HistoryOutlined } from '@ant-design/icons'
import dayjs from 'dayjs'
import { AppModal } from '../../../shared/components/AppModal'
import { useMedicineMovements } from '../hooks'
import { MEDICINE_MOVEMENT_LABEL, type HealthMedicine, type MedicineMovement } from '../types'

const KIND_COLOR: Record<MedicineMovement['kind'], string> = {
  in: 'green',
  out: 'red',
  adjustment: 'blue',
}

interface Props {
  medicine: HealthMedicine | null
  onClose: () => void
}

/** Riwayat stok obat: masuk, keluar karena resep, dan penyesuaian. */
export function MedicineHistoryModal({ medicine, onClose }: Props) {
  const query = useMedicineMovements(medicine?.id ?? null)

  return (
    <AppModal
      title={`Riwayat Stok — ${medicine?.name ?? ''}`}
      subtitle="Setiap perubahan stok tercatat di sini"
      icon={<HistoryOutlined />}
      open={medicine !== null}
      onCancel={onClose}
      footer={null}
      width={560}
      destroyOnHidden
    >
      {medicine && (
        <Typography.Paragraph type="secondary" style={{ fontSize: 13, marginTop: 0 }}>
          Stok saat ini: <Typography.Text strong>{medicine.stock} {medicine.unit}</Typography.Text>
        </Typography.Paragraph>
      )}
      <Table<MedicineMovement>
        rowKey="id"
        size="small"
        loading={query.isPending}
        dataSource={query.data ?? []}
        pagination={{ pageSize: 10, showSizeChanger: false }}
        scroll={{ x: true }}
        columns={[
          {
            title: 'Waktu',
            dataIndex: 'created_at',
            key: 'created_at',
            width: 130,
            render: (v: string) => dayjs(v).format('DD/MM/YY HH:mm'),
          },
          {
            title: 'Jenis',
            dataIndex: 'kind',
            key: 'kind',
            width: 110,
            render: (v: MedicineMovement['kind']) => (
              <Tag color={KIND_COLOR[v]}>{MEDICINE_MOVEMENT_LABEL[v]}</Tag>
            ),
          },
          {
            title: 'Jumlah',
            dataIndex: 'quantity',
            key: 'quantity',
            width: 80,
            align: 'right',
          },
          { title: 'Catatan', dataIndex: 'note', key: 'note', render: (v: string | null) => v || '—' },
          { title: 'Oleh', key: 'actor', width: 130, render: (_, row) => row.actor?.name ?? '—' },
        ]}
        locale={{ emptyText: 'Belum ada mutasi stok' }}
      />
    </AppModal>
  )
}
