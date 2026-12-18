import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render } from '@testing-library/react'
import { PrintCard } from './PrintCard'
import { toPrintSettings } from './adapters'
import type { PrintCriterion } from './criteria'

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
globalThis.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver

Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }),
})

afterEach(cleanup)

const criteria: PrintCriterion[] = [
  { key: 'wafa', id: 'Wafa', ar: 'تلاوة' },
  { key: 'tahfidz_juz_30', id: "Tahfidz Al-Qur'an Juz 30", ar: 'جزء ٣٠' },
  { key: 'wudhu_practice', id: 'Praktek Wudhu', practical: true },
]

const scoreTable = (container: HTMLElement) =>
  container.querySelector<HTMLTableElement>('[data-block-id="scores"] + table')
const totalsTable = (container: HTMLElement) =>
  container.querySelector<HTMLTableElement>('table[data-block-id="totals"]')

function renderCard(
  reportType: Parameters<typeof PrintCard>[0]['reportType'],
  lang: 'id' | 'ar' = 'id',
  className = '10A',
  grade: string | null = null,
  semester: 1 | 2 = 1,
  flagsOverride?: Parameters<typeof PrintCard>[0]['flags'],
  ekskul?: Parameters<typeof PrintCard>[0]['ekskul'],
) {
  return render(
    <PrintCard
      student={{
        id: 's1',
        name: 'SHAFIYA RAMADHANI',
        nameAr: 'شفية',
        room: '',
        guardian: '',
        registrationCode: '10A-01',
      }}
      criteria={criteria}
      scores={{ wafa: 85, tahfidz_juz_30: 90 }}
      extra={{}}
      ekskul={ekskul}
      settings={toPrintSettings(null)}
      reportType={reportType}
      flags={
        flagsOverride ?? {
          hasFisik: false,
          hasHafalan: false,
          hasAttendance: false,
          hasCatatan: true,
        }
      }
      bulan={1}
      year={2026}
      semester={semester}
      academicYear="2026/2027"
      className={className}
      grade={grade}
      musyrif="Ust. Test"
      lang={lang}
      pageSize="f4"
      studentIndex={1}
      reportNo="RPT/10A/SEM1/001"
      verifyUrl="https://example.test/verify"
      signMode="basah"
      layoutConfig={{
        arMainFontSize: 15.5,
        arSecFontSize: 13.5,
        arScaleFontSize: 13.5,
        arValueFontSize: 13.5,
        scoreColWidth: 8,
        gradeColWidth: 12,
        numColWidth: 6,
        subjectArWidth: 37,
        subjectIdWidth: 37,
        showCapaianHafalan: true,
      }}
    />,
  )
}

describe('PrintCard — footer di dalam alur isi', () => {
  it('membungkus tanda tangan dan footer di dalam body, bukan sebagai saudara terpisah', () => {
    const { container } = renderCard('pondok_lisan')
    const body = container.querySelector('.raport-card-body')
    expect(body).not.toBeNull()
    // Inti perbaikan: footer harus berada DI DALAM body agar mengalir bersama isi.
    expect(body!.querySelector('.raport-card-footer')).not.toBeNull()
  })

  /**
   * Regresi yang pernah terjadi: setelah footer dipindah ke dalam body, blok
   * tanda tangan naik ke bawah kop. Dua penyebab: `order` blok footer dihitung
   * per-zona (0..1), DAN pembungkus `.raport-card-footer` tidak diberi `order`
   * sama sekali sehingga default 0 — sama dengan kop.
   *
   * Karena itu test ini memeriksa urutan pada level ANAK LANGSUNG kontainer body,
   * tempat CSS `order` benar-benar bekerja.
   */
  it('pembungkus footer berada di urutan terakhir di antara anak kontainer body (jalur blok)', () => {
    const { container } = renderCard('bulanan')
    const body = container.querySelector('.raport-card-body')!

    const children = Array.from(body.children) as HTMLElement[]
    const orderOf = (el: Element) => Number((el as HTMLElement).style.order || 0)

    const footerIndex = children.findIndex((el) => el.classList.contains('raport-card-footer'))
    expect(footerIndex).toBeGreaterThanOrEqual(0)

    const footerOrder = orderOf(children[footerIndex])
    // Semua saudara lain harus punya order lebih kecil atau sama, dan footer
    // harus benar-benar yang terbesar agar tampil paling bawah.
    for (const child of children) {
      if (child === children[footerIndex]) continue
      expect(orderOf(child)).toBeLessThanOrEqual(footerOrder)
    }
    const maxOther = Math.max(
      ...children.filter((_, i) => i !== footerIndex).map((el) => orderOf(el)),
    )
    expect(footerOrder).toBeGreaterThan(maxOther)
  })

  it('rapor ujian menaruh tanda tangan sebagai anak terakhir body (urutan DOM)', () => {
    const { container } = renderCard('pondok_lisan')
    const body = container.querySelector('.raport-card-body')!
    expect(body.lastElementChild?.classList.contains('raport-card-footer')).toBe(true)
  })

  it('tanda tangan tidak muncul sebelum tabel nilai di DOM', () => {
    const { container } = renderCard('pondok_lisan')
    const body = container.querySelector('.raport-card-body')!
    const html = body.innerHTML
    const signatureAt = html.indexOf('raport-signature-row')
    const scoresAt = html.indexOf('data-block-id="scores"')
    expect(signatureAt).toBeGreaterThan(-1)
    expect(scoresAt).toBeGreaterThan(-1)
    // Di DOM, tanda tangan dirender setelah tabel nilai.
    expect(signatureAt).toBeGreaterThan(scoresAt)
  })

  it('tanda tangan tetap tercetak (tidak hilang karena dipindah)', () => {
    const { container } = renderCard('pondok_lisan')
    const text = container.textContent ?? ''
    expect(text).toContain('Ust. Test')
    expect(container.querySelector('.raport-signature-row')).not.toBeNull()
  })

  it('dokumen hanya punya satu kartu, tidak terduplikasi', () => {
    const { container } = renderCard('pondok_lisan')
    expect(container.querySelectorAll('.raport-card')).toHaveLength(1)
    expect(container.querySelectorAll('.raport-card-footer')).toHaveLength(1)
  })

  it('rapor non-lisan juga tetap merender footer di dalam body', () => {
    const { container } = renderCard('bulanan')
    const body = container.querySelector('.raport-card-body')
    expect(body!.querySelector('.raport-card-footer')).not.toBeNull()
  })
})

