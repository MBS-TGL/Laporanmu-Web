import { useEffect, useState } from 'react'

/**
 * Angka menghitung naik saat `run` bernilai true.
 * Langsung tampilkan nilai akhir bila user memakai prefers-reduced-motion.
 */
export function useCountUp(target: number, run: boolean, durationMs = 1100): number {
  const [value, setValue] = useState(0)

  useEffect(() => {
    if (!run) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const t = setTimeout(() => setValue(target), 0)
      return () => clearTimeout(t)
    }
    let raf = 0
    const start = performance.now()
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / durationMs)
      setValue(Math.round(target * (1 - Math.pow(1 - p, 3))))
      if (p < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    // Jaring pengaman: di tab yang di-throttle rAF bisa beku — pastikan angka
    // tetap sampai ke nilai akhir via timeout.
    const fallback = setTimeout(() => setValue(target), durationMs + 100)
    return () => {
      cancelAnimationFrame(raf)
      clearTimeout(fallback)
    }
  }, [run, target, durationMs])

  return value
}
