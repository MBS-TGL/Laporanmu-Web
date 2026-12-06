import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'

/**
 * Codec satu daftar: cara membaca tampilan dari query URL dan menuliskannya
 * kembali. Wajib didefinisikan di module scope supaya identitasnya stabil.
 */
export interface UrlViewCodec<T extends { search: string }> {
  parse: (params: URLSearchParams) => T
  serialize: (view: T, prev: URLSearchParams) => URLSearchParams
  /** Tampilan awal saat URL tidak membawa parameter daftar sama sekali. */
  defaults: () => T
}

function isViewParam(params: URLSearchParams, owned: readonly string[]): boolean {
  return owned.some((key) => params.has(key))
}

export interface UseUrlViewOptions {
  /**
   * Kunci localStorage untuk memulihkan filter terakhir saat halaman dibuka
   * tanpa parameter. Perilaku lama (filter tersaring saat kembali ke halaman)
   * dipertahankan tanpa mengorbankan tautan yang bisa dibagikan.
   */
  persistKey?: string
  /** Parameter URL milik daftar ini, dipakai untuk mendeteksi URL "polos". */
  ownedParams: readonly string[]
}

/**
 * Filter daftar yang hidup di URL: refresh, bookmark, dan tautan yang
 * dibagikan menghasilkan daftar yang sama.
 *
 * ATURAN PENTING: satu tulisan per event. `setSearchParams` react-router
 * menangkap `searchParams` dari render saat handler dibuat, termasuk bentuk
 * fungsinya. Dua panggilan `setView` dalam satu event saling menimpa: yang
 * kedua membangun ulang dari nilai lama dan menghapus hasil yang pertama.
 * Karena itu setiap setter wajib menyertakan reset halaman sekaligus, dan
 * aksi yang mengubah dua filter memakai satu patch gabungan.
 */
export function useUrlView<T extends { search: string }>(
  codec: UrlViewCodec<T>,
  options: UseUrlViewOptions,
) {
  const { persistKey, ownedParams } = options
  const [searchParams, setSearchParams] = useSearchParams()
  const view = useMemo(() => codec.parse(searchParams), [searchParams, codec])

  /**
   * Tulis tampilan ke localStorage sebagai bentuk kanonik.
   *
   * Tampilan yang sama dengan default berarti URL-nya polos. Entri lama harus
   * DIHAPUS, bukan dibiarkan: selama entri itu ada, effect pemulihan di bawah
   * akan mengembalikannya setiap kali URL kembali polos, sehingga pengguna
   * tidak bisa kembali ke tampilan awal (mis. status "Aktif" setelah "Pindah").
   */
  const persistView = useCallback(
    (next: T) => {
      if (!persistKey) return
      try {
        const canonical = codec.serialize(next, new URLSearchParams()).toString()
        if (canonical) localStorage.setItem(persistKey, canonical)
        else localStorage.removeItem(persistKey)
      } catch {
        // penyimpanan penuh/tidak tersedia: filter tetap berlaku untuk sesi ini
      }
    },
    [codec, persistKey],
  )

  // Pulihkan filter terakhir HANYA saat URL polos: tautan yang membawa filter
  // selalu menang, jadi membagikan URL tetap menghasilkan daftar yang sama.
  useEffect(() => {
    if (!persistKey) return
    if (isViewParam(searchParams, ownedParams)) return
    let raw: string | null
    try {
      raw = localStorage.getItem(persistKey)
    } catch {
      return
    }
    if (!raw) return
    const next = codec.serialize(codec.parse(new URLSearchParams(raw)), searchParams)
    if (next.toString() === searchParams.toString()) return
    setSearchParams(next, { replace: true, preventScrollReset: true })
    // Sengaja hanya bergantung pada searchParams: memulihkan sekali per URL polos.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams])

  // Simpan tampilan aktif supaya kunjungan berikutnya membuka filter yang sama.
  // Yang disimpan adalah bentuk kanonik hasil serialize, bukan query mentah,
  // sehingga nilai tak dikenal (tautan usang / salah ketik) tidak ikut tersimpan.
  useEffect(() => {
    if (!persistKey) return
    if (!isViewParam(searchParams, ownedParams)) return
    persistView(codec.parse(searchParams))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [codec, persistKey, ownedParams, searchParams])

  const setView = useCallback(
    (patch: Partial<T>) => {
      // Simpan bentuk kanonik tampilan BARU ke localStorage di sini, bukan
      // hanya lewat effect di bawah. Mengembalikan filter ke default (mis.
      // status kembali ke "Aktif") menghasilkan URL polos, dan effect simpan
      // sengaja melewati URL polos. Akibatnya entri lama tetap tersimpan lalu
      // dipulihkan oleh effect di atas: pengguna tidak pernah bisa kembali ke
      // tampilan awal. Menulis di sini menutup celah itu.
      persistView({ ...view, ...patch })
      setSearchParams((prev) => codec.serialize({ ...codec.parse(prev), ...patch }, prev), {
        replace: true,
        preventScrollReset: true,
      })
    },
    [codec, persistView, setSearchParams, view],
  )

  const applyQuery = useCallback(
    (query: string) => {
      const next = codec.parse(new URLSearchParams(query))
      // Tampilan tersimpan bisa berupa tampilan default; simpan/hapus entri
      // agar pemulihan berikutnya tidak mengembalikan filter yang lebih lama.
      persistView(next)
      setSearchParams((prev) => codec.serialize(next, prev), {
        replace: true,
        preventScrollReset: true,
      })
    },
    [codec, persistView, setSearchParams],
  )

  /** Kembalikan ke tampilan default sekaligus menghapus filter tersimpan. */
  const clearView = useCallback(() => {
    if (persistKey) {
      try {
        localStorage.removeItem(persistKey)
      } catch {
        // abaikan: URL tetap dibersihkan di bawah
      }
    }
    setSearchParams(codec.serialize(codec.defaults(), searchParams), {
      replace: true,
      preventScrollReset: true,
    })
  }, [codec, persistKey, searchParams, setSearchParams])

  return { view, setView, applyQuery, clearView }
}

/**
 * Input pencarian dengan state lokal: `value` input tidak boleh diambil
 * langsung dari URL, karena setiap navigasi async akan menimpa karakter yang
 * baru diketik. URL ditulis setelah jeda, dan nilai dari URL diadopsi saat
 * berubah dari luar (chip, tampilan tersimpan, tombol kembali).
 */
export function useSearchField(
  urlSearch: string,
  setView: (patch: { search: string }) => void,
  delay = 250,
) {
  const [search, setSearch] = useState(urlSearch)
  const [syncedUrl, setSyncedUrl] = useState(urlSearch)

  // Menyesuaikan state saat render ketika sumber luar berubah, bukan lewat
  // effect: pola resmi React untuk "adjusting state when a prop changes".
  if (urlSearch !== syncedUrl) {
    setSyncedUrl(urlSearch)
    if (urlSearch !== search) setSearch(urlSearch)
  }

  useEffect(() => {
    if (search === urlSearch) return
    const timer = setTimeout(() => setView({ search }), delay)
    return () => clearTimeout(timer)
  }, [search, urlSearch, setView, delay])

  return { search, setSearch }
}
