import { useMemo } from 'react'
import { Button, Dropdown, Tooltip, Typography, theme } from 'antd'
import {
  EditOutlined,
  InfoCircleOutlined,
  MoreOutlined,
  PlusOutlined,
  SafetyCertificateOutlined,
  UserAddOutlined,
  UserSwitchOutlined,
} from '@ant-design/icons'
import { POSITION_GROUP_META, POSITION_GROUP_ORDER } from '../types'
import type { PositionAssignment, StaffPosition } from '../types'

export function GroupHeading({
  title,
  count,
  extra,
}: {
  title: string
  count: number
  extra?: React.ReactNode
}) {
  const { token } = theme.useToken()
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
        paddingBottom: 6,
        marginBottom: 10,
        borderBottom: `1px solid ${token.colorBorderSecondary}`,
      }}
    >
      <h2
        style={{
          margin: 0,
          display: 'inline-flex',
          alignItems: 'baseline',
          gap: 8,
          fontSize: 11.5,
          fontWeight: 700,
          letterSpacing: '0.06em',
          textTransform: 'uppercase',
          color: token.colorTextSecondary,
        }}
      >
        {title}
        <span
          style={{
            fontSize: 11,
            fontWeight: 600,
            letterSpacing: 0,
            textTransform: 'none',
            color: token.colorTextTertiary,
          }}
        >
          {count} Jabatan
        </span>
      </h2>
      {extra}
    </div>
  )
}

export interface PositionCardsProps {
  positions: StaffPosition[]
  assignments: PositionAssignment[]
  academicYearName?: string
  canWrite: boolean
  onAssign: (position: StaffPosition) => void
  onEdit: (assignment: PositionAssignment) => void
  onSetPrimary: (assignment: PositionAssignment) => void
  markingPrimary?: string | null
  onAddPosition: () => void
  onEditPosition: (position: StaffPosition) => void
}

