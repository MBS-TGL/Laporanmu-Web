import { useMemo, useState } from 'react'
import { Alert, Button, Card, Grid, Input, Space, Table, Tag, Typography } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { ReloadOutlined, SearchOutlined, SolutionOutlined } from '@ant-design/icons'
import dayjs from 'dayjs'
import { CardList, CardRow } from '../../../shared/components/CardList'
import { StatChip } from '../../../shared/components/StatChip'
import { usePermissions } from '../../../shared/hooks/useProfile'
import { useTablePagination } from '../../../shared/hooks/useTablePagination'
import { useAdmissions, useAdmissionTests } from '../hooks'
import { rankAdmissions, testOfType, type RankedAdmission } from '../admissionPipeline'
import { SelectionModal } from '../components/SelectionModal'
import {
  TEST_STATUS_META,
  stageMeta,
  type Admission,
  type AdmissionTest,
} from '../types'

function TestCell({ test }: { test?: AdmissionTest }) {
  if (!test) {
    return <Typography.Text type="secondary">Belum diatur</Typography.Text>
  }
  const meta = TEST_STATUS_META[test.status]
  return (
    <div>
      <Typography.Text style={{ fontSize: 12.5 }}>
        {dayjs(test.scheduled_date).format('DD MMM YYYY')}
      </Typography.Text>
      <div style={{ marginTop: 2, display: 'flex', flexWrap: 'wrap', gap: 4 }}>
        <Tag color={meta.color} style={{ marginInlineEnd: 0 }}>
          {meta.label}
        </Tag>
        {test.score !== null && <Tag color="blue">{test.score}</Tag>}
      </div>
    </div>
  )
}

