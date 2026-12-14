import { useCallback, useMemo, useState } from 'react'
import { Alert, App, Button, Card, Empty, Grid, Table, theme } from 'antd'
import { PlusOutlined, StarOutlined, TrophyOutlined } from '@ant-design/icons'
import { StatChip } from '../../../shared/components/StatChip'
import { ExportModal, type ExportColumn } from '../../../shared/export/ExportModal'
import { StudentMultiSelect, StudentSelect } from '../../../shared/components/StudentSelect'
import { usePermissions } from '../../../shared/hooks/useProfile'
import { useTablePagination } from '../../../shared/hooks/useTablePagination'
import { useSearchField, useUrlView } from '../../../shared/view/useUrlView'
import { ACHIEVEMENTS_CODEC, ACHIEVEMENTS_VIEW_PARAMS } from '../achievementsView'
import { useAcademicYearsBrief } from '../../classes/hooks'
import { useReportCardClasses } from '../../report-cards/hooks'
import {
  useAchievementRecap,
  useDeleteAchievement,
  useSaveAchievement,
  useSaveAchievements,
} from '../../extras/hooks'
import { AchievementModal } from '../components/AchievementModal'
import { AchievementDrawer } from '../components/AchievementDrawer'
import { AchievementCards } from '../components/AchievementCards'
import { AchievementImportModal } from '../components/AchievementImportModal'
import { AchievementToolbar } from '../components/AchievementToolbar'
import { useAchievementColumns } from '../components/useAchievementColumns'
import { ACHIEVEMENT_CATEGORY_META, ACHIEVEMENT_LEVEL_LABEL } from '../achievementMeta'
import { ACHIEVEMENT_RECAP_LIMIT, type Achievement } from '../../extras/api'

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
  // Satu tulisan per event (useUrlView): patch filter selalu ikut mereset halaman.
  const applyFilter = useCallback(
    (patch: Partial<typeof view>) => setView({ ...patch, page: 1 }),
    [setView],
  )
  const { search, setSearch } = useSearchField(view.search, applyFilter)
  const clearFilters = useCallback(() => {
    setView({
      search: '',
      academicYearId: '',
      semester: '',
      classId: '',
      type: '',
      category: '',
      level: '',
      page: 1,
    })
  }, [setView])
  const academicYearId = view.academicYearId || undefined
  const semester = view.semester || undefined
  const classId = view.classId || undefined
  const achievementType = view.type || undefined
  const category = view.category || undefined
  const achievementLevel = view.level || undefined
  const [exportOpen, setExportOpen] = useState(false)
  const [importOpen, setImportOpen] = useState(false)
  const [showAdvanced, setShowAdvanced] = useState(false)
  const [formOpen, setFormOpen] = useState(false)
  const [studentId, setStudentId] = useState<string | undefined>()
  const [groupIds, setGroupIds] = useState<string[]>([])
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
      category: category ?? null,
      level: achievementLevel ?? null,
    },
    active,
  )
  const save = useSaveAchievement(studentId)
  const saveMany = useSaveAchievements()
  const remove = useDeleteAchievement()
  const fetchedRows = useMemo(() => recapQuery.data ?? [], [recapQuery.data])
  // Pencarian teks di klien: instan, tanpa refetch, dan tidak mengubah jumlah
  // baris mentah yang dipakai untuk peringatan terpotong.
  const rows = useMemo(() => {
    const needle = search.trim().toLowerCase()
    if (!needle) return fetchedRows
    return fetchedRows.filter((row) =>
      `${row.students?.name ?? ''} ${row.students?.nis ?? ''} ${row.students?.classes?.name ?? ''} ${row.title} ${row.organizer ?? ''}`
        .toLowerCase()
        .includes(needle),
    )
  }, [fetchedRows, search])
  const activeFilterCount = [
    search.trim(),
    view.academicYearId,
    view.semester,
    view.classId,
    view.type,
    view.category,
    view.level,
  ].filter(Boolean).length
  const hasActiveFilters = activeFilterCount > 0
  const isTruncated = fetchedRows.length >= ACHIEVEMENT_RECAP_LIMIT
  const yearOptions = useMemo(
    () => (yearsQuery.data ?? []).map((year) => ({ value: year.id, label: year.name })),
    [yearsQuery.data],
  )
  const classOptions = useMemo(
    () => (classesQuery.data ?? []).map((item) => ({ value: item.id, label: item.name })),
    [classesQuery.data],
  )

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

  const closeForm = () => {
    setFormOpen(false)
    setEditing(null)
    setStudentId(undefined)
    setGroupIds([])
  }

  const openCreate = () => {
    setStudentId(undefined)
    setGroupIds([])
    setEditing(null)
    setFormOpen(true)
  }

  const openEdit = (row: Achievement) => {
    setStudentId(row.student_id)
    setGroupIds([])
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

  const columns = useAchievementColumns({
    page: pg.page,
    pageSize: pg.pageSize,
    canWrite,
    canDelete,
    onDetail: setDetailRow,
    onEdit: openEdit,
    onArchive: confirmArchive,
  })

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
          error={recapQuery.isError}
        />
        <StatChip
          icon={<StarOutlined />}
          label="Santri Berprestasi"
          value={new Set(rows.map((r) => r.student_id)).size}
          color="emerald"
          loading={recapQuery.isPending}
          error={recapQuery.isError}
        />
      </div>

      <Card style={{ borderColor: token.colorBorderSecondary }}>
        <AchievementToolbar
          // `search` lokal menjaga input tetap responsif saat URL menunggu debounce.
          filters={{ ...view, search }}
          onSearchChange={setSearch}
          onFilterChange={applyFilter}
          onClearFilters={clearFilters}
          years={yearOptions}
          classes={classOptions}
          yearsLoading={yearsQuery.isPending}
          classesLoading={classesQuery.isPending}
          showAdvanced={showAdvanced}
          onToggleAdvanced={() => setShowAdvanced((value) => !value)}
          exportDisabled={rows.length === 0}
          onExport={() => setExportOpen(true)}
          onImport={() => setImportOpen(true)}
          canWrite={canWrite}
          onCreate={openCreate}
        />

        {recapQuery.isError ? (
          <Alert
            type="error"
            showIcon
            style={{ marginBottom: 12, borderRadius: 10 }}
            title="Gagal memuat rekap prestasi"
            description={recapQuery.error?.message ?? 'Periksa koneksi lalu coba lagi.'}
            action={
              <Button size="small" danger onClick={() => void recapQuery.refetch()}>
                Coba lagi
              </Button>
            }
          />
        ) : (
          <>
            {isTruncated && (
              <Alert
                type="warning"
                showIcon
                style={{ marginBottom: 12, borderRadius: 10 }}
                title={`Menampilkan ${ACHIEVEMENT_RECAP_LIMIT.toLocaleString('id')} prestasi terbaru`}
                description="Rekap dibatasi 1.000 baris. Persempit tahun ajaran, kelas, kategori, atau tingkat untuk melihat sisanya."
              />
            )}

            {screens.md === false ? (
              <AchievementCards
                rows={paginatedRows}
                loading={recapQuery.isPending}
                page={pg.page}
                pageSize={pg.pageSize}
                total={rows.length}
                onPageChange={pg.setPage}
                canWrite={canWrite}
                canDelete={canDelete}
                hasActiveFilters={hasActiveFilters}
                onDetail={setDetailRow}
                onEdit={openEdit}
                onArchive={confirmArchive}
                onReset={clearFilters}
                onCreate={openCreate}
              />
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
                locale={{
                  emptyText: (
                    <Empty
                      image={Empty.PRESENTED_IMAGE_SIMPLE}
                      description={
                        hasActiveFilters
                          ? 'Tidak ada prestasi yang cocok dengan filter'
                          : 'Belum ada prestasi'
                      }
                    >
                      {hasActiveFilters ? (
                        <Button onClick={clearFilters}>Reset filter</Button>
                      ) : canWrite ? (
                        <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
                          Tambah Prestasi
                        </Button>
                      ) : undefined}
                    </Empty>
                  ),
                }}
              />
            )}
          </>
        )}
      </Card>

      <AchievementImportModal open={importOpen} onClose={() => setImportOpen(false)} />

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
          saving={save.isPending || saveMany.isPending}
          initial={editing}
          onClose={closeForm}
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
          groupSlot={
            <StudentMultiSelect
              value={groupIds}
              onChange={setGroupIds}
              placeholder="Cari dan pilih anggota kelompok"
            />
          }
          groupCount={groupIds.length}
          validateSelection={(mode) => {
            if (mode === 'group') {
              return groupIds.length > 0 ? null : 'Pilih minimal satu santri untuk kelompok'
            }
            return studentId ? null : 'Pilih santri terlebih dahulu'
          }}
          onSubmit={(value, mode) => {
            const shared = {
              ...value,
              academic_year_id: editing ? editing.academic_year_id : academicYearId ?? null,
              semester: editing ? editing.semester : semester ?? null,
            }

            if (editing) {
              if (!studentId) {
                message.warning('Pilih santri terlebih dahulu')
                return
              }
              save.mutate(
                { id: editing.id, value: { ...shared, student_id: studentId } },
                {
                  onSuccess: () => {
                    message.success('Prestasi diperbarui')
                    closeForm()
                  },
                  // Sejak tahun ajaran dikunci ikut membekukan `student_achievements`,
                  // simpan bisa ditolak. Tanpa pesan, pengguna mengira tersimpan.
                  onError: (err: Error) => message.error(err.message || 'Gagal menyimpan prestasi'),
                },
              )
              return
            }

            if (mode === 'group') {
              if (groupIds.length === 0) return
              const count = groupIds.length
              saveMany.mutate(
                groupIds.map((id) => ({ ...shared, student_id: id })),
                {
                  onSuccess: () => {
                    message.success(`Prestasi dicatat untuk ${count} santri`)
                    closeForm()
                  },
                  onError: (err: Error) => message.error(err.message || 'Gagal menyimpan prestasi'),
                },
              )
              return
            }

            if (!studentId) {
              message.warning('Pilih santri terlebih dahulu')
              return
            }
            save.mutate(
              { value: { ...shared, student_id: studentId } },
              {
                onSuccess: () => {
                  message.success('Prestasi disimpan')
                  closeForm()
                },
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