/**
 * Penjaga rollback. Tata letak dua kolom untuk juz pernah dicoba dan ditolak:
 * hasilnya dinilai lebih buruk daripada satu kolom. Test ini mengunci keputusan
 * itu agar tidak ada yang mengulanginya tanpa sadar.
 */
describe('PrintCard rapor lisan — tetap satu kolom', () => {
  it('tabel nilai lisan hanya punya satu set kolom (No, Mapel, Nilai, Predikat)', () => {
    const { container } = renderCard('pondok_lisan')
    const table = scoreTable(container)
    expect(table).not.toBeNull()
    const headerCells = table!.querySelectorAll('thead tr th')
    // Satu set: num, mapel, score, grade — tanpa kolom Arab kedua & KKM.
    expect(headerCells).toHaveLength(4)
    let totalCols = 0
    for (const cell of Array.from(headerCells)) {
      totalCols += Number(cell.getAttribute('colspan') ?? 1)
    }
    expect(totalCols).toBe(4)
    expect(table!.querySelector('tfoot')).toBeNull()
  })

  it('satu item lisan = satu baris (tidak digabung dua per baris)', () => {
    const { container } = renderCard('pondok_lisan')
    const table = scoreTable(container)
    // Kriteria non-praktik: wafa + juz 30 = 2 baris.
    expect(table!.querySelectorAll('tbody tr')).toHaveLength(2)
  })

  it('footer Jumlah/Rata-rata hanya menutup tiga kolom, kolom Predikat dibiarkan kosong', () => {
    const { container } = renderCard('pondok_lisan')
    const totals = totalsTable(container)
    expect(totals).not.toBeNull()
    for (const row of Array.from(totals!.querySelectorAll('tbody tr'))) {
      let total = 0
      for (const cell of Array.from(row.querySelectorAll('td'))) {
        total += Number(cell.getAttribute('colspan') ?? 1)
      }
      // label (No+Mapel) + Nilai = 3 kolom; Predikat sengaja tidak punya sel.
      expect(total).toBe(3)
      expect(row.querySelectorAll('td')).toHaveLength(2)
    }
  })

  it('baris total dipisah sebagai tabel sendiri dengan jarak dari tabel nilai', () => {
    const { container } = renderCard('pondok_lisan')
    const main = scoreTable(container)!
    const totals = totalsTable(container)!
    expect(main.contains(totals)).toBe(false)
    expect(totals.style.marginTop).not.toBe('')
  })
})

