import { describe, expect, it } from 'vitest'
import { buildChartConnectors, type ChartCardBox } from './orgChartConnectors'

function box(
  id: string,
  level: ChartCardBox['level'],
  left: number,
  top: number,
  right: number,
  bottom: number,
): ChartCardBox {
  return { id, level, left, top, right, bottom }
}

describe('buildChartConnectors', () => {
  it('tidak menggambar apa pun bila tidak ada kartu atau lebar nol', () => {
    expect(buildChartConnectors([], 1000)).toEqual([])
    expect(buildChartConnectors([box('a', 'top', 0, 0, 100, 50)], 0)).toEqual([])
  })

  it('menyambung level atas ke level kepemimpinan lewat batang tengah', () => {
    const cards = [
      box('top-a', 'top', 300, 0, 450, 60),
      box('top-b', 'top', 550, 0, 700, 60),
      box('lead-a', 'leadership', 0, 110, 200, 160),
      box('lead-b', 'leadership', 400, 110, 600, 160),
      box('lead-c', 'leadership', 800, 110, 1000, 160),
    ]
    const segments = buildChartConnectors(cards, 1000)
    const byKey = new Map(segments.map((segment) => [segment.key, segment]))

    const outBus = byKey.get('top-out-bus')
    expect(outBus).toMatchObject({ x1: 375, x2: 625, y1: 74, y2: 74 })
    expect(byKey.get('top-a-bottom-stem')).toMatchObject({ y1: 60, y2: 74 })
    expect(byKey.get('top-b-bottom-stem')).toMatchObject({ y1: 60, y2: 74 })

    expect(byKey.get('leadership-trunk')).toMatchObject({
      x1: 500,
      y1: 74,
      x2: 500,
      y2: 96,
    })
    expect(byKey.get('leadership-bus-0')).toMatchObject({ y1: 96, y2: 96 })
    expect(byKey.get('lead-a-top-stem')).toMatchObject({ y1: 96, y2: 110 })
  })

  it('menyambungkan baris lanjutan lewat riser kiri', () => {
    const cards = [
      box('top', 'top', 0, 0, 1000, 40),
      box('lead', 'leadership', 0, 90, 200, 130),
      box('staff-1', 'staff', 0, 180, 200, 220),
      box('staff-2', 'staff', 300, 180, 500, 220),
      box('staff-3', 'staff', 0, 250, 200, 290),
    ]
    const segments = buildChartConnectors(cards, 1000)
    const keys = new Set(segments.map((segment) => segment.key))
    const riser = segments.find((segment) => segment.key === 'staff-riser')

    expect(keys.has('staff-bus-0')).toBe(true)
    expect(keys.has('staff-bus-1')).toBe(true)
    expect(riser).toBeDefined()
    expect(riser?.x1).toBe(2)
    expect(riser?.y1).toBe(166)
    expect(riser?.y2).toBe(236)
  })
})
