import { describe, expect, it, vi, beforeEach } from 'vitest'

/**
 * Regresi: `fetchAssessments` dulu melewati filter tahun ajaran bila nilainya
 * kosong, sehingga penilaian dari tahun lain ikut terbaca dan rapor bisa
 * mencetak nilai periode yang salah. Sekarang tanpa tahun = tidak ada data.
 */
const calls = { eq: [] as Array<[string, unknown]>, in: [] as Array<[string, unknown]> }

const builder: Record<string, unknown> = {}
const chain = () => builder
for (const method of ['select', 'is', 'order', 'limit']) {
  builder[method] = () => chain()
}
builder.eq = (column: string, value: unknown) => {
  calls.eq.push([column, value])
  return chain()
}
builder.in = (column: string, value: unknown) => {
  calls.in.push([column, value])
  return chain()
}
builder.then = (resolve: (value: unknown) => unknown) =>
  Promise.resolve({ data: [], error: null }).then(resolve)

vi.mock('../../lib/supabase', () => ({
  supabase: { from: () => chain() },
}))

const { fetchAssessments } = await import('./api')

beforeEach(() => {
  calls.eq = []
  calls.in = []
})

describe('fetchAssessments — tahun ajaran wajib', () => {
  it('tidak menyentuh database bila tahun ajaran kosong', async () => {
    expect(await fetchAssessments({ academicYearId: '', semester: 1 })).toEqual([])
    expect(calls.eq).toHaveLength(0)
  })

  it('tidak menyentuh database bila tahun ajaran undefined', async () => {
    // Pemanggil JS lama bisa mengirim undefined walau tipenya already required.
    const filters = { semester: 1 } as unknown as Parameters<typeof fetchAssessments>[0]
    expect(await fetchAssessments(filters)).toEqual([])
    expect(calls.eq).toHaveLength(0)
  })

  it('memfilter tahun ajaran dan semester bersama-sama', async () => {
    await fetchAssessments({ academicYearId: 'ay-1', semester: 2 })
    expect(calls.eq).toContainEqual(['academic_year_id', 'ay-1'])
    expect(calls.eq).toContainEqual(['semester', 2])
  })

  it('tetap menghormati scope santri kosong', async () => {
    expect(
      await fetchAssessments({ academicYearId: 'ay-1', semester: 1, studentIds: [] }),
    ).toEqual([])
    expect(calls.in).toHaveLength(0)
  })
})
