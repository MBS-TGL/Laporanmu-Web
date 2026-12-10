import { useMemo, useState } from 'react'
import {
  App,
  Button,
  Card,
  Empty,
  Grid,
  Input,
  Pagination,
  Select,
  Table,
  Tag,
  theme,
  type TableColumnsType,
} from 'antd'
import { ExportOutlined, PlusOutlined, SearchOutlined, StarOutlined, TrophyOutlined } from '@ant-design/icons'
import dayjs from 'dayjs'
import { StatChip } from '../../../shared/components/StatChip'
import { ExportModal, type ExportColumn } from '../../../shared/export/ExportModal'
import { StudentSelect } from '../../../shared/components/StudentSelect'
import { usePermissions } from '../../../shared/hooks/useProfile'
import { useTablePagination } from '../../../shared/hooks/useTablePagination'
import { useSearchField, useUrlView } from '../../../shared/view/useUrlView'
import { ACHIEVEMENTS_CODEC, ACHIEVEMENTS_VIEW_PARAMS } from '../achievementsView'
import { useAcademicYearsBrief } from '../../classes/hooks'
import { useReportCardClasses } from '../../report-cards/hooks'
import { useAchievementRecap, useSaveAchievement } from '../../extras/hooks'
import { AchievementModal } from '../components/AchievementModal'
import { ACHIEVEMENT_CATEGORY_META, ACHIEVEMENT_LEVEL_LABEL } from '../achievementMeta'
import type { Achievement } from '../../extras/api'

const SEMESTER_OPTIONS = [
  { value: 'Odd', label: 'Ganjil' },
  { value: 'Even', label: 'Genap' },
]

const TYPE_OPTIONS = [
  { value: 'akademik', label: 'Akademik' },
  { value: 'non_akademik', label: 'Non-Akademik' },
]

