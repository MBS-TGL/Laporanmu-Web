import { useMemo, useState } from 'react'
import {
  Alert,
  App,
  Button,
  Card,
  Col,
  Empty,
  Row,
  Space,
  Tag,
  Typography,
  theme,
} from 'antd'
import {
  NotificationOutlined,
  ReloadOutlined,
  WhatsAppOutlined,
} from '@ant-design/icons'
import { waLink } from '../../../shared/utils/wa'
import { useRbac } from '../../../shared/rbac/useRbac'
import { useAdmissions, usePublishAdmissionAnnouncement } from '../hooks'
import { groupByBatch } from '../admissionPipeline'
import { stageMeta, type Admission } from '../types'

function acceptanceMessage(row: Admission): string {
  return (
    `Assalamu'alaikum Bpk/Ibu ${row.parent_name ?? ''}`.trim() +
    `\n\nAnanda ${row.full_name} (${row.registration_number}) dinyatakan DITERIMA di PPDB.` +
    '\n\nSilakan melakukan daftar ulang sesuai jadwal sekolah. Terima kasih.'
  )
}

export function AnnouncementTab() {
  const { token } = theme.useToken()
  const { message } = App.useApp()
  const { can } = useRbac()
  const [publishingBatch, setPublishingBatch] = useState<string | null>(null)
  const admissionsQuery = useAdmissions({})
  const publishMutation = usePublishAdmissionAnnouncement()
  const canAnnounce = can('announcements:create')

  const batches = useMemo(() => groupByBatch(admissionsQuery.data ?? []), [admissionsQuery.data])

  const publish = (batch: string, accepted: Admission[], rejected: Admission[], selection: Admission[]) => {
    const label = batch === 'Tanpa gelombang' ? '' : ` ${batch}`
    const lines = [
      `Hasil seleksi PPDB${label} telah diumumkan.`,
      '',
      `Diterima (${accepted.length}):`,
      ...(accepted.length > 0
        ? accepted.map((row) => `- ${row.full_name} (${row.registration_number})`)
        : ['- Belum ada']),
    ]
    if (selection.length > 0) {
      lines.push('', `Masih dalam proses seleksi (${selection.length}):`)
      lines.push(...selection.map((row) => `- ${row.full_name} (${row.registration_number})`))
    }
    if (rejected.length > 0) {
      lines.push('', `Tidak diterima (${rejected.length}):`)
      lines.push(...rejected.map((row) => `- ${row.full_name} (${row.registration_number})`))
    }
    lines.push('', 'Silakan menghubungi panitia PPDB untuk informasi daftar ulang.')
    setPublishingBatch(batch)
    publishMutation.mutate(
      {
        batch: batch === 'Tanpa gelombang' ? '' : batch,
        body: lines.join('\n'),
      },
      {
        onSuccess: () => message.success('Pengumuman PPDB diterbitkan'),
        onError: (err: Error) => message.error(err.message || 'Gagal menerbitkan pengumuman'),
        onSettled: () => setPublishingBatch(null),
      },
    )
  }

  return (
    <div>
      <Space wrap size={[8, 8]} style={{ marginBottom: 14 }}>
        <Button
          icon={<ReloadOutlined />}
          loading={admissionsQuery.isFetching}
          onClick={() => void admissionsQuery.refetch()}
        >
          Muat Ulang
        </Button>
        {!canAnnounce && (
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            Akun ini tidak punya izin menerbitkan pengumuman.
          </Typography.Text>
        )}
      </Space>

      {admissionsQuery.isError && (
        <Alert
          type="error"
          showIcon
          message="Gagal memuat data pengumuman PPDB"
          description={
            admissionsQuery.error instanceof Error
              ? admissionsQuery.error.message
              : 'Pastikan migrasi 0175 sudah dijalankan.'
          }
          style={{ marginBottom: 12 }}
        />
      )}

      {admissionsQuery.isPending ? (
        <Card loading />
      ) : batches.length === 0 ? (
        <Card>
          <Empty description="Belum ada pendaftar PPDB" />
        </Card>
      ) : (
        <Row gutter={[12, 12]}>
          {batches.map((group) => (
            <Col key={group.batch} xs={24} xl={12}>
              <Card
                title={
                  <Space wrap size={[6, 6]}>
                    <span>{group.batch === 'Tanpa gelombang' ? 'Tanpa gelombang' : group.batch}</span>
                    <Tag>{group.total} pendaftar</Tag>
                  </Space>
                }
                extra={
                  <Button
                    size="small"
                    icon={<NotificationOutlined />}
                    disabled={!canAnnounce}
                    loading={publishMutation.isPending && publishingBatch === group.batch}
                    onClick={() =>
                      publish(group.batch, group.accepted, group.rejected, group.selection)
                    }
                  >
                    Terbitkan
                  </Button>
                }
              >
                <Space wrap size={[6, 6]} style={{ marginBottom: 12 }}>
                  <Tag color="green">Diterima {group.accepted.length}</Tag>
                  <Tag color="cyan">Seleksi {group.selection.length}</Tag>
                  <Tag color="red">Ditolak {group.rejected.length}</Tag>
                  <Tag color="blue">Baru {group.registered.length}</Tag>
                  <Tag color="purple">Daftar Ulang {group.enrolled.length}</Tag>
                </Space>

                {group.accepted.length === 0 && group.rejected.length === 0 ? (
                  <Typography.Paragraph type="secondary" style={{ marginBottom: 0 }}>
                    Belum ada hasil seleksi pada gelombang ini.
                  </Typography.Paragraph>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {group.accepted.map((row) => (
                      <div
                        key={row.id}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: 8,
                          paddingBottom: 8,
                          borderBottom: `1px solid ${token.colorBorderSecondary}`,
                        }}
                      >
                        <div style={{ minWidth: 0 }}>
                          <Typography.Text strong style={{ display: 'block' }} ellipsis>
                            {row.full_name}
                          </Typography.Text>
                          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                            {row.registration_number} · wali: {row.parent_name ?? '—'}
                          </Typography.Text>
                        </div>
                        <Space size={4} wrap>
                          <Tag color={stageMeta(row.stage).color}>{stageMeta(row.stage).label}</Tag>
                          {row.parent_phone && (
                            <Button
                              size="small"
                              icon={<WhatsAppOutlined />}
                              onClick={() =>
                                window.open(
                                  waLink(row.parent_phone ?? '', acceptanceMessage(row)),
                                  '_blank',
                                  'noopener',
                                )
                              }
                            >
                              WA
                            </Button>
                          )}
                        </Space>
                      </div>
                    ))}
                    {group.rejected.map((row) => (
                      <div key={row.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                        <Typography.Text type="secondary" ellipsis>
                          {row.full_name} · {row.registration_number}
                        </Typography.Text>
                        <Tag color="red" style={{ marginInlineEnd: 0 }}>
                          Ditolak
                        </Tag>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </Col>
          ))}
        </Row>
      )}
    </div>
  )
}
