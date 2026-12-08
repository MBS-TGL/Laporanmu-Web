import { useState } from 'react'
import { Button, DatePicker, Grid, Input, Segmented, Space, Spin, Table, Tag, theme } from 'antd'
import { PlusOutlined, ReloadOutlined } from '@ant-design/icons'
import dayjs, { type Dayjs } from 'dayjs'
import type { ColumnsType } from 'antd/es/table'
import { AppModal } from '../../../shared/components/AppModal'
import { CardList, CardRow } from '../../../shared/components/CardList'
import { TabEmpty } from './DetailBehaviorTab'
import { useCareJournals, useSaveCareJournal } from '../../extras/hooks'
import type { CareJournal } from '../../extras/api'

/** Nada catatan — menentukan warna tag, bukan penilaian. */
const TONE_META: Record<string, { label: string; color: string }> = {
  positif: { label: 'Positif', color: 'green' },
  perhatian: { label: 'Perhatian', color: 'orange' },
  insiden: { label: 'Insiden', color: 'red' },
}

interface Props {
  studentId: string
  canWrite: boolean
}

/**
 * Jurnal pengasuhan musyrif — catatan harian pembinaan per santri di asrama.
 * Berbeda dari Bimbingan Konseling (`/counseling`): di sini pencatatan rutin
 * oleh musyrif, bukan sesi konseling terstruktur dengan urgency.
 */
export function DetailCareJournalTab({ studentId, canWrite }: Props) {
  const { token } = theme.useToken()
  const screens = Grid.useBreakpoint()
  const isMobile = !screens.md
  const from = dayjs().subtract(6, 'month').format('YYYY-MM-DD')
  const to = dayjs().add(1, 'day').format('YYYY-MM-DD')
  const query = useCareJournals(from, to, studentId)
  const save = useSaveCareJournal()
  const [open, setOpen] = useState(false)

  const columns: ColumnsType<CareJournal> = [
    {
      title: 'Tanggal',
      dataIndex: 'journal_date',
      width: 110,
      render: (v: string) => dayjs(v).format('DD MMM YYYY'),
    },
    {
      title: 'Nada',
      dataIndex: 'tone',
      width: 110,
      render: (v: string) => {
        const meta = TONE_META[v] ?? TONE_META.positif
        return <Tag color={meta.color}>{meta.label}</Tag>
      },
    },
    { title: 'Catatan', dataIndex: 'summary', ellipsis: true },
    {
      title: 'Tindak lanjut',
      dataIndex: 'follow_up',
      ellipsis: true,
      responsive: ['lg'],
      render: (v: string | null) => v || <span style={{ color: token.colorTextTertiary }}>—</span>,
    },
  ]

  const rows = query.data ?? []

  return (
    <div>
      {rows.length > 0 && !query.isError && (
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: 12,
            gap: 8,
            flexWrap: 'wrap',
          }}
        >
          <span style={{ fontSize: 13, color: token.colorTextSecondary }}>
            Catatan pembinaan harian oleh musyrif (6 bulan terakhir)
          </span>
          {canWrite && (
            <Button size="small" type="primary" icon={<PlusOutlined />} onClick={() => setOpen(true)}>
              Tambah
            </Button>
          )}
        </div>
      )}

      {query.isError ? (
        <TabEmpty
          title="Gagal memuat jurnal pengasuhan"
          description="Catatan pengasuhan tidak bisa diambil saat ini. Periksa koneksi lalu coba lagi."
          actionLabel="Coba lagi"
          actionIcon={<ReloadOutlined />}
          onAction={() => void query.refetch()}
        />
      ) : query.isPending ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: '48px 0' }}>
          <Spin />
        </div>
      ) : rows.length === 0 ? (
        <TabEmpty
          title="Belum ada catatan pengasuhan"
          description="Catatan pembinaan harian musyrif 6 bulan terakhir akan tampil di sini."
          actionLabel={canWrite ? 'Catat pengasuhan' : undefined}
          actionIcon={<PlusOutlined />}
          onAction={canWrite ? () => setOpen(true) : undefined}
        />
      ) : isMobile ? (
        <CardList
          items={rows}
          getKey={(r) => r.id}
          flush
          emptyText="Belum ada catatan pengasuhan"
          renderRow={(row) => {
            const meta = TONE_META[row.tone] ?? TONE_META.positif
            return (
              <CardRow
                title={dayjs(row.journal_date).format('DD MMM YYYY')}
                badge={
                  <Tag color={meta.color} style={{ marginInlineEnd: 0 }}>
                    {meta.label}
                  </Tag>
                }
                fields={[
                  { label: 'Catatan', value: row.summary || '—' },
                  ...(row.follow_up ? [{ label: 'Tindak lanjut', value: row.follow_up }] : []),
                ]}
              />
            )
          }}
        />
      ) : (
        <Table<CareJournal>
          rowKey="id"
          size="small"
          columns={columns}
          dataSource={rows}
          pagination={false}
          scroll={{ x: 'max-content' }}
        />
      )}

      {open && (
        <CareJournalModal
          saving={save.isPending}
          onClose={() => setOpen(false)}
          onSubmit={(value) =>
            save.mutate(
              { value: { ...value, student_id: studentId, dorm_id: null } },
              { onSuccess: () => setOpen(false) },
            )
          }
        />
      )}
    </div>
  )
}

interface FormValue {
  journal_date: string
  tone: string
  summary: string
  follow_up: string | null
}

interface ModalProps {
  saving: boolean
  onClose: () => void
  onSubmit: (value: FormValue) => void
}

function CareJournalModal({ saving, onClose, onSubmit }: ModalProps) {
  const [date, setDate] = useState<Dayjs>(() => dayjs())
  const [tone, setTone] = useState('positif')
  const [summary, setSummary] = useState('')
  const [followUp, setFollowUp] = useState('')

  return (
    <AppModal
      open
      title="Tambah Catatan Pengasuhan"
      icon={<PlusOutlined />}
      onCancel={onClose}
      onOk={() => {
        if (!summary.trim()) return
        onSubmit({
          journal_date: date.format('YYYY-MM-DD'),
          tone,
          summary: summary.trim(),
          follow_up: followUp.trim() || null,
        })
      }}
      confirmLoading={saving}
      okButtonProps={{ disabled: !summary.trim() }}
      destroyOnHidden
      width={520}
    >
      <Space direction="vertical" size={12} style={{ width: '100%' }}>
        <Space size={8} wrap>
          <DatePicker
            value={date}
            onChange={(d) => d && setDate(d)}
            format="DD MMM YYYY"
            allowClear={false}
          />
          <Segmented
            value={tone}
            onChange={(v) => setTone(String(v))}
            options={Object.entries(TONE_META).map(([value, meta]) => ({
              value,
              label: meta.label,
            }))}
          />
        </Space>
        <Input.TextArea
          rows={3}
          placeholder="Catatan: kondisi, perilaku, atau kejadian yang perlu diketahui"
          value={summary}
          onChange={(e) => setSummary(e.target.value)}
          maxLength={600}
        />
        <Input.TextArea
          rows={2}
          placeholder="Tindak lanjut (opsional)"
          value={followUp}
          onChange={(e) => setFollowUp(e.target.value)}
          maxLength={400}
        />
      </Space>
    </AppModal>
  )
}
