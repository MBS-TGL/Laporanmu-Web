import { useMemo, useState } from 'react'
import { Button, Card, Empty, Input, Segmented, Select, Skeleton, Tag, theme } from 'antd'
import { SearchOutlined, UserDeleteOutlined, UserOutlined } from '@ant-design/icons'
import { StatChip } from '../../../shared/components/StatChip'
import { usePermissions } from '../../../shared/hooks/useProfile'
import { useAllClasses, useClassGenderCounts, useSetClassesHomeroomBulk } from '../../classes/hooks'
import { useEmployeesBrief } from '../hooks'

interface ClassRow {
  id: string
  name: string
  grade?: string | null
  academic_year_id?: string | null
  homeroom_employee_id: string | null
  homeroom_employee?: { name: string } | null
}

const UNKNOWN_GRADE = 999

const ROMAN_GRADE: Record<string, number> = {
  I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6, VII: 7, VIII: 8, IX: 9, X: 10, XI: 11, XII: 12,
}

/** Tingkat dibaca dari kolom grade, atau dari awal nama kelas ("10A Boarding Putra", "VII A"). */
function gradeOf(c: ClassRow): number {
  const src = (c.grade || c.name || '').trim()
  const digits = src.match(/^(\d{1,2})/)
  if (digits) return Number(digits[1])
  const roman = src.match(/^(XII|XI|IX|VIII|VII|VI|IV|III|II|X|V|I)(?![a-z])/)
  if (roman) return ROMAN_GRADE[roman[1]]
  return UNKNOWN_GRADE
}

const gradeLabel = (g: number) => (g === UNKNOWN_GRADE ? 'Lainnya' : `Kelas ${g}`)

/**
 * Tab Wali Kelas di halaman Pegawai. Wali dipilih langsung di baris kelasnya
 * dan tersimpan saat dipilih; kelas dikelompokkan per tingkat, kelas tanpa
 * wali diberi garis amber di tepi kiri supaya langsung terlihat.
 */
