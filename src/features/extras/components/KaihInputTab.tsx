import { useMemo, useState } from 'react'
import { Button, Card, DatePicker, Empty, Input, Segmented, Skeleton, theme } from 'antd'
import { SaveOutlined } from '@ant-design/icons'
import dayjs, { type Dayjs } from 'dayjs'
import { StudentSelect } from '../../../shared/components/StudentSelect'
import { useSaveMutabaah, useMutabaahDay } from '../hooks'
import { KAIH_MAX_VALUE, KAIH_VALUE_LABEL, carryStoredEntries, cleanKaihEntries, groupKaihItems, kaihScore, type KaihEntries } from '../kaih'
import type { KaihHabitRow, KaihItem } from '../api'

interface KaihInputTabProps {
  active: boolean
  habits: KaihHabitRow[]
  items: KaihItem[]
  loading: boolean
  /** true saat flag modul mati atau data belum siap */
  disabled?: boolean
}

/**
 * Input harian 7 KAIH: pilih santri & tanggal, isi tiap subkegiatan 0..3.
 * Subkegiatan dikelompokkan per kebiasaan; poin mengikuti master butir.
 */
export function KaihInputTab({ active, habits, items, loading, disabled }: KaihInputTabProps) {
  const { token } = theme.useToken()
  const save = useSaveMutabaah()
  const [studentId, setStudentId] = useState<string | undefined>()
  const [formDate, setFormDate] = useState<Dayjs>(() => dayjs())
  const [entries, setEntries] = useState<KaihEntries>({})
  const [note, setNote] = useState('')

  const logDate = formDate.format('YYYY-MM-DD')
  // Muat isian tersimpan untuk santri+tanggal ini. Tanpa ini, `upsert` menimpa
  // seluruh `items` dan entri sebelumnya hilang begitu form disimpan.
  const existing = useMutabaahDay(studentId, logDate, active)

  // Salin baris tersimpan ke form saat santri/tanggal berganti atau data datang.
  // Pola "sesuaikan state saat render" (bukan useEffect) agar tidak render berantai.
  const [loaded, setLoaded] = useState<{
    studentId?: string
    date: string
    data: { items: Record<string, number>; note: string | null } | null | undefined
  }>({ studentId: undefined, date: '', data: undefined })
  if (
    existing.data !== loaded.data ||
    studentId !== loaded.studentId ||
    logDate !== loaded.date
  ) {
    setLoaded({ studentId, date: logDate, data: existing.data })
    setEntries(carryStoredEntries(existing.data?.items, items))
    setNote(existing.data?.note ?? '')
  }

  const groups = useMemo(() => groupKaihItems(items, habits), [items, habits])
  const { total, filled } = useMemo(() => kaihScore(entries, items), [entries, items])

  const canSave = Boolean(studentId) && !disabled && !save.isPending && !existing.isPending

  const hasStored = (existing.data?.items
    ? Object.values(existing.data.items).some((v) => Number(v) > 0)
    : false)

  const handleSave = () => {
    if (!studentId) return
    const cleaned = cleanKaihEntries(entries)
    const score = kaihScore(cleaned, items)
    save.mutate(
      {
        student_id: studentId,
        log_date: logDate,
        items: cleaned,
        note: note.trim() || null,
        score: null,
        total_points: score.total,
        filled_count: score.filled,
      },
      {
        onSuccess: () => {
          // Biarkan form menampilkan isian yang baru disimpan; jangan dikosongkan
          // agar guru bisa memeriksa hasilnya.
          void existing.refetch()
        },
      },
    )
  }

  if (loading) {
    return (
      <Card>
        <Skeleton active paragraph={{ rows: 8 }} />
      </Card>
    )
  }

  if (items.length === 0) {
    return (
      <Empty
        description="Belum ada subkegiatan 7 KAIH. Tambahkan di sub-tab Master."
      />
    )
  }

  return (
    <div style={{ display: 'grid', gap: 14 }}>
      <Card style={{ borderColor: token.colorBorderSecondary }}>
        <div style={{ fontSize: 12.5, color: token.colorTextSecondary, marginBottom: 14 }}>
          Kebiasaan harian santri. Tiap subkegiatan dinilai Tidak, Sebagian, Ya, atau Penuh.
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
          <div style={{ flex: '1 1 240px', minWidth: 200 }}>
            <StudentSelect value={studentId} onChange={setStudentId} />
          </div>
          <DatePicker
            value={formDate}
            onChange={(d) => d && setFormDate(d)}
            format="DD MMM YYYY"
            style={{ width: 160 }}
            disabled={!active}
          />
        </div>

        <div style={{ display: 'grid', gap: 16 }}>
          {groups.map(({ habit, items: habitItems }) =>
            habitItems.length === 0 ? null : (
              <section key={habit.key} aria-label={habit.label}>
                <div
                  style={{
                    fontSize: 12,
                    fontWeight: 700,
                    letterSpacing: '0.06em',
                    textTransform: 'uppercase',
                    color: token.colorTextTertiary,
                    marginBottom: 8,
                  }}
                >
                  {habit.label}
                </div>
                <div style={{ display: 'grid', gap: 8 }}>
                  {habitItems.map((item) => (
                    <div
                      key={item.id}
                      style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}
                    >
                      <span style={{ flex: '1 1 200px', fontSize: 13, color: token.colorText }}>
                        {item.label}
                        <span style={{ marginLeft: 6, fontSize: 11.5, color: token.colorTextTertiary }}>
                          {Number(item.points)} poin
                        </span>
                      </span>
                      <Segmented
                        size="small"
                        value={entries[item.id] ?? 0}
                        onChange={(v) =>
                          setEntries((prev) => {
                            const next = { ...prev }
                            const n = Number(v)
                            if (n <= 0) delete next[item.id]
                            else next[item.id] = n
                            return next
                          })
                        }
                        options={KAIH_VALUE_LABEL.map((label, index) => ({
                          label,
                          value: index,
                          disabled: index > KAIH_MAX_VALUE,
                        }))}
                        disabled={!active || disabled}
                      />
                    </div>
                  ))}
                </div>
              </section>
            ),
          )}
        </div>

        <Input.TextArea
          rows={2}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Catatan pembinaan (opsional)"
          maxLength={400}
          style={{ marginTop: 14 }}
          disabled={!active || disabled}
        />

        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 12, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 13, color: token.colorTextSecondary }}>
            {filled} kegiatan terisi · <strong>{total}</strong> poin
          </span>
          {hasStored && (
            <span style={{ fontSize: 12, color: token.colorTextTertiary }}>
              Memuat isian tersimpan untuk tanggal ini; simpan akan memperbaruinya.
            </span>
          )}
          {existing.isError && (
            <span style={{ fontSize: 12, color: token.colorErrorText }}>
              Gagal memuat isian tersimpan. Menyimpan sekarang bisa menimpa data lama.
            </span>
          )}
          <Button
            type="primary"
            icon={<SaveOutlined />}
            disabled={!canSave}
            loading={save.isPending}
            onClick={handleSave}
          >
            Simpan
          </Button>
        </div>
      </Card>
    </div>
  )
}
