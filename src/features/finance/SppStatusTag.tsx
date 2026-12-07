import { Tag } from 'antd'
import { SPP_STATUS_META } from './financeMeta'
import type { ObligationStatus } from './sppUtil'

/** Tag status kewajiban SPP, dipakai tabel dan kartu ponsel. */
export function SppStatusTag({ status }: { status: ObligationStatus }) {
  const meta = SPP_STATUS_META[status]
  return <Tag color={meta.color}>{meta.label}</Tag>
}
