import { useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import './landing.css'
import {
  IconArrowRight,
  IconAudit,
  IconCalendar,
  IconCheck,
  IconChevronDown,
  IconClose,
  IconFileCheck,
  IconFileShield,
  IconKey,
  IconLock,
  IconMenu,
  IconMinusCircle,
  IconPlusCircle,
  IconQr,
  IconSearch,
  IconShield,
  IconUsers,
  IconWallet,
} from './LandingIcons'

type SimTab = 'poin' | 'eval' | 'presensi' | 'spp'

const FAQ_ITEMS = [
  {
    key: '1',
    q: 'Apakah wali santri perlu membuat akun untuk melihat data?',
    a: 'Tidak perlu. Wali cukup mengakses halaman Cek Poin Anak lalu memasukkan kode registrasi santri dan PIN 4-digit yang diberikan pihak sekolah. Tidak ada proses pendaftaran atau verifikasi email yang merepotkan.',
  },
  {
    key: '2',
    q: 'Bagaimana bila wali santri lupa PIN rahasia santri?',
    a: 'PIN disimpan secara terenkripsi dan terikat pada kartu data santri. Wali murid dapat menghubungi bagian kesantrian, wali asrama (musyrif), atau tata usaha sekolah untuk penerbitan ulang PIN.',
  },
  {
    key: '3',
    q: 'Bagaimana keabsahan dokumen dan rapor digital dipastikan?',
    a: 'Setiap lembar rapor dan surat resmi mencantumkan ID verifikasi unik dan QR Code. Siapa pun dapat memvalidasi keaslian berkas di halaman Verifikasi Dokumen tanpa login, yang langsung mencocokkannya dengan arsip database sekolah.',
  },
  {
    key: '4',
    q: 'Siapa saja yang memiliki hak akses untuk mencatat poin santri?',
    a: 'Hanya tenaga pendidik dan pengasuh asrama yang terdaftar (memiliki akun staf) yang dapat mencatat pelanggaran atau prestasi. Setiap pencatatan menyimpan riwayat pencatat, waktu, dan alasan secara otomatis di jejak audit.',
  },
  {
    key: '5',
    q: 'Apakah sistem dapat dibuka dengan lancar dari ponsel?',
    a: 'Ya, seluruh antarmuka dirancang responsif, ringan, dan cepat diakses melalui web browser ponsel pintar mana pun tanpa harus mengunduh aplikasi berukuran besar.',
  },
]

const POINT_ROWS = [
  { date: '14 Okt', cat: 'Tahfidz', title: 'Juara 1 Musabaqah Tahfidz Juz 30', author: 'Ust. Mansyur', pts: '+10', good: true },
  { date: '12 Okt', cat: 'Kedisiplinan', title: 'Terlambat sholat Subuh berjamaah', author: 'Musyrif Kamar 04', pts: '-3', good: false },
  { date: '08 Okt', cat: 'Kebersihan', title: 'Piket Kebersihan Kelas Teladan', author: 'Wali Kelas 8B', pts: '+5', good: true },
]

const NAV_LINKS = [
  { href: '#fitur', label: 'Fitur Peran' },
  { href: '#simulasi', label: 'Simulasi Portal' },
  { href: '#verifikasi', label: 'Keabsahan Dokumen' },
  { href: '#faq', label: 'FAQ' },
]

/** Logo resmi (isometric monogram L + verification spark) — SVG inline. */
function LogoIcon({ size = 28 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 512 512"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      style={{ display: 'block', flexShrink: 0 }}
      aria-hidden="true"
    >
      <rect width="512" height="512" rx="128" ry="128" fill="#4f46e5" />
      <path
        d="M160 352 L352 352 C369.67 352 384 337.67 384 320 C384 302.33 369.67 288 352 288 L232 288 C214.33 288 200 273.67 200 256 L200 160 C200 142.33 185.67 128 168 128 C150.33 128 136 142.33 136 160 L136 328 C136 341.25 146.75 352 160 352 Z"
        fill="#ffffff"
        fillOpacity="0.22"
      />
      <path d="M168 128 L232 176 L232 320 L168 352 Z" fill="#ffffff" />
      <path d="M232 256 L376 256 L344 320 L168 352 Z" fill="#e0e7ff" />
      <polygon points="168,128 232,176 200,192 148,148" fill="#c7d2fe" />
      <circle cx="376" cy="208" r="28" fill="#38bdf8" stroke="#ffffff" strokeWidth="8" />
      <path
        d="M366 208 L374 216 L388 198"
        fill="none"
        stroke="#ffffff"
        strokeWidth="6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function BrandLogo({ size = 28 }: { size?: number }) {
  return (
    <span className="lp-brand">
      <LogoIcon size={size} />
      <span className="lp-brand-name">
        Laporan<b>mu</b>
      </span>
    </span>
  )
}

function CheckPoint({ children }: { children: ReactNode }) {
  return (
    <span className="lp-point">
      <IconCheck size={13} className="lp-check" /> {children}
    </span>
  )
}

export function LandingPage() {
  const [menuOpen, setMenuOpen] = useState(false)
  const [simTab, setSimTab] = useState<SimTab>('poin')
  const [openFaq, setOpenFaq] = useState<string>('1')

  const closeMenu = () => setMenuOpen(false)

  // Drawer mobile: kunci scroll body + tutup dengan Escape.
  useEffect(() => {
    if (!menuOpen) return
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = previous
      window.removeEventListener('keydown', onKey)
    }
  }, [menuOpen])

  return (
    <div className="lp">
      <header className="lp-nav">
        <div className="lp-nav-inner">
          <Link to="/" aria-label="Beranda Laporanmu" style={{ textDecoration: 'none' }}>
            <BrandLogo />
          </Link>

          <nav className="lp-nav-links" aria-label="Navigasi utama">
            {NAV_LINKS.map((link) => (
              <a key={link.href} href={link.href} className="lp-nav-link">
                {link.label}
              </a>
            ))}
          </nav>

          <div className="lp-nav-actions">
            <Link to="/check" className="lp-btn">
              Cek Poin Anak
            </Link>
            <Link to="/login" className="lp-btn lp-btn-primary">
              Masuk Staf
            </Link>
          </div>

          <Link to="/check" className="lp-btn lp-mobile-cek">
            Cek Poin
          </Link>
          <button
            type="button"
            className="lp-btn lp-menu-btn"
            aria-label="Buka menu"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen(true)}
          >
            <IconMenu size={16} />
          </button>
        </div>
      </header>

      {menuOpen && (
        <>
          <button type="button" className="lp-drawer-backdrop" aria-label="Tutup menu" onClick={closeMenu} />
          <aside className="lp-drawer" role="dialog" aria-modal="true" aria-label="Menu navigasi">
            <div className="lp-drawer-head">
              <BrandLogo size={24} />
              <button type="button" className="lp-btn lp-menu-btn" aria-label="Tutup menu" onClick={closeMenu}>
                <IconClose size={16} />
              </button>
            </div>
            <nav className="lp-drawer-links" aria-label="Menu mobile">
              {NAV_LINKS.map((link) => (
                <a key={link.href} href={link.href} className="lp-nav-link" onClick={closeMenu}>
                  {link.label}
                </a>
              ))}
            </nav>
            <div className="lp-drawer-actions">
              <Link to="/check" className="lp-btn lp-btn-block" onClick={closeMenu}>
                Cek Poin Anak
              </Link>
              <Link to="/login" className="lp-btn lp-btn-primary lp-btn-block" onClick={closeMenu}>
                Masuk Staf
              </Link>
            </div>
          </aside>
        </>
      )}

      <main style={{ flex: 1 }}>
        {/* Hero */}
        <section className="lp-hero">
          <div className="lp-hero-grid">
            <div>
              <div className="lp-eyebrow">
                <i /> MANAJEMEN KESANTRIAN &amp; AKADEMIK
              </div>
              <h1 className="lp-h1">Pembinaan santri yang objektif, transparan, dan tercatat rapi.</h1>
              <p className="lp-lead">
                Laporanmu menghubungkan madrasah dan asrama dengan wali santri. Pantau poin
                kedisiplinan, absensi halaqah, dan evaluasi harian langsung dari ponsel tanpa repot
                registrasi akun.
              </p>
              <div className="lp-actions">
                <Link to="/check" className="lp-btn lp-btn-primary lp-btn-lg">
                  <IconSearch size={15} /> Cek Poin Anak
                </Link>
                <Link to="/login" className="lp-btn lp-btn-lg">
                  <IconLock size={15} /> Masuk Staf
                </Link>
              </div>
              <div className="lp-points">
                <CheckPoint>Tanpa akun wali</CheckPoint>
                <CheckPoint>Jejak audit resmi</CheckPoint>
                <CheckPoint>Responsif mobile</CheckPoint>
              </div>
            </div>

            {/* Kartu demo portal */}
            <div>
              <div className="lp-card lp-demo">
                <div className="lp-demo-head">
                  <div className="lp-demo-person">
                    <div className="lp-avatar">AZ</div>
                    <div style={{ minWidth: 0 }}>
                      <div className="lp-demo-name-row">
                        <span className="lp-name">Ahmad Zaki Fauzan</span>
                        <span className="lp-tag lp-tag-green">Contoh</span>
                      </div>
                      <div className="lp-demo-sub">Kelas 8B · Asrama Abu Bakar</div>
                    </div>
                  </div>
                  <span className="lp-code">CONTOH-2026-SMP4</span>
                </div>

                <div className="lp-stats">
                  <div className="lp-stat">
                    <div className="lp-stat-label">Poin Disiplin</div>
                    <div className="lp-stat-value is-green">+12</div>
                  </div>
                  <div className="lp-stat">
                    <div className="lp-stat-label">Rata-rata</div>
                    <div className="lp-stat-value">88.4</div>
                  </div>
                  <div className="lp-stat">
                    <div className="lp-stat-label">Absensi</div>
                    <div className="lp-stat-value">96.5%</div>
                  </div>
                  <div className="lp-stat">
                    <div className="lp-stat-label">Status SPP</div>
                    <div className="lp-stat-value is-green">Lunas</div>
                  </div>
                </div>

                <div className="lp-demo-body">
                  <div className="lp-mini-label">Riwayat Catatan Terakhir</div>
                  <div className="lp-rows">
                    <div className="lp-row lp-row-good">
                      <div className="lp-row-main">
                        <IconPlusCircle size={13} style={{ color: '#16a34a' }} />
                        <div style={{ minWidth: 0 }}>
                          <div className="lp-row-title">Juara 1 Musabaqah Tahfidz Juz 30</div>
                          <div className="lp-row-meta">Ust. Abdullah · Kemarin 16:30</div>
                        </div>
                      </div>
                      <span className="lp-tag lp-tag-green">+10 Poin</span>
                    </div>
                    <div className="lp-row lp-row-bad">
                      <div className="lp-row-main">
                        <IconMinusCircle size={13} style={{ color: '#dc2626' }} />
                        <div style={{ minWidth: 0 }}>
                          <div className="lp-row-title">Terlambat sholat Subuh berjamaah</div>
                          <div className="lp-row-meta">Musyrif Ridwan · 3 hari lalu</div>
                        </div>
                      </div>
                      <span className="lp-tag lp-tag-red">-3 Poin</span>
                    </div>
                  </div>
                </div>

                <div className="lp-demo-foot">
                  <span>Data contoh untuk simulasi</span>
                  <Link to="/check" className="lp-link-arrow">
                    Coba Portal Wali <IconArrowRight size={12} />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Fitur peran */}
        <section id="fitur" className="lp-section">
          <div className="lp-wrap">
            <div className="lp-head">
              <span className="lp-eyebrow-center">ARSITEKTUR BERBASIS PERAN</span>
              <h2 className="lp-h2">
                Didesain spesifik untuk tata kelola madrasah, asrama, dan transparansi wali.
              </h2>
              <p className="lp-sub">
                Menghubungkan orang tua yang berada di luar kota, musyrif asrama, dan pimpinan
                madrasah dalam satu alur teratur.
              </p>
            </div>

            <div className="lp-grid-3">
              <div className="lp-card lp-pad">
                <div className="lp-icon-tile">
                  <IconUsers size={18} />
                </div>
                <h3 className="lp-h4">Untuk Wali Santri</h3>
                <p className="lp-p">
                  Akses instan dengan kombinasi NISN &amp; PIN rahasia. Tanpa kewajiban mengunduh
                  aplikasi tambahan, riwayat poin langsung dari browser ponsel.
                </p>
                <div className="lp-checks">
                  <span className="lp-check-row">
                    <IconCheck size={13} className="lp-check" /> Notifikasi progres real-time via web link
                  </span>
                  <span className="lp-check-row">
                    <IconCheck size={13} className="lp-check" /> Pantauan SPP dan riwayat pelanggaran transparan
                  </span>
                </div>
              </div>

              <div className="lp-card lp-pad">
                <div className="lp-icon-tile">
                  <IconAudit size={18} />
                </div>
                <h3 className="lp-h4">Untuk Musyrif &amp; Asatidz</h3>
                <p className="lp-p">
                  Pencatatan cepat di lapangan. Cukup 3 ketukan untuk checklist absensi halaqah subuh
                  dan input insiden pelanggaran atau apresiasi prestasi.
                </p>
                <div className="lp-checks">
                  <span className="lp-check-row">
                    <IconCheck size={13} className="lp-check" /> Katalog pelanggaran terstandarisasi
                  </span>
                  <span className="lp-check-row">
                    <IconCheck size={13} className="lp-check" /> Cepat input dari ponsel saat patroli asrama
                  </span>
                </div>
              </div>

              <div className="lp-card lp-pad">
                <div className="lp-icon-tile">
                  <IconShield size={18} />
                </div>
                <h3 className="lp-h4">Untuk Pimpinan &amp; Mudir</h3>
                <p className="lp-p">
                  Kendali menyeluruh lewat dashboard analitik. Rekap tren kedisiplinan per asrama,
                  penerbitan SKBB resmi ber-QR, serta log audit yang akuntabel.
                </p>
                <div className="lp-checks">
                  <span className="lp-check-row">
                    <IconCheck size={13} className="lp-check" /> SKBB terverifikasi digital otomatis
                  </span>
                  <span className="lp-check-row">
                    <IconCheck size={13} className="lp-check" /> Rekapitulasi poin berkala untuk sidang evaluasi
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Simulasi */}
        <section id="simulasi" className="lp-section lp-section-soft">
          <div className="lp-wrap-narrow">
            <div className="lp-head">
              <span className="lp-eyebrow-center">INTERAKTIF</span>
              <h2 className="lp-h2">Coba Simulasi Portal Wali Santri</h2>
              <p className="lp-sub">
                Lihat bagaimana antarmuka ramah mobile mempermudah wali santri memonitor
                putra-putrinya.
              </p>
            </div>

            <div className="lp-card lp-sim">
              <div className="lp-sim-head">
                <div className="lp-fields">
                  <div className="lp-field">
                    <div className="lp-field-label">Kode Akses Santri</div>
                    <div className="lp-input">
                      <IconSearch size={13} /> CONTOH-2026-SMP4
                    </div>
                  </div>
                  <div className="lp-field">
                    <div className="lp-field-label">PIN Rahasia</div>
                    <div className="lp-input lp-input-sm">
                      <IconKey size={13} /> ••••
                    </div>
                  </div>
                </div>
                <span className="lp-badge-sim">● Mode Simulasi</span>
              </div>

              <div className="lp-tabs" role="tablist" aria-label="Simulasi portal">
                {(
                  [
                    { key: 'poin', full: 'Poin & Prestasi', short: 'Poin', icon: <IconFileShield size={14} /> },
                    { key: 'eval', full: 'Evaluasi Harian', short: 'Evaluasi', icon: <IconFileCheck size={14} /> },
                    { key: 'presensi', full: 'Rekap Presensi', short: 'Presensi', icon: <IconCalendar size={14} /> },
                    { key: 'spp', full: 'Status SPP', short: 'SPP', icon: <IconWallet size={14} /> },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    role="tab"
                    aria-selected={simTab === tab.key}
                    className="lp-tab"
                    onClick={() => setSimTab(tab.key)}
                  >
                    {tab.icon}
                    <span className="lp-tab-full">{tab.full}</span>
                    <span className="lp-tab-short">{tab.short}</span>
                  </button>
                ))}
              </div>

              {simTab === 'poin' && (
                <div>
                  <div className="lp-sim-title">
                    <div>
                      <div className="lp-sim-h">Catatan Poin Semester Berjalan</div>
                      <div className="lp-sim-meta">Ambang batas Surat Peringatan di bawah 0 poin.</div>
                    </div>
                    <span className="lp-tag lp-tag-green" style={{ fontSize: 11, padding: '2px 7px' }}>
                      Status: +12 Poin (Predikat A)
                    </span>
                  </div>
                  <div className="lp-rows">
                    {POINT_ROWS.map((row) => (
                      <div key={row.title} className={`lp-row ${row.good ? 'lp-row-good' : 'lp-row-bad'}`}>
                        <div style={{ minWidth: 0 }}>
                          <div className="lp-row-title">{row.title}</div>
                          <div className="lp-row-meta">
                            {row.date} · {row.cat} · {row.author}
                          </div>
                        </div>
                        <span
                          className="lp-row-pts"
                          style={{ color: row.good ? '#16a34a' : '#dc2626' }}
                        >
                          {row.pts}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {simTab === 'eval' && (
                <div className="lp-eval">
                  <div className="lp-tile">
                    <div className="lp-tile-label">Adab &amp; Akhlak Harian</div>
                    <div className="lp-tile-value">92 / 100</div>
                    <div className="lp-tile-note" style={{ color: '#16a34a' }}>
                      Sangat Baik (Predikat A)
                    </div>
                  </div>
                  <div className="lp-tile">
                    <div className="lp-tile-label">Sholat &amp; Ibadah</div>
                    <div className="lp-tile-value">86 / 100</div>
                    <div className="lp-tile-note" style={{ color: '#4f46e5' }}>
                      Baik (Predikat B+)
                    </div>
                  </div>
                  <div className="lp-tile">
                    <div className="lp-tile-label">Hafalan Al-Qur&apos;an</div>
                    <div className="lp-tile-value">Juz 28</div>
                    <div className="lp-tile-note" style={{ color: '#16a34a' }}>
                      Ziyadah 2 Halaman/Pekan
                    </div>
                  </div>
                </div>
              )}

              {simTab === 'presensi' && (
                <div className="lp-attendance">
                  <div className="lp-sim-h" style={{ marginBottom: 8 }}>
                    Rekap Kehadiran Halaqah &amp; Kelas (30 Hari Terakhir)
                  </div>
                  <div className="lp-chip-row">
                    <span className="lp-chip lp-tag-green">Hadir: 86 (96.5%)</span>
                    <span className="lp-chip lp-tag-orange">Sakit: 2</span>
                    <span className="lp-chip lp-tag-blue">Izin: 1</span>
                    <span className="lp-chip lp-tag-red">Alpa: 0</span>
                  </div>
                </div>
              )}

              {simTab === 'spp' && (
                <div className="lp-eval lp-eval-2">
                  <div className="lp-tile" style={{ background: '#f0fdf4', borderColor: '#dcfce7' }}>
                    <div className="lp-tile-label" style={{ color: '#16a34a', fontWeight: 700 }}>
                      Tagihan SPP Asrama
                    </div>
                    <div className="lp-tile-value">Rp 0 (Lunas)</div>
                    <div style={{ fontSize: 11, color: '#64748b' }}>
                      Bulan berjalan telah lunas terverifikasi.
                    </div>
                  </div>
                  <div className="lp-tile" style={{ background: '#eef2ff', borderColor: '#e0e7ff' }}>
                    <div className="lp-tile-label" style={{ color: '#4f46e5', fontWeight: 700 }}>
                      Saldo Tabungan Uang Saku
                    </div>
                    <div className="lp-tile-value">Rp 350.000</div>
                    <div style={{ fontSize: 11, color: '#64748b' }}>
                      Dikelola pengasuh, dapat dicairkan santri.
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Verifikasi dokumen */}
        <section id="verifikasi" className="lp-section">
          <div className="lp-verify-grid">
            <div>
              <span className="lp-eyebrow-center">OTENTIKASI RESMI</span>
              <h2 className="lp-h2">Keabsahan dokumen resmi bergaransi verifikasi kriptografis.</h2>
              <p className="lp-sub" style={{ margin: '0 0 16px', maxWidth: 560 }}>
                Mencegah pemalsuan surat keterangan kelakuan baik untuk pendaftaran jenjang lanjutan
                dengan pemindaian barcode langsung.
              </p>

              <div className="lp-minis">
                <div className="lp-mini">
                  <div className="lp-mini-t">Verifikasi Tanpa Login</div>
                  <div className="lp-mini-d">Cukup scan QR Code atau salin ID verifikasi berkas.</div>
                </div>
                <div className="lp-mini">
                  <div className="lp-mini-t">Jejak Audit Penerbitan</div>
                  <div className="lp-mini-d">Mencatat rilis resmi dan penanggung jawab madrasah.</div>
                </div>
              </div>

              <Link to="/verify" className="lp-btn lp-btn-lg">
                <IconQr size={16} /> Periksa Keabsahan Mandiri di Sini
              </Link>
            </div>

            <div>
              <div className="lp-card lp-doc">
                <div className="lp-doc-head">
                  <span className="lp-doc-ok">
                    <IconCheck size={13} /> SURAT RESMI MADRASAH
                  </span>
                  <span className="lp-doc-no">No: 421.3/SKBB/LP-MU/2026</span>
                </div>

                <div className="lp-doc-title">Surat Keterangan Berkelakuan Baik</div>

                <div className="lp-doc-fields">
                  <span className="lp-doc-key">Nama Santri:</span>
                  <span style={{ fontWeight: 700 }}>Ahmad Zaki Fauzan</span>
                  <span className="lp-doc-key">NISN / ID:</span>
                  <span>3108920199</span>
                  <span className="lp-doc-key">Status Poin:</span>
                  <span style={{ color: '#16a34a', fontWeight: 600 }}>+12 (Predikat A)</span>
                  <span className="lp-doc-key">Verifikasi:</span>
                  <span style={{ color: '#4f46e5', fontWeight: 600 }}>Sah &amp; Aktif</span>
                </div>

                <div className="lp-doc-foot">
                  <div>
                    <div style={{ fontSize: 10, color: '#64748b' }}>Kode Dokumen:</div>
                    <div style={{ fontSize: 11.5, fontWeight: 700, color: '#0f172a' }}>
                      SKBB-2026-SMP4-098
                    </div>
                  </div>
                  <Link to="/verify" className="lp-btn lp-btn-primary" style={{ height: 30, fontSize: 11 }}>
                    Periksa
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="lp-section lp-section-faq">
          <div className="lp-wrap-faq">
            <div className="lp-head" style={{ marginBottom: 32 }}>
              <span className="lp-eyebrow-center">TANYA JAWAB</span>
              <h2 className="lp-h2">Pertanyaan Umum Seputar Laporanmu</h2>
              <p className="lp-sub">Informasi teknis dan praktis seputar penggunaan portal.</p>
            </div>

            <div className="lp-faq">
              {FAQ_ITEMS.map((item) => {
                const open = openFaq === item.key
                return (
                  <div key={item.key} className="lp-faq-item">
                    <button
                      type="button"
                      className="lp-faq-q"
                      aria-expanded={open}
                      aria-controls={`faq-answer-${item.key}`}
                      onClick={() => setOpenFaq(open ? '' : item.key)}
                    >
                      {item.q}
                      <IconChevronDown size={16} />
                    </button>
                    {open && (
                      <div id={`faq-answer-${item.key}`} className="lp-faq-a">
                        {item.a}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        </section>

        {/* CTA */}
        <section className="lp-cta-band">
          <div className="lp-cta">
            <div>
              <h3>Tingkatkan disiplin dan kepercayaan wali santri hari ini.</h3>
              <p>
                Mulai digitalisasi sistem pelaporan asrama dan madrasah Anda dengan solusi terpadu
                dan tanpa friksi.
              </p>
            </div>
            <div className="lp-cta-actions">
              <Link to="/check" className="lp-btn lp-btn-lg lp-btn-white">
                Cek Poin Anak Sekarang <IconArrowRight size={14} />
              </Link>
              <Link to="/login" className="lp-btn lp-btn-lg lp-btn-ghost">
                Hubungi Tim Konsultan
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="lp-footer">
        <div className="lp-footer-grid">
          <div>
            <BrandLogo size={24} />
            <p className="lp-footer-desc">
              Platform resmi tata kelola administrasi kesantrian, evaluasi poin kedisiplinan, dan
              transparansi wali murid madrasah.
            </p>
          </div>

          <div>
            <div className="lp-footer-h">Layanan Publik</div>
            <div className="lp-footer-links">
              <Link to="/check">Portal Wali Santri (Cek Poin)</Link>
              <Link to="/verify">Verifikasi Dokumen Rapor</Link>
              <a href="#simulasi">Panduan Sistem</a>
            </div>
          </div>

          <div>
            <div className="lp-footer-h">Akses Internal</div>
            <div className="lp-footer-links">
              <Link to="/login">Masuk Staf Lembaga</Link>
              <a href="#faq">Pusat Bantuan &amp; SOP</a>
            </div>
          </div>
        </div>

        <div className="lp-footer-bottom">
          <span>© {new Date().getFullYear()} Laporanmu. Sistem Pelaporan &amp; Perilaku Santri Terpadu.</span>
          <span>Standar Kemenag &amp; EMIS Ready</span>
        </div>
      </footer>
    </div>
  )
}

export default LandingPage
