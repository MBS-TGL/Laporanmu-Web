import { useMemo, useState } from 'react'
import { Alert, Button, Drawer, Empty, Skeleton, Tag } from 'antd'
import {
  CheckCircleOutlined,
  LockOutlined,
} from '@ant-design/icons'
import { motion } from 'motion/react'
import { useNavigate } from 'react-router-dom'
import { pageShellItemVariants, shellTransition } from '../../../shared/motion'
import { useAcademicYearUsage } from '../hooks'
import type { AcademicYear } from '../types'
import { YEAR_MODULE_ROUTES, type YearUsageItem } from '../yearUsage'
import { formatYearDate, semesterLabel } from '../yearMeta'
import { summarizeYearUsage } from '../yearUsage'
import { YearRecapList } from './YearRecapList'
import { YearUsageRecords } from './YearUsageRecords'

interface YearRecapDrawerProps {
  open: boolean
  year: AcademicYear | null
  onClose: () => void
}

type SelectedUsage = YearUsageItem & { module: string }

/** Rekap semua data yang terikat ke satu tahun ajaran, dengan drill-down per jenis data. */
export function YearRecapDrawer({ open, year, onClose }: YearRecapDrawerProps) {
  const navigate = useNavigate()
  const [selected, setSelected] = useState<SelectedUsage | null>(null)
  const usageQuery = useAcademicYearUsage(year?.id, open && Boolean(year))
  const summary = useMemo(
    () => summarizeYearUsage(usageQuery.data?.rows ?? []),
    [usageQuery.data],
  )
  const partial = usageQuery.data?.partial === true

  const route = selected ? YEAR_MODULE_ROUTES[selected.module] : undefined

  const handleClose = () => {
    setSelected(null)
    onClose()
  }

  return (
    <Drawer
      open={open}
      onClose={handleClose}
      size="min(540px, 96vw)"
      title={selected ? selected.label : year ? `Rekap ${year.name}` : 'Rekap Tahun Ajaran'}
      extra={
        selected && route ? (
          <Button
            type="link"
            size="small"
            onClick={() => {
              handleClose()
              navigate(route)
            }}
          >
            Buka halaman {selected.module}
          </Button>
        ) : undefined
      }
    >
      {year && (
        <motion.div
          variants={pageShellItemVariants}
          initial="initial"
          animate="animate"
          transition={shellTransition}
        >
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 12 }}>
            <Tag color="processing" style={{ borderRadius: 6 }}>
              Semester {semesterLabel(year.semester)}
            </Tag>
            <Tag style={{ borderRadius: 6 }}>
              {formatYearDate(year.start_date)} sampai {formatYearDate(year.end_date)}
            </Tag>
            {year.is_active && (
              <Tag color="green" icon={<CheckCircleOutlined />} style={{ borderRadius: 6 }}>
                Aktif
              </Tag>
            )}
            {year.is_locked && (
              <Tag icon={<LockOutlined />} style={{ borderRadius: 6 }}>
                Terkunci
              </Tag>
            )}
          </div>

          {selected ? (
            <YearUsageRecords
              key={`${selected.table}-${year.id}`}
              yearId={year.id}
              item={selected}
              onBack={() => setSelected(null)}
            />
          ) : usageQuery.isPending ? (
            <Skeleton active paragraph={{ rows: 6 }} />
          ) : usageQuery.isError ? (
            <Alert
              type="error"
              showIcon
              message="Gagal memuat rekap data terkait"
              description={(usageQuery.error as Error)?.message}
              action={
                <Button size="small" onClick={() => void usageQuery.refetch()}>
                  Coba lagi
                </Button>
              }
            />
          ) : summary.total === 0 ? (
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description="Belum ada data yang terikat ke tahun ajaran ini"
            />
          ) : (
            <YearRecapList summary={summary} partial={partial} onOpenItem={setSelected} />
          )}
        </motion.div>
      )}
    </Drawer>
  )
}
