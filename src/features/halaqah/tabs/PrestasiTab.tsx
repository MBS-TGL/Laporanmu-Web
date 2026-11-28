import { useMemo, useState } from 'react'
import {
  App,
  Button,
  Card,
  DatePicker,
  Empty,
  Select,
  Space,
  Switch,
  Tooltip,
  Typography,
  theme,
} from 'antd'
import {
  CheckOutlined,
  LeftOutlined,
  PrinterOutlined,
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
import type { TahfidzRecord } from '../types'

/** Satu sel buku prestasi = gabungan setoran satu santri pada satu hari. */
interface DayCell {
  ziyadah: string[]
  murojaah: string[]
  /** Keterangan (surah + ayat + catatan) dipisah koma. */
  ziyadahNote: string[]
  murojaahNote: string[]
  ids: string[]
  verified: boolean
  verifierName: string
}

const EMPTY_CELL: DayCell = {
  ziyadah: [],
  murojaah: [],
  ziyadahNote: [],
  murojaahNote: [],
  ids: [],
  verified: false,
  verifierName: '',
}

/** Ringkas satu setoran menjadi teks pendek: "Al-Baqarah 1-5" atau surah saja. */
function describeRecord(record: TahfidzRecord): string {
  const ayah =
    record.from_ayat && record.to_ayat
      ? `${record.from_ayat}-${record.to_ayat}`
      : record.from_ayat
        ? `${record.from_ayat}`
        : ''
  return ayah ? `${record.surah} ${ayah}` : record.surah
}

/**
 * Buku Prestasi: tampilan harian dari `tahfidz_records` (tab Setoran).
 * Tidak punya tabel sendiri — satu sumber data, sehingga rekap raport, tab
 * Setoran, dan buku ini selalu menunjukkan angka yang sama. Yang ditambahkan
 * di sini hanya PARAF: menandai setoran sudah diverifikasi guru.
 *
 * Satu santri ditampilkan sekaligus (dropdown + tombol sebelumnya/berikutnya)
 * agar tabel tidak memanjang 31 baris × seluruh anggota kelompok.
 */
export function PrestasiTab({ active }: { active: boolean }) {
  const { message } = App.useApp()
  const { token } = theme.useToken()
  const { canWrite } = usePermissions()
  const { groups, isLoading: scopeLoading, groupsQuery } = useScopedHalaqah()
  const { myTeacherId } = useHalaqahScope()
  const [groupId, setGroupId] = useState<string | undefined>()
  const [period, setPeriod] = useState<Dayjs>(dayjs())
  const [onlyPending, setOnlyPending] = useState(false)
  const [studentId, setStudentId] = useState<string | undefined>()
  const verifyMutation = useVerifyTahfidz()

  // Kelompok default: yang pertama dalam scope (pola adjust-state-on-render).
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

  // Santri aktif: pilihan pengguna, atau anggota pertama bila belum dipilih /
  // pindah kelompok. Dihitung saat render agar tidak perlu sinkron state.
  const activeIndex = Math.max(
    0,
    members.findIndex((m) => m.student_id === studentId),
  )
  const activeMember = members[activeIndex]

  /** Peta santri → tanggal → sel ringkas. */
  const grid = useMemo(() => {
    const map = new Map<string, Map<string, DayCell>>()
    for (const record of bookQuery.data ?? []) {
      const byDate = map.get(record.student_id) ?? new Map<string, DayCell>()
      const date = record.recorded_at.slice(0, 10)
      const cell = byDate.get(date) ?? { ...EMPTY_CELL }
      const bucket = record.kind === 'ziyadah' ? cell.ziyadah : cell.murojaah
      const noteBucket = record.kind === 'ziyadah' ? cell.ziyadahNote : cell.murojaahNote
      bucket.push(describeRecord(record))
      if (record.note?.trim()) noteBucket.push(record.note.trim())
      cell.ids.push(record.id)
      if (record.verified_at) {
        cell.verified = true
        cell.verifierName = record.verifier?.name ?? 'Diparaf'
      }
      byDate.set(date, cell)
      map.set(record.student_id, byDate)
    }
    return map
  }, [bookQuery.data])

  const pendingIds = useMemo(() => {
    const ids: string[] = []
    for (const byDate of grid.values()) {
      for (const cell of byDate.values()) {
        if (!cell.verified) ids.push(...cell.ids)
      }
    }
    return ids
  }, [grid])

  // Id setoran santri aktif & belum diparaf — dasar tombol paraf per santri.
  const activePendingIds = useMemo(() => {
    const byDate = activeMember ? grid.get(activeMember.student_id) : undefined
    if (!byDate) return []
    const ids: string[] = []
    for (const cell of byDate.values()) {
      if (!cell.verified) ids.push(...cell.ids)
    }
    return ids
  }, [grid, activeMember])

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

  const handleUnverifyAll = () => {
    const ids: string[] = []
    for (const byDate of grid.values()) {
      for (const cell of byDate.values()) {
        if (cell.verified) ids.push(...cell.ids)
      }
    }
    if (!canWrite || ids.length === 0) return
    verifyMutation.mutate(
      { ids, verifiedBy: null },
      {
        onSuccess: () => message.success(`${ids.length} paraf dilepas`),
        onError: (err: Error) => message.error(err.message || 'Gagal melepas paraf'),
      },
    )
  }

  useTabActions(
    active,
    <Space>
      <Tooltip title="Muat ulang data">
        <Button
          icon={<SyncOutlined spin={bookQuery.isFetching} />}
          onClick={() => void bookQuery.refetch()}
          aria-label="Muat ulang"
        />
      </Tooltip>
      <Tooltip title="Cetak formulir 31 baris untuk ditandatangani">
        <Button icon={<PrinterOutlined />} onClick={() => window.print()}>
          Cetak
        </Button>
      </Tooltip>
      <Tooltip title="Tandai semua setoran bulan ini sudah diperiksa">
        <Button
          type="primary"
          icon={<CheckOutlined />}
          disabled={!canWrite || pendingIds.length === 0}
          loading={verifyMutation.isPending}
          onClick={handleVerifyAll}
        >
          Paraf semua{pendingIds.length > 0 ? ` (${pendingIds.length})` : ''}
        </Button>
      </Tooltip>
    </Space>,
  )

  if (scopeLoading || groupsQuery.isPending) return <Card loading style={{ minHeight: 300 }} />
  if (!groups || groups.length === 0) return <Empty description="Belum ada kelompok halaqah" />

  const groupOptions = groups.map((g) => ({ value: g.id, label: g.name }))
  const studentOptions = members.map((m) => ({
    value: m.student_id,
    label: formatDisplayName(m.students?.name) || '-',
  }))

  return (
    <>
      <Card style={{ marginBottom: 16 }} className="print-hide" styles={{ body: { padding: 12 } }}>
        {/* Satu baris: filter di kiri, aksi di kanan. Membungkus otomatis hanya
            terjadi di layar sempit, jadi desktop tetap satu baris. */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', minWidth: 0 }}>
            <Select
              style={{ width: 190 }}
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
              style={{ width: 130 }}
              aria-label="Bulan"
            />
            <Space.Compact>
              <Tooltip title="Santri sebelumnya">
                <Button
                  icon={<LeftOutlined />}
                  aria-label="Santri sebelumnya"
                  disabled={activeIndex <= 0}
                  onClick={() => setStudentId(members[activeIndex - 1]?.student_id)}
                />
              </Tooltip>
              <Select
                style={{ width: 210 }}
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
            <Tooltip title="Sembunyikan baris yang sudah diparaf">
              <Space size={6}>
                <Switch size="small" checked={onlyPending} onChange={setOnlyPending} />
                <Typography.Text style={{ fontSize: 12.5, whiteSpace: 'nowrap' }}>
                  Belum diparaf
                </Typography.Text>
              </Space>
            </Tooltip>
          </div>

          <Space size={8} wrap>
            <Tooltip title="Paraf semua setoran santri ini pada bulan terpilih">
              <Button
                icon={<CheckOutlined />}
                disabled={!canWrite || activePendingIds.length === 0}
                loading={verifyMutation.isPending}
                onClick={handleVerifyStudent}
              >
                Paraf santri ini
                {activePendingIds.length > 0 ? ` (${activePendingIds.length})` : ''}
              </Button>
            </Tooltip>
            <Button disabled={!canWrite} onClick={handleUnverifyAll}>
              Lepas paraf
            </Button>
          </Space>
        </div>
        {!canWrite ? (
          <Typography.Text type="secondary" style={{ fontSize: 11.5, display: 'block', marginTop: 8 }}>
            Hanya guru yang dapat memaraf.
          </Typography.Text>
        ) : null}
      </Card>

      <Card>
        {members.length === 0 ? (
          <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Kelompok ini belum punya anggota" />
        ) : (
          <>
            <div
              className="print-hide"
              style={{
                display: 'flex',
                alignItems: 'baseline',
                gap: 8,
                marginBottom: 10,
                minWidth: 0,
              }}
            >
              <Typography.Text strong style={{ fontSize: 14 }}>
                {formatDisplayName(activeMember?.students?.name)}
              </Typography.Text>
              <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                {activeMember?.students?.registration_code}
                {activeMember?.students?.wafa_level
                  ? ` · ${WAFA_LEVEL_LABEL[activeMember.students.wafa_level]}`
                  : ''}
              </Typography.Text>
            </div>

            <div style={{ overflowX: 'auto' }}>
              <table
                className="prestasi-sheet"
                style={{ borderCollapse: 'collapse', width: '100%', minWidth: 720 }}
              >
                <thead>
                  <tr>
                    <th style={{ width: 44 }}>No</th>
                    <th style={{ width: 92 }}>Tanggal</th>
                    <th>Ziyadah</th>
                    <th>Keterangan</th>
                    <th>Murojaah</th>
                    <th>Keterangan</th>
                    <th style={{ width: 120 }}>Paraf</th>
                  </tr>
                </thead>
                <tbody>
                  <StudentRows
                    byDate={activeMember ? grid.get(activeMember.student_id) : undefined}
                    daysInMonth={daysInMonth}
                    period={period}
                    onlyPending={onlyPending}
                  />
                </tbody>
              </table>
            </div>
          </>
        )}
      </Card>
    </>
  )
}

/** Baris harian satu santri. */
function StudentRows({
  byDate,
  daysInMonth,
  period,
  onlyPending,
}: {
  byDate: Map<string, DayCell> | undefined
  daysInMonth: number
  period: Dayjs
  onlyPending: boolean
}) {
  const { token } = theme.useToken()

  const rows: { day: number; cell: DayCell }[] = []
  for (let day = 1; day <= daysInMonth; day += 1) {
    const iso = period.date(day).format('YYYY-MM-DD')
    const cell = byDate?.get(iso) ?? EMPTY_CELL
    // Mode "hanya belum diparaf": sembunyikan hari tanpa setoran dan yang sudah diparaf.
    if (onlyPending && (cell.ids.length === 0 || cell.verified)) continue
    rows.push({ day, cell })
  }

  if (rows.length === 0) {
    return (
      <tr>
        <td colSpan={7} style={{ padding: 16, textAlign: 'center', color: token.colorTextTertiary }}>
          Tidak ada baris untuk ditampilkan
        </td>
      </tr>
    )
  }

  return (
    <>
      {rows.map(({ day, cell }) => (
        <tr key={day}>
          <td style={cellStyle}>{day}</td>
          <td style={cellStyle}>{period.date(day).format('DD/MM')}</td>
          <td style={{ ...cellStyle, textAlign: 'left' }}>{cell.ziyadah.join(', ')}</td>
          <td style={{ ...cellStyle, textAlign: 'left' }}>{cell.ziyadahNote.join(', ')}</td>
          <td style={{ ...cellStyle, textAlign: 'left' }}>{cell.murojaah.join(', ')}</td>
          <td style={{ ...cellStyle, textAlign: 'left' }}>{cell.murojaahNote.join(', ')}</td>
          <td style={{ ...cellStyle, fontSize: 11, color: token.colorTextTertiary }}>
            {cell.verified ? cell.verifierName : ''}
          </td>
        </tr>
      ))}
    </>
  )
}

const cellStyle: React.CSSProperties = {
  border: '1px solid #d9d9d9',
  padding: '2px 6px',
  height: 28,
  textAlign: 'center',
  fontSize: 12,
}
