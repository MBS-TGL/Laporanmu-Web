import { CheckCircleOutlined, LockOutlined, SlidersOutlined } from '@ant-design/icons'
import { StatChip } from '../../../shared/components/StatChip'

interface YearStatsProps {
  total: number
  active: number
  locked: number
  loading: boolean
  error: boolean
  onlyActive: boolean
  onlyLocked: boolean
  onTotalClick: () => void
  onActiveClick: () => void
  onLockedClick: () => void
}

export function YearStats({
  total,
  active,
  locked,
  loading,
  error,
  onlyActive,
  onlyLocked,
  onTotalClick,
  onActiveClick,
  onLockedClick,
}: YearStatsProps) {
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
      <StatChip
        icon={<SlidersOutlined />}
        label="Total Periode"
        value={total}
        color="indigo"
        loading={loading}
        error={error}
        onClick={onTotalClick}
      />
      <StatChip
        icon={<CheckCircleOutlined />}
        label="Aktif"
        value={active}
        color="emerald"
        loading={loading}
        error={error}
        active={onlyActive}
        onClick={onActiveClick}
      />
      <StatChip
        icon={<LockOutlined />}
        label="Terkunci"
        value={locked}
        color="rose"
        loading={loading}
        error={error}
        active={onlyLocked}
        hideIfZero
        onClick={onLockedClick}
      />
    </div>
  )
}