describe('PrintCard rapor ujian — identitas & kop', () => {
  it('kelas Arab memakai format Excel dan kop memakai warna/font yang diminta', () => {
    const { container } = renderCard('pondok_lisan', 'ar', '9A Boarding')
    expect(container.textContent).toContain('٩ - أ (التاسع)')

    const majelis = container.querySelector('[data-label-key="majelis_line"]') as HTMLElement
    expect(majelis.style.color).toBe('rgb(68, 84, 106)')
    expect(majelis.style.fontFamily).toContain('Sakkal Majalla')
  })

  it('kata semester ujian memakai الأول/الثاني, bukan angka', () => {
    const first = renderCard('pondok_lisan', 'ar', '9A Boarding', '9', 1)
    expect(first.container.textContent).toContain('للفصل الدراسي الأول')
    expect(first.container.textContent).not.toContain('للفصل الدراسي ١')
    cleanup()

    const second = renderCard('pondok_lisan', 'ar', '9A Boarding', '9', 2)
    expect(second.container.textContent).toContain('للفصل الدراسي الثاني')
    expect(second.container.textContent).not.toContain('للفصل الدراسي ٢')
    cleanup()

    const written = renderCard('pondok_mapel', 'ar', '9A Boarding', '9', 1)
    expect(written.container.textContent).toContain('لآخر السنة للفصل الدراسى الأوّل')
    expect(written.container.textContent).not.toContain('للفصل الدراسي الأول')
  })

  it('judul ujian Arab memakai font Traditional Arabic', () => {
    const { container } = renderCard('pondok_lisan', 'ar', '9A Boarding', '9')
    const title = container.querySelector('[data-label-key="oral_exam_result"]') as HTMLElement
    const period = container.querySelector('[data-label-key="period_prefix_lisan"]') as HTMLElement
    expect(title.style.fontFamily).toContain('Traditional Arabic')
    expect(period.style.fontFamily).toContain('Traditional Arabic')
  })

  it('mode ID rapor ujian tetap memakai kop Arab yang sama', () => {
    const { container } = renderCard('pondok_lisan', 'id', '9A Boarding', '9')
    const majelis = container.querySelector('[data-label-key="majelis_line"]') as HTMLElement
    const school = container.querySelector('[data-label-key="identity:school_name_ar"]') as HTMLElement
    expect(majelis.textContent).toContain('المجلس التعليمي')
    expect(school.textContent).toBe('المدرسة المتوسطة المحمدية 4 تانجول')
    expect(majelis.style.whiteSpace).toBe('nowrap')
    expect(school.style.whiteSpace).toBe('nowrap')
    expect(majelis.style.fontSize).toBe('14pt')
    expect(school.style.fontSize).toBe('26pt')
  })

  it('kata semester ujian Indonesia memakai Pertama/Kedua', () => {
    const first = renderCard('pondok_mapel', 'id', '9A Boarding', '9', 1)
    expect(first.container.textContent).toContain('Semester Pertama')
    cleanup()

    const second = renderCard('pondok_mapel', 'id', '9A Boarding', '9', 2)
    expect(second.container.textContent).toContain('Semester Kedua')
  })

  it('rentang nilai Arab memakai urutan Excel (angka besar di kiri) dan font per tabel', () => {
    const { container } = renderCard('pondok_lisan', 'ar', '9A Boarding', '9')
    const cells = Array.from(container.querySelectorAll<HTMLTableCellElement>('td'))
    const gradeRange = cells.find((td) => td.textContent?.trim() === '١٠٠ - ٩٠')
    expect(gradeRange).toBeDefined()
    expect(gradeRange!.style.fontFamily).toContain('Arabic Typesetting')
    const practicalRange = cells.find((td) => td.textContent?.trim() === '٩٥ - ٩٠')
    expect(practicalRange).toBeDefined()
    expect(practicalRange!.style.fontFamily).toContain('Traditional Arabic')
    expect(container.textContent).toContain('٧٩ <')
  })

  it('kop Arab ujian memakai nama sekolah SMP untuk kelas 7-9', () => {
    const { container } = renderCard('pondok_lisan', 'ar', '9A Boarding')
    expect(container.querySelector('[data-label-key="identity:school_name_ar"]')?.textContent).toBe(
      'المدرسة المتوسطة المحمدية 4 تانجول',
    )
  })

  it('kop Arab ujian memakai nama sekolah SMA untuk kelas 10-12', () => {
    const { container } = renderCard('pondok_mapel', 'ar', '10A')
    expect(container.querySelector('[data-label-key="identity:school_name_ar"]')?.textContent).toBe(
      'المدرسة العالية المحمدية تانجول',
    )
  })

  it('kop Arab ujian mengutamakan grade finalisasi untuk jenjang', () => {
    const { container } = renderCard('pondok_lisan', 'ar', 'X A', '10')
    expect(container.querySelector('[data-label-key="identity:school_name_ar"]')?.textContent).toBe(
      'المدرسة العالية المحمدية تانجول',
    )
  })

  it('rapor bulanan kembali memakai kop lama di mode ID dan AR', () => {
    for (const lang of ['id', 'ar'] as const) {
      const { container } = renderCard('bulanan', lang, '9A Boarding', '9')
      const kop = container.querySelector('[data-block-id="kop"]') as HTMLElement
      expect(kop.textContent).toContain('معهد محمدية الإسلامي تانجول')
      expect(kop.textContent).toContain('Muhammadiyah Boarding School (MBS) Tanggul')
      expect(container.querySelector('[data-label-key="majelis_line"]')).toBeNull()
      cleanup()
    }
  })

  it('rapor bulanan menaruh wali kelas di samping catatan, bukan di baris bawah', () => {
    const { container } = renderCard('bulanan', 'id', '9A Boarding', '9', 1, {
      hasFisik: true,
      hasHafalan: true,
      hasAttendance: true,
      hasCatatan: true,
    })
    const row = container.querySelector('.raport-signature-row') as HTMLElement
    expect(row.children).toHaveLength(3)
    expect(row.querySelector('[data-label-key="role_wali_kelas"]')).toBeNull()
    expect(container.querySelectorAll('[data-label-key="role_wali_kelas"]')).toHaveLength(1)
    const catatan = container.querySelector('[data-label-key="catatan_label"]') as HTMLElement
    expect(catatan.parentElement?.parentElement?.querySelector('[data-label-key="role_wali_kelas"]')).not.toBeNull()
  })

  it('rapor bulanan Arab menampilkan tanda tangan kepala sekolah', () => {
    const { container } = renderCard('bulanan', 'ar', '9A Boarding', '9')
    const row = container.querySelector('.raport-signature-row') as HTMLElement
    expect(row.children).toHaveLength(3)
    expect(row.querySelector('[data-label-key="role_kepala_sekolah"]')?.textContent).toBe('رئيس المدرسة')
  })

  it('rapor umum tetap memakai kop lama', () => {
    const { container } = renderCard('umum', 'ar', '9A Boarding', '9')
    expect(container.textContent).toContain('معهد محمدية الإسلامي تانجول')
    expect(container.querySelector('[data-label-key="majelis_line"]')).toBeNull()
  })

  it('rapor umum mencetak tabel ekstrakurikuler dengan predikat dan deskripsi', () => {
    const { container } = renderCard('umum', 'id', '9A Boarding', '9', 1, undefined, [
      {
        name: 'Hizbul Wathan',
        predicate: 'A',
        note: 'Sangat aktif mengikuti latihan kepanduan',
      },
    ])
    const text = container.textContent ?? ''
    expect(text).toContain('Ekstrakurikuler')
    expect(text).toContain('Hizbul Wathan')
    expect(text).toContain('Predikat')
    expect(text).toContain('Deskripsi')
    expect(text).toContain('A')
    expect(text).toContain('Sangat aktif mengikuti latihan kepanduan')
  })

  it('rapor umum tidak mencetak tabel ekstrakurikuler bila tidak ada baris', () => {
    const { container } = renderCard('umum')
    expect(container.textContent).not.toContain('Ekstrakurikuler')
  })
})

