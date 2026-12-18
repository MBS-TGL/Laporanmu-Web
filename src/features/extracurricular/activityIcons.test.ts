import { describe, expect, it } from 'vitest'
import { inferIconKey, resolveActivityIcon } from './activityIcons'

describe('activityIcons', () => {
  it('maps common activity names to relevant icons', () => {
    expect(inferIconKey('Futsal')).toBe('futsal')
    expect(inferIconKey('Bulutangkis')).toBe('badminton')
    expect(inferIconKey('Panahan')).toBe('archery')
    expect(inferIconKey('Pramuka')).toBe('scout')
    expect(inferIconKey('Tahfidz')).toBe('book')
  })

  it('falls back to trophy for unknown names', () => {
    expect(inferIconKey('Klub Misterius')).toBe('trophy')
  })

  it('prefers the explicitly chosen icon over the name', () => {
    expect(resolveActivityIcon('camera', 'Futsal').key).toBe('camera')
  })

  it('ignores unknown saved icon keys and falls back to the name', () => {
    expect(resolveActivityIcon('tidak-ada', 'Panahan').key).toBe('archery')
  })
})