export function SelectionTab() {
  const screens = Grid.useBreakpoint()
  const isMobile = !screens.md
  const { canWrite } = usePermissions()
  const [search, setSearch] = useState('')
  const [editTarget, setEditTarget] = useState<{ admission: Admission; tests: AdmissionTest[] } | null>(null)
  const admissionsQuery = useAdmissions({})
  const testsQuery = useAdmissionTests()

  const rows = useMemo(() => {
    const ranked = rankAdmissions(admissionsQuery.data ?? [], testsQuery.data ?? [])
    const term = search.trim().toLowerCase()
    if (!term) return ranked
    return ranked.filter(
      (row) =>
        row.admission.full_name.toLowerCase().includes(term) ||
        row.admission.registration_number.toLowerCase().includes(term) ||
        (row.admission.batch ?? '').toLowerCase().includes(term),
    )
  }, [admissionsQuery.data, testsQuery.data, search])

  const pg = useTablePagination(rows.length, { label: 'pendaftar' })

  const stats = useMemo(() => {
    const scored = rows.filter((row) => row.average !== null)
    const highest = scored.reduce((max, row) => Math.max(max, row.average ?? 0), 0)
    return {
      total: rows.length,
      scored: scored.length,
      highest,
    }
  }, [rows])

  const columns: ColumnsType<RankedAdmission> = [
    {
      title: 'Peringkat',
      key: 'rank',
      width: 90,
      render: (_value, row) =>
        row.rank !== null ? (
          <Tag color={row.rank <= 3 ? 'gold' : 'default'}>#{row.rank}</Tag>
        ) : (
          <Typography.Text type="secondary">—</Typography.Text>
        ),
    },
    {
      title: 'Pendaftar',
      key: 'name',
      render: (_value, row) => {
        const meta = stageMeta(row.admission.stage)
        return (
          <div style={{ minWidth: 0 }}>
            <Typography.Text strong>{row.admission.full_name}</Typography.Text>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, alignItems: 'center' }}>
              <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                {row.admission.registration_number}
              </Typography.Text>
              <Tag color={meta.color} style={{ marginInlineEnd: 0 }}>
                {meta.label}
              </Tag>
              {row.admission.batch && (
                <Tag style={{ marginInlineEnd: 0 }}>{row.admission.batch}</Tag>
              )}
            </div>
          </div>
        )
      },
    },
    {
      title: 'Tes Tulis',
      key: 'tes',
      width: 150,
      render: (_value, row) => <TestCell test={testOfType(row.tests, 'tes')} />,
    },
    {
      title: 'Wawancara',
      key: 'wawancara',
      width: 150,
      render: (_value, row) => <TestCell test={testOfType(row.tests, 'wawancara')} />,
    },
    {
      title: 'Rata-rata',
      key: 'average',
      width: 100,
      align: 'right',
      render: (_value, row) =>
        row.average !== null ? (
          <Typography.Text strong style={{ fontVariantNumeric: 'tabular-nums' }}>
            {row.average}
          </Typography.Text>
        ) : (
          <Typography.Text type="secondary">—</Typography.Text>
        ),
    },
    {
      title: '',
      key: 'action',
      width: 110,
      align: 'right',
      render: (_value, row) => (
        <Button
          size="small"
          icon={<SolutionOutlined />}
          disabled={!canWrite}
          onClick={() => setEditTarget({ admission: row.admission, tests: row.tests })}
        >
          Atur Tes
        </Button>
      ),
    },
  ]

  const loading = admissionsQuery.isPending || testsQuery.isPending
  const error = admissionsQuery.error ?? testsQuery.error

  return (
    <div>
      <Space wrap size={[8, 8]} style={{ marginBottom: 12 }}>
        <StatChip
          icon={<SolutionOutlined />}
          label="Pendaftar"
          value={stats.total}
          color="indigo"
          loading={loading}
        />
        <StatChip
          icon={<SolutionOutlined />}
          label="Sudah dinilai"
          value={stats.scored}
          color="emerald"
          loading={loading}
        />
        <StatChip
          icon={<SolutionOutlined />}
          label="Skor tertinggi"
          value={stats.highest}
          color="amber"
          loading={loading}
        />
      </Space>

      <Space wrap size={[8, 8]} style={{ marginBottom: 14 }}>
        <Input
          allowClear
          prefix={<SearchOutlined />}
          placeholder="Cari nama, nomor, atau gelombang"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value)
            pg.reset()
          }}
          style={{ width: 280, maxWidth: '100%' }}
        />
        <Button
          icon={<ReloadOutlined />}
          loading={admissionsQuery.isFetching || testsQuery.isFetching}
          onClick={() => {
            void admissionsQuery.refetch()
            void testsQuery.refetch()
          }}
        >
          Muat Ulang
        </Button>
      </Space>

      {error && (
        <Alert
          type="error"
          showIcon
          message="Gagal memuat data seleksi"
          description={error instanceof Error ? error.message : 'Pastikan migrasi 0175 sudah dijalankan.'}
          style={{ marginBottom: 12 }}
        />
      )}

      {isMobile ? (
        <CardList<RankedAdmission>
          items={rows}
          getKey={(row) => row.admission.id}
          loading={loading}
          emptyText="Belum ada pendaftar untuk diseleksi."
          pagination={{ page: pg.page, pageSize: pg.pageSize, onPageChange: pg.setPage }}
          renderRow={(row) => {
            const meta = stageMeta(row.admission.stage)
            const tes = testOfType(row.tests, 'tes')
            const wawancara = testOfType(row.tests, 'wawancara')
            return (
              <CardRow
                title={`${row.rank !== null ? `#${row.rank} · ` : ''}${row.admission.full_name}`}
                subtitle={row.admission.registration_number}
                badge={<Tag color={meta.color}>{meta.label}</Tag>}
                fields={[
                  {
                    label: 'Tes Tulis',
                    value: tes
                      ? `${dayjs(tes.scheduled_date).format('DD MMM YYYY')} · ${
                          TEST_STATUS_META[tes.status].label
                        }${tes.score !== null ? ` · ${tes.score}` : ''}`
                      : 'Belum diatur',
                  },
                  {
                    label: 'Wawancara',
                    value: wawancara
                      ? `${dayjs(wawancara.scheduled_date).format('DD MMM YYYY')} · ${
                          TEST_STATUS_META[wawancara.status].label
                        }${wawancara.score !== null ? ` · ${wawancara.score}` : ''}`
                      : 'Belum diatur',
                  },
                  { label: 'Rata-rata', value: row.average !== null ? String(row.average) : '—' },
                ]}
                actions={
                  <Button
                    size="small"
                    icon={<SolutionOutlined />}
                    disabled={!canWrite}
                    onClick={() => setEditTarget({ admission: row.admission, tests: row.tests })}
                  >
                    Atur Tes
                  </Button>
                }
              />
            )
          }}
        />
      ) : (
        <Card>
          <Table<RankedAdmission>
            rowKey={(row) => row.admission.id}
            size="small"
            columns={columns}
            dataSource={rows}
            loading={loading}
            pagination={pg.pagination}
            scroll={{ x: 860 }}
            locale={{ emptyText: 'Belum ada pendaftar untuk diseleksi.' }}
          />
        </Card>
      )}

      <SelectionModal
        open={Boolean(editTarget)}
        admission={editTarget?.admission ?? null}
        tests={editTarget?.tests ?? []}
        onClose={() => setEditTarget(null)}
      />
    </div>
  )
}
