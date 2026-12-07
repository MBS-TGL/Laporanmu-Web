import type { ObligationStatus } from './sppUtil'

/**
 * Label dan warna status kewajiban SPP.
 *
 * Sebelumnya tinggal di dalam `ObligationsTab`, lalu diimpor balik oleh
 * `ArrearsTab` dan kartu ponsel. Itu membuat `FinanceCards` mengimpor tab yang
 * justru mengimpor kartu, lingkaran yang aman hanya selama urutan evaluasi
 * modul kebetulan menguntungkan. Sumber bersama ditaruh di sini.
 */
export const SPP_STATUS_META: Record<ObligationStatus, { label: string; color: string }> = {
  lunas: { label: 'Lunas', color: 'green' },
  kurang: { label: 'Kurang', color: 'orange' },
  belum: { label: 'Belum Bayar', color: 'red' },
}
