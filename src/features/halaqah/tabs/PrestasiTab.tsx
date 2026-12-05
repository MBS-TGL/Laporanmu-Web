import { useMemo, useState } from 'react'
import {
  Alert,
  App,
  Avatar,
  Button,
  Card,
  DatePicker,
  Empty,
  Grid,
  Popconfirm,
  Segmented,
  Select,
  Space,
  Tag,
  Tooltip,
  Typography,
  theme,
} from 'antd'
import {
  BookOutlined,
  CalendarOutlined,
  CheckCircleOutlined,
  CheckOutlined,
  LeftOutlined,
  PrinterOutlined,
  RetweetOutlined,
  RightOutlined,
  SyncOutlined,
} from '@ant-design/icons'
import dayjs, { type Dayjs } from 'dayjs'
import { useTabActions } from '../../../shared/components/ActionsSlot'
import { formatDisplayName } from '../../../shared/utils/displayName'
import { WAFA_LEVEL_LABEL } from '../../students/types'
import { usePermissions } from '../../../shared/hooks/useProfile'
import { useHalaqahMembers, useTahfidzForBook, useVerifyTahfidz } from '../hooks'
import { useHalaqahScope, useScopedHalaqah } from '../useHalaqahScope'
import { StatChip } from '../../../shared/components/StatChip'
import { BookTable } from '../components/BookTable'
import { BookPrint } from '../components/BookPrint'
import { buildBookDays, buildBookGrid, computeBookStats, initialsOf } from '../bookGrid'
import { ClassChip } from '../../../shared/components/ClassChip'
import { StudentName } from '../../../shared/components/StudentName'

type RowFilter = 'all' | 'active' | 'pending'

/**
 * Buku Prestasi: tampilan harian dari setoran tahfidz santri.
 * Menggunakan sumber data tunggal `tahfidz_records`.
 */
