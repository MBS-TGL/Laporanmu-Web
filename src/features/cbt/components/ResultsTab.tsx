import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Alert, Button, Card, Empty, Grid, Table, theme, type TableColumnsType } from 'antd'
import { CardList } from '../../../shared/components/CardList'
import { fetchAllCbtAttempts, fetchCbtExams } from '../api'
import type { CbtExam } from '../types'

interface ResultRow {
  key: string
  title: string
  className: string
  participants: number
  submitted: number
  grading: number
  average: number | null
}

/**
 * Rekap hasil lintas ujian. Sesi Ujian memantau satu ujian lewat drawer;
 * tab ini menjawab "bagaimana hasil semua ujian" tanpa membuka satu per satu.
 */
export function ResultsTab() {
  const { token } = theme.useToken()
  const screens = Grid.useBreakpoint()
  const isMobile = !screens.md

  const examsQuery = useQuery({ queryKey: ['cbt', 'exams'], queryFn: fetchCbtExams })
  const attemptsQuery = useQuery({
    queryKey: ['cbt', 'attempts', 'all'],
    queryFn: fetchAllCbtAttempts,
  })

  const rows = useMemo<ResultRow[]>(() => {
    const attempts = attemptsQuery.data ?? []
    const byExam = new Map<string, { total: number; submitted: number; grading: number; scores: number[] }>()
    for (const attempt of attempts) {
      let bucket = byExam.get(attempt.exam_id)
      if (!bucket) {
        bucket = { total: 0, submitted: 0, grading: 0, scores: [] }
        byExam.set(attempt.exam_id, bucket)
      }
      bucket.total += 1
      if (attempt.status === 'submitted') bucket.submitted += 1
      if (attempt.status === 'grading') bucket.grading += 1
      if (typeof attempt.score === 'number') bucket.scores.push(attempt.score)
    }

    return (examsQuery.data ?? []).map((exam: CbtExam) => {
      const bucket = byExam.get(exam.id)
      const scores = bucket?.scores ?? []
      return {
        key: exam.id,
        title: exam.title,
        className: exam.class_subject?.class?.name ?? '—',
        participants: bucket?.total ?? 0,
        submitted: bucket?.submitted ?? 0,
        grading: bucket?.grading ?? 0,
        average:
          scores.length > 0
            ? Math.round((scores.reduce((sum, value) => sum + value, 0) / scores.length) * 100) / 100
            : null,
      }
    })
  }, [examsQuery.data, attemptsQuery.data])

  const loading = examsQuery.isPending || attemptsQuery.isPending
  // Tanpa cabang ini, kegagalan query tampil sebagai "Belum ada sesi ujian"
  // (rows kosong), jadi guru mengira ujiannya memang tidak ada padahal
  // permintaannya gagal. UI-PATTERN §10.
  const loadError = examsQuery.error ?? attemptsQuery.error

  const columns: TableColumnsType<ResultRow> = [
    { title: 'Ujian', dataIndex: 'title', key: 'title' },
    {
      title: 'Kelas',
      dataIndex: 'className',
      key: 'className',
      width: 160,
      responsive: ['md'],
    },
    {
      title: 'Peserta',
      dataIndex: 'participants',
      key: 'participants',
      width: 100,
      align: 'right',
      render: (v: number) => <span style={{ fontVariantNumeric: 'tabular-nums' }}>{v}</span>,
    },
    {
      title: 'Selesai',
      dataIndex: 'submitted',
      key: 'submitted',
      width: 100,
      align: 'right',
      render: (v: number) => <span style={{ fontVariantNumeric: 'tabular-nums' }}>{v}</span>,
    },
    {
      title: 'Menunggu nilai',
      dataIndex: 'grading',
      key: 'grading',
      width: 140,
      align: 'right',
      render: (v: number) => (
        <span
          style={{
            fontVariantNumeric: 'tabular-nums',
            color: v > 0 ? token.colorWarningTextActive : undefined,
          }}
        >
          {v}
        </span>
      ),
    },
    {
      title: 'Rata-rata',
      dataIndex: 'average',
      key: 'average',
      width: 110,
      align: 'right',
      render: (v: number | null) => (
        <span style={{ fontVariantNumeric: 'tabular-nums' }}>{v ?? '—'}</span>
      ),
    },
  ]

  return (
    <Card styles={{ body: { padding: 16 } }}>
      {loadError ? (
        <Alert
          type="error"
          showIcon
          message="Gagal memuat hasil ujian"
          description={(loadError as Error)?.message}
          action={
            <Button
              size="small"
              onClick={() => {
                void examsQuery.refetch()
                void attemptsQuery.refetch()
              }}
            >
              Coba lagi
            </Button>
          }
        />
      ) : isMobile ? (
        <CardList
          flush
          items={rows}
          loading={loading}
          getKey={(row) => row.key}
          pagination={{ pageSize: 15 }}
          emptyText={
            <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Belum ada sesi ujian" />
          }
          renderRow={(row) => (
            <div style={{ display: 'grid', gap: 4, padding: '10px 0' }}>
              <span style={{ fontWeight: 600 }}>{row.title}</span>
              <span style={{ fontSize: 12.5, color: token.colorTextSecondary }}>
                {row.className} · {row.participants} peserta · {row.submitted} selesai
              </span>
              <span style={{ fontSize: 12.5 }}>
                Rata-rata {row.average ?? '—'}
                {row.grading > 0 ? ` · ${row.grading} menunggu nilai` : ''}
              </span>
            </div>
          )}
        />
      ) : (
        <Table<ResultRow>
          rowKey="key"
          size="small"
          columns={columns}
          dataSource={rows}
          loading={loading}
          scroll={{ x: true }}
          pagination={{ pageSize: 25, showSizeChanger: false }}
          locale={{
            emptyText: (
              <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Belum ada sesi ujian" />
            ),
          }}
        />
      )}
    </Card>
  )
}
