import { useCallback } from 'react'
import { useSearchParams } from 'react-router-dom'

/**
 * Satu nilai filter di URL (UI-PATTERN §11: filter hidup di URL, bukan state).
 * `useState` membuat hasil saringan hilang saat refresh dan tidak bisa dibagikan.
 *
 * `param` diberi prefiks per bagian agar dua sub-tab dalam satu halaman tidak
 * saling menimpa (semua sub-tab berbagi query string yang sama).
 */
export function useUrlFilter(param: string): [string, (value: string | undefined) => void] {
  const [params, setParams] = useSearchParams()
  const value = params.get(param) ?? ''

  const setValue = useCallback(
    (next: string | undefined) => {
      const draft = new URLSearchParams(params)
      if (next) draft.set(param, next)
      else draft.delete(param)
      setParams(draft, { preventScrollReset: true })
    },
    [params, param, setParams],
  )

  return [value, setValue]
}
