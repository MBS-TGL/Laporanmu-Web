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
  Space,
  Table,
  Tag,
  Tooltip,
  theme,
  type TableColumnsType,
} from 'antd'
import {
  EditOutlined,
  ExportOutlined,
  EyeOutlined,
  InboxOutlined,
  PaperClipOutlined,
  PlusOutlined,
  SearchOutlined,
  StarOutlined,
  TrophyOutlined,
} from '@ant-design/icons'
import dayjs from 'dayjs'
import { SortIcon } from '../../../shared/components/SortIcon'
import { StatChip } from '../../../shared/components/StatChip'
import { ExportModal, type ExportColumn } from '../../../shared/export/ExportModal'
import { StudentSelect } from '../../../shared/components/StudentSelect'
import { usePermissions } from '../../../shared/hooks/useProfile'
import { useTablePagination } from '../../../shared/hooks/useTablePagination'
import { useSearchField, useUrlView } from '../../../shared/view/useUrlView'
import { ACHIEVEMENTS_CODEC, ACHIEVEMENTS_VIEW_PARAMS } from '../achievementsView'
import { useAcademicYearsBrief } from '../../classes/hooks'
import { useReportCardClasses } from '../../report-cards/hooks'
import { useAchievementRecap, useDeleteAchievement, useSaveAchievement } from '../../extras/hooks'
import { AchievementModal } from '../components/AchievementModal'
import { AchievementDrawer } from '../components/AchievementDrawer'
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
  const { message, modal } = App.useApp()
  const screens = Grid.useBreakpoint()
  const { canWrite, canDelete } = usePermissions()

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
  const [editing, setEditing] = useState<Achievement | null>(null)
  const [detailRow, setDetailRow] = useState<Achievement | null>(null)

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
  const remove = useDeleteAchievement()
  const rows = useMemo(() => recapQuery.data ?? [], [recapQuery.data])

  const pg = useTablePagination(rows.length, {
    label: 'prestasi',
    defaultPageSize: 10,
    page: view.page,
    onPageChange: (page) => setView({ page }),
  })
  const paginatedRows = useMemo(
    () => rows.slice((pg.page - 1) * pg.pageSize, pg.page * pg.pageSize),
    [rows, pg.page, pg.pageSize],
  )

  const openCreate = () => {
    setStudentId(undefined)
    setEditing(null)
    setFormOpen(true)
  }

  const openEdit = (row: Achievement) => {
    setStudentId(row.student_id)
    setEditing(row)
    setDetailRow(null)
    setFormOpen(true)
  }

  const archiveRow = (row: Achievement) => {
    remove.mutate(row.id, {
      onSuccess: () => {
        setDetailRow(null)
        message.success('Prestasi diarsipkan')
      },
      onError: (err: Error) => message.error(err.message || 'Gagal mengarsipkan prestasi'),
    })
  }

  const confirmArchive = (row: Achievement) => {
    modal.confirm({
      title: 'Arsipkan prestasi ini?',
      content: `${row.title} akan hilang dari rekap dan tetap tersimpan sebagai arsip.`,
      okText: 'Ya, Arsipkan',
      cancelText: 'Batal',
      onOk: () => archiveRow(row),
    })
  }

  // Ikon sorter gaya Esceha.id; antd memanggil sortIcon sebagai fungsi biasa.
  const sortIcon = ({ sortOrder }: { sortOrder?: 'ascend' | 'descend' | null }) => (
    <SortIcon sortOrder={sortOrder} />
  )
  const levelRank = (level: string | null) => {
    if (!level) return 0
    const index = Object.keys(ACHIEVEMENT_LEVEL_LABEL).indexOf(level)
    return index < 0 ? Object.keys(ACHIEVEMENT_LEVEL_LABEL).length + 1 : index + 1
  }

  const columns: TableColumnsType<Achievement> = [
    {
      title: 'No',
      key: 'no',
      width: 48,
      align: 'center',
      render: (_, __, index) => (pg.page - 1) * pg.pageSize + index + 1,
    },
    {
      title: 'Santri',
      key: 'name',
      sorter: (a, b) => (a.students?.name ?? '').localeCompare(b.students?.name ?? ''),
      sortIcon,
      render: (_, r) => (
        <div style={{ minWidth: 0 }}>
          <div
            title={r.students?.name ?? undefined}
            style={{
              fontWeight: 600,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {r.students?.name ?? '—'}
          </div>
          <div
            style={{
              fontSize: 12,
              color: token.colorTextTertiary,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {[r.students?.nis, r.students?.classes?.name].filter(Boolean).join(' · ') || '—'}
          </div>
        </div>
      ),
    },
    {
      title: 'Prestasi',
      key: 'title',
      sorter: (a, b) => a.title.localeCompare(b.title),
      sortIcon,
      render: (_, r) => {
        const meta = ACHIEVEMENT_CATEGORY_META[r.category] ?? ACHIEVEMENT_CATEGORY_META.lainnya
        return (
          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span
                title={r.title}
                style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
              >
                {r.title}
              </span>
              {r.attachment_url && (
                <Tooltip title="Buka lampiran">
                  <a
                    href={r.attachment_url}
                    target="_blank"
                    rel="noreferrer"
                    aria-label="Buka lampiran prestasi"
                    style={{ flexShrink: 0 }}
                  >
                    <PaperClipOutlined />
                  </a>
                </Tooltip>
              )}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0, marginTop: 2 }}>
              <Tag
                color={meta.color}
                style={{
                  marginInlineEnd: 0,
                  flexShrink: 0,
                  fontSize: 11,
                  lineHeight: '16px',
                  paddingInline: 6,
                }}
              >
                {meta.label}
              </Tag>
              {r.organizer && (
                <span
                  title={r.organizer}
                  style={{
                    fontSize: 12,
                    color: token.colorTextTertiary,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {r.organizer}
                </span>
              )}
            </div>
          </div>
        )
      },
    },
    {
      title: 'Tingkat',
      key: 'level',
      width: 140,
      sorter: (a, b) => levelRank(a.level) - levelRank(b.level),
      sortIcon,
      render: (_, r) => (
        <div style={{ minWidth: 0 }}>
          <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {r.level ? ACHIEVEMENT_LEVEL_LABEL[r.level] ?? r.level : '—'}
          </div>
          {r.rank && (
            <div style={{ fontSize: 12, color: token.colorTextTertiary }}>Peringkat {r.rank}</div>
          )}
        </div>
      ),
    },
    {
      title: 'Tanggal',
      dataIndex: 'achieved_at',
      key: 'date',
      width: 110,
      sorter: (a, b) => a.achieved_at.localeCompare(b.achieved_at),
      sortIcon,
      render: (v: string) => dayjs(v).format('DD MMM YYYY'),
    },
    {
      title: 'Aksi',
      key: 'actions',
      width: 108,
      align: 'right',
      render: (_, r) => (
        <Space size={0}>
          <Tooltip title="Lihat detail">
            <Button
              type="text"
              aria-label="Lihat detail prestasi"
              icon={<EyeOutlined />}
              onClick={() => setDetailRow(r)}
            />
          </Tooltip>
          {canWrite && (
            <Tooltip title="Edit prestasi">
              <Button
                type="text"
                aria-label="Edit prestasi"
                icon={<EditOutlined />}
                onClick={() => openEdit(r)}
              />
            </Tooltip>
          )}
          {canDelete && (
            <Tooltip title="Arsipkan prestasi">
              <Button
                type="text"
                aria-label="Arsipkan prestasi"
                icon={<InboxOutlined />}
                onClick={() => confirmArchive(r)}
              />
            </Tooltip>
          )}
        </Space>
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
    <div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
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
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 8,
            alignItems: 'center',
            paddingBottom: 14,
            marginBottom: 14,
            borderBottom: `1px dashed ${token.colorBorderSecondary}`,
          }}
        >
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
            <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
              Tambah Prestasi
            </Button>
          )}
        </div>

        {recapQuery.isError ? (
          <Empty description="Gagal memuat rekap prestasi. Periksa koneksi lalu coba lagi.">
            <Button onClick={() => void recapQuery.refetch()}>Coba lagi</Button>
          </Empty>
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
                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 4, marginTop: 10 }}>
                    <Button
                      size="small"
                      type="text"
                      icon={<EyeOutlined />}
                      onClick={() => setDetailRow(r)}
                    >
                      Detail
                    </Button>
                    {canWrite && (
                      <Button
                        size="small"
                        type="text"
                        icon={<EditOutlined />}
                        onClick={() => openEdit(r)}
                      >
                        Edit
                      </Button>
                    )}
                    {canDelete && (
                      <Button
                        size="small"
                        type="text"
                        icon={<InboxOutlined />}
                        onClick={() => confirmArchive(r)}
                      >
                        Arsip
                      </Button>
                    )}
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
          <Table<Achievement>
            rowKey="id"
            className="students-table"
            columns={columns}
            dataSource={rows}
            loading={recapQuery.isPending}
            pagination={pg.pagination}
            showSorterTooltip={false}
            tableLayout="fixed"
            onChange={(_pagination, _filters, _sorter, extra) => {
              if (extra.action === 'sort') pg.reset()
            }}
            scroll={{ x: true }}
            locale={{ emptyText: <Empty description="Tidak ada prestasi untuk filter ini" /> }}
          />
        )}
      </Card>

      <ExportModal<Achievement>
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        title="Ekspor Rekap Prestasi"
        filename="Rekap Prestasi"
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
          initial={editing}
          onClose={() => {
            setFormOpen(false)
            setEditing(null)
          }}
          studentSlot={
            <StudentSelect
              value={studentId}
              onChange={setStudentId}
              initialOptions={
                editing
                  ? [
                      {
                        value: editing.student_id,
                        label: `${editing.students?.name ?? 'Santri'}${
                          editing.students?.nis ? ` (${editing.students.nis})` : ''
                        }`,
                      },
                    ]
                  : undefined
              }
              placeholder="Pilih santri untuk prestasi ini"
            />
          }
          onSubmit={(value) => {
            if (!studentId) {
              message.warning('Pilih santri terlebih dahulu')
              return
            }
            save.mutate(
              {
                id: editing?.id,
                value: {
                  ...value,
                  student_id: studentId,
                  academic_year_id: editing ? editing.academic_year_id : academicYearId ?? null,
                  semester: editing ? editing.semester : semester ?? null,
                },
              },
              {
                onSuccess: () => {
                  setFormOpen(false)
                  setEditing(null)
                },
                // Sejak tahun ajaran dikunci ikut membekukan `student_achievements`,
                // simpan bisa ditolak. Tanpa pesan, pengguna mengira tersimpan.
                onError: (err: Error) => message.error(err.message || 'Gagal menyimpan prestasi'),
              },
            )
          }}
        />
      )}

      <AchievementDrawer
        achievement={detailRow}
        onClose={() => setDetailRow(null)}
        canWrite={canWrite}
        canDelete={canDelete}
        archiving={remove.isPending}
        onEdit={openEdit}
        onArchive={archiveRow}
      />
    </div>
  )
}
