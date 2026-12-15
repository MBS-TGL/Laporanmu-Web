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

function renderCard(
  reportType: Parameters<typeof PrintCard>[0]['reportType'],
  lang: 'id' | 'ar' = 'id',
  className = '10A',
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
      settings={toPrintSettings(null)}
      reportType={reportType}
      flags={{ hasFisik: false, hasHafalan: false, hasAttendance: false, hasCatatan: true }}
      bulan={1}
      year={2026}
      semester={1}
      academicYear="2026/2027"
      className={className}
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
    const table = container.querySelector('table:has(tfoot)')
    expect(table).not.toBeNull()
    const headerCells = table!.querySelectorAll('thead tr th')
    // Satu set: num, mapel, score, grade — tanpa kolom Arab kedua & KKM.
    expect(headerCells).toHaveLength(4)
    let totalCols = 0
    for (const cell of Array.from(headerCells)) {
      totalCols += Number(cell.getAttribute('colspan') ?? 1)
    }
    expect(totalCols).toBe(4)
  })

  it('satu item lisan = satu baris (tidak digabung dua per baris)', () => {
    const { container } = renderCard('pondok_lisan')
    const table = container.querySelector('table:has(tfoot)')
    // Kriteria non-praktik: wafa + juz 30 = 2 baris.
    expect(table!.querySelectorAll('tbody tr')).toHaveLength(2)
  })

  it('footer Jumlah/Rata-rata hanya menutup tiga kolom, kolom Predikat dibiarkan kosong', () => {
    const { container } = renderCard('pondok_lisan')
    const table = container.querySelector('table:has(tfoot)')
    for (const row of Array.from(table!.querySelectorAll('tfoot tr'))) {
      let total = 0
      for (const cell of Array.from(row.querySelectorAll('td'))) {
        total += Number(cell.getAttribute('colspan') ?? 1)
      }
      // label (No+Mapel) + Nilai = 3 kolom; Predikat sengaja tidak punya sel.
      expect(total).toBe(3)
      expect(row.querySelectorAll('td')).toHaveLength(2)
    }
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
})

describe('PrintCard rapor tulis', () => {
  it('mencetak Ranking dan tidak lagi memakai kolom KKM', () => {
    const { container } = renderCard('pondok_mapel')
    const table = container.querySelector('table:has(tfoot)')
    expect(table).not.toBeNull()
    expect(table!.textContent).toContain('Ranking')
    expect(table!.textContent).not.toContain('KKM')
  })

  it('tabel nilai memakai 4 kolom; footer hanya 3 kolom', () => {
    const { container } = renderCard('pondok_mapel')
    const table = container.querySelector('table:has(tfoot)')!
    expect(table.querySelectorAll('thead tr th')).toHaveLength(4)
    for (const row of Array.from(table.querySelectorAll('tbody tr'))) {
      let total = 0
      for (const cell of Array.from(row.querySelectorAll('td'))) {
        total += Number(cell.getAttribute('colspan') ?? 1)
      }
      expect(total).toBe(4)
    }
    for (const row of Array.from(table.querySelectorAll('tfoot tr'))) {
      let total = 0
      for (const cell of Array.from(row.querySelectorAll('td'))) {
        total += Number(cell.getAttribute('colspan') ?? 1)
      }
      expect(total).toBe(3)
    }
  })
})