export function PositionCards({
  positions,
  assignments,
  academicYearName,
  canWrite,
  onAssign,
  onEdit,
  onSetPrimary,
  markingPrimary,
  onAddPosition,
  onEditPosition,
}: PositionCardsProps) {
  const { token } = theme.useToken()

  const byPosition = useMemo(() => {
    const map = new Map<string, PositionAssignment[]>()
    for (const row of assignments) {
      const list = map.get(row.position_id) ?? []
      list.push(row)
      map.set(row.position_id, list)
    }
    return map
  }, [assignments])

  const grouped = useMemo(
    () =>
      POSITION_GROUP_ORDER.map((group) => ({
        group,
        meta: POSITION_GROUP_META[group],
        items: positions
          .filter((p) => p.group_key === group)
          .sort((a, b) => a.sort_order - b.sort_order || a.label.localeCompare(b.label, 'id')),
      })).filter((section) => section.items.length > 0),
    [positions],
  )

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      {!academicYearName && (
        <div
          style={{
            borderRadius: 10,
            border: `1px solid ${token.colorWarningBorder}`,
            background: token.colorWarningBg,
            padding: '8px 12px',
            fontSize: 12.5,
          }}
        >
          Tahun ajaran aktif belum ditetapkan, sehingga daftar pemegang jabatan kosong. Tetapkan
          tahun ajaran di halaman Tahun Akademik.
        </div>
      )}

      {grouped.map((section) => (
        <div key={section.group}>
          <GroupHeading
            title={section.meta.label}
            count={section.items.length}
            extra={
              canWrite ? (
                <Tooltip title="Tambah jabatan baru di grup ini">
                  <Button
                    type="text"
                    size="small"
                    icon={<PlusOutlined />}
                    aria-label={`Tambah jabatan baru di grup ${section.meta.label}`}
                    onClick={onAddPosition}
                  />
                </Tooltip>
              ) : null
            }
          />

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))',
              gap: 12,
            }}
          >
            {section.items.map((position) => {
              const holders = byPosition.get(position.id) ?? []
              const primary = holders.find((h) => h.is_primary)
              const others = holders.filter((h) => !h.is_primary)
              const lead = primary ?? others[0]
              const rest = holders.filter((h) => h.id !== lead?.id)
              const name = lead?.employees?.name
              const meta = lead
                ? [
                    lead.decree_no ? `SK ${lead.decree_no}` : null,
                    lead.started_at ? `sejak ${formatDate(lead.started_at)}` : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')
                : null

              const menuItems = [
                ...(canWrite
                  ? [
                      {
                        key: 'edit-position',
                        icon: <EditOutlined />,
                        label: 'Ubah jabatan',
                        onClick: () => onEditPosition(position),
                      },
                      {
                        key: 'add-holder',
                        icon: <UserAddOutlined />,
                        label: lead ? 'Tambah pemegang lain' : 'Tetapkan pemegang',
                        onClick: () => onAssign(position),
                      },
                    ]
                  : []),
                ...(lead
                  ? [
                      {
                        key: 'edit-holder',
                        icon: <UserSwitchOutlined />,
                        label: 'Ubah masa jabatan pemegang',
                        onClick: () => onEdit(lead),
                      },
                    ]
                  : []),
                ...(lead && !primary && canWrite
                  ? [
                      {
                        key: 'set-primary',
                        icon: <SafetyCertificateOutlined />,
                        label: 'Jadikan pemegang utama',
                        onClick: () => onSetPrimary(lead),
                      },
                    ]
                  : []),
              ]

              return (
                <article
                  key={position.id}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 10,
                    minWidth: 0,
                    padding: 12,
                    borderRadius: 12,
                    border: `1px solid ${token.colorBorderSecondary}`,
                    background: token.colorBgContainer,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: 6 }}>
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                        <span style={{ fontSize: 13.5, fontWeight: 600, lineHeight: 1.3 }}>
                          {position.label}
                        </span>
                        {position.is_signing && (
                          <Tooltip title="Berwenang menandatangani dokumen resmi">
                            <SafetyCertificateOutlined
                              aria-label="Berwenang menandatangani"
                              style={{ color: token.colorPrimary, fontSize: 11.5, flexShrink: 0 }}
                            />
                          </Tooltip>
                        )}
                      </div>
                      {position.description && (
                        <Typography.Paragraph
                          type="secondary"
                          title={position.description}
                          style={{
                            margin: '2px 0 0',
                            fontSize: 11.5,
                            lineHeight: 1.45,
                            display: '-webkit-box',
                            WebkitLineClamp: 2,
                            WebkitBoxOrient: 'vertical',
                            overflow: 'hidden',
                          }}
                        >
                          {position.description}
                        </Typography.Paragraph>
                      )}
                    </div>
                    {canWrite && menuItems.length > 0 && (
                      <Dropdown menu={{ items: menuItems }} trigger={['click']} placement="bottomRight">
                        <Button
                          type="text"
                          size="small"
                          icon={<MoreOutlined />}
                          aria-label={`Aksi lain untuk jabatan ${position.label}`}
                          style={{ flexShrink: 0 }}
                        />
                      </Dropdown>
                    )}
                  </div>

                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      minWidth: 0,
                      marginTop: 'auto',
                      paddingTop: 10,
                      borderTop: `1px dashed ${token.colorBorderSecondary}`,
                    }}
                  >
                    <span
                      aria-hidden="true"
                      title={primary ? 'Pemegang utama' : 'Belum ada pemegang utama'}
                      style={{
                        width: 7,
                        height: 7,
                        flexShrink: 0,
                        borderRadius: '50%',
                        background: primary ? token.colorPrimary : 'transparent',
                        border: primary ? 'none' : `1.5px solid ${token.colorTextQuaternary}`,
                      }}
                    />
                    <div style={{ minWidth: 0, flex: 1 }}>
                      {name ? (
                        <>
                          {canWrite && lead ? (
                            <Typography.Link
                              onClick={() => onEdit(lead)}
                              title="Ubah masa jabatan pemegang"
                              style={{ fontSize: 12.5, fontWeight: 600 }}
                            >
                              {name}
                            </Typography.Link>
                          ) : (
                            <span style={{ fontSize: 12.5, fontWeight: 600 }}>{name}</span>
                          )}
                          <div
                            style={{
                              fontSize: 11,
                              color: token.colorTextTertiary,
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                            }}
                            title={
                              rest.length > 0
                                ? rest.map((h) => h.employees?.name ?? '-').join(', ')
                                : undefined
                            }
                          >
                            {meta ? `${meta} · ` : ''}
                            {primary ? 'pemegang utama' : 'belum ditandai utama'}
                            {rest.length > 0 && ` · +${rest.length} lainnya`}
                          </div>
                        </>
                      ) : (
                        <span style={{ fontSize: 12.5, color: token.colorTextTertiary }}>
                          Belum ditetapkan
                        </span>
                      )}
                    </div>

                    {canWrite &&
                      (!lead ? (
                        <Button size="small" type="primary" ghost onClick={() => onAssign(position)}>
                          Tetapkan
                        </Button>
                      ) : primary ? (
                        <Tooltip title="Tambah pemegang lain">
                          <Button
                            size="small"
                            type="text"
                            icon={<PlusOutlined />}
                            aria-label={`Tambah pemegang untuk ${position.label}`}
                            onClick={() => onAssign(position)}
                          />
                        </Tooltip>
                      ) : (
                        <Button
                          size="small"
                          type="primary"
                          ghost
                          loading={markingPrimary === lead.id}
                          onClick={() => onSetPrimary(lead)}
                        >
                          Jadikan utama
                        </Button>
                      ))}
                  </div>
                </article>
              )
            })}
          </div>
        </div>
      ))}

      <Typography.Text type="secondary" style={{ fontSize: 11.5, lineHeight: 1.5 }}>
        <InfoCircleOutlined aria-hidden="true" /> Nama pemegang utama bertanda{' '}
        <SafetyCertificateOutlined aria-label="berwenang menandatangani" /> dipakai sebagai
        penanda tangan rapor dan surat resmi
        {academicYearName ? ` TA ${academicYearName}` : ''}.
      </Typography.Text>
    </div>
  )
}

function formatDate(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })
}
