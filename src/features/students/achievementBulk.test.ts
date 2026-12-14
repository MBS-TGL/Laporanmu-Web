import { describe, expect, it } from 'vitest'
import dayjs from 'dayjs'
import { buildAchievementBulkPatch } from './achievementBulk'

describe('buildAchievementBulkPatch', () => {
  it('tidak mengirim apa pun bila tidak ada field disentuh', () => {
    expect(buildAchievementBulkPatch({}, {})).toEqual({})
  })

  it('mengirim field yang disentuh saja', () => {
    expect(
      buildAchievementBulkPatch(
        { title: 'Juara 1 Poster Milad', organizer: 'HW Jember', rank: 'Juara 1' },
        { organizer: true },
      ),
    ).toEqual({ organizer: 'HW Jember' })
  })

  it('memangkas spasi judul dan penyelenggara', () => {
    const patch = buildAchievementBulkPatch(
      { title: '  Juara 1  ', organizer: '  HW  ' },
      { title: true, organizer: true },
    )
    expect(patch).toEqual({ title: 'Juara 1', organizer: 'HW' })
  })

  it('tidak mengosongkan judul walaupun disentuh lalu dikosongkan', () => {
    // Judul wajib di DB; form menolak submit judul kosong.
    expect(buildAchievementBulkPatch({ title: '   ' }, { title: true })).toEqual({})
  })

  it('mengosongkan field opsional yang sengaja dikosongkan', () => {
    expect(
      buildAchievementBulkPatch(
        { rank: '', level: '', achievement_type: '', organizer: '' },
        { rank: true, level: true, achievement_type: true, organizer: true },
      ),
    ).toEqual({ rank: null, level: null, achievement_type: null, organizer: null })
  })

  it('tanggal yang diubah ikut mengosongkan tahun ajaran agar diturunkan DB', () => {
    const patch = buildAchievementBulkPatch(
      { achieved_at: dayjs('2026-11-23') },
      { achieved_at: true },
    )
    expect(patch).toEqual({ achieved_at: '2026-11-23', academic_year_id: null })
  })

  it('kategori hanya dikirim bila berisi', () => {
    expect(buildAchievementBulkPatch({ category: '' }, { category: true })).toEqual({})
    expect(buildAchievementBulkPatch({ category: 'lomba' }, { category: true })).toEqual({
      category: 'lomba',
    })
  })
})
