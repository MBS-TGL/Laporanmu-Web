import { Button, Drawer, Grid, Popconfirm, Tag, Typography } from 'antd'
import { EditOutlined, InboxOutlined } from '@ant-design/icons'
import dayjs from 'dayjs'
import { formatDisplayName } from '../../../shared/utils/displayName'
import { benefitText } from '../scholarshipMeta'
import { InfoRow, SectionTitle } from './DetailSection'
import type { Scholarship } from '../scholarship'

interface ScholarshipDrawerProps {
  scholarship: Scholarship | null
  onClose: () => void
  canWrite: boolean
  canDelete: boolean
  archiving: boolean
  onEdit: (row: Scholarship) => void
  onArchive: (row: Scholarship) => void
}

const formatDate = (value: string) => dayjs(value).format('DD MMM YYYY')

/**
 * Detail satu beasiswa. Record, bukan profil: drawer sempit, tanpa ringkasan
 * berulang, dan setiap field hanya muncul sekali.
 */
export function ScholarshipDrawer({
  scholarship,
  onClose,
  canWrite,
  canDelete,
  archiving,
  onEdit,
  onArchive,
}: ScholarshipDrawerProps) {
  const screens = Grid.useBreakpoint()
  const row = scholarship
  const studentName = formatDisplayName(row?.student?.name ?? '')

  return (
    <Drawer
      title="Detail Beasiswa"
      open={Boolean(row)}
      onClose={onClose}
      size="min(520px, 96vw)"
      destroyOnHidden
      styles={{ body: { padding: 0 } }}
      footer={
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {row && canDelete && (
            <Popconfirm
              title="Arsipkan beasiswa ini?"
              description="Data hilang dari daftar dan tetap tersimpan sebagai arsip."
              okText="Ya, Arsipkan"
              cancelText="Batal"
              onConfirm={() => onArchive(row)}
            >
              <Button danger icon={<InboxOutlined />} loading={archiving}>
                Arsipkan
              </Button>
            </Popconfirm>
          )}
          <div style={{ flex: 1 }} />
          <Button onClick={onClose}>Tutup</Button>
          {row && canWrite && (
            <Button type="primary" icon={<EditOutlined />} onClick={() => onEdit(row)}>
              Edit Data
            </Button>
          )}
        </div>
      }
    >
      {row && (
        <div style={{ padding: '20px 24px 24px' }}>
          <div
            style={{
              fontSize: 20,
              fontWeight: 700,
              letterSpacing: '-0.01em',
              color: '#0f172a',
              lineHeight: 1.3,
            }}
          >
            {row.name}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginTop: 6 }}>
            <Tag
              color={row.status === 'active' ? 'green' : 'default'}
              style={{ marginInlineEnd: 0 }}
            >
              {row.status === 'active' ? 'Aktif' : 'Selesai'}
            </Tag>
            <Typography.Text type="secondary" style={{ fontSize: 13.5 }}>
              {studentName}
            </Typography.Text>
          </div>

          <div style={{ height: 1, background: '#eef2f7', margin: '18px 0 0' }} />

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: screens.md === false ? '1fr' : '1fr 1fr',
              gap: '16px 24px',
              marginTop: 18,
            }}
          >
            <div style={{ gridColumn: '1 / -1' }}>
              <InfoRow label="Bantuan">
                <span style={{ fontVariantNumeric: 'tabular-nums' }}>{benefitText(row)}</span>
              </InfoRow>
            </div>
            <InfoRow label="Jenis">
              <Tag style={{ marginInlineEnd: 0 }}>
                {row.type === 'internal' ? 'Internal' : 'Eksternal'}
              </Tag>
            </InfoRow>
            <InfoRow label="Kelas">{row.student?.classes?.name ?? 'Tanpa kelas'}</InfoRow>
            <InfoRow label="Mulai">{formatDate(row.period_start)}</InfoRow>
            <InfoRow label="Selesai">
              {row.period_end ? formatDate(row.period_end) : 'Berjalan'}
            </InfoRow>
          </div>

          {row.note && (
            <>
              <SectionTitle>Catatan</SectionTitle>
              <div style={{ fontSize: 14, color: '#334155', lineHeight: 1.6, whiteSpace: 'pre-wrap' }}>
                {row.note}
              </div>
            </>
          )}
        </div>
      )}
    </Drawer>
  )
}
