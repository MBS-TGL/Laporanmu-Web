import {
  Button,
  Popover,
  Space,
  Table,
  Typography,
  theme,
  type TableColumnsType,
} from 'antd'
import {
  ACTIVITY_COLUMN_LABEL,
  ACTIVITY_GROUPS,
  ACTIVITY_LABEL,
  ACTIVITY_STATUS_META,
  ACTIVITY_STATUS_ORDER,
} from './constants'
import type { ActivityKey, ActivityStatus, StudentActivityMarks } from './types'
import type { ReportCardStudent } from '../../report-cards/types'

interface ActivityTableProps {
  students: ReportCardStudent[]
  getMarks: (studentId: string) => StudentActivityMarks
  canWrite: boolean
  onCycle: (studentId: string, key: ActivityKey) => void
  onClear: (studentId: string, key: ActivityKey) => void
  onFillActivity: (key: ActivityKey, status: ActivityStatus | '') => void
  onOpenStudent: (studentId: string) => void
}

/** Tabel desktop: santri x delapan kegiatan, sel bersiklus status. */
export function ActivityTable({
  students,
  getMarks,
  canWrite,
  onCycle,
  onClear,
  onFillActivity,
  onOpenStudent,
}: ActivityTableProps) {
  const { token } = theme.useToken()

  const statusCellStyle = (status: ActivityStatus | '') => {
    if (status === 'H') {
      return {
        background: token.colorSuccessBg,
        borderColor: token.colorSuccessBorder,
        color: token.colorSuccessText,
      }
    }
    if (status === 'U') {
      return {
        background: token.colorWarningBg,
        borderColor: token.colorWarningBorder,
        color: token.colorWarningText,
      }
    }
    if (status === 'A') {
      return {
        background: token.colorErrorBg,
        borderColor: token.colorErrorBorder,
        color: token.colorErrorText,
      }
    }
    return {
      background: token.colorFillQuaternary,
      borderColor: token.colorBorderSecondary,
      color: token.colorTextTertiary,
    }
  }

  const renderCell = (student: ReportCardStudent, key: ActivityKey) => {
    const status = getMarks(student.id)[key] ?? ''
    const meta = status ? ACTIVITY_STATUS_META[status] : null
    const colors = statusCellStyle(status)
    const label = `${ACTIVITY_LABEL[key]} ${student.name}: ${meta?.label ?? 'belum diisi'}`
    return (
      <button
        type="button"
        disabled={!canWrite}
        onClick={() => onCycle(student.id, key)}
        onContextMenu={(e) => {
          e.preventDefault()
          if (canWrite) onClear(student.id, key)
        }}
        title={label}
        aria-label={label}
        style={{
          width: 34,
          height: 30,
          margin: '0 auto',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: 8,
          border: `1px solid ${colors.borderColor}`,
          background: colors.background,
          color: colors.color,
          fontWeight: 700,
          fontSize: 12,
          fontVariantNumeric: 'tabular-nums',
          cursor: canWrite ? 'pointer' : 'not-allowed',
          opacity: canWrite ? 1 : 0.7,
        }}
      >
        {status || '·'}
      </button>
    )
  }

  const activityColumn = (key: ActivityKey) => ({
    title: canWrite ? (
      <Popover
        trigger="click"
        placement="bottom"
        content={
          <div>
            <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 8 }}>
              Isi {ACTIVITY_LABEL[key]} untuk semua santri
            </div>
            <Space size={4} wrap>
              {ACTIVITY_STATUS_ORDER.map((st) => (
                <Button key={st} size="small" onClick={() => onFillActivity(key, st)}>
                  {ACTIVITY_STATUS_META[st].label}
                </Button>
              ))}
              <Button size="small" onClick={() => onFillActivity(key, '')}>
                Kosongkan
              </Button>
            </Space>
          </div>
        }
      >
        <span
          title="Klik untuk isi kolom ini"
          style={{
            display: 'inline-block',
            minWidth: 44,
            textAlign: 'center',
            cursor: 'pointer',
            userSelect: 'none',
          }}
        >
          {ACTIVITY_COLUMN_LABEL[key]}
        </span>
      </Popover>
    ) : (
      ACTIVITY_COLUMN_LABEL[key]
    ),
    key: `activity-${key}`,
    width: 64,
    align: 'center' as const,
    render: (_: unknown, s: ReportCardStudent) => renderCell(s, key),
  })

  const columns: TableColumnsType<ReportCardStudent> = [
    {
      title: 'Santri',
      key: 'name',
      fixed: 'left',
      width: 180,
      render: (_: unknown, s: ReportCardStudent) => (
        <div>
          <Typography.Link style={{ fontWeight: 600 }} onClick={() => onOpenStudent(s.id)}>
            {s.name}
          </Typography.Link>
          <div style={{ fontSize: 12, color: token.colorTextTertiary }}>{s.registration_code}</div>
        </div>
      ),
    },
    ...ACTIVITY_GROUPS.map((group) => ({
      title: group.label,
      key: `group-${group.label}`,
      children: group.keys.map(activityColumn),
    })),
  ]

  return (
    <Table<ReportCardStudent>
      rowKey="id"
      columns={columns}
      dataSource={students}
      pagination={false}
      size="small"
      sticky
      scroll={{ x: 'max-content' }}
    />
  )
}