export function HomeroomTab({ active }: { active: boolean }) {
  const { token } = theme.useToken()
  const { canWrite } = usePermissions()

  const classesQuery = useAllClasses()
  const teachersQuery = useEmployeesBrief()
  const countsQuery = useClassGenderCounts()
  const homeroomMutation = useSetClassesHomeroomBulk()

  const [search, setSearch] = useState('')
  const [view, setView] = useState<'all' | 'without'>('all')
  const [gradeFilter, setGradeFilter] = useState<string>('all')
  const [savingId, setSavingId] = useState<string | null>(null)

  const counts = countsQuery.data ?? new Map<string, { total: number }>()
  const allClasses = useMemo(() => (classesQuery.data ?? []) as ClassRow[], [classesQuery.data])

  const withoutCount = useMemo(() => allClasses.filter((c) => !c.homeroom_employee_id).length, [allClasses])

  const gradeOptions = useMemo(() => {
    const grades = Array.from(new Set(allClasses.map(gradeOf))).sort((a, b) => a - b)
    return [
      { label: 'Semua tingkat', value: 'all' },
      ...grades.map((g) => ({ label: gradeLabel(g), value: String(g) })),
    ]
  }, [allClasses])

  // Guru yang sudah menjadi wali di kelas lain, dipakai sebagai petunjuk di daftar pilihan
  const teacherClasses = useMemo(() => {
    const map = new Map<string, { classId: string; name: string }[]>()
    for (const c of allClasses) {
      if (!c.homeroom_employee_id) continue
      const list = map.get(c.homeroom_employee_id) ?? []
      list.push({ classId: c.id, name: c.name })
      map.set(c.homeroom_employee_id, list)
    }
    return map
  }, [allClasses])

  const teacherOptions = useMemo(
    () => (teachersQuery.data ?? []).map((t) => ({ value: t.id, label: t.name })),
    [teachersQuery.data],
  )

  const groups = useMemo(() => {
    const q = search.trim().toLowerCase()
    const map = new Map<number, ClassRow[]>()
    for (const c of allClasses) {
      if (view === 'without' && c.homeroom_employee_id) continue
      if (gradeFilter !== 'all' && String(gradeOf(c)) !== gradeFilter) continue
      if (q && !`${c.name} ${c.homeroom_employee?.name ?? ''}`.toLowerCase().includes(q)) continue
      const g = gradeOf(c)
      map.set(g, [...(map.get(g) ?? []), c])
    }
    return Array.from(map.entries())
      .sort(([a], [b]) => a - b)
      .map(([grade, rows]) => ({
        grade,
        rows: rows.sort((a, b) => a.name.localeCompare(b.name, 'id', { numeric: true })),
      }))
  }, [allClasses, search, view, gradeFilter])

  const assign = (classId: string, teacherId: string) => {
    setSavingId(classId)
    homeroomMutation.mutate({ ids: [classId], teacherId }, { onSettled: () => setSavingId(null) })
  }

  const resetFilters = () => {
    setSearch('')
    setView('all')
    setGradeFilter('all')
  }

  if (!active) return null

  const renderRow = (r: ClassRow) => {
    const total = counts.get(r.id)?.total ?? 0
    const missing = !r.homeroom_employee_id

    return (
      <div
        key={r.id}
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: '8px 16px',
          padding: '12px 16px 12px 13px',
          borderLeft: `3px solid ${missing ? token.colorWarning : 'transparent'}`,
          borderTop: `1px solid ${token.colorBorderSecondary}`,
        }}
      >
        <div style={{ flex: '1 1 200px', minWidth: 0 }}>
          <div style={{ fontWeight: 600, fontSize: 14 }}>{r.name}</div>
          <div style={{ fontSize: 12.5, color: token.colorTextTertiary }}>
            {total === 0 ? 'Belum ada santri' : `${total} santri`}
          </div>
        </div>

        <div style={{ flex: '1 1 260px', maxWidth: 380 }}>
          {canWrite ? (
            <Select
              showSearch
              optionFilterProp="label"
              style={{ width: '100%' }}
              status={missing ? 'warning' : undefined}
              placeholder="Pilih wali kelas"
              value={r.homeroom_employee_id ?? undefined}
              loading={savingId === r.id || teachersQuery.isPending}
              disabled={savingId === r.id}
              options={teacherOptions}
              notFoundContent="Guru tidak ditemukan"
              optionRender={(opt) => {
                const others = (teacherClasses.get(String(opt.value)) ?? []).filter((c) => c.classId !== r.id)
                return (
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                    <span>{opt.label}</span>
                    {others.length > 0 && (
                      <span style={{ fontSize: 12, color: token.colorTextTertiary }}>
                        wali {others.map((c) => c.name).join(', ')}
                      </span>
                    )}
                  </div>
                )
              }}
              onChange={(v) => assign(r.id, v)}
            />
          ) : r.homeroom_employee ? (
            <span>{r.homeroom_employee.name}</span>
          ) : (
            <Tag color="warning">Belum ada wali</Tag>
          )}
        </div>
      </div>
    )
  }

  return (
    <div style={{ display: 'grid', gap: 14 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        <StatChip
          icon={<UserOutlined />}
          label="Total Kelas"
          value={allClasses.length}
          color="indigo"
          loading={classesQuery.isPending}
        />
        <StatChip
          icon={<UserDeleteOutlined />}
          label="Tanpa Wali"
          value={withoutCount}
          color="amber"
          hideIfZero
          active={view === 'without'}
          onClick={() => setView((v) => (v === 'without' ? 'all' : 'without'))}
          loading={classesQuery.isPending}
        />
      </div>

      <Card style={{ borderColor: token.colorBorderSecondary }} styles={{ body: { padding: 12 } }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
          <Input
            allowClear
            prefix={<SearchOutlined style={{ color: token.colorTextTertiary }} />}
            placeholder="Cari kelas atau wali…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ flex: '1 1 220px', minWidth: 180 }}
          />
          <Segmented
            value={view}
            onChange={(v) => setView(v as 'all' | 'without')}
            options={[
              { label: 'Semua', value: 'all' },
              { label: `Tanpa wali (${withoutCount})`, value: 'without' },
            ]}
          />
        </div>
        {gradeOptions.length > 2 && (
          <div style={{ overflowX: 'auto', marginTop: 8, paddingBottom: 2 }}>
            <Segmented value={gradeFilter} onChange={(v) => setGradeFilter(String(v))} options={gradeOptions} />
          </div>
        )}
      </Card>

      {classesQuery.isPending ? (
        <Card style={{ borderColor: token.colorBorderSecondary }}>
          <Skeleton active paragraph={{ rows: 5 }} />
        </Card>
      ) : groups.length === 0 ? (
        <Card style={{ borderColor: token.colorBorderSecondary }}>
          <Empty
            description={
              allClasses.length === 0 ? 'Belum ada kelas. Tambahkan kelas di menu Kelas.' : 'Tidak ada kelas yang cocok dengan filter ini'
            }
          >
            {allClasses.length > 0 && <Button onClick={resetFilters}>Reset filter</Button>}
          </Empty>
        </Card>
      ) : (
        groups.map(({ grade, rows }) => {
          const missing = rows.filter((r) => !r.homeroom_employee_id).length
          return (
            <Card
              key={grade}
              style={{ borderColor: token.colorBorderSecondary, overflow: 'hidden' }}
              styles={{ body: { padding: 0 } }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  padding: '12px 16px',
                  background: token.colorFillQuaternary,
                }}
              >
                <span style={{ fontWeight: 700, fontSize: 15 }}>{gradeLabel(grade)}</span>
                <span style={{ fontSize: 12.5, color: token.colorTextTertiary }}>{rows.length} kelas</span>
                {missing > 0 && (
                  <Tag color="warning" style={{ marginInlineStart: 'auto', marginInlineEnd: 0 }}>
                    {missing} tanpa wali
                  </Tag>
                )}
              </div>
              {rows.map(renderRow)}
            </Card>
          )
        })
      )}
    </div>
  )
}
