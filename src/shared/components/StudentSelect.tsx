import { useEffect, useMemo, useState } from 'react'
import { Select, Spin } from 'antd'
import { useDebounce } from '../hooks/useDebounce'
import { formatDisplayName } from '../utils/displayName'
import { searchStudents } from '../../features/students/api'

interface Option {
  value: string
  label: string
}

interface BaseProps {
  placeholder?: string
  /** Opsi awal agar nilai terpilih tetap tampil labelnya saat edit */
  initialOptions?: Option[]
  /** Daftar tetap (mis. anggota kelompok musyrif) — mematikan pencarian remote. */
  fixedOptions?: Option[]
  disabled?: boolean
  /** Opsi yang baru dipilih — dipakai ringkasan di luar nilai form. */
  onOptionChange?: (option?: Option) => void
}

/** Pencarian santri remote (nama / kode registrasi) dengan debounce.
 *  setLoading dilakukan di handler onSearch (event), bukan di body effect —
 *  react-hooks/set-state-in-effect melarang setState sinkron di body effect. */
function useStudentOptions() {
  const [search, setSearch] = useState('')
  const [options, setOptions] = useState<Option[]>([])
  const [loading, setLoading] = useState(true)
  const debouncedSearch = useDebounce(search)

  useEffect(() => {
    let cancelled = false
    searchStudents(debouncedSearch)
      .then((rows) => {
        if (cancelled) return
        setOptions(
          rows.map((s) => ({
            value: s.id,
            label: `${formatDisplayName(s.name)} (${s.registration_code})`,
          })),
        )
        setLoading(false)
      })
      .catch(() => {
        if (!cancelled) setOptions([])
        setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [debouncedSearch])

  const onSearch = (v: string) => {
    setLoading(true)
    setSearch(v)
  }

  return { options, loading, onSearch }
}

/** Pilih satu santri dengan pencarian remote (nama / kode registrasi). */
export function StudentSelect({
  placeholder = 'Cari nama atau kode registrasi',
  initialOptions,
  fixedOptions,
  disabled,
  value,
  onChange,
  onOptionChange,
}: BaseProps & { value?: string; onChange?: (v: string) => void }) {
  const { options: remote, loading, onSearch } = useStudentOptions()

  const options = useMemo(() => {
    const map = new Map<string, Option>()
    const sources: Option[][] = fixedOptions ? [initialOptions ?? [], fixedOptions] : [initialOptions ?? [], remote]
    for (const o of sources.flat()) map.set(o.value, o)
    return [...map.values()]
  }, [fixedOptions, initialOptions, remote])

  return (
    <Select
      showSearch
      // fixedOptions = daftar kecil (anggota kelompok) → filter lokal, tanpa remote
      filterOption={fixedOptions ? undefined : false}
      optionFilterProp={fixedOptions ? 'label' : undefined}
      placeholder={placeholder}
      disabled={disabled}
      loading={fixedOptions ? false : loading}
      onSearch={fixedOptions ? undefined : onSearch}
      notFoundContent={fixedOptions ? 'Tidak ditemukan' : loading ? <Spin size="small" /> : 'Tidak ditemukan'}
      options={options}
      value={value}
      onChange={onChange}
      onSelect={(_next, option) => onOptionChange?.(option as Option)}
      style={{ width: '100%' }}
    />
  )
}

/** Pilih banyak santri sekaligus (anggota halaqah / ekskul, dst.). */
export function StudentMultiSelect({
  placeholder = 'Cari dan pilih beberapa santri',
  initialOptions,
  disabled,
  maxTagCount = 2,
  value,
  onChange,
}: BaseProps & {
  value?: string[]
  onChange?: (v: string[]) => void
  /** Jumlah tag yang tampil sebelum diringkas menjadi "+N lainnya". */
  maxTagCount?: number
}) {
  const { options: remote, loading, onSearch } = useStudentOptions()

  const options = useMemo(() => {
    const map = new Map<string, Option>()
    for (const o of [...(initialOptions ?? []), ...remote]) map.set(o.value, o)
    return [...map.values()]
  }, [initialOptions, remote])

  return (
    <Select
      className="student-multi-select"
      mode="multiple"
      showSearch
      filterOption={false}
      placeholder={placeholder}
      disabled={disabled}
      loading={loading}
      onSearch={onSearch}
      notFoundContent={loading ? <Spin size="small" /> : 'Tidak ditemukan'}
      options={options}
      value={value}
      onChange={onChange}
      // `minWidth: 0` wajib: tanpa ini Select flex-item memakai lebar intrinsik
      // tag nama panjang dan mendorong tombol di sebelahnya keluar layar.
      style={{ width: '100%', minWidth: 0 }}
      // Maksimal 2 tag + "+N lainnya" agar baris tetap satu tinggi.rc-select
      // menandai tag ringkasan lewat `isMaxTag` dan mengirim `closable: false`;
      // keduanya wajib dihormati, kalau tidak tag "+N" ikut dapat tombol hapus.
      maxTagCount={maxTagCount}
      maxTagPlaceholder={(omitted) => `+${omitted.length} lainnya`}
      tagRender={({ label, closable, isMaxTag, onClose }) => {
        const fullLabel = typeof label === 'string' ? label : ''
        // Tag hanya menampilkan nama; "(REG-…)" dibuang agar tidak memakan lebar.
        // Dropdown tetap menampilkan nama + kode registrasi untuk membedakan
        // santri bernama sama.
        const tagText = fullLabel.replace(/\s*\([^)]*\)\s*$/, '') || fullLabel
        return (
          <span
            title={fullLabel}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              maxWidth: '100%',
              minWidth: 0,
              // Tag biasa boleh memendek agar muat satu baris; chip "+N" tetap utuh.
              flexShrink: isMaxTag ? 0 : 1,
              marginInlineEnd: 4,
              padding: '0 6px',
              borderRadius: 4,
              background: 'rgba(0,0,0,0.04)',
              lineHeight: '20px',
            }}
          >
            <span
              style={{
                minWidth: 0,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {tagText}
            </span>
            {closable && !isMaxTag ? (
              <span
                role="button"
                aria-label={`Hapus ${fullLabel}`}
                onMouseDown={(event) => {
                  event.preventDefault()
                  event.stopPropagation()
                  onClose?.()
                }}
                style={{ cursor: 'pointer', flexShrink: 0, opacity: 0.55 }}
              >
                ×
              </span>
            ) : null}
          </span>
        )
      }}
    />
  )
}
