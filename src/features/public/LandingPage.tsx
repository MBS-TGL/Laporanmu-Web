import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Button,
  Card,
  Collapse,
  ConfigProvider,
  Drawer,
  Grid,
  Input,
  Segmented,
  Tag,
  Typography,
} from 'antd'
import {
  AuditOutlined,
  CalendarOutlined,
  CheckCircleFilled,
  FileDoneOutlined,
  FileProtectOutlined,
  KeyOutlined,
  MenuOutlined,
  PlusCircleFilled,
  MinusCircleFilled,
  QrcodeOutlined,
  RightOutlined,
  SearchOutlined,
  SecurityScanOutlined,
  TeamOutlined,
  UserOutlined,
  WalletOutlined,
} from '@ant-design/icons'

const FONT_FAMILY =
  "'Plus Jakarta Sans Variable', 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif"

const landingTheme = {
  token: {
    colorPrimary: '#4f46e5',
    colorSuccess: '#16a34a',
    colorError: '#dc2626',
    colorTextHeading: '#0f172a',
    colorText: '#1e293b',
    colorTextSecondary: '#64748b',
    colorBgBase: '#ffffff',
    colorBorderSecondary: '#e2e8f0',
    borderRadius: 8,
    borderRadiusLG: 12,
    fontFamily: FONT_FAMILY,
  },
}

/**
 * Logo Icon SVG Vektor Resmi (Opsi 5: Isometric Monogram L & Verification Spark)
 */
function LogoIcon({ size = 32 }: { size?: number }) {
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
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 9 }}>
      <LogoIcon size={size} />
      <span
        style={{
          fontSize: 19,
          fontWeight: 800,
          letterSpacing: '-0.02em',
          color: '#0f172a',
          fontFamily: FONT_FAMILY,
          lineHeight: 1,
        }}
      >
        Laporan<span style={{ color: '#4f46e5' }}>mu</span>
      </span>
    </div>
  )
}

const FAQ_ITEMS = [
  {
    key: '1',
    label: 'Apakah wali santri perlu membuat akun untuk melihat data?',
    children:
      'Tidak perlu. Wali cukup mengakses halaman Cek Poin Anak lalu memasukkan kode registrasi santri dan PIN 4-digit yang diberikan pihak sekolah. Tidak ada proses pendaftaran atau verifikasi email yang merepotkan.',
  },
  {
    key: '2',
    label: 'Bagaimana bila wali santri lupa PIN rahasia santri?',
    children:
      'PIN disimpan secara terenkripsi dan terikat pada kartu data santri. Wali murid dapat menghubungi bagian kesantrian, wali asrama (musyrif), atau tata usaha sekolah untuk penerbitan ulang PIN.',
  },
  {
    key: '3',
    label: 'Bagaimana keabsahan dokumen dan rapor digital dipastikan?',
    children:
      'Setiap lembar rapor dan surat resmi mencantumkan ID verifikasi unik dan QR Code. Siapa pun dapat memvalidasi keaslian berkas di halaman Verifikasi Dokumen tanpa login, yang langsung mencocokkannya dengan arsip database sekolah.',
  },
  {
    key: '4',
    label: 'Siapa saja yang memiliki hak akses untuk mencatat poin santri?',
    children:
      'Hanya tenaga pendidik dan pengasuh asrama yang terdaftar (memiliki akun staf) yang dapat mencatat pelanggaran atau prestasi. Setiap pencatatan menyimpan riwayat pencatat, waktu, dan alasan secara otomatis di jejak audit.',
  },
  {
    key: '5',
    label: 'Apakah sistem dapat dibuka dengan lancar dari ponsel?',
    children:
      'Ya, seluruh antarmuka dirancang responsif, ringan, dan cepat diakses melalui web browser ponsel pintar mana pun tanpa harus mengunduh aplikasi berukuran besar.',
  },
]

type SimTab = 'poin' | 'eval' | 'presensi' | 'spp'

