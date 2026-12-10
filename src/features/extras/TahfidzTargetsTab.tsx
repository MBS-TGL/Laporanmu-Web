import { useCallback, useMemo, useState } from 'react'
import { App, Button, Card, Empty, Grid, InputNumber, Progress, Table, Tag, theme } from 'antd'
import { SaveOutlined, StarOutlined } from '@ant-design/icons'
import type { ColumnsType } from 'antd/es/table'
import { useActiveYear } from '../../shared/hooks/useActiveYear'
import { YearSelect } from '../../shared/components/YearSelect'
import { StudentSelect } from '../../shared/components/StudentSelect'
import { useTahfidzTargets, useSaveTahfidzTarget } from './hooks'
import { TahfidzListMobile } from './components/TahfidzListMobile'
import type { TahfidzTarget } from './api'

/**
 * Capaian tahfizh per juz. Target disimpan per santri (atau per kelas) untuk
 * satu tahun ajaran; progres = jumlah juz tuntas dibanding target.
 */
export function TahfidzTargetsTab() {
  const { token } = theme.useToken()
  const { message } = App.useApp()
  const screens = Grid.useBreakpoint()
  const { year, years, setYear } = useActiveYear()
  const yearId = year?.id
  const targetsQuery = useTahfidzTargets(yearId)
  const save = useSaveTahfidzTarget()

  const [newStudent, setNewStudent] = useState<string | undefined>()
  const [newTarget, setNewTarget] = useState<number>(30)

  const rows = targetsQuery.data ?? []

  // Satu handler untuk tabel dan kartu: tandai juz berikutnya yang belum tuntas.
  const markNextJuz = useCallback(
    (row: TahfidzTarget) => {
      const done = new Set(row.completed_juz ?? [])
      const next = Array.from({ length: row.target_juz }, (_, i) => i + 1).find((j) => !done.has(j))
      if (!next) return
      done.add(next)
      save.mutate(
        {
          id: row.id,
          academic_year_id: row.academic_year_id,
          student_id: row.student_id,
          class_id: row.class_id,
          target_juz: row.target_juz,
          completed_juz: [...done].sort((a, b) => a - b),
          note: row.note,
        },
        // Tahun terkunci membekukan `tahfidz_targets`. Tanpa pesan, centang
        // juz terlihat seperti tersimpan padahal ditolak server.
        { onError: (err: Error) => message.error(err.message || 'Gagal menyimpan capaian juz') },
      )
    },
    [save, message],
  )

  const columns: ColumnsType<TahfidzTarget> = useMemo(
    () => [
      {
        title: 'Santri / Kelas',
        key: 'scope',
        render: (_, r) => r.students?.name ?? r.classes?.name ?? '—',
      },
      {
        title: 'Progres',
        key: 'progress',
        width: 260,
        render: (_, r) => {
          const done = r.completed_juz?.length ?? 0
          const pct = r.target_juz > 0 ? Math.round((done / r.target_juz) * 100) : 0
          return (
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <Progress
                percent={Math.min(pct, 100)}
                size="small"
                style={{ flex: 1, margin: 0 }}
                strokeColor={pct >= 100 ? token.colorSuccess : token.colorPrimary}
              />
              <span style={{ fontSize: 12, color: token.colorTextSecondary, whiteSpace: 'nowrap' }}>
                {done}/{r.target_juz} juz
              </span>
            </div>
          )
        },
      },
      {
        title: 'Juz tuntas',
        key: 'completed',
        render: (_, r) =>
          r.completed_juz?.length ? (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
              {[...r.completed_juz]
                .sort((a, b) => Number(a) - Number(b))
                .map((j) => (
                  <Tag key={j} color="green" style={{ marginInlineEnd: 0 }}>
                    {j}
                  </Tag>
                ))}
            </div>
          ) : (
            <span style={{ color: token.colorTextTertiary }}>Belum ada</span>
          ),
      },
      {
        title: '',
        key: 'actions',
        width: 90,
        render: (_, r) => (
          <Button
            size="small"
            type="link"
            icon={<StarOutlined />}
            onClick={() => markNextJuz(r)}
            disabled={save.isPending}
          >
            Tandai juz
          </Button>
        ),
      },
    ],
    [markNextJuz, save.isPending, token],
  )

  return (
    <Card
      title="Capaian Tahfizh per Juz"
      extra={
        <YearSelect
          years={years}
          value={yearId}
          onChange={setYear}
        />
      }
      style={{ borderColor: token.colorBorderSecondary }}
    >
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 16 }}>
        <div style={{ flex: '1 1 260px', minWidth: 220 }}>
          <StudentSelect value={newStudent} onChange={setNewStudent} />
        </div>
        <InputNumber
          min={1}
          max={30}
          value={newTarget}
          onChange={(v) => setNewTarget(v ?? 30)}
          addonBefore="Target juz"
          style={{ width: 170 }}
        />
        <Button
          type="primary"
          icon={<SaveOutlined />}
          disabled={!newStudent || !yearId}
          loading={save.isPending}
          onClick={() => {
            if (!newStudent || !yearId) return
            save.mutate(
              {
                academic_year_id: yearId,
                student_id: newStudent,
                class_id: null,
                target_juz: newTarget,
                completed_juz: [],
                note: null,
              },
              {
                onSuccess: () => setNewStudent(undefined),
                onError: (err: Error) => message.error(err.message || 'Gagal menyimpan target tahfidz'),
              },
            )
          }}
        >
          Set target
        </Button>
      </div>

      {rows.length === 0 && !targetsQuery.isPending ? (
        <Empty description="Belum ada target tahfizh pada tahun ajaran ini" />
      ) : screens.md === false ? (
        <TahfidzListMobile
          rows={rows}
          loading={targetsQuery.isPending}
          saving={save.isPending}
          onMarkNext={markNextJuz}
        />
      ) : (
        <Table<TahfidzTarget>
          rowKey="id"
          size="small"
          loading={targetsQuery.isPending}
          columns={columns}
          dataSource={rows}
          pagination={false}
          scroll={{ x: 'max-content' }}
        />
      )}
    </Card>
  )
}
