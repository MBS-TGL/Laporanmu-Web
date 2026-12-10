import { useMemo, useState } from 'react'
import {
  Alert,
  App,
  Button,
  Card,
  Col,
  Empty,
  Row,
  Select,
  Skeleton,
  Space,
  Tag,
  Typography,
  theme,
} from 'antd'
import { BulbOutlined, ReloadOutlined, TeamOutlined, WarningOutlined } from '@ant-design/icons'
import { PageHeader } from '../../shared/components/PageHeader'
import { StatChip } from '../../shared/components/StatChip'
import { useClassesBrief } from '../students/hooks'
import { useStudentDetail } from '../students/useStudentDetail'
import { useStudentWarnings } from './hooks'
import { MaintenanceDueCard } from './MaintenanceDueCard'
import { countBySeverity, severityLabel, severityOf, sortWarnings } from './severity'

const DAY_OPTIONS = [
  { value: 30, label: '30 hari terakhir' },
  { value: 60, label: '60 hari terakhir' },
  { value: 90, label: '90 hari terakhir' },
]

const SEVERITY_COLOR = {
  high: 'red',
  medium: 'gold',
  low: 'blue',
} as const

export function WarningsPage() {
  const { token } = theme.useToken()
  const { message } = App.useApp()
  const { open } = useStudentDetail()
  const [days, setDays] = useState(30)
  const [classIds, setClassIds] = useState<string[]>([])
  const classesQuery = useClassesBrief()
  const query = useStudentWarnings({ days, classIds })

  const rows = useMemo(() => sortWarnings(query.data ?? []), [query.data])
  const counts = useMemo(() => countBySeverity(rows), [rows])

  const onFollowUp = (studentId: string) => {
    open(studentId)
    message.info('Buka tab Bimbingan Konseling untuk mencatat tindak lanjut')
  }

  return (
    <div>
      <PageHeader
        title="Peringatan Dini"
        subtitle="Santri yang perlu perhatian dari absensi, poin, nilai, kesehatan, dan izin"
        extra={
          <Button
            icon={<ReloadOutlined />}
            loading={query.isFetching}
            onClick={() => void query.refetch()}
          >
            Muat ulang
          </Button>
        }
      />

      <Space wrap size={[8, 8]} style={{ marginBottom: 12 }}>
        <StatChip
          icon={<WarningOutlined />}
          label="Perlu perhatian"
          value={rows.length}
          color="rose"
          loading={query.isPending}
        />
        <StatChip icon={<TeamOutlined />} label="Kritis" value={counts.high} color="amber" loading={query.isPending} />
        <StatChip
          icon={<BulbOutlined />}
          label="Pantau"
          value={counts.low}
          color="sky"
          loading={query.isPending}
        />
      </Space>

      <MaintenanceDueCard />

      <Space wrap size={[10, 10]} style={{ marginBottom: 14 }}>
        <Select
          value={days}
          onChange={setDays}
          options={DAY_OPTIONS}
          style={{ minWidth: 170 }}
          aria-label="Rentang hari"
        />
        <Select
          mode="multiple"
          allowClear
          value={classIds}
          onChange={setClassIds}
          placeholder="Semua kelas"
          options={(classesQuery.data ?? []).map((item) => ({ value: item.id, label: item.name }))}
          style={{ minWidth: 220 }}
          maxTagCount="responsive"
          aria-label="Filter kelas"
        />
      </Space>

      {query.isError && (
        <Alert
          type="error"
          showIcon
          message="Gagal memuat peringatan"
          description={
            query.error instanceof Error
              ? query.error.message
              : 'Pastikan migrasi 0084 sudah dijalankan.'
          }
          action={
            <Button size="small" onClick={() => void query.refetch()}>
              Coba lagi
            </Button>
          }
          style={{ marginBottom: 12 }}
        />
      )}

      {query.isPending ? (
        <Card>
          <Skeleton active paragraph={{ rows: 6 }} />
        </Card>
      ) : rows.length === 0 ? (
        <Card>
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description="Tidak ada santri yang melewati ambang pada rentang ini"
          >
            <Typography.Paragraph type="secondary" style={{ fontSize: 12, marginBottom: 0 }}>
              Ambang default: kehadiran di bawah 85%, poin di bawah -20, rata-rata nilai di bawah
              65, kunjungan kesehatan lebih dari 3, izin lewat tenggat.
            </Typography.Paragraph>
          </Empty>
        </Card>
      ) : (
        <Row gutter={[10, 10]}>
          {rows.map((row) => {
            const severity = severityOf(row.risk_score)
            return (
              <Col key={row.student_id} xs={24} xl={12}>
                <Card styles={{ body: { padding: 14 } }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}>
                    <div style={{ minWidth: 0 }}>
                      <Typography.Text strong ellipsis style={{ display: 'block' }}>
                        {row.student_name}
                      </Typography.Text>
                      <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                        {row.class_name ?? 'Tanpa kelas'}
                        {row.dorm_name ? ` · ${row.dorm_name}` : ''}
                      </Typography.Text>
                    </div>
                    <Tag color={SEVERITY_COLOR[severity]} style={{ marginInlineEnd: 0, height: 24 }}>
                      {severityLabel(row.risk_score)}
                    </Tag>
                  </div>

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
                    {row.reasons.map((reason) => (
                      <Tag key={reason} style={{ borderRadius: 999, fontSize: 11.5 }}>
                        {reason}
                      </Tag>
                    ))}
                  </div>

                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginTop: 12,
                      gap: 8,
                      flexWrap: 'wrap',
                      borderTop: `1px solid ${token.colorBorderSecondary}`,
                      paddingTop: 10,
                    }}
                  >
                    <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                      Skor {row.risk_score}
                      {row.attendance_recorded === 0
                        ? ` · tidak ada absensi dalam ${days} hari`
                        : ''}
                    </Typography.Text>
                    <Button size="small" onClick={() => onFollowUp(row.student_id)}>
                      Tindak lanjut
                    </Button>
                  </div>
                </Card>
              </Col>
            )
          })}
        </Row>
      )}

      <Typography.Paragraph type="secondary" style={{ fontSize: 12, marginTop: 12 }}>
        Ambang disimpan di pengaturan aplikasi (kunci <code>warning.thresholds</code>) dan bisa
        diubah tanpa deploy.
      </Typography.Paragraph>
    </div>
  )
}
