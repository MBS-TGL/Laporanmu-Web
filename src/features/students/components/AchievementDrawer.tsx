import { Button, Drawer, Grid, Image, Popconfirm, Tag, Typography, theme } from 'antd'
import {
  DeleteOutlined,
  EditOutlined,
  FileOutlined,
  FilePdfOutlined,
  InboxOutlined,
  UndoOutlined,
} from '@ant-design/icons'
import dayjs from 'dayjs'
import { formatDisplayName } from '../../../shared/utils/displayName'
import {
  ACHIEVEMENT_CATEGORY_META,
  ACHIEVEMENT_LEVEL_LABEL,
  ACHIEVEMENT_TYPE_OPTIONS,
} from '../achievementMeta'
import { attachmentKind, attachmentName } from '../achievementFile'
import { InfoRow, SectionTitle } from './DetailSection'
import type { Achievement } from '../../extras/api'

interface AchievementDrawerProps {
  achievement: Achievement | null
  onClose: () => void
  canWrite: boolean
  canDelete: boolean
  archiving: boolean
  /** Mode arsip: footer menawarkan Pulihkan, bukan Arsipkan/Edit. */
  archived?: boolean
  onRestore?: (row: Achievement) => void
  onHardDelete?: (row: Achievement) => void
  onEdit: (row: Achievement) => void
  onArchive: (row: Achievement) => void
}

/**
 * Detail satu prestasi. Ini record, bukan profil: drawer sempit, tanpa tab
 * dan tanpa ringkasan berulang. Setiap field hanya muncul sekali.
 */
export function AchievementDrawer({
  achievement,
  onClose,
  canWrite,
  canDelete,
  archiving,
  archived = false,
  onRestore,
  onHardDelete,
  onEdit,
  onArchive,
}: AchievementDrawerProps) {
  const screens = Grid.useBreakpoint()
  const { token } = theme.useToken()
  const row = achievement
  const meta = row ? ACHIEVEMENT_CATEGORY_META[row.category] ?? ACHIEVEMENT_CATEGORY_META.lainnya : null
  const typeLabel = row?.achievement_type
    ? ACHIEVEMENT_TYPE_OPTIONS.find((option) => option.value === row.achievement_type)?.label ??
      row.achievement_type
    : null
  const levelLabel = row?.level ? ACHIEVEMENT_LEVEL_LABEL[row.level] ?? row.level : null
  const className = row?.students?.classes?.name
  const studentName = formatDisplayName(row?.students?.name ?? '')
  const attachment = row?.attachment_url ?? null
  const attachmentType = attachment ? attachmentKind(attachment) : null

  return (
    <Drawer
      title="Detail Prestasi"
      open={Boolean(row)}
      onClose={onClose}
      size="min(520px, 96vw)"
      destroyOnHidden
      styles={{ body: { padding: 0 } }}
      footer={
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {row && !archived && canDelete && (
            <Popconfirm
              title="Arsipkan prestasi ini?"
              description="Data hilang dari rekap dan tetap tersimpan sebagai arsip."
              okText="Ya, Arsipkan"
              cancelText="Batal"
              onConfirm={() => onArchive(row)}
            >
              <Button danger icon={<InboxOutlined />} loading={archiving}>
                Arsipkan
              </Button>
            </Popconfirm>
          )}
          {row && archived && canDelete && onHardDelete && (
            <Button danger icon={<DeleteOutlined />} onClick={() => onHardDelete(row)}>
              Hapus permanen
            </Button>
          )}
          <div style={{ flex: 1 }} />
          <Button onClick={onClose}>Tutup</Button>
          {row && archived && canWrite && onRestore && (
            <Button type="primary" icon={<UndoOutlined />} onClick={() => onRestore(row)}>
              Pulihkan
            </Button>
          )}
          {row && !archived && canWrite && (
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
            {row.title}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginTop: 6 }}>
            {meta && (
              <Tag color={meta.color} style={{ marginInlineEnd: 0 }}>
                {meta.label}
              </Tag>
            )}
            {archived && <Tag style={{ marginInlineEnd: 0 }}>Terarsip</Tag>}
            <Typography.Text type="secondary" style={{ fontSize: 13.5 }}>
              {studentName}
              {className ? ` · ${className}` : ''}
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
            <InfoRow label="Tanggal">{dayjs(row.achieved_at).format('DD MMM YYYY')}</InfoRow>
            {levelLabel && <InfoRow label="Tingkat">{levelLabel}</InfoRow>}
            {row.rank && <InfoRow label="Peringkat">{row.rank}</InfoRow>}
            {typeLabel && <InfoRow label="Jenis">{typeLabel}</InfoRow>}
            {row.students?.nis && (
              <InfoRow label="NIS">
                <Typography.Text
                  copyable={{ text: row.students.nis, tooltips: ['Salin', 'Tersalin'] }}
                  style={{ fontSize: 14.5 }}
                >
                  {row.students.nis}
                </Typography.Text>
              </InfoRow>
            )}
            {row.organizer && (
              <div style={{ gridColumn: '1 / -1' }}>
                <InfoRow label="Penyelenggara">{row.organizer}</InfoRow>
              </div>
            )}
          </div>

          {attachment && (
            <>
              <SectionTitle>Lampiran</SectionTitle>
              {attachmentType === 'image' ? (
                <Image
                  src={attachment}
                  alt={`Sertifikat atau foto ${row.title}`}
                  width="100%"
                  height={200}
                  style={{
                    objectFit: 'cover',
                    borderRadius: 10,
                    border: `1px solid ${token.colorBorderSecondary}`,
                  }}
                  preview={{ mask: 'Lihat' }}
                />
              ) : (
                <a
                  href={attachment}
                  target="_blank"
                  rel="noreferrer"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    padding: '10px 12px',
                    border: `1px solid ${token.colorBorderSecondary}`,
                    borderRadius: 10,
                    color: token.colorText,
                  }}
                >
                  {attachmentType === 'pdf' ? (
                    <FilePdfOutlined style={{ fontSize: 20, color: token.colorError }} />
                  ) : (
                    <FileOutlined style={{ fontSize: 20, color: token.colorTextSecondary }} />
                  )}
                  <span
                    style={{
                      minWidth: 0,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {attachmentName(attachment)}
                  </span>
                  <span style={{ marginLeft: 'auto', color: token.colorPrimary, fontSize: 13 }}>
                    Buka
                  </span>
                </a>
              )}
            </>
          )}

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