describe('PrintCard rapor tulis', () => {
  it('mencetak Ranking dan tidak lagi memakai kolom KKM', () => {
    const { container } = renderCard('pondok_mapel')
    const main = scoreTable(container)
    const totals = totalsTable(container)
    expect(main).not.toBeNull()
    expect(totals).not.toBeNull()
    expect(totals!.textContent).toContain('Ranking')
    expect(main!.textContent).not.toContain('KKM')
  })

  it('tabel nilai memakai 4 kolom; footer hanya 3 kolom', () => {
    const { container } = renderCard('pondok_mapel')
    const table = scoreTable(container)!
    expect(table.querySelectorAll('thead tr th')).toHaveLength(4)
    for (const row of Array.from(table.querySelectorAll('tbody tr'))) {
      let total = 0
      for (const cell of Array.from(row.querySelectorAll('td'))) {
        total += Number(cell.getAttribute('colspan') ?? 1)
      }
      expect(total).toBe(4)
    }
    const totals = totalsTable(container)!
    for (const row of Array.from(totals.querySelectorAll('tbody tr'))) {
      let total = 0
      for (const cell of Array.from(row.querySelectorAll('td'))) {
        total += Number(cell.getAttribute('colspan') ?? 1)
      }
      expect(total).toBe(3)
    }
  })
})
