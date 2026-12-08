import { useMemo, useState } from 'react'
import {
  Alert,
  App,
  Button,
  Card,
  Empty,
  Form,
  Grid,
  Input,
  InputNumber,
  Popconfirm,
  Space,
  Table,
  Tag,
  theme,
  type TableColumnsType,
} from 'antd'
import { IdcardOutlined, SafetyOutlined } from '@ant-design/icons'
import { AppModal } from '../../../shared/components/AppModal'
import { StudentSelect } from '../../../shared/components/StudentSelect'
import { StatChip } from '../../../shared/components/StatChip'
import { usePermissions } from '../../../shared/hooks/useProfile'
import { useEntityScope } from '../../entities/hooks'
import {
  useBiometricRetention,
  useConsents,
  useCreateConsent,
  useFaceTemplates,
  useRevokeConsent,
  useSaveBiometricRetention,
} from './hooks'
import type { BiometricConsent } from './api'
import { ConsentsListMobile } from './ConsentsListMobile'

/**
 * Guardrail biometrik. Mesin pengenalan wajah belum aktif; tab ini hanya
 * mengelola persetujuan wali dan menampilkan status template.
 */
export function FaceTab({ active }: { active: boolean }) {
  const { message } = App.useApp()
  const { token } = theme.useToken()
  const { canWrite } = usePermissions()
  const screens = Grid.useBreakpoint()
  const { entityId } = useEntityScope()
  const consentsQuery = useConsents(active)
  const templatesQuery = useFaceTemplates(active)
  const retentionQuery = useBiometricRetention(active)
  const createConsent = useCreateConsent()
  const revoke = useRevokeConsent()
  const saveRetention = useSaveBiometricRetention()

  const [open, setOpen] = useState(false)
  const [studentId, setStudentId] = useState<string | undefined>()
  const [guardianName, setGuardianName] = useState('')
  const [documentUrl, setDocumentUrl] = useState('')
  // Retensi: nilai server sebagai acuan, draf lokal untuk suntingan.
  const savedRetentionDays = retentionQuery.data?.retention_days ?? 365
  const [retentionDraft, setRetentionDraft] = useState<number | null>(null)
  const retentionDays = retentionDraft ?? savedRetentionDays

  const consents = useMemo(() => consentsQuery.data ?? [], [consentsQuery.data])
  const activeConsents = consents.filter((c) => !c.revoked_at)
  const templates = templatesQuery.data ?? []

  // Satu handler cabut untuk tabel dan kartu.
  const handleRevoke = (row: BiometricConsent) => {
    revoke.mutate(row.id, {
      onSuccess: (purged) =>
        message.success(
          purged > 0
            ? `Persetujuan dicabut, ${purged} template wajah dihapus`
            : 'Persetujuan dicabut',
        ),
      onError: (err: Error) => message.error(err.message || 'Gagal mencabut'),
    })
  }

  const columns: TableColumnsType<BiometricConsent> = [
    {
      title: 'Santri',
      key: 'student',
      render: (_, r) => (
        <div>
          <div style={{ fontWeight: 600 }}>{r.students?.name ?? '—'}</div>
          <div style={{ fontSize: 12, color: token.colorTextTertiary }}>
            {r.students?.registration_code ?? '—'} · {r.students?.classes?.name ?? 'Tanpa kelas'}
          </div>
        </div>
      ),
    },
    { title: 'Wali', dataIndex: 'guardian_name', key: 'guardian' },
    {
      title: 'Tanggal',
      dataIndex: 'consent_at',
      key: 'date',
      width: 120,
      render: (v: string) => new Date(v).toLocaleDateString('id-ID'),
    },
    {
      title: 'Status',
      key: 'status',
      width: 110,
      align: 'center',
      render: (_, r) =>
        r.revoked_at ? <Tag>Dicabut</Tag> : <Tag color="success">Aktif</Tag>,
    },
    {
      title: 'Aksi',
      key: 'actions',
      width: 110,
      align: 'right',
      render: (_, r) =>
        r.revoked_at ? null : (
          <Popconfirm
            title="Cabut persetujuan biometrik?"
            description="Template wajah santri ini ikut dihapus permanen."
            okText="Cabut"
            cancelText="Batal"
            onConfirm={() => handleRevoke(r)}
          >
            <Button size="small" danger>
              Cabut
            </Button>
          </Popconfirm>
        ),
    },
  ]

  return (
    <div style={{ display: 'grid', gap: 14 }}>
      <Alert
        type="warning"
        showIcon
        message="Pengenalan wajah belum aktif"
        description="Fitur ini baru menyiapkan data persetujuan wali dan penyimpanan template terenkripsi. Mesin pengenalan wajah tidak dipasang sampai kebijakan retensi dan akses disetujui. Tidak ada foto mentah yang disimpan."
      />

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        <StatChip
          icon={<SafetyOutlined />}
          label="Persetujuan Aktif"
          value={activeConsents.length}
          color="emerald"
          loading={consentsQuery.isPending}
        />
        <StatChip
          icon={<IdcardOutlined />}
          label="Template Terdaftar"
          value={templates.length}
          color="purple"
          loading={templatesQuery.isPending}
        />
      </div>

      <Card style={{ borderColor: token.colorBorderSecondary }}>
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 12,
            alignItems: 'center',
            paddingBottom: 14,
            marginBottom: 14,
            borderBottom: `1px dashed ${token.colorBorderSecondary}`,
          }}
        >
          <span style={{ fontSize: 12.5, color: token.colorTextSecondary, flex: '1 1 260px' }}>
            Pendaftaran wajah memerlukan persetujuan wali tertulis. Template disimpan
            terenkripsi, tanpa foto mentah.
          </span>
          <Button type="primary" icon={<SafetyOutlined />} onClick={() => setOpen(true)}>
            Catat Persetujuan
          </Button>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center', marginBottom: 12 }}>
          <span style={{ fontSize: 12.5, color: token.colorTextSecondary }}>
            Retensi template wajah
          </span>
          <InputNumber
            min={30}
            max={3650}
            step={30}
            style={{ width: 120 }}
            value={retentionDays}
            onChange={(v) => setRetentionDraft(typeof v === 'number' ? v : null)}
            addonAfter="hari"
            disabled={!canWrite}
          />
          <Button
            size="small"
            onClick={() => {
              if (!entityId) {
                message.error('Lembaga aktif belum termuat')
                return
              }
              saveRetention.mutate(
                { entityId, days: retentionDays },
                {
                  onSuccess: () => {
                    message.success('Masa retensi disimpan')
                    setRetentionDraft(null)
                  },
                  onError: (err: Error) => message.error(err.message || 'Gagal menyimpan retensi'),
                },
              )
            }}
            disabled={!canWrite || !entityId || retentionDays === savedRetentionDays}
            loading={saveRetention.isPending}
          >
            Simpan retensi
          </Button>
          <span style={{ fontSize: 12, color: token.colorTextTertiary }}>
            Template yang tidak diperbarui selama masa ini dihapus otomatis.
          </span>
        </div>

        {templatesQuery.isError || consentsQuery.isError ? (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 10,
              padding: '24px 0',
              borderRadius: 10,
              background: token.colorErrorBg,
            }}
          >
            <span style={{ color: token.colorErrorText, fontSize: 13 }}>
              Gagal memuat data biometrik. Periksa koneksi lalu coba lagi.
            </span>
            <Button
              onClick={() => {
                void consentsQuery.refetch()
                void templatesQuery.refetch()
              }}
            >
              Coba lagi
            </Button>
          </div>
        ) : screens.md === false ? (
          <ConsentsListMobile
            rows={consents}
            loading={consentsQuery.isPending}
            onRevoke={handleRevoke}
          />
        ) : (
          <Table<BiometricConsent>
            rowKey="id"
            size="middle"
            columns={columns}
            dataSource={consents}
            loading={consentsQuery.isPending}
            pagination={false}
            scroll={{ x: 'max-content' }}
            locale={{ emptyText: <Empty description="Belum ada persetujuan biometrik" /> }}
          />
        )}
      </Card>

      {open && (
        <AppModal
          open
          title="Catat Persetujuan Wali"
          subtitle="Persetujuan tertulis wajib sebelum data biometrik diproses."
          icon={<SafetyOutlined />}
          onCancel={() => setOpen(false)}
          onOk={() => {
            if (!studentId || !guardianName.trim()) return
            createConsent.mutate(
              {
                student_id: studentId,
                guardian_name: guardianName.trim(),
                document_url: documentUrl.trim() || null,
              },
              {
                onSuccess: () => {
                  message.success('Persetujuan dicatat')
                  setOpen(false)
                  setStudentId(undefined)
                  setGuardianName('')
                  setDocumentUrl('')
                },
                onError: (err: Error) => message.error(err.message || 'Gagal mencatat persetujuan'),
              },
            )
          }}
          okText="Simpan"
          confirmLoading={createConsent.isPending}
          okButtonProps={{ disabled: !studentId || !guardianName.trim() }}
          destroyOnHidden
        >
          <Form layout="vertical">
            <Form.Item label="Santri" required>
              <StudentSelect value={studentId} onChange={setStudentId} />
            </Form.Item>
            <Form.Item label="Nama Wali" required>
              <Input
                value={guardianName}
                onChange={(e) => setGuardianName(e.target.value)}
                placeholder="Nama wali yang memberi persetujuan"
                maxLength={120}
              />
            </Form.Item>
            <Form.Item label="Tautan Dokumen Persetujuan">
              <Input
                value={documentUrl}
                onChange={(e) => setDocumentUrl(e.target.value)}
                placeholder="Opsional, tautan surat persetujuan"
                maxLength={400}
              />
            </Form.Item>
            <Space>
              <Tag color="warning">Wajib kebijakan retensi</Tag>
              <Tag>Admin hanya</Tag>
            </Space>
          </Form>
        </AppModal>
      )}
    </div>
  )
}