export function LandingPage() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [simActiveTab, setSimActiveTab] = useState<SimTab>('poin')
  const screens = Grid.useBreakpoint()
  const isMobile = screens.md === false

  const closeMenu = () => setMobileMenuOpen(false)

  return (
    <ConfigProvider theme={landingTheme}>
      <style>{`
        body {
          margin: 0;
          background-color: #ffffff;
          font-family: ${FONT_FAMILY};
          color: #1e293b;
          -webkit-font-smoothing: antialiased;
        }
        .clean-nav-link {
          color: #475569;
          text-decoration: none;
          font-size: 13.5px;
          font-weight: 600;
          transition: color 0.15s ease;
        }
        .clean-nav-link:hover {
          color: #4f46e5;
        }
        .clean-card-border {
          border: 1px solid #e2e8f0;
          box-shadow: 0 1px 3px 0 rgba(15, 23, 42, 0.04), 0 4px 12px -2px rgba(15, 23, 42, 0.02);
          border-radius: 12px;
          background: #ffffff;
        }
        .hero-pattern-bg {
          background-color: #fafbfc;
          background-image:
            linear-gradient(to right, rgba(226, 232, 240, 0.45) 1px, transparent 1px),
            linear-gradient(to bottom, rgba(226, 232, 240, 0.45) 1px, transparent 1px);
          background-size: 32px 32px;
        }
        /* Mengatasi awkward word-wrap di layar sempit */
        .balanced-text {
          text-wrap: balance;
        }
        .text-truncate-single {
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
      `}</style>

      <div style={{ minHeight: '100dvh', display: 'flex', flexDirection: 'column' }}>
        {/* Navigation Bar */}
        <header
          style={{
            position: 'sticky',
            top: 0,
            zIndex: 100,
            background: 'rgba(255, 255, 255, 0.94)',
            backdropFilter: 'blur(10px)',
            borderBottom: '1px solid #e2e8f0',
            padding: isMobile ? '10px 16px' : '12px 20px',
          }}
        >
          <div
            style={{
              maxWidth: 1140,
              margin: '0 auto',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <Link to="/" style={{ textDecoration: 'none' }} aria-label="Beranda Laporanmu">
              <BrandLogo size={isMobile ? 26 : 28} />
            </Link>

            <nav
              style={{
                display: isMobile ? 'none' : 'flex',
                alignItems: 'center',
                gap: 24,
              }}
            >
              <a href="#fitur" className="clean-nav-link">
                Fitur Peran
              </a>
              <a href="#simulasi" className="clean-nav-link">
                Simulasi Portal
              </a>
              <a href="#verifikasi" className="clean-nav-link">
                Keabsahan Dokumen
              </a>
              <a href="#faq" className="clean-nav-link">
                FAQ
              </a>
            </nav>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              {!isMobile ? (
                <>
                  <Link to="/check">
                    <Button
                      style={{
                        height: 38,
                        borderRadius: 7,
                        fontWeight: 600,
                        fontSize: 13,
                        borderColor: '#cbd5e1',
                        color: '#334155',
                      }}
                    >
                      Cek Poin Anak
                    </Button>
                  </Link>
                  <Link to="/login">
                    <Button
                      type="primary"
                      style={{
                        height: 38,
                        borderRadius: 7,
                        fontWeight: 600,
                        fontSize: 13,
                        background: '#4f46e5',
                      }}
                    >
                      Masuk Staf
                    </Button>
                  </Link>
                </>
              ) : (
                <>
                  <Link to="/check">
                    <Button
                      size="small"
                      style={{
                        height: 32,
                        borderRadius: 6,
                        fontWeight: 600,
                        fontSize: 12,
                        borderColor: '#cbd5e1',
                        color: '#334155',
                      }}
                    >
                      Cek Poin
                    </Button>
                  </Link>
                  <Button
                    icon={<MenuOutlined />}
                    onClick={() => setMobileMenuOpen(true)}
                    aria-label="Menu"
                    size="small"
                    style={{ height: 32, width: 34, borderRadius: 6 }}
                  />
                </>
              )}
            </div>
          </div>
        </header>

        {/* Mobile Drawer */}
        <Drawer
          title={<BrandLogo size={24} />}
          placement="right"
          open={mobileMenuOpen}
          onClose={closeMenu}
          styles={{ body: { padding: 20 } }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <a href="#fitur" onClick={closeMenu} className="clean-nav-link" style={{ fontSize: 15 }}>
              Fitur Peran
            </a>
            <a href="#simulasi" onClick={closeMenu} className="clean-nav-link" style={{ fontSize: 15 }}>
              Simulasi Portal
            </a>
            <a href="#verifikasi" onClick={closeMenu} className="clean-nav-link" style={{ fontSize: 15 }}>
              Keabsahan Dokumen
            </a>
            <a href="#faq" onClick={closeMenu} className="clean-nav-link" style={{ fontSize: 15 }}>
              FAQ
            </a>
            <div style={{ borderTop: '1px solid #e2e8f0', paddingTop: 16, marginTop: 8, display: 'flex', flexDirection: 'column', gap: 10 }}>
              <Link to="/check" onClick={closeMenu}>
                <Button block size="large" style={{ borderRadius: 8, fontWeight: 600 }}>
                  Cek Poin Anak
                </Button>
              </Link>
              <Link to="/login" onClick={closeMenu}>
                <Button block type="primary" size="large" style={{ borderRadius: 8, fontWeight: 600, background: '#4f46e5' }}>
                  Masuk Staf
                </Button>
              </Link>
            </div>
          </div>
        </Drawer>

        <main style={{ flex: 1 }}>
          {/* Hero Section */}
          <section className="hero-pattern-bg" style={{ padding: isMobile ? '32px 16px 40px' : '64px 20px', borderBottom: '1px solid #e2e8f0' }}>
            <div
              style={{
                maxWidth: 1140,
                margin: '0 auto',
                display: 'grid',
                gridTemplateColumns: isMobile ? '1fr' : '1.1fr 0.9fr',
                gap: isMobile ? 28 : 48,
                alignItems: 'center',
              }}
            >
              <div>
                <div
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    padding: '3px 9px',
                    borderRadius: 6,
                    background: '#eef2ff',
                    border: '1px solid #e0e7ff',
                    color: '#4f46e5',
                    fontSize: 11.5,
                    fontWeight: 700,
                    marginBottom: 14,
                    letterSpacing: '0.04em',
                  }}
                >
                  <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#4f46e5' }} />
                  MANAJEMEN KESANTRIAN & AKADEMIK
                </div>

                <Typography.Title
                  level={1}
                  className="balanced-text"
                  style={{
                    fontSize: isMobile ? 24 : 38,
                    fontWeight: 800,
                    lineHeight: isMobile ? 1.35 : 1.25,
                    letterSpacing: '-0.015em',
                    color: '#0f172a',
                    margin: '0 0 14px',
                  }}
                >
                  Pembinaan santri yang objektif, transparan, dan tercatat rapi.
                </Typography.Title>

                <Typography.Paragraph
                  style={{
                    fontSize: isMobile ? 13.5 : 15.5,
                    color: '#475569',
                    lineHeight: 1.65,
                    marginBottom: 20,
                    maxWidth: 520,
                  }}
                >
                  Laporanmu menghubungkan madrasah dan asrama dengan wali santri. Pantau poin kedisiplinan, absensi halaqah, dan evaluasi harian langsung dari ponsel tanpa repot registrasi akun.
                </Typography.Paragraph>

                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 20 }}>
                  <Link to="/check" style={{ flex: isMobile ? '1 1 100%' : 'none' }}>
                    <Button
                      type="primary"
                      size="large"
                      block={isMobile}
                      icon={<SearchOutlined />}
                      style={{
                        height: 42,
                        padding: '0 18px',
                        borderRadius: 8,
                        fontWeight: 600,
                        fontSize: 13.5,
                        background: '#4f46e5',
                      }}
                    >
                      Cek Poin Anak
                    </Button>
                  </Link>
                  <Link to="/login" style={{ flex: isMobile ? '1 1 100%' : 'none' }}>
                    <Button
                      size="large"
                      block={isMobile}
                      icon={<UserOutlined />}
                      style={{
                        height: 42,
                        padding: '0 18px',
                        borderRadius: 8,
                        fontWeight: 600,
                        fontSize: 13.5,
                        borderColor: '#cbd5e1',
                        color: '#1e293b',
                      }}
                    >
                      Masuk Staf
                    </Button>
                  </Link>
                </div>

                <div style={{ display: 'flex', gap: '10px 18px', flexWrap: 'wrap', fontSize: 12, color: '#64748b' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    <CheckCircleFilled style={{ color: '#16a34a' }} /> Tanpa akun wali
                  </span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    <CheckCircleFilled style={{ color: '#16a34a' }} /> Jejak audit resmi
                  </span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    <CheckCircleFilled style={{ color: '#16a34a' }} /> Responsif mobile
                  </span>
                </div>
              </div>

              {/* Mockup Card Hero (Dibersihkan dari awkward wrap & overtypography) */}
              <div>
                <Card
                  className="clean-card-border"
                  styles={{ body: { padding: 0 } }}
                  style={{ overflow: 'hidden' }}
                >
                  <div
                    style={{
                      padding: isMobile ? '14px 16px' : '16px 20px',
                      background: '#ffffff',
                      borderBottom: '1px solid #f1f5f9',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                      <div
                        style={{
                          width: 38,
                          height: 38,
                          borderRadius: 8,
                          background: '#4f46e5',
                          color: '#ffffff',
                          display: 'grid',
                          placeItems: 'center',
                          fontWeight: 700,
                          fontSize: 14,
                          flexShrink: 0,
                        }}
                      >
                        AZ
                      </div>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <span style={{ fontWeight: 700, fontSize: 13.5, color: '#0f172a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            Ahmad Zaki Fauzan
                          </span>
                          <Tag color="green" style={{ margin: 0, fontSize: 10, borderRadius: 4, flexShrink: 0 }}>
                            Contoh
                          </Tag>
                        </div>
                        <div style={{ fontSize: 11.5, color: '#64748b', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          Kelas 8B · Asrama Abu Bakar
                        </div>
                      </div>
                    </div>
                    <span
                      style={{
                        fontSize: 10.5,
                        padding: '3px 7px',
                        background: '#f1f5f9',
                        borderRadius: 6,
                        color: '#475569',
                        fontWeight: 600,
                        flexShrink: 0,
                      }}
                    >
                      CONTOH-2026-SMP4
                    </span>
                  </div>

                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(4, 1fr)',
                      background: '#f8fafc',
                      borderBottom: '1px solid #f1f5f9',
                      textAlign: 'center',
                      padding: '10px 4px',
                    }}
                  >
                    <div style={{ borderRight: '1px solid #f1f5f9' }}>
                      <div style={{ fontSize: 10.5, color: '#64748b' }}>Poin Disiplin</div>
                      <div style={{ fontSize: 15, fontWeight: 800, color: '#16a34a', marginTop: 2 }}>
                        +12
                      </div>
                    </div>
                    <div style={{ borderRight: '1px solid #f1f5f9' }}>
                      <div style={{ fontSize: 10.5, color: '#64748b' }}>Rata-rata</div>
                      <div style={{ fontSize: 15, fontWeight: 800, color: '#0f172a', marginTop: 2 }}>
                        88.4
                      </div>
                    </div>
                    <div style={{ borderRight: '1px solid #f1f5f9' }}>
                      <div style={{ fontSize: 10.5, color: '#64748b' }}>Absensi</div>
                      <div style={{ fontSize: 15, fontWeight: 800, color: '#0f172a', marginTop: 2 }}>
                        96.5%
                      </div>
                    </div>
                    <div>
                      <div style={{ fontSize: 10.5, color: '#64748b' }}>Status SPP</div>
                      <div style={{ fontSize: 14, fontWeight: 800, color: '#16a34a', marginTop: 2 }}>
                        Lunas
                      </div>
                    </div>
                  </div>

                  <div style={{ padding: isMobile ? '14px 16px' : '16px 20px' }}>
                    <div
                      style={{
                        fontSize: 10.5,
                        fontWeight: 700,
                        color: '#64748b',
                        textTransform: 'uppercase',
                        letterSpacing: '0.04em',
                        marginBottom: 10,
                      }}
                    >
                      Riwayat Catatan Terakhir
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          padding: '9px 12px',
                          background: '#f0fdf4',
                          border: '1px solid #dcfce7',
                          borderRadius: 8,
                          gap: 8,
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                          <PlusCircleFilled style={{ color: '#16a34a', fontSize: 13, flexShrink: 0 }} />
                          <div style={{ minWidth: 0 }}>
                            <div style={{ fontSize: 12, fontWeight: 600, color: '#0f172a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                              Juara 1 Musabaqah Tahfidz Juz 30
                            </div>
                            <div style={{ fontSize: 10.5, color: '#64748b' }}>
                              Ust. Abdullah · Kemarin 16:30
                            </div>
                          </div>
                        </div>
                        <Tag color="green" style={{ margin: 0, fontWeight: 700, borderRadius: 4, flexShrink: 0, whiteSpace: 'nowrap' }}>
                          +10 Poin
                        </Tag>
                      </div>

                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          padding: '9px 12px',
                          background: '#fef2f2',
                          border: '1px solid #fee2e2',
                          borderRadius: 8,
                          gap: 8,
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                          <MinusCircleFilled style={{ color: '#dc2626', fontSize: 13, flexShrink: 0 }} />
                          <div style={{ minWidth: 0 }}>
                            <div style={{ fontSize: 12, fontWeight: 600, color: '#0f172a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                              Terlambat sholat Subuh berjamaah
                            </div>
                            <div style={{ fontSize: 10.5, color: '#64748b' }}>
                              Musyrif Ridwan · 3 hari lalu
                            </div>
                          </div>
                        </div>
                        <Tag color="red" style={{ margin: 0, fontWeight: 700, borderRadius: 4, flexShrink: 0, whiteSpace: 'nowrap' }}>
                          -3 Poin
                        </Tag>
                      </div>
                    </div>
                  </div>

                  <div
                    style={{
                      background: '#f8fafc',
                      borderTop: '1px solid #f1f5f9',
                      padding: '10px 16px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      fontSize: 11.5,
                    }}
                  >
                    <span style={{ color: '#64748b' }}>Data contoh untuk simulasi</span>
                    <Link to="/check" style={{ color: '#4f46e5', fontWeight: 600, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                      Coba Portal Wali <RightOutlined style={{ fontSize: 9 }} />
                    </Link>
                  </div>
                </Card>
              </div>
            </div>
          </section>

          {/* Fitur Peran */}
          <section id="fitur" style={{ padding: isMobile ? '36px 16px' : '64px 20px', background: '#ffffff', borderBottom: '1px solid #e2e8f0' }}>
            <div style={{ maxWidth: 1140, margin: '0 auto' }}>
              <div style={{ textAlign: isMobile ? 'left' : 'center', marginBottom: isMobile ? 24 : 40 }}>
                <span style={{ fontSize: 11, fontWeight: 700, color: '#4f46e5', letterSpacing: '0.06em', textTransform: 'uppercase' }}>
                  ARSITEKTUR BERBASIS PERAN
                </span>
                <Typography.Title level={2} className="balanced-text" style={{ fontSize: isMobile ? 21 : 28, fontWeight: 800, margin: '6px 0 8px', letterSpacing: '-0.015em', lineHeight: 1.3 }}>
                  Didesain spesifik untuk tata kelola madrasah, asrama, dan transparansi wali.
                </Typography.Title>
                <Typography.Paragraph style={{ color: '#64748b', fontSize: isMobile ? 13 : 14.5, maxWidth: 620, margin: isMobile ? '0' : '0 auto', lineHeight: 1.6 }}>
                  Menghubungkan orang tua yang berada di luar kota, musyrif asrama, dan pimpinan madrasah dalam satu alur teratur.
                </Typography.Paragraph>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : 'repeat(3, 1fr)', gap: 16 }}>
                <Card className="clean-card-border" styles={{ body: { padding: isMobile ? 18 : 22 } }}>
                  <div style={{ width: 36, height: 36, borderRadius: 8, background: '#eef2ff', color: '#4f46e5', display: 'grid', placeItems: 'center', fontSize: 17, marginBottom: 12 }}>
                    <TeamOutlined />
                  </div>
                  <Typography.Title level={4} style={{ fontSize: 15.5, fontWeight: 700, margin: '0 0 6px' }}>
                    Untuk Wali Santri
                  </Typography.Title>
                  <Typography.Paragraph style={{ fontSize: 12.5, color: '#64748b', lineHeight: 1.55, marginBottom: 14 }}>
                    Akses instan dengan kombinasi NISN & PIN rahasia. Tanpa kewajiban mengunduh aplikasi tambahan, riwayat poin langsung dari browser ponsel.
                  </Typography.Paragraph>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 7, fontSize: 12, color: '#334155' }}>
                    <span style={{ display: 'flex', gap: 7 }}><CheckCircleFilled style={{ color: '#16a34a', marginTop: 2, flexShrink: 0 }} /> Notifikasi progres real-time via web link</span>
                    <span style={{ display: 'flex', gap: 7 }}><CheckCircleFilled style={{ color: '#16a34a', marginTop: 2, flexShrink: 0 }} /> Pantauan SPP dan riwayat pelanggaran transparan</span>
                  </div>
                </Card>

                <Card className="clean-card-border" styles={{ body: { padding: isMobile ? 18 : 22 } }}>
                  <div style={{ width: 36, height: 36, borderRadius: 8, background: '#eef2ff', color: '#4f46e5', display: 'grid', placeItems: 'center', fontSize: 17, marginBottom: 12 }}>
                    <AuditOutlined />
                  </div>
                  <Typography.Title level={4} style={{ fontSize: 15.5, fontWeight: 700, margin: '0 0 6px' }}>
                    Untuk Musyrif & Asatidz
                  </Typography.Title>
                  <Typography.Paragraph style={{ fontSize: 12.5, color: '#64748b', lineHeight: 1.55, marginBottom: 14 }}>
                    Pencatatan cepat di lapangan. Cukup 3 ketukan untuk checklist absensi halaqah subuh dan input insiden pelanggaran atau apresiasi prestasi.
                  </Typography.Paragraph>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 7, fontSize: 12, color: '#334155' }}>
                    <span style={{ display: 'flex', gap: 7 }}><CheckCircleFilled style={{ color: '#16a34a', marginTop: 2, flexShrink: 0 }} /> Katalog pelanggaran terstandarisasi</span>
                    <span style={{ display: 'flex', gap: 7 }}><CheckCircleFilled style={{ color: '#16a34a', marginTop: 2, flexShrink: 0 }} /> Cepat input dari ponsel saat patroli asrama</span>
                  </div>
                </Card>

                <Card className="clean-card-border" styles={{ body: { padding: isMobile ? 18 : 22 } }}>
                  <div style={{ width: 36, height: 36, borderRadius: 8, background: '#eef2ff', color: '#4f46e5', display: 'grid', placeItems: 'center', fontSize: 17, marginBottom: 12 }}>
                    <SecurityScanOutlined />
                  </div>
                  <Typography.Title level={4} style={{ fontSize: 15.5, fontWeight: 700, margin: '0 0 6px' }}>
                    Untuk Pimpinan & Mudir
                  </Typography.Title>
                  <Typography.Paragraph style={{ fontSize: 12.5, color: '#64748b', lineHeight: 1.55, marginBottom: 14 }}>
                    Kendali menyeluruh lewat dashboard analitik. Rekap tren kedisiplinan per asrama, penerbitan SKBB resmi ber-QR, serta log audit yang akuntabel.
                  </Typography.Paragraph>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 7, fontSize: 12, color: '#334155' }}>
                    <span style={{ display: 'flex', gap: 7 }}><CheckCircleFilled style={{ color: '#16a34a', marginTop: 2, flexShrink: 0 }} /> SKBB terverifikasi digital otomatis</span>
                    <span style={{ display: 'flex', gap: 7 }}><CheckCircleFilled style={{ color: '#16a34a', marginTop: 2, flexShrink: 0 }} /> Rekapitulasi poin berkala untuk sidang evaluasi</span>
                  </div>
                </Card>
              </div>
            </div>
          </section>

          {/* Interactive Simulation Section */}
          <section id="simulasi" style={{ padding: isMobile ? '36px 16px' : '64px 20px', background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
            <div style={{ maxWidth: 960, margin: '0 auto' }}>
              <div style={{ textAlign: isMobile ? 'left' : 'center', marginBottom: isMobile ? 22 : 32 }}>
                <span style={{ fontSize: 11, fontWeight: 700, color: '#4f46e5', letterSpacing: '0.06em', textTransform: 'uppercase' }}>
                  INTERAKTIF
                </span>
                <Typography.Title level={2} className="balanced-text" style={{ fontSize: isMobile ? 21 : 28, fontWeight: 800, margin: '6px 0 8px', letterSpacing: '-0.015em', lineHeight: 1.3 }}>
                  Coba Simulasi Portal Wali Santri
                </Typography.Title>
                <Typography.Paragraph style={{ color: '#64748b', fontSize: isMobile ? 13 : 14.5, maxWidth: 600, margin: isMobile ? '0' : '0 auto', lineHeight: 1.6 }}>
                  Lihat bagaimana antarmuka ramah mobile mempermudah wali santri memonitor putra-putrinya.
                </Typography.Paragraph>
              </div>

              <Card className="clean-card-border" styles={{ body: { padding: isMobile ? 14 : 22 } }}>
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                    paddingBottom: 14,
                    borderBottom: '1px solid #f1f5f9',
                  }}
                >
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', width: isMobile ? '100%' : 'auto' }}>
                    <div style={{ flex: isMobile ? '1 1 55%' : 'none' }}>
                      <div style={{ fontSize: 10.5, fontWeight: 600, color: '#64748b', marginBottom: 3 }}>
                        Kode Akses Santri
                      </div>
                      <Input
                        readOnly
                        value="CONTOH-2026-SMP4"
                        prefix={<SearchOutlined style={{ color: '#94a3b8' }} />}
                        style={{ width: isMobile ? '100%' : 180, background: '#f8fafc', fontWeight: 600, borderRadius: 6, fontSize: 12 }}
                      />
                    </div>
                    <div style={{ flex: isMobile ? '1 1 35%' : 'none' }}>
                      <div style={{ fontSize: 10.5, fontWeight: 600, color: '#64748b', marginBottom: 3 }}>
                        PIN Rahasia
                      </div>
                      <Input
                        readOnly
                        value="••••"
                        prefix={<KeyOutlined style={{ color: '#94a3b8' }} />}
                        style={{ width: isMobile ? '100%' : 100, background: '#f8fafc', fontWeight: 600, borderRadius: 6, fontSize: 12 }}
                      />
                    </div>
                  </div>

                  <Tag color="processing" style={{ borderRadius: 20, padding: '2px 8px', fontSize: 11, margin: 0 }}>
                    ● Mode Simulasi
                  </Tag>
                </div>

                <div style={{ marginTop: 14 }}>
                  <Segmented
                    block
                    value={simActiveTab}
                    onChange={(v) => setSimActiveTab(v as SimTab)}
                    options={[
                      { label: isMobile ? 'Poin' : 'Poin & Prestasi', value: 'poin', icon: <FileProtectOutlined /> },
                      { label: isMobile ? 'Evaluasi' : 'Evaluasi Harian', value: 'eval', icon: <FileDoneOutlined /> },
                      { label: isMobile ? 'Presensi' : 'Rekap Presensi', value: 'presensi', icon: <CalendarOutlined /> },
                      { label: isMobile ? 'SPP' : 'Status SPP', value: 'spp', icon: <WalletOutlined /> },
                    ]}
                    style={{ background: '#f1f5f9', padding: 2, borderRadius: 8, marginBottom: 16, fontWeight: 600, fontSize: isMobile ? 12 : 13 }}
                  />

                  {simActiveTab === 'poin' && (
                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, flexWrap: 'wrap', gap: 6 }}>
                        <div>
                          <span style={{ fontWeight: 700, fontSize: 13, color: '#0f172a' }}>
                            Catatan Poin Semester Berjalan
                          </span>
                          <div style={{ fontSize: 11, color: '#64748b' }}>
                            Ambang batas Surat Peringatan di bawah 0 poin.
                          </div>
                        </div>
                        <Tag color="green" style={{ fontSize: 11, padding: '2px 7px', borderRadius: 4, margin: 0 }}>
                          Status: +12 Poin (Predikat A)
                        </Tag>
                      </div>

                      <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                        {[
                          { date: '14 Okt', cat: 'Tahfidz', title: 'Juara 1 Musabaqah Tahfidz Juz 30', author: 'Ust. Mansyur', pts: '+10', type: 'good' },
                          { date: '12 Okt', cat: 'Kedisiplinan', title: 'Terlambat sholat Subuh berjamaah', author: 'Musyrif Kamar 04', pts: '-3', type: 'bad' },
                          { date: '08 Okt', cat: 'Kebersihan', title: 'Piket Kebersihan Kelas Teladan', author: 'Wali Kelas 8B', pts: '+5', type: 'good' },
                        ].map((row, idx) => (
                          <div
                            key={idx}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              padding: '9px 12px',
                              borderRadius: 8,
                              background: row.type === 'good' ? '#f0fdf4' : '#fff1f0',
                              border: `1px solid ${row.type === 'good' ? '#dcfce7' : '#fee2e2'}`,
                              gap: 8,
                            }}
                          >
                            <div style={{ minWidth: 0 }}>
                              <div style={{ fontSize: 12.5, fontWeight: 600, color: '#0f172a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                {row.title}
                              </div>
                              <div style={{ fontSize: 10.5, color: '#64748b', marginTop: 1 }}>
                                {row.date} · {row.cat} · {row.author}
                              </div>
                            </div>
                            <span style={{ fontWeight: 700, fontSize: 13, color: row.type === 'good' ? '#16a34a' : '#dc2626', flexShrink: 0, whiteSpace: 'nowrap' }}>
                              {row.pts}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {simActiveTab === 'eval' && (
                    <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : 'repeat(3, 1fr)', gap: 10 }}>
                      <div style={{ padding: 12, borderRadius: 8, background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                        <div style={{ fontSize: 11, color: '#64748b', fontWeight: 600 }}>Adab & Akhlak Harian</div>
                        <div style={{ fontSize: 18, fontWeight: 800, color: '#0f172a', margin: '3px 0' }}>92 / 100</div>
                        <div style={{ fontSize: 11, color: '#16a34a', fontWeight: 600 }}>Sangat Baik (Predikat A)</div>
                      </div>
                      <div style={{ padding: 12, borderRadius: 8, background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                        <div style={{ fontSize: 11, color: '#64748b', fontWeight: 600 }}>Sholat & Ibadah</div>
                        <div style={{ fontSize: 18, fontWeight: 800, color: '#0f172a', margin: '3px 0' }}>86 / 100</div>
                        <div style={{ fontSize: 11, color: '#4f46e5', fontWeight: 600 }}>Baik (Predikat B+)</div>
                      </div>
                      <div style={{ padding: 12, borderRadius: 8, background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                        <div style={{ fontSize: 11, color: '#64748b', fontWeight: 600 }}>Hafalan Al-Qur'an</div>
                        <div style={{ fontSize: 18, fontWeight: 800, color: '#0f172a', margin: '3px 0' }}>Juz 28</div>
                        <div style={{ fontSize: 11, color: '#16a34a', fontWeight: 600 }}>Ziyadah 2 Halaman/Pekan</div>
                      </div>
                    </div>
                  )}

                  {simActiveTab === 'presensi' && (
                    <div style={{ padding: 12, borderRadius: 8, background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                      <div style={{ fontSize: 12.5, fontWeight: 700, color: '#0f172a', marginBottom: 8 }}>
                        Rekap Kehadiran Halaqah & Kelas (30 Hari Terakhir)
                      </div>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        <Tag color="green" style={{ fontSize: 11.5, padding: '3px 8px', borderRadius: 4 }}>Hadir: 86 (96.5%)</Tag>
                        <Tag color="orange" style={{ fontSize: 11.5, padding: '3px 8px', borderRadius: 4 }}>Sakit: 2</Tag>
                        <Tag color="blue" style={{ fontSize: 11.5, padding: '3px 8px', borderRadius: 4 }}>Izin: 1</Tag>
                        <Tag color="red" style={{ fontSize: 11.5, padding: '3px 8px', borderRadius: 4 }}>Alpa: 0</Tag>
                      </div>
                    </div>
                  )}

                  {simActiveTab === 'spp' && (
                    <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr', gap: 10 }}>
                      <div style={{ padding: 12, borderRadius: 8, background: '#f0fdf4', border: '1px solid #dcfce7' }}>
                        <div style={{ fontSize: 11, color: '#16a34a', fontWeight: 700 }}>Tagihan SPP Asrama</div>
                        <div style={{ fontSize: 18, fontWeight: 800, color: '#0f172a', margin: '3px 0' }}>Rp 0 (Lunas)</div>
                        <div style={{ fontSize: 11, color: '#64748b' }}>Bulan berjalan telah lunas terverifikasi.</div>
                      </div>
                      <div style={{ padding: 12, borderRadius: 8, background: '#eef2ff', border: '1px solid #e0e7ff' }}>
                        <div style={{ fontSize: 11, color: '#4f46e5', fontWeight: 700 }}>Saldo Tabungan Uang Saku</div>
                        <div style={{ fontSize: 18, fontWeight: 800, color: '#0f172a', margin: '3px 0' }}>Rp 350.000</div>
                        <div style={{ fontSize: 11, color: '#64748b' }}>Dikelola pengasuh, dapat dicairkan santri.</div>
                      </div>
                    </div>
                  )}
                </div>
              </Card>
            </div>
          </section>

          {/* Verifikasi Dokumen Rapor */}
          <section id="verifikasi" style={{ padding: isMobile ? '36px 16px' : '64px 20px', background: '#ffffff', borderBottom: '1px solid #e2e8f0' }}>
            <div
              style={{
                maxWidth: 1140,
                margin: '0 auto',
                display: 'grid',
                gridTemplateColumns: isMobile ? '1fr' : '1.1fr 0.9fr',
                gap: 28,
                alignItems: 'center',
              }}
            >
              <div>
                <span style={{ fontSize: 11, fontWeight: 700, color: '#4f46e5', letterSpacing: '0.06em', textTransform: 'uppercase' }}>
                  OTENTIKASI RESMI
                </span>
                <Typography.Title level={2} className="balanced-text" style={{ fontSize: isMobile ? 21 : 28, fontWeight: 800, margin: '6px 0 10px', letterSpacing: '-0.015em', lineHeight: 1.3 }}>
                  Keabsahan dokumen resmi bergaransi verifikasi kriptografis.
                </Typography.Title>
                <Typography.Paragraph style={{ color: '#64748b', fontSize: isMobile ? 13 : 14.5, lineHeight: 1.6, marginBottom: 16 }}>
                  Mencegah pemalsuan surat keterangan kelakuan baik untuk pendaftaran jenjang lanjutan dengan pemindaian barcode langsung.
                </Typography.Paragraph>

                <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr', gap: 10, marginBottom: 16 }}>
                  <div style={{ padding: '10px 12px', borderRadius: 8, background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                    <div style={{ fontWeight: 700, fontSize: 12.5, color: '#0f172a' }}>Verifikasi Tanpa Login</div>
                    <div style={{ fontSize: 11, color: '#64748b', marginTop: 1 }}>
                      Cukup scan QR Code atau salin ID verifikasi berkas.
                    </div>
                  </div>
                  <div style={{ padding: '10px 12px', borderRadius: 8, background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                    <div style={{ fontWeight: 700, fontSize: 12.5, color: '#0f172a' }}>Jejak Audit Penerbitan</div>
                    <div style={{ fontSize: 11, color: '#64748b', marginTop: 1 }}>
                      Mencatat rilis resmi dan penanggung jawab madrasah.
                    </div>
                  </div>
                </div>

                <Link to="/verify">
                  <Button size="large" block={isMobile} icon={<QrcodeOutlined />} style={{ borderRadius: 8, fontWeight: 600, fontSize: 13 }}>
                    Periksa Keabsahan Mandiri di Sini
                  </Button>
                </Link>
              </div>

              <div>
                <Card className="clean-card-border" styles={{ body: { padding: isMobile ? 16 : 20 } }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #f1f5f9', paddingBottom: 8, marginBottom: 10 }}>
                    <span style={{ fontSize: 11.5, fontWeight: 700, color: '#16a34a', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                      <CheckCircleFilled /> SURAT RESMI MADRASAH
                    </span>
                    <span style={{ fontSize: 10.5, color: '#64748b' }}>No: 421.3/SKBB/LP-MU/2026</span>
                  </div>

                  <div style={{ fontSize: 13.5, fontWeight: 700, color: '#0f172a', marginBottom: 10 }}>
                    Surat Keterangan Berkelakuan Baik
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '100px 1fr', gap: '5px 10px', fontSize: 12, background: '#f8fafc', padding: 10, borderRadius: 8, marginBottom: 12 }}>
                    <span style={{ color: '#64748b' }}>Nama Santri:</span>
                    <span style={{ fontWeight: 700 }}>Ahmad Zaki Fauzan</span>
                    <span style={{ color: '#64748b' }}>NISN / ID:</span>
                    <span>3108920199</span>
                    <span style={{ color: '#64748b' }}>Status Poin:</span>
                    <span style={{ color: '#16a34a', fontWeight: 600 }}>+12 (Predikat A)</span>
                    <span style={{ color: '#64748b' }}>Verifikasi:</span>
                    <span style={{ color: '#4f46e5', fontWeight: 600 }}>Sah & Aktif</span>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 10px', borderRadius: 8, background: '#f1f5f9' }}>
                    <div>
                      <div style={{ fontSize: 10, color: '#64748b' }}>Kode Dokumen:</div>
                      <div style={{ fontSize: 11.5, fontWeight: 700, color: '#0f172a' }}>SKBB-2026-SMP4-098</div>
                    </div>
                    <Link to="/verify">
                      <Button size="small" type="primary" style={{ background: '#4f46e5', borderRadius: 6, fontWeight: 600, fontSize: 11 }}>
                        Periksa
                      </Button>
                    </Link>
                  </div>
                </Card>
              </div>
            </div>
          </section>

          {/* FAQ Section */}
          <section id="faq" style={{ padding: isMobile ? '36px 16px' : '64px 20px', background: '#fafbfc' }}>
            <div style={{ maxWidth: 760, margin: '0 auto' }}>
              <div style={{ textAlign: isMobile ? 'left' : 'center', marginBottom: isMobile ? 20 : 32 }}>
                <span style={{ fontSize: 11, fontWeight: 700, color: '#4f46e5', letterSpacing: '0.06em', textTransform: 'uppercase' }}>
                  TANYA JAWAB
                </span>
                <Typography.Title level={2} className="balanced-text" style={{ fontSize: isMobile ? 21 : 28, fontWeight: 800, margin: '6px 0 6px', letterSpacing: '-0.015em', lineHeight: 1.3 }}>
                  Pertanyaan Umum Seputar Laporanmu
                </Typography.Title>
                <Typography.Paragraph style={{ color: '#64748b', fontSize: isMobile ? 12.5 : 14, margin: 0 }}>
                  Informasi teknis dan praktis seputar penggunaan portal.
                </Typography.Paragraph>
              </div>

              <Collapse
                items={FAQ_ITEMS}
                ghost
                expandIconPlacement="end"
                defaultActiveKey={['1']}
                style={{
                  background: '#ffffff',
                  borderRadius: 12,
                  border: '1px solid #e2e8f0',
                  padding: isMobile ? '4px 8px' : '6px 14px',
                }}
              />
            </div>
          </section>

          {/* Call to Action Band */}
          <section style={{ padding: isMobile ? '28px 16px' : '48px 20px', background: '#ffffff', borderTop: '1px solid #e2e8f0' }}>
            <div
              style={{
                maxWidth: 1140,
                margin: '0 auto',
                background: '#4f46e5',
                borderRadius: 14,
                padding: isMobile ? '24px 18px' : '36px 40px',
                color: '#ffffff',
                display: 'flex',
                flexDirection: isMobile ? 'column' : 'row',
                alignItems: isMobile ? 'flex-start' : 'center',
                justifyContent: 'space-between',
                gap: 18,
              }}
            >
              <div>
                <Typography.Title level={3} className="balanced-text" style={{ color: '#ffffff', margin: '0 0 6px', fontSize: isMobile ? 19 : 24, fontWeight: 800, lineHeight: 1.3 }}>
                  Tingkatkan disiplin dan kepercayaan wali santri hari ini.
                </Typography.Title>
                <div style={{ color: '#e0e7ff', fontSize: isMobile ? 12.5 : 13.5, maxWidth: 520, lineHeight: 1.55 }}>
                  Mulai digitalisasi sistem pelaporan asrama dan madrasah Anda dengan solusi terpadu dan tanpa friksi.
                </div>
              </div>

              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', width: isMobile ? '100%' : 'auto' }}>
                <Link to="/check" style={{ flex: isMobile ? '1 1 100%' : 'none' }}>
                  <Button
                    size="large"
                    block={isMobile}
                    style={{
                      height: 42,
                      borderRadius: 8,
                      fontWeight: 700,
                      fontSize: 13,
                      color: '#4f46e5',
                      background: '#ffffff',
                      border: 'none',
                    }}
                  >
                    Cek Poin Anak Sekarang →
                  </Button>
                </Link>
                <Link to="/login" style={{ flex: isMobile ? '1 1 100%' : 'none' }}>
                  <Button
                    size="large"
                    ghost
                    block={isMobile}
                    style={{
                      height: 42,
                      borderRadius: 8,
                      fontWeight: 600,
                      fontSize: 13,
                      borderColor: 'rgba(255, 255, 255, 0.6)',
                      color: '#ffffff',
                    }}
                  >
                    Hubungi Tim Konsultan
                  </Button>
                </Link>
              </div>
            </div>
          </section>
        </main>

        {/* Footer */}
        <footer style={{ background: '#f8fafc', borderTop: '1px solid #e2e8f0', padding: isMobile ? '28px 16px 20px' : '36px 20px 24px' }}>
          <div
            style={{
              maxWidth: 1140,
              margin: '0 auto',
              display: 'grid',
              gridTemplateColumns: isMobile ? '1fr' : '1.4fr 1fr 1fr',
              gap: isMobile ? 24 : 32,
              marginBottom: 24,
            }}
          >
            <div>
              <BrandLogo size={24} />
              <Typography.Paragraph style={{ fontSize: 12.5, color: '#64748b', marginTop: 10, maxWidth: 320, lineHeight: 1.55 }}>
                Platform resmi tata kelola administrasi kesantrian, evaluasi poin kedisiplinan, dan transparansi wali murid madrasah.
              </Typography.Paragraph>
            </div>

            <div>
              <div style={{ fontSize: 11.5, fontWeight: 700, color: '#0f172a', letterSpacing: '0.04em', textTransform: 'uppercase', marginBottom: 10 }}>
                Layanan Publik
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 7, fontSize: 12.5 }}>
                <Link to="/check" style={{ color: '#64748b', textDecoration: 'none' }}>
                  Portal Wali Santri (Cek Poin)
                </Link>
                <Link to="/verify" style={{ color: '#64748b', textDecoration: 'none' }}>
                  Verifikasi Dokumen Rapor
                </Link>
                <a href="#simulasi" style={{ color: '#64748b', textDecoration: 'none' }}>
                  Panduan Sistem
                </a>
              </div>
            </div>

            <div>
              <div style={{ fontSize: 11.5, fontWeight: 700, color: '#0f172a', letterSpacing: '0.04em', textTransform: 'uppercase', marginBottom: 10 }}>
                Akses Internal
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 7, fontSize: 12.5 }}>
                <Link to="/login" style={{ color: '#64748b', textDecoration: 'none' }}>
                  Masuk Staf Lembaga
                </Link>
                <a href="#faq" style={{ color: '#64748b', textDecoration: 'none' }}>
                  Pusat Bantuan & SOP
                </a>
              </div>
            </div>
          </div>

          <div
            style={{
              maxWidth: 1140,
              margin: '0 auto',
              borderTop: '1px solid #e2e8f0',
              paddingTop: 16,
              display: 'flex',
              flexDirection: isMobile ? 'column' : 'row',
              alignItems: isMobile ? 'flex-start' : 'center',
              justifyContent: 'space-between',
              gap: 8,
              fontSize: 11.5,
              color: '#94a3b8',
            }}
          >
            <span>© {new Date().getFullYear()} Laporanmu. Sistem Pelaporan & Perilaku Santri Terpadu.</span>
            <span>Standar Kemenag & EMIS Ready</span>
          </div>
        </footer>
      </div>
    </ConfigProvider>
  )
}

export default LandingPage
