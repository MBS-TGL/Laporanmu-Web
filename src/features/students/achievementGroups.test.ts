import { describe, expect, it } from 'vitest'
import {
  achievementGroupKey,
  findGroup,
  groupAchievements,
  resolveMemberIds,
} from './achievementGroups'
import type { Achievement } from '../extras/api'

const base: Achievement = {
  id: 'a1',
  student_id: 's1',
  academic_year_id: 'ta-2026',
  semester: 'Odd',
  achievement_type: 'non_akademik',
  title: 'Juara 1 Lomba Poster Milad',
  category: 'lomba',
  level: 'kabupaten',
  rank: 'Juara 1',
  achieved_at: '2026-11-22',
  organizer: 'Gerakan Kepanduan Hizbul Wathan',
  attachment_url: null,
  note: null,
  deleted_at: null,
}

const member = (id: string, studentId: string, extra: Partial<Achievement> = {}): Achievement => ({
  ...base,
  id,
  student_id: studentId,
  ...extra,
})

describe('achievementGroupKey', () => {
  it('mengabaikan perbedaan spasi dan kapitalisasi teks', () => {
    const a = member('a1', 's1', { title: 'Juara 1 Lomba Poster Milad', organizer: 'HW Jember' })
    const b = member('a2', 's2', { title: '  juara 1 LOMBA poster milad ', organizer: ' hw jember ' })
    expect(achievementGroupKey(a)).toBe(achievementGroupKey(b))
  })

  it('memisahkan baris dengan tanggal, tingkat, atau peringkat berbeda', () => {
    const baseKey = achievementGroupKey(member('a1', 's1'))
    expect(achievementGroupKey(member('a2', 's2', { achieved_at: '2026-11-23' }))).not.toBe(baseKey)
    expect(achievementGroupKey(member('a2', 's2', { level: 'provinsi' }))).not.toBe(baseKey)
    expect(achievementGroupKey(member('a2', 's2', { rank: 'Juara 2' }))).not.toBe(baseKey)
  })

  it('mengabaikan lampiran bersifat per santri', () => {
    const a = member('a1', 's1', { attachment_url: 'https://x/1.jpg' })
    const b = member('a2', 's2', { attachment_url: null })
    expect(achievementGroupKey(a)).toBe(achievementGroupKey(b))
  })
})

describe('groupAchievements', () => {
  it('menggabungkan baris satu lomba dan menjaga urutan kemunculan', () => {
    const rows = [
      member('a1', 's1'),
      member('b1', 's3', { id: 'b1', title: 'Juara 2 Yel-yel', rank: 'Juara 2', achieved_at: '2026-11-21' }),
      member('a2', 's2'),
    ]
    const groups = groupAchievements(rows)
    expect(groups).toHaveLength(2)
    expect(groups[0].title).toBe('Juara 1 Lomba Poster Milad')
    expect(groups[0].rows.map((row) => row.student_id)).toEqual(['s1', 's2'])
    expect(groups[1].rows).toHaveLength(1)
  })

  it('memakai lampiran anggota pertama yang punya', () => {
    const groups = groupAchievements([
      member('a1', 's1'),
      member('a2', 's2', { attachment_url: 'https://x/sertifikat.jpg' }),
    ])
    expect(groups[0].attachmentUrl).toBe('https://x/sertifikat.jpg')
  })

  it('grup satu anggota tetap dihasilkan', () => {
    const groups = groupAchievements([member('a1', 's1')])
    expect(groups).toHaveLength(1)
    expect(groups[0].rows).toHaveLength(1)
  })
})

describe('resolveMemberIds', () => {
  const groups = groupAchievements([
    member('a1', 's1'),
    member('a2', 's2'),
    member('b1', 's3', { title: 'Lomba Lain', rank: 'Juara 3' }),
  ])

  it('mengambil semua id baris milik grup terpilih', () => {
    expect(resolveMemberIds(groups, [groups[0].key]).sort()).toEqual(['a1', 'a2'])
  })

  it('mengembalikan kosong saat tidak ada pilihan', () => {
    expect(resolveMemberIds(groups, [])).toEqual([])
  })

  it('mengabaikan kunci yang tidak ada', () => {
    expect(resolveMemberIds(groups, ['tidak-ada'])).toEqual([])
  })
})

describe('findGroup', () => {
  it('menemukan grup dari daftar tanpa filter', () => {
    const groups = groupAchievements([member('a1', 's1'), member('a2', 's2')])
    expect(findGroup(groups, groups[0].key)?.rows).toHaveLength(2)
    expect(findGroup(groups, null)).toBeNull()
  })
})
