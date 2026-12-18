import { useMemo, useState } from 'react'
import {
  Alert,
  Button,
  Card,
  Checkbox,
  Col,
  Empty,
  Input,
  Progress,
  Row,
  Space,
  Switch,
  Tag,
  Typography,
  theme,
} from 'antd'
import {
  CheckCircleOutlined,
  ReloadOutlined,
  SearchOutlined,
  SwapOutlined,
} from '@ant-design/icons'
import { usePermissions } from '../../../shared/hooks/useProfile'
import { useAdmissions, useUpdateAdmissionRecheck } from '../hooks'
import { nextRecheckPatch, recheckProgress } from '../admissionPipeline'
import { ConvertModal } from '../components/ConvertModal'
import { RECHECK_DOCS, stageMeta, type Admission, type RecheckDocKey } from '../types'

export function RecheckTab() {
  const { token } = theme.useToken()
  const { canWrite } = usePermissions()
  const [search, setSearch] = useState('')
  const [convertTarget, setConvertTarget] = useState<Admission | null>(null)
  const admissionsQuery = useAdmissions({})
  const recheckMutation = useUpdateAdmissionRecheck()

  const rows = useMemo(() => {
    const term = search.trim().toLowerCase()
    return (admissionsQuery.data ?? [])
      .filter((row) => row.stage === 'accepted' || row.stage === 'enrolled')
      .filter(
        (row) =>
          !term ||
          row.full_name.toLowerCase().includes(term) ||
          row.registration_number.toLowerCase().includes(term),
      )
      .sort((a, b) => a.full_name.localeCompare(b.full_name))
  }, [admissionsQuery.data, search])

  const updateRow = (admission: Admission, change: { docKey?: RecheckDocKey; checked?: boolean; feePaid?: boolean }) => {
    const patch = nextRecheckPatch(admission, change)
    recheckMutation.mutate({ id: admission.id, patch })
  }

  return (
    <div>
      <Space wrap size={[8, 8]} style={{ marginBottom: 14 }}>
        <Input
          allowClear
          prefix={<SearchOutlined />}
          placeholder="Cari nama atau nomor pendaftaran"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{ width: 280, maxWidth: '100%' }}
        />
        <Button
          icon={<ReloadOutlined />}
          loading={admissionsQuery.isFetching}
          onClick={() => void admissionsQuery.refetch()}
        >
          Muat Ulang
        </Button>
      </Space>

      {admissionsQuery.isError && (
        <Alert
          type="error"
          showIcon
          message="Gagal memuat data daftar ulang"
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
      ) : rows.length === 0 ? (
        <Card>
          <Empty description="Belum ada pendaftar berstatus Diterima atau Daftar Ulang" />
        </Card>
      ) : (
        <Row gutter={[12, 12]}>
          {rows.map((admission) => {
            const progress = recheckProgress(admission)
            const docs = admission.recheck_docs ?? {}
            const stage = stageMeta(admission.stage)
            const converted = Boolean(admission.converted_student_id)
            return (
              <Col key={admission.id} xs={24} lg={12}>
                <Card>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, marginBottom: 10 }}>
                    <div style={{ minWidth: 0 }}>
                      <Typography.Text strong style={{ display: 'block' }} ellipsis>
                        {admission.full_name}
                      </Typography.Text>
                      <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                        {admission.registration_number}
                        {admission.batch ? ` · ${admission.batch}` : ''}
                      </Typography.Text>
                    </div>
                    <Space wrap size={[4, 4]}>
                      <Tag color={stage.color}>{stage.label}</Tag>
                      {converted && <Tag color="green">Sudah dikonversi</Tag>}
                    </Space>
                  </div>

                  <div style={{ marginBottom: 12 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
                      <span>Kelengkapan daftar ulang</span>
                      <Typography.Text strong style={{ fontSize: 12 }}>
                        {progress.checked}/{progress.totalDocs} dokumen
                        {progress.feePaid ? ' · administrasi lunas' : ' · administrasi belum lunas'}
                      </Typography.Text>
                    </div>
                    <Progress
                      percent={progress.pct}
                      size="small"
                      showInfo={false}
                      strokeColor={progress.complete ? token.colorSuccess : token.colorPrimary}
                      aria-label={`Kelengkapan daftar ulang ${progress.pct} persen`}
                    />
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 12 }}>
                    {RECHECK_DOCS.map((doc) => (
                      <Checkbox
                        key={doc.key}
                        checked={Boolean(docs[doc.key])}
                        disabled={!canWrite || recheckMutation.isPending}
                        onChange={(e) => updateRow(admission, { docKey: doc.key, checked: e.target.checked })}
                      >
                        {doc.label}
                      </Checkbox>
                    ))}
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 4 }}>
                      <Switch
                        size="small"
                        checked={Boolean(admission.recheck_fee_paid)}
                        disabled={!canWrite || recheckMutation.isPending}
                        onChange={(checked) => updateRow(admission, { feePaid: checked })}
                      />
                      <Typography.Text style={{ fontSize: 13 }}>
                        Biaya administrasi sudah lunas
                      </Typography.Text>
                    </div>
                  </div>

                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 8,
                      flexWrap: 'wrap',
                      borderTop: `1px solid ${token.colorBorderSecondary}`,
                      paddingTop: 10,
                    }}
                  >
                    <Typography.Text
                      type={progress.complete ? undefined : 'secondary'}
                      style={{ fontSize: 12 }}
                    >
                      {progress.complete ? (
                        <span style={{ color: token.colorSuccess }}>
                          <CheckCircleOutlined /> Daftar ulang lengkap
                        </span>
                      ) : (
                        'Lengkapi dokumen dan administrasi sebelum konversi.'
                      )}
                    </Typography.Text>
                    {canWrite && !converted && (
                      <Button
                        type="primary"
                        size="small"
                        icon={<SwapOutlined />}
                        onClick={() => setConvertTarget(admission)}
                      >
                        Konversi ke Santri
                      </Button>
                    )}
                  </div>
                </Card>
              </Col>
            )
          })}
        </Row>
      )}

      <ConvertModal
        open={Boolean(convertTarget)}
        admission={convertTarget}
        onClose={() => setConvertTarget(null)}
        onConverted={() => {
          void admissionsQuery.refetch()
        }}
      />
    </div>
  )
}
