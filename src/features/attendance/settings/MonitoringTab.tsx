import { useMemo, useState } from 'react'
import {
  Button,
  Card,
  DatePicker,
  Empty,
  Grid,
  Pagination,
  Select,
  Table,
  Tag,
  theme,
  type TableColumnsType,
} from 'antd'
import {
  CheckCircleOutlined,
  ClockCircleOutlined,
  CloseCircleOutlined,
  ReloadOutlined,
  TeamOutlined,
} from '@ant-design/icons'
import dayjs from 'dayjs'
import { useSearchParams } from 'react-router-dom'
import { StatChip } from '../../../shared/components/StatChip'
import { AppModal } from '../../../shared/components/AppModal'
import { FilterChips, type FilterChip } from '../../../shared/components/FilterChips'
import { useTablePagination } from '../../../shared/hooks/useTablePagination'
import { useReportCardClasses } from '../../report-cards/hooks'
import { useAttendanceMonitor, useSyncAttendanceEvents } from './hooks'
import type { AttendanceMonitorRow } from './types'

type PresenceFilter = 'present' | 'absent'

/** Monitoring presensi: semua santri aktif, termasuk yang belum scan. */
export function MonitoringTab({ active }: { active: boolean }) {
  const { token } = theme.useToken()
  const screens = Grid.useBreakpoint()

  // Filter hidup di URL (UI-PATTERN §11) agar bisa dibagikan dan tahan refresh.
  const [params, setParams] = useSearchParams()
  const date = params.get('monitorDate') ?? dayjs().format('YYYY-MM-DD')
  const classId = params.get('monitorClass') ?? undefined
  const status = (params.get('monitorStatus') as PresenceFilter | null) ?? undefined

  const setFilter = (patch: Record<string, string | undefined>) => {
    const next = new URLSearchParams(params)
    for (const [key, value] of Object.entries(patch)) {
      if (value) next.set(key, value)
      else next.delete(key)
    }
    setParams(next, { preventScrollReset: true })
  }

  const classesQuery = useReportCardClasses()
  const monitorQuery = useAttendanceMonitor({ from: date, to: date, classId: classId ?? null }, active)
  const allRows = useMemo(() => monitorQuery.data ?? [], [monitorQuery.data])

  // Saringan status di memori: RPC mengembalikan semua santri aktif sekaligus,
  // sehingga angka chip tetap utuh saat salah satu status disaring.
  const rows = useMemo(
    () => (status ? allRows.filter((r) => r.status === status) : allRows),
    [allRows, status],
  )

  const stats = useMemo(() => {
    const total = allRows.length
    const present = allRows.filter((r) => r.status === 'present').length
    return { total, present, absent: total - present, late: allRows.reduce((a, r) => a + r.late_count, 0) }
  }, [allRows])

  const pg = useTablePagination(rows.length, { label: 'santri', defaultPageSize: 25 })
  const paginatedRows = useMemo(
    () => rows.slice((pg.page - 1) * pg.pageSize, pg.page * pg.pageSize),
    [rows, pg.page, pg.pageSize],
  )

  const className = classesQuery.data?.find((c) => c.id === classId)?.name
  const hasEvents = stats.present > 0

  const syncMutation = useSyncAttendanceEvents()
  const [syncOpen, setSyncOpen] = useState(false)
  const [syncResult, setSyncResult] = useState<number | null>(null)

  // Chip filter aktif — satu chip per filter, bisa dihapus sendiri (§6).
  const chips = useMemo<FilterChip[]>(() => {
    const list: FilterChip[] = []
    if (!dayjs(date).isSame(dayjs(), 'day')) {
      list.push({
        key: 'date',
        label: `Tanggal: ${dayjs(date).format('DD MMM YYYY')}`,
        onClear: () => setFilter({ monitorDate: undefined }),
      })
    }
    if (classId) {
      list.push({
        key: 'class',
        label: `Kelas: ${className ?? classId}`,
        onClear: () => setFilter({ monitorClass: undefined }),
      })
    }
    if (status) {
      list.push({
        key: 'status',
        label: status === 'present' ? 'Sudah presensi' : 'Belum presensi',
        onClear: () => setFilter({ monitorStatus: undefined }),
      })
    }
    return list
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date, classId, status, className])

  const columns: TableColumnsType<AttendanceMonitorRow> = [
    {
      title: 'Santri',
      key: 'name',
      render: (_, r) => (
        <div style={{ minWidth: 0 }}>
          <div style={{ fontWeight: 600 }}>{r.name}</div>
          <div style={{ fontSize: 12, color: token.colorTextTertiary }}>
            {r.nis ?? '—'} · {r.class_name ?? 'Tanpa kelas'}
          </div>
        </div>
      ),
    },
    {
      title: 'Status',
      key: 'status',
      width: 130,
      render: (_, r) =>
        r.status === 'present' ? (
          <Tag color="success" icon={<CheckCircleOutlined />}>Hadir</Tag>
        ) : (
          <Tag color="error" icon={<CloseCircleOutlined />}>Belum</Tag>
        ),
    },
    {
      title: 'Scan',
      dataIndex: 'scans',
      key: 'scans',
      width: 90,
      align: 'right',
      render: (v: number) => <span style={{ fontVariantNumeric: 'tabular-nums' }}>{v}</span>,
    },
    {
      title: 'Datang',
      dataIndex: 'first_scan',
      key: 'first',
      width: 100,
      align: 'right',
      responsive: ['md'],
      render: (v: string | null) => (
        <span style={{ fontVariantNumeric: 'tabular-nums' }}>{v ? dayjs(v).format('HH:mm') : '—'}</span>
      ),
    },
    {
      title: 'Pulang',
      dataIndex: 'last_scan',
      key: 'last',
      width: 100,
      align: 'right',
      responsive: ['md'],
      render: (v: string | null) => (
        <span style={{ fontVariantNumeric: 'tabular-nums' }}>{v ? dayjs(v).format('HH:mm') : '—'}</span>
      ),
    },
    {
      title: 'Telat',
      dataIndex: 'late_count',
      key: 'late',
      width: 90,
      align: 'right',
      render: (v: number) =>
        v > 0 ? <Tag color="warning">{v}</Tag> : <span style={{ color: token.colorTextTertiary }}>0</span>,
    },
  ]

  return (
    <div style={{ display: 'grid', gap: 14 }}>
      {/* Chip statistik sekaligus filter (klik = saring), pola §5. */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        <StatChip
          icon={<TeamOutlined />}
          label="Santri"
          value={stats.total}
          color="indigo"
          loading={monitorQuery.isPending}
          active={!status}
          onClick={() => setFilter({ monitorStatus: undefined })}
        />
        <StatChip
          icon={<CheckCircleOutlined />}
          label="Sudah Presensi"
          value={stats.present}
          color="emerald"
          loading={monitorQuery.isPending}
          active={status === 'present'}
          onClick={() => setFilter({ monitorStatus: status === 'present' ? undefined : 'present' })}
        />
        <StatChip
          icon={<CloseCircleOutlined />}
          label="Belum Presensi"
          value={stats.absent}
          color="rose"
          loading={monitorQuery.isPending}
          active={status === 'absent'}
          onClick={() => setFilter({ monitorStatus: status === 'absent' ? undefined : 'absent' })}
        />
        <StatChip
          icon={<ClockCircleOutlined />}
          label="Catatan Telat"
          value={stats.late}
          color="amber"
          loading={monitorQuery.isPending}
        />
      </div>

      {/* Toolbar menyatu dengan tabel: garis putus-putus, bukan dua kartu (§6). */}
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
          <DatePicker
            value={dayjs(date)}
            onChange={(d) => d && setFilter({ monitorDate: d.format('YYYY-MM-DD') })}
            format="DD/MM/YYYY"
            allowClear={false}
          />
          <Select
            placeholder="Semua kelas"
            allowClear
            showSearch
            optionFilterProp="label"
            style={{ minWidth: 180 }}
            value={classId}
            onChange={(v) => setFilter({ monitorClass: v as string | undefined })}
            options={(classesQuery.data ?? []).map((c) => ({ value: c.id, label: c.name }))}
          />
          <Button
            icon={<ReloadOutlined spin={monitorQuery.isFetching} />}
            onClick={() => void monitorQuery.refetch()}
            aria-label="Muat ulang data"
          />
          <Button type="primary" ghost onClick={() => setSyncOpen(true)} disabled={!hasEvents}>
            Tulis ke Absensi
          </Button>
        </div>

        <FilterChips chips={chips} marginTop={0} />

        {monitorQuery.isError ? (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 10,
              padding: '32px 0',
              marginTop: 12,
              borderRadius: 10,
              background: token.colorErrorBg,
            }}
          >
            <span style={{ color: token.colorErrorText, fontSize: 13 }}>
              Gagal memuat monitoring presensi. Periksa koneksi lalu coba lagi.
            </span>
            <Button onClick={() => void monitorQuery.refetch()}>Coba lagi</Button>
          </div>
        ) : screens.md === false ? (
          <>
            <div style={{ display: 'grid', gap: 10, marginTop: 12 }}>
              {paginatedRows.map((r) => (
                <Card key={r.student_id} size="small" style={{ borderColor: token.colorBorderSecondary }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 600 }}>{r.name}</div>
                      <div style={{ fontSize: 12, color: token.colorTextTertiary }}>
                        {r.nis ?? '—'} · {r.class_name ?? 'Tanpa kelas'}
                      </div>
                    </div>
                    {r.status === 'present' ? <Tag color="success">Hadir</Tag> : <Tag color="error">Belum</Tag>}
                  </div>
                  <div style={{ fontSize: 12.5, color: token.colorTextSecondary, marginTop: 8 }}>
                    Scan {r.scans} · Telat {r.late_count}
                    {r.first_scan && ` · Datang ${dayjs(r.first_scan).format('HH:mm')}`}
                  </div>
                </Card>
              ))}
            </div>
            {rows.length > pg.pageSize && (
              <Pagination
                simple
                current={pg.page}
                pageSize={pg.pageSize}
                total={rows.length}
                onChange={(page) => pg.setPage(page)}
                style={{ display: 'flex', justifyContent: 'center', marginTop: 14 }}
              />
            )}
          </>
        ) : (
          <Table<AttendanceMonitorRow>
            rowKey="student_id"
            size="middle"
            columns={columns}
            dataSource={paginatedRows}
            loading={monitorQuery.isPending}
            pagination={pg.pagination}
            scroll={{ x: 'max-content' }}
            locale={{
              emptyText: (
                <Empty
                  image={Empty.PRESENTED_IMAGE_SIMPLE}
                  description={
                    status
                      ? `Tidak ada santri berstatus ${status === 'present' ? 'hadir' : 'belum presensi'}`
                      : 'Tidak ada santri untuk filter ini'
                  }
                />
              ),
            }}
          />
        )}
      </Card>

      {syncOpen && (
        <AppModal
          open
          title="Tulis Scan ke Absensi"
          subtitle={`Tanggal ${dayjs(date).format('DD MMM YYYY')}`}
          icon={<ReloadOutlined />}
          onCancel={() => {
            setSyncOpen(false)
            setSyncResult(null)
          }}
          onOk={() => {
            syncMutation.mutate(date, {
              onSuccess: (count) => setSyncResult(count),
              onError: () => setSyncOpen(false),
            })
          }}
          okText="Tulis Sekarang"
          confirmLoading={syncMutation.isPending}
          okButtonProps={{ disabled: syncResult !== null }}
          width={480}
          destroyOnHidden
        >
          {syncResult === null ? (
            <div style={{ display: 'grid', gap: 10, fontSize: 13 }}>
              <span style={{ color: token.colorTextSecondary }}>
                Santri yang punya scan pada tanggal ini akan ditandai <b>Hadir (H)</b> di
                absensi harian, tetapi hanya pada sel yang masih kosong.
              </span>
              <span style={{ color: token.colorTextSecondary }}>
                Sel yang sudah diisi guru — H, S, I, A, atau P — tidak akan diubah.
              </span>
            </div>
          ) : (
            <div style={{ fontSize: 13 }}>
              {syncResult > 0 ? (
                <span>
                  <b>{syncResult} santri</b> ditandai Hadir. Sisanya sudah terisi guru atau
                  tidak punya scan.
                </span>
              ) : (
                <span>
                  Tidak ada sel kosong yang bisa diisi. Semua santri yang scan sudah memiliki
                  absensi dari guru.
                </span>
              )}
            </div>
          )}
        </AppModal>
      )}
    </div>
  )
}
