import { Skeleton } from 'antd'

/**
 * Skeleton isi tab drawer dengan tinggi minimum tetap, supaya panel tidak
 * melompat saat data selesai dimuat (menggantikan Spin setinggi ikon).
 */
export function DetailSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div
      aria-busy="true"
      aria-label="Memuat data"
      style={{ paddingTop: 22, minHeight: 380 }}
    >
      <Skeleton active title={{ width: '42%' }} paragraph={{ rows }} />
    </div>
  )
}