export function PrestasiTab({ active }: { active: boolean }) {
  const { message } = App.useApp()
  const { token } = theme.useToken()
  const { canWrite } = usePermissions()
  const screens = Grid.useBreakpoint()
  const isMobile = !screens.md
  
  const { groups, isLoading: scopeLoading, groupsQuery } = useScopedHalaqah()
  const { myTeacherId } = useHalaqahScope()
  const [groupId, setGroupId] = useState<string | undefined>()
  const [period, setPeriod] = useState<Dayjs>(dayjs())
  const [rowFilter, setRowFilter] = useState<RowFilter>('all')
  const [studentId, setStudentId] = useState<string | undefined>()
  const verifyMutation = useVerifyTahfidz()

  // Kelompok default: yang pertama dalam scope (adjust-state-on-render).
  const [autoGroupId, setAutoGroupId] = useState<string | undefined>()
  if (!groupId && autoGroupId === undefined && groups && groups.length > 0) {
    setAutoGroupId(groups[0].id)
    setGroupId(groups[0].id)
  }

  const from = period.startOf('month').format('YYYY-MM-DD')
  const to = period.endOf('month').format('YYYY-MM-DD')
  const membersQuery = useHalaqahMembers(groupId)
  const members = useMemo(() => membersQuery.data ?? [], [membersQuery.data])
  const studentIds = useMemo(() => members.map((m) => m.student_id), [members])
  const bookQuery = useTahfidzForBook(studentIds, from, to)

  const daysInMonth = period.daysInMonth()

  // Santri aktif: pilihan pengguna, atau anggota pertama bila belum dipilih.
  const activeIndex = Math.max(
    0,
    members.findIndex((m) => m.student_id === studentId),
  )
  const activeMember = members[activeIndex]

  const grid = useMemo(() => buildBookGrid(bookQuery.data ?? []), [bookQuery.data])
  const dayRows = useMemo(
    () => buildBookDays(period, activeMember?.student_id, grid),
    [activeMember, grid, period],
  )
  const stats = useMemo(() => computeBookStats(dayRows), [dayRows])

  // Id belum diparaf se-kelompok (sumber tombol "Paraf Semua" di PageHeader).
  const pendingIds = useMemo(() => {
    const ids: string[] = []
    for (const byDate of grid.values()) {
      for (const cell of byDate.values()) {
        ids.push(...cell.pendingIds)
      }
    }
    return ids
  }, [grid])

  /** Setoran santri aktif: id yang menunggu paraf dan yang sudah diparaf. */
  const activeIds = useMemo(() => {
    const byDate = activeMember ? grid.get(activeMember.student_id) : undefined
    const pending: string[] = []
    const verified: string[] = []
    for (const cell of byDate?.values() ?? []) {
      pending.push(...cell.pendingIds)
      verified.push(...cell.ids.filter((id) => !cell.pendingIds.includes(id)))
    }
    return { pending, verified }
  }, [grid, activeMember])
  const activePendingIds = activeIds.pending

  const visibleRows = dayRows.filter(({ cell }) => {
    if (rowFilter === 'all') return true
    if (rowFilter === 'active') return cell.ids.length > 0
    return cell.pendingIds.length > 0
  })

  const handleVerifyDay = (ids: string[]) => {
    if (!canWrite || ids.length === 0) return
    verifyMutation.mutate(
      { ids, verifiedBy: myTeacherId },
      {
        onSuccess: () => message.success('Setoran diparaf'),
        onError: (err: Error) => message.error(err.message || 'Gagal memaraf'),
      },
    )
  }

  const handleVerifyAll = () => {
    if (!canWrite || pendingIds.length === 0) return
    verifyMutation.mutate(
      { ids: pendingIds, verifiedBy: myTeacherId },
      {
        onSuccess: () => message.success(`${pendingIds.length} setoran diparaf`),
        onError: (err: Error) => message.error(err.message || 'Gagal memaraf'),
      },
    )
  }

  const handleVerifyStudent = () => {
    if (!canWrite || activePendingIds.length === 0) return
    verifyMutation.mutate(
      { ids: activePendingIds, verifiedBy: myTeacherId },
      {
        onSuccess: () => message.success(`${activePendingIds.length} setoran diparaf`),
        onError: (err: Error) => message.error(err.message || 'Gagal memaraf'),
      },
    )
  }

  // "Lepas paraf" berlaku untuk santri aktif saja karena tombolnya duduk di
  // kartu santri itu (jangan loop seluruh kelompok).
  const handleUnverifyStudent = () => {
    const ids = activeIds.verified
    if (!canWrite || ids.length === 0) return
    verifyMutation.mutate(
      { ids, verifiedBy: null },
      {
        onSuccess: () => message.success(`${ids.length} paraf dilepas`),
        onError: (err: Error) => message.error(err.message || 'Gagal melepas paraf'),
      },
    )
  }

  const tabActions = useTabActions(
    active,
    <Space>
      <Tooltip title="Muat ulang data">
        <Button
          icon={<SyncOutlined spin={bookQuery.isFetching} />}
          onClick={() => void bookQuery.refetch()}
          aria-label="Muat ulang"
        />
      </Tooltip>
      <Tooltip title="Cetak buku prestasi bulan ini">
        <Button icon={<PrinterOutlined />} onClick={() => window.print()}>
          Cetak
        </Button>
      </Tooltip>
      {canWrite && (
        <Popconfirm
          title="Paraf semua setoran?"
          description={`Tandai ${pendingIds.length} setoran bulan ini sebagai sudah diperiksa.`}
          onConfirm={handleVerifyAll}
          okText="Ya, Paraf Semua"
          disabled={pendingIds.length === 0}
        >
          <Button
            type="primary"
            icon={<CheckOutlined />}
            disabled={pendingIds.length === 0}
            loading={verifyMutation.isPending}
          >
            Paraf Semua{pendingIds.length > 0 ? ` (${pendingIds.length})` : ''}
          </Button>
        </Popconfirm>
      )}
    </Space>,
  )

  if (scopeLoading || groupsQuery.isPending) return <Card loading style={{ minHeight: 300 }} />
  if (groupsQuery.isError)
    return (
      <Alert
        type="error"
        showIcon
        message="Gagal memuat daftar kelompok halaqah"
        action={
          <Button size="small" onClick={() => void groupsQuery.refetch()}>
            Coba lagi
          </Button>
        }
      />
    )
  if (!groups || groups.length === 0) return <Empty description="Belum ada kelompok halaqah" />

  const groupOptions = groups.map((g) => ({ value: g.id, label: g.name }))
  const studentOptions = members.map((m) => ({
    value: m.student_id,
    label: formatDisplayName(m.students?.name) || '-',
  }))

  const emptyText = rowFilter === 'pending' ? 'Semua setoran sudah diparaf' : 'Belum ada setoran bulan ini'

  return (
    <div>
      {tabActions}

      <div className="print-hide" style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
        <StatChip 
          icon={<CalendarOutlined />} 
          label="Hari Setor" 
          value={`${stats.days}/${daysInMonth}`} 
          color="indigo" 
          loading={bookQuery.isPending}
        />
        <StatChip 
          icon={<BookOutlined />} 
          label="Ziyadah" 
          value={stats.ziyadah} 
          color="emerald" 
          loading={bookQuery.isPending}
        />
        <StatChip 
          icon={<RetweetOutlined />} 
          label="Murojaah" 
          value={stats.murojaah} 
          color="sky" 
          loading={bookQuery.isPending}
        />
        <StatChip
          icon={<CheckCircleOutlined />}
          label="Hari Diparaf"
          value={`${stats.verifiedDays}/${stats.days}`}
          color={stats.pendingDays > 0 ? 'amber' : 'emerald'}
          loading={bookQuery.isPending}
        />
      </div>

      <Card style={{ marginBottom: 16 }} className="print-hide" styles={{ body: { padding: 12 } }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', flex: 1 }}>
            <Select
              style={{ width: isMobile ? '100%' : 190 }}
              placeholder="Pilih kelompok"
              value={groupId}
              onChange={(v) => {
                setGroupId(v)
                setStudentId(undefined)
              }}
              options={groupOptions}
              aria-label="Kelompok"
            />
            <DatePicker
              picker="month"
              value={period}
              onChange={(v) => v && setPeriod(v)}
              allowClear={false}
              format="MMM YYYY"
              style={{ width: isMobile ? '100%' : 130 }}
              aria-label="Bulan"
            />
            <Space.Compact style={{ width: isMobile ? '100%' : 'auto' }}>
              <Tooltip title="Santri sebelumnya">
                <Button
                  icon={<LeftOutlined />}
                  aria-label="Santri sebelumnya"
                  disabled={activeIndex <= 0}
                  onClick={() => setStudentId(members[activeIndex - 1]?.student_id)}
                />
              </Tooltip>
              <Select
                style={{ flex: 1, minWidth: isMobile ? 0 : 210 }}
                placeholder="Pilih santri"
                value={activeMember?.student_id}
                onChange={setStudentId}
                options={studentOptions}
                showSearch
                optionFilterProp="label"
                aria-label="Santri"
                suffixIcon={
                  <span style={{ fontSize: 11, color: token.colorTextTertiary }}>
                    {members.length > 0 ? `${activeIndex + 1}/${members.length}` : '0/0'}
                  </span>
                }
                disabled={members.length === 0}
              />
              <Tooltip title="Santri berikutnya">
                <Button
                  icon={<RightOutlined />}
                  aria-label="Santri berikutnya"
                  disabled={activeIndex >= members.length - 1}
                  onClick={() => setStudentId(members[activeIndex + 1]?.student_id)}
                />
              </Tooltip>
            </Space.Compact>
          </div>
        </div>
      </Card>

      <Card className="print-hide" styles={{ body: { padding: 0 } }}>
        {members.length === 0 ? (
          <div style={{ padding: 24 }}>
            <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Kelompok ini belum punya anggota" />
          </div>
        ) : (
          <>
            <div
              style={{
                padding: '16px 20px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: 16,
                borderBottom: `1px solid ${token.colorBorderSecondary}`,
                background: token.colorBgContainer
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
                <Avatar 
                  size={44} 
                  style={{ backgroundColor: token.colorPrimary, fontWeight: 700, fontSize: 16, borderRadius: 12 }}
                >
                  {initialsOf(activeMember?.students?.name || '?')}
                </Avatar>
                <div style={{ minWidth: 0 }}>
                  <StudentName name={activeMember?.students?.name} size={16} weight={700} style={{ display: 'block', lineHeight: 1.3 }} />
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <Typography.Text type="secondary" style={{ fontSize: 12.5 }}>
                      {activeMember?.students?.registration_code}
                    </Typography.Text>
                    {activeMember?.students?.wafa_level && (
                      <>
                        <span style={{ color: token.colorTextQuaternary }}>•</span>
                        <Tag style={{ margin: 0, fontSize: 11 }}>
                          {WAFA_LEVEL_LABEL[activeMember.students.wafa_level]}
                        </Tag>
                      </>
                    )}
                    <ClassChip name={activeMember?.students?.classes?.name} />
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                <Segmented
                  value={rowFilter}
                  onChange={(v) => setRowFilter(v as RowFilter)}
                  options={[
                    { label: isMobile ? 'Semua' : `Semua (${daysInMonth})`, value: 'all' },
                    { label: isMobile ? 'Setoran' : `Ada setoran (${stats.days})`, value: 'active' },
                    { label: isMobile ? 'Belum' : `Belum diparaf (${stats.pendingDays})`, value: 'pending' },
                  ]}
                />
                
                {canWrite && (
                  <Space size={8}>
                    <Button 
                      size="small"
                      icon={<CheckOutlined />} 
                      disabled={activePendingIds.length === 0}
                      loading={verifyMutation.isPending}
                      onClick={handleVerifyStudent}
                    >
                      Paraf Santri{isMobile ? '' : ' Ini'}{activePendingIds.length > 0 ? ` (${activePendingIds.length})` : ''}
                    </Button>
                    <Popconfirm
                      title="Lepas semua paraf?"
                      description={`Hapus tanda tangan guru pada ${activeIds.verified.length} setoran santri ini (bulan terpilih).`}
                      onConfirm={handleUnverifyStudent}
                      okText="Ya, Lepas"
                      cancelText="Batal"
                      okButtonProps={{ danger: true }}
                      disabled={activeIds.verified.length === 0}
                    >
                      <Button size="small" disabled={activeIds.verified.length === 0}>
                        Lepas Paraf
                      </Button>
                    </Popconfirm>
                  </Space>
                )}
              </div>
            </div>

            {bookQuery.isError ? (
              <Alert
                type="error"
                showIcon
                style={{ margin: 16 }}
                message="Gagal memuat setoran bulan ini"
                action={
                  <Button size="small" onClick={() => void bookQuery.refetch()}>
                    Coba lagi
                  </Button>
                }
              />
            ) : (
              <BookTable
                rows={visibleRows}
                loading={bookQuery.isPending || bookQuery.isFetching}
                canWrite={canWrite}
                isVerifying={verifyMutation.isPending}
                onVerifyDay={handleVerifyDay}
                emptyText={emptyText}
              />
            )}
          </>
        )}
      </Card>

      {members.length > 0 && (
        <BookPrint 
          rows={dayRows} 
          period={period} 
          studentName={activeMember?.students?.name || ''} 
        />
      )}
    </div>
  )
}
