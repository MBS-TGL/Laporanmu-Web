import { useMemo, useState } from 'react'
import {
  App,
  Button,
  Card,
  DatePicker,
  Empty,
  Select,
  Space,
  Tooltip,
  Typography,
  theme,
} from 'antd'
import { CheckOutlined, PrinterOutlined, SyncOutlined } from '@ant-design/icons'
import dayjs, { type Dayjs } from 'dayjs'
import { useTabActions } from '../../../shared/components/ActionsSlot'
import { PageHeader } from '../../../shared/components/PageHeader'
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
 */
export function PrestasiTab({ active }: { active: boolean }) {
  const { message } = App.useApp()
  const { token } = theme.useToken()
  const { canWrite } = usePermissions()
  const { groups, isLoading: scopeLoading, groupsQuery } = useScopedHalaqah()
  const { myTeacherId } = useHalaqahScope()
  const [groupId, setGroupId] = useState<string | undefined>()
  const [period, setPeriod] = useState<Dayjs>(dayjs())
  const [onlyEmpty, setOnlyEmpty] = useState(false)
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

  if (scopeLoading || groupsQuery.isPending) return <Card loading />
  if (!groups || groups.length === 0) return <Empty description="Belum ada kelompok halaqah" />

  const groupOptions = groups.map((g) => ({ value: g.id, label: g.name }))

  return (
    <div>
      <div className="print-hide">
        <PageHeader title="Buku Prestasi" subtitle="Setoran harian & paraf guru" />
        <Card size="small" style={{ marginBottom: 12 }}>
          <Space wrap>
            <Select
              style={{ minWidth: 200 }}
              placeholder="Pilih kelompok"
              value={groupId}
              onChange={setGroupId}
              options={groupOptions}
            />
            <DatePicker
              picker="month"
              value={period}
              onChange={(v) => v && setPeriod(v)}
              allowClear={false}
              format="MMMM YYYY"
            />
            <Button onClick={() => setOnlyEmpty((v) => !v)} type={onlyEmpty ? 'primary' : 'default'}>
              {onlyEmpty ? 'Menampilkan belum diparaf' : 'Sembunyikan yang sudah diparaf'}
            </Button>
            <Button disabled={!canWrite} onClick={handleUnverifyAll}>
              Lepas semua paraf
            </Button>
          </Space>
          {!canWrite ? (
            <Typography.Text type="secondary" style={{ fontSize: 12, display: 'block', marginTop: 8 }}>
              Hanya guru yang dapat memaraf buku ini.
            </Typography.Text>
          ) : null}
        </Card>
      </div>

      <div
        style={{
          overflowX: 'auto',
          border: `1px solid ${token.colorBorder}`,
          borderRadius: token.borderRadius,
        }}
      >
        <table
          className="prestasi-sheet"
          style={{ borderCollapse: 'collapse', width: '100%', minWidth: 760 }}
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
            {members.length === 0 ? (
              <tr>
                <td colSpan={7} style={{ padding: 16, textAlign: 'center' }}>
                  Kelompok ini belum punya anggota
                </td>
              </tr>
            ) : (
              members.map((member) => (
                <MemberBlock
                  key={member.id}
                  studentName={member.students?.name ?? '-'}
                  byDate={grid.get(member.student_id)}
                  daysInMonth={daysInMonth}
                  period={period}
                  onlyEmpty={onlyEmpty}
                />
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}

/** Blok satu santri: judul nama + baris harian. */
function MemberBlock({
  studentName,
  byDate,
  daysInMonth,
  period,
  onlyEmpty,
}: {
  studentName: string
  byDate: Map<string, DayCell> | undefined
  daysInMonth: number
  period: Dayjs
  onlyEmpty: boolean
}) {
  const { token } = theme.useToken()

  // Saat mode "belum diparaf", tampilkan hanya hari yang punya setoran belum diparaf.
  const rows: { day: number; cell: DayCell }[] = []
  for (let day = 1; day <= daysInMonth; day += 1) {
    const iso = period.date(day).format('YYYY-MM-DD')
    const cell = byDate?.get(iso) ?? EMPTY_CELL
    if (onlyEmpty && (cell.ids.length === 0 || cell.verified)) continue
    rows.push({ day, cell })
  }
  if (rows.length === 0) return null

  return (
    <>
      <tr>
        <td
          colSpan={7}
          style={{
            padding: '8px 10px',
            fontWeight: 700,
            background: token.colorFillQuaternary,
            borderTop: `1px solid ${token.colorBorder}`,
            textAlign: 'left',
          }}
        >
          {studentName}
        </td>
      </tr>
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