/** Rekap prestasi lintas santri/kelas/tahun. Tab di `/students?tab=prestasi`. */
export function AchievementTab({ active }: { active: boolean }) {
  const { token } = theme.useToken()
  const { message } = App.useApp()
  const screens = Grid.useBreakpoint()
  const { canWrite } = usePermissions()

  // Filter hidup di URL (docs/UI-PATTERN.md §11). Kunci berprefiks `prestasi_`
  // agar tidak bentrok dengan tab Santri lain yang berbagi query string.
  const { view, setView } = useUrlView(ACHIEVEMENTS_CODEC, {
    ownedParams: ACHIEVEMENTS_VIEW_PARAMS,
    persistKey: 'students-achievements-view',
  })
  const { search, setSearch } = useSearchField(view.search, setView)
  const academicYearId = view.academicYearId || undefined
  const semester = view.semester || undefined
  const classId = view.classId || undefined
  const achievementType = view.type || undefined
  const [exportOpen, setExportOpen] = useState(false)
  const [formOpen, setFormOpen] = useState(false)
  const [studentId, setStudentId] = useState<string | undefined>()

  const yearsQuery = useAcademicYearsBrief()
  const classesQuery = useReportCardClasses()
  const recapQuery = useAchievementRecap(
    {
      academicYearId: academicYearId ?? null,
      semester: semester ?? null,
      classId: classId ?? null,
      achievementType: achievementType ?? null,
      search: view.search.trim() || null,
    },
    active,
  )
  const save = useSaveAchievement(studentId)
  const rows = useMemo(() => recapQuery.data ?? [], [recapQuery.data])

  const pg = useTablePagination(rows.length, {
    label: 'prestasi',
    defaultPageSize: 25,
    page: view.page,
    onPageChange: (page) => setView({ page }),
  })
  const paginatedRows = useMemo(
    () => rows.slice((pg.page - 1) * pg.pageSize, pg.page * pg.pageSize),
    [rows, pg.page, pg.pageSize],
  )

  const columns: TableColumnsType<Achievement> = [
    {
      title: 'No',
      key: 'no',
      width: 56,
      align: 'center',
      render: (_, __, index) => (pg.page - 1) * pg.pageSize + index + 1,
    },
    { title: 'NIS', key: 'nis', width: 100, render: (_, r) => r.students?.nis ?? '—' },
    {
      title: 'Nama Santri',
      key: 'name',
      render: (_, r) => <span style={{ fontWeight: 600 }}>{r.students?.name ?? '—'}</span>,
    },
    {
      title: 'Kelas',
      key: 'class',
      width: 110,
      render: (_, r) => r.students?.classes?.name ?? '—',
    },
    {
      title: 'Tanggal',
      dataIndex: 'achieved_at',
      key: 'date',
      width: 110,
      render: (v: string) => dayjs(v).format('DD MMM YYYY'),
    },
    {
      title: 'Kategori',
      dataIndex: 'category',
      key: 'category',
      width: 110,
      render: (v: string) => {
        const meta = ACHIEVEMENT_CATEGORY_META[v] ?? ACHIEVEMENT_CATEGORY_META.lainnya
        return <Tag color={meta.color}>{meta.label}</Tag>
      },
    },
    {
      title: 'Tingkat',
      dataIndex: 'level',
      key: 'level',
      width: 120,
      responsive: ['md'],
      render: (v: string | null) => (v ? (ACHIEVEMENT_LEVEL_LABEL[v] ?? v) : '—'),
    },
    { title: 'Prestasi', dataIndex: 'title', key: 'title', ellipsis: true },
    {
      title: 'Peringkat',
      dataIndex: 'rank',
      key: 'rank',
      width: 110,
      responsive: ['lg'],
      render: (v: string | null) => v || '—',
    },
    {
      title: 'Penyelenggara',
      dataIndex: 'organizer',
      key: 'organizer',
      width: 160,
      responsive: ['lg'],
      render: (v: string | null) => v || '—',
    },
    {
      title: 'Lampiran',
      dataIndex: 'attachment_url',
      key: 'attachment',
      width: 90,
      align: 'center',
      responsive: ['lg'],
      render: (v: string | null) =>
        v ? (
          <a href={v} target="_blank" rel="noreferrer">
            Buka
          </a>
        ) : (
          '—'
        ),
    },
  ]

  const exportColumns: ExportColumn<Achievement>[] = [
    { header: 'NIS', value: (r) => r.students?.nis ?? '' },
    { header: 'Nama Santri', value: (r) => r.students?.name ?? '' },
    { header: 'Kelas', value: (r) => r.students?.classes?.name ?? '' },
    { header: 'Tanggal', value: (r) => r.achieved_at },
    { header: 'Kategori', value: (r) => ACHIEVEMENT_CATEGORY_META[r.category]?.label ?? r.category },
    { header: 'Tingkat', value: (r) => (r.level ? ACHIEVEMENT_LEVEL_LABEL[r.level] ?? r.level : '') },
    { header: 'Prestasi', value: (r) => r.title },
    { header: 'Peringkat', value: (r) => r.rank ?? '' },
    { header: 'Penyelenggara', value: (r) => r.organizer ?? '' },
    { header: 'Lampiran', value: (r) => r.attachment_url ?? '' },
  ]

  return (
    <div style={{ display: 'grid', gap: 14 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        <StatChip
          icon={<TrophyOutlined />}
          label="Total Prestasi"
          value={rows.length}
          color="indigo"
          loading={recapQuery.isPending}
        />
        <StatChip
          icon={<StarOutlined />}
          label="Santri Berprestasi"
          value={new Set(rows.map((r) => r.student_id)).size}
          color="emerald"
          loading={recapQuery.isPending}
        />
      </div>

      <Card style={{ borderColor: token.colorBorderSecondary }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
          <Select
            placeholder="Tahun ajaran"
            allowClear
            style={{ minWidth: 160 }}
            value={academicYearId}
            onChange={(v) => setView({ academicYearId: v ?? '', page: 1 })}
            options={(yearsQuery.data ?? []).map((y) => ({ value: y.id, label: y.name }))}
          />
          <Select
            placeholder="Semester"
            allowClear
            style={{ minWidth: 130 }}
            value={semester}
            onChange={(v) => setView({ semester: v ?? '', page: 1 })}
            options={SEMESTER_OPTIONS}
          />
          <Select
            placeholder="Kelas"
            allowClear
            showSearch
            optionFilterProp="label"
            style={{ minWidth: 160 }}
            value={classId}
            onChange={(v) => setView({ classId: v ?? '', page: 1 })}
            options={(classesQuery.data ?? []).map((c) => ({ value: c.id, label: c.name }))}
          />
          <Select
            placeholder="Jenis"
            allowClear
            style={{ minWidth: 130 }}
            value={achievementType}
            onChange={(v) => setView({ type: v ?? '', page: 1 })}
            options={TYPE_OPTIONS}
          />
          <Input
            allowClear
            prefix={<SearchOutlined style={{ color: token.colorTextTertiary }} />}
            placeholder="Cari nama, NIS, prestasi…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ flex: '1 1 220px', minWidth: 180 }}
          />
          <Button
            icon={<ExportOutlined />}
            disabled={rows.length === 0}
            onClick={() => setExportOpen(true)}
          >
            Ekspor
          </Button>
          {canWrite && (
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => {
                setStudentId(undefined)
                setFormOpen(true)
              }}
            >
              Tambah Prestasi
            </Button>
          )}
        </div>
      </Card>

      {recapQuery.isError ? (
        <Card>
          <Empty description="Gagal memuat rekap prestasi. Periksa koneksi lalu coba lagi.">
            <Button onClick={() => void recapQuery.refetch()}>Coba lagi</Button>
          </Empty>
        </Card>
      ) : screens.md === false ? (
        <>
          <div style={{ display: 'grid', gap: 10 }}>
            {paginatedRows.map((r) => (
              <Card key={r.id} style={{ borderColor: token.colorBorderSecondary }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 600 }}>{r.students?.name ?? '—'}</div>
                    <div style={{ fontSize: 12, color: token.colorTextTertiary }}>
                      {r.students?.nis ?? '—'} · {r.students?.classes?.name ?? 'Tanpa kelas'}
                    </div>
                  </div>
                  <Tag color={ACHIEVEMENT_CATEGORY_META[r.category]?.color ?? 'default'}>
                    {ACHIEVEMENT_CATEGORY_META[r.category]?.label ?? r.category}
                  </Tag>
                </div>
                <div style={{ marginTop: 8, fontSize: 13 }}>{r.title}</div>
                <div style={{ marginTop: 6, fontSize: 12, color: token.colorTextTertiary }}>
                  {dayjs(r.achieved_at).format('DD MMM YYYY')}
                  {r.level ? ` · ${ACHIEVEMENT_LEVEL_LABEL[r.level] ?? r.level}` : ''}
                  {r.rank ? ` · ${r.rank}` : ''}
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
        <Card style={{ borderColor: token.colorBorderSecondary }}>
          <Table<Achievement>
            rowKey="id"
            size="small"
            columns={columns}
            dataSource={paginatedRows}
            loading={recapQuery.isPending}
            pagination={pg.pagination}
            scroll={{ x: 'max-content' }}
            locale={{ emptyText: <Empty description="Tidak ada prestasi untuk filter ini" /> }}
          />
        </Card>
      )}

      <ExportModal<Achievement>
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        title="Ekspor Rekap Prestasi"
        filename="rekap-prestasi"
        sheetName="Prestasi"
        columns={exportColumns}
        scopes={[
          {
            key: 'filtered',
            label: `Hasil filter (${rows.length})`,
            getRows: async () => rows,
          },
        ]}
        auditTable="student_achievements"
        auditSource="OPERATIONAL"
      />

      {formOpen && (
        <AchievementModal
          saving={save.isPending}
          onClose={() => setFormOpen(false)}
          studentSlot={
            <StudentSelect
              value={studentId}
              onChange={setStudentId}
              placeholder="Pilih santri untuk prestasi ini"
            />
          }
          onSubmit={(value) => {
            if (!studentId) return
            save.mutate(
              {
                value: {
                  ...value,
                  student_id: studentId,
                  academic_year_id: academicYearId ?? null,
                  semester: semester ?? null,
                },
              },
              {
                onSuccess: () => setFormOpen(false),
                // Sejak tahun ajaran dikunci ikut membekukan `student_achievements`,
                // simpan bisa ditolak. Tanpa pesan, pengguna mengira tersimpan.
                onError: (err: Error) => message.error(err.message || 'Gagal menyimpan prestasi'),
              },
            )
          }}
        />
      )}
    </div>
  )
}
