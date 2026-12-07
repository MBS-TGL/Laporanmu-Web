import { useMemo, useState } from 'react'
import { Alert, Button, Empty, Input, Skeleton, Tooltip, theme } from 'antd'
import {
  ArrowLeftOutlined,
  ArrowRightOutlined,
  CopyOutlined,
  MinusOutlined,
  PlusOutlined,
  ReloadOutlined,
  SearchOutlined,
  SoundOutlined,
  TranslationOutlined,
} from '@ant-design/icons'
import { useSearchParams } from 'react-router-dom'
import { REVELATION_LABEL, surahByNumber, type Surah } from '../../shared/constants/quran'
import { PublicShell } from '../public/PublicShell'
import { useChapters, useSurah } from './hooks'
import { audioUrl, expectedAyatCount, surahList } from './api'
import { QURAN_AR_STYLE } from './arabicFont'

/**
 * Halaman baca Al-Qur'an (publik, tanpa login).
 *
 * Yang SENGAJA tidak ada, karena akan jadi kontrol palsu atau klaim salah:
 * - Tafsir: quran.com tidak menyediakan tafsir Indonesia. Menampilkan tafsir
 *   Inggris berlabel Indonesia menyesatkan; menulis tafsir dari ingatan model
 *   bukan pilihan.
 * - Penanda/bookmark: belum ada penyimpanan.
 *
 * Yang ada semuanya berfungsi: filter, pencarian, tampilan grid/list, arti
 * nama & juz resmi, mode Terjemahan/Mushaf, transliterasi Latin, ukuran huruf,
 * pemutar murottal, salin ayat, dan navigasi antar surah.
 */
export function QuranPage() {
  return (
    <PublicShell footerLabel="Al-Qur'an" width="wide">
      <QuranContent />
    </PublicShell>
  )
}

/** Surah yang paling sering dibuka — pintasan nyata, bukan dekorasi. */
const QUICK_SURAHS = [1, 18, 36, 55, 67]
const FONT_MIN = 20
const FONT_MAX = 38

function QuranContent() {
  const [params] = useSearchParams()
  const surahParam = Number(params.get('surah'))
  const activeSurah =
    Number.isInteger(surahParam) && surahParam >= 1 && surahParam <= 114 ? surahParam : null

  if (activeSurah) return <SurahView number={activeSurah} />

  return <SurahIndex />
}

// ─── Daftar surah ──────────────────────────────────────────────────────────

function SurahIndex() {
  const { token } = theme.useToken()
  const [, setParams] = useSearchParams()
  const chapters = useChapters()

  const [query, setQuery] = useState('')
  const [revelation, setRevelation] = useState<'all' | 'makkiyah' | 'madaniyah'>('all')
  const [layout, setLayout] = useState<'grid' | 'list'>('grid')

  const metas = chapters.data

  const list = useMemo(() => {
    const q = query.trim().toLowerCase()
    return surahList().filter((s) => {
      if (revelation !== 'all' && s.revelation !== revelation) return false
      if (!q) return true
      const meaning = metas?.[s.number]?.meaning.toLowerCase() ?? ''
      return (
        s.nameLatin.toLowerCase().includes(q) ||
        meaning.includes(q) ||
        String(s.number) === q
      )
    })
  }, [query, revelation, metas])

  const go = (number: number) => {
    const next = new URLSearchParams()
    next.set('surah', String(number))
    setParams(next)
    window.scrollTo({ top: 0 })
  }

  const quick = QUICK_SURAHS.map((n) => surahByNumber(n)).filter((s): s is Surah => Boolean(s))
  const filtered = revelation !== 'all' || query.trim().length > 0

  return (
    <div style={{ padding: '4px 0 40px' }}>
      {/* ── Hero ── */}
      <div
        style={{
          padding: '20px 22px',
          border: `1px solid ${token.colorBorderSecondary}`,
          borderRadius: 14,
          background: token.colorBgContainer,
          marginBottom: 16,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 16 }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 600,
                  letterSpacing: '0.02em',
                  padding: '2px 9px',
                  borderRadius: 999,
                  background: token.colorPrimaryBg,
                  color: token.colorPrimary,
                }}
              >
                Mushaf Digital
              </span>
              <span style={{ fontSize: 11.5, color: token.colorTextTertiary }}>
                114 Surah · 30 Juz
              </span>
            </div>
            <h1 style={{ margin: '0 0 4px', fontSize: 26, fontWeight: 700, letterSpacing: '-0.03em' }}>
              Al-Qur'an Al-Karim
            </h1>
            <p style={{ margin: 0, fontSize: 13.5, color: token.colorTextSecondary, maxWidth: 560 }}>
              Teks Arab Utsmani, terjemahan resmi Kemenag RI, dan transliterasi Latin.
            </p>
          </div>
          <div
            dir="rtl"
            lang="ar"
            style={{
              ...QURAN_AR_STYLE,
              fontSize: 28,
              lineHeight: 1.3,
              color: token.colorPrimary,
              flexShrink: 0,
            }}
          >
            القرآن الكريم
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: 8,
            marginTop: 16,
            paddingTop: 14,
            borderTop: `1px solid ${token.colorBorderSecondary}`,
          }}
        >
          <span style={{ fontSize: 11.5, fontWeight: 600, color: token.colorTextTertiary }}>
            Surah pilihan:
          </span>
          {quick.map((s) => (
            <Button key={s.number} size="small" onClick={() => go(s.number)} style={{ borderRadius: 999 }}>
              {s.nameLatin}
            </Button>
          ))}
        </div>
      </div>

      {/* ── Filter + pencarian + tata letak ── */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: 10,
          padding: '10px 12px',
          border: `1px solid ${token.colorBorderSecondary}`,
          borderRadius: 12,
          background: token.colorBgContainer,
          marginBottom: 16,
        }}
      >
        <div style={{ display: 'flex', gap: 2, padding: 2, background: token.colorFillQuaternary, borderRadius: 9 }}>
          {(
            [
              ['all', 'Semua (114)'],
              ['makkiyah', 'Makkiyah'],
              ['madaniyah', 'Madaniyah'],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={() => setRevelation(value)}
              aria-pressed={revelation === value}
              style={{
                height: 30,
                padding: '0 11px',
                border: 'none',
                borderRadius: 7,
                cursor: 'pointer',
                fontSize: 11.5,
                fontWeight: 600,
                fontFamily: 'inherit',
                background: revelation === value ? token.colorBgContainer : 'transparent',
                color: revelation === value ? token.colorText : token.colorTextSecondary,
                boxShadow: revelation === value ? '0 1px 2px rgba(15,23,42,.08)' : 'none',
              }}
            >
              {label}
            </button>
          ))}
        </div>

        <div style={{ flex: 1 }} />

        <Input
          allowClear
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          prefix={<SearchOutlined style={{ color: token.colorTextTertiary }} />}
          placeholder="Cari surah, arti, atau nomor"
          aria-label="Cari surah"
          style={{ flex: '1 1 220px', maxWidth: 300, minWidth: 180 }}
        />

        <div style={{ display: 'flex', gap: 2, padding: 2, background: token.colorFillQuaternary, borderRadius: 9 }}>
          {(
            [
              ['grid', 'Tampilan grid'],
              ['list', 'Tampilan daftar'],
            ] as const
          ).map(([value, label]) => (
            <Tooltip key={value} title={label}>
              <button
                type="button"
                onClick={() => setLayout(value)}
                aria-label={label}
                aria-pressed={layout === value}
                style={{
                  width: 30,
                  height: 30,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  border: 'none',
                  borderRadius: 7,
                  cursor: 'pointer',
                  background: layout === value ? token.colorBgContainer : 'transparent',
                  color: layout === value ? token.colorPrimary : token.colorTextSecondary,
                  boxShadow: layout === value ? '0 1px 2px rgba(15,23,42,.08)' : 'none',
                }}
              >
                {value === 'grid' ? <GridGlyph /> : <ListGlyph />}
              </button>
            </Tooltip>
          ))}
        </div>
      </div>

      {chapters.isError && (
        <Alert
          type="warning"
          showIcon
          style={{ marginBottom: 14 }}
          message="Arti nama surah gagal dimuat"
          description="Daftar surah tetap bisa dibuka. Arti nama dan rentang juz akan muncul setelah koneksi pulih."
        />
      )}

      {list.length === 0 ? (
        <Empty description={`Tidak ada surah yang cocok dengan "${query}"`} />
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns:
              layout === 'grid' ? 'repeat(auto-fill, minmax(280px, 1fr))' : '1fr',
            gap: layout === 'grid' ? 14 : 10,
          }}
        >
          {list.map((s) => {
            const meta = metas?.[s.number]
            return (
              <button
                key={s.number}
                type="button"
                onClick={() => go(s.number)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 14,
                  padding: layout === 'grid' ? '14px 16px' : '11px 14px',
                  border: `1px solid ${token.colorBorderSecondary}`,
                  borderRadius: 12,
                  background: token.colorBgContainer,
                  cursor: 'pointer',
                  textAlign: 'left',
                  fontFamily: 'inherit',
                  transition: 'border-color 0.14s ease, background 0.14s ease',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.borderColor = token.colorPrimaryBorder
                  e.currentTarget.style.background = token.colorFillQuaternary
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.borderColor = token.colorBorderSecondary
                  e.currentTarget.style.background = token.colorBgContainer
                }}
              >
                <span
                  style={{
                    width: 38,
                    height: 38,
                    borderRadius: 10,
                    background: token.colorFillSecondary,
                    color: token.colorTextSecondary,
                    fontSize: 12.5,
                    fontWeight: 700,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  {s.number}
                </span>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ display: 'block', fontSize: 14, fontWeight: 600, color: token.colorText }}>
                    {s.nameLatin}
                  </span>
                  <span
                    style={{
                      display: 'block',
                      fontSize: 11.5,
                      color: token.colorTextSecondary,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {meta?.meaning ? `${meta.meaning} · ` : ''}
                    {s.ayatCount} ayat
                  </span>
                  <span style={{ display: 'block', fontSize: 10.5, color: token.colorTextTertiary, marginTop: 1 }}>
                    {REVELATION_LABEL[s.revelation]}
                    {meta?.juz ? ` · Juz ${meta.juz}` : ''}
                  </span>
                </span>
                <span
                  dir="rtl"
                  lang="ar"
                  style={{ ...QURAN_AR_STYLE, fontSize: 20, color: token.colorText, flexShrink: 0 }}
                >
                  {s.nameArabic}
                </span>
              </button>
            )
          })}
        </div>
      )}

      {filtered && (
        <p style={{ marginTop: 14, fontSize: 11.5, color: token.colorTextTertiary }}>
          Menampilkan {list.length} dari 114 surah.
        </p>
      )}
    </div>
  )
}

// ─── Pembaca surah ─────────────────────────────────────────────────────────

function SurahView({ number }: { number: number }) {
  const { token } = theme.useToken()
  const [, setParams] = useSearchParams()
  const surah = surahByNumber(number)
  const chapters = useChapters()
  const query = useSurah(number)
  const ayat = query.data?.ayat ?? []
  const meta = chapters.data?.[number]

  const expected = expectedAyatCount(number)
  const incomplete = !query.isPending && expected != null && ayat.length !== expected

  const [mode, setMode] = useState<'translation' | 'mushaf'>('translation')
  const [showLatin, setShowLatin] = useState(false)
  const [fontSize, setFontSize] = useState(26)
  const [activeAyah, setActiveAyah] = useState<number | null>(null)
  const [copiedAyah, setCopiedAyah] = useState<number | null>(null)

  const prev = surahByNumber(number - 1)
  const next = surahByNumber(number + 1)

  const go = (n: number) => {
    const nextParams = new URLSearchParams()
    nextParams.set('surah', String(n))
    setParams(nextParams)
    window.scrollTo({ top: 0 })
  }

  const back = () => setParams(new URLSearchParams())

  const copyAyah = async (n: number, arabic: string, translation: string) => {
    try {
      await navigator.clipboard.writeText(`${arabic}\n\n${translation}\n(QS. ${surah?.nameLatin}: ${n})`)
      setCopiedAyah(n)
      setTimeout(() => setCopiedAyah(null), 1800)
    } catch {
      /* clipboard diblokir browser — tidak perlu mengganggu pembaca */
    }
  }

  return (
    <div style={{ padding: '4px 0 40px' }}>
      {/* ── Toolbar ── */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: 8,
          marginBottom: 14,
        }}
      >
        <Button type="text" icon={<ArrowLeftOutlined />} onClick={back}>
          Semua surah
        </Button>
        <div style={{ flex: 1 }} />

        <div style={{ display: 'flex', gap: 2, padding: 2, background: token.colorFillQuaternary, borderRadius: 9 }}>
          {(
            [
              ['translation', 'Terjemahan'],
              ['mushaf', 'Mushaf'],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={() => setMode(value)}
              aria-pressed={mode === value}
              style={{
                height: 30,
                padding: '0 11px',
                border: 'none',
                borderRadius: 7,
                cursor: 'pointer',
                fontSize: 11.5,
                fontWeight: 600,
                fontFamily: 'inherit',
                background: mode === value ? token.colorBgContainer : 'transparent',
                color: mode === value ? token.colorPrimary : token.colorTextSecondary,
                boxShadow: mode === value ? '0 1px 2px rgba(15,23,42,.08)' : 'none',
              }}
            >
              {label}
            </button>
          ))}
        </div>

        <Tooltip title="Tampilkan transliterasi Latin">
          <Button
            size="small"
            icon={<TranslationOutlined />}
            onClick={() => setShowLatin((v) => !v)}
            type={showLatin ? 'primary' : 'default'}
            aria-pressed={showLatin}
          >
            Latin
          </Button>
        </Tooltip>

        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 2,
            border: `1px solid ${token.colorBorder}`,
            borderRadius: 8,
            padding: 2,
          }}
        >
          <Button
            type="text"
            size="small"
            icon={<MinusOutlined />}
            aria-label="Perkecil huruf Arab"
            disabled={fontSize <= FONT_MIN}
            onClick={() => setFontSize((s) => Math.max(FONT_MIN, s - 2))}
          />
          <span
            style={{
              minWidth: 24,
              textAlign: 'center',
              fontSize: 11.5,
              color: token.colorTextSecondary,
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {fontSize}
          </span>
          <Button
            type="text"
            size="small"
            icon={<PlusOutlined />}
            aria-label="Perbesar huruf Arab"
            disabled={fontSize >= FONT_MAX}
            onClick={() => setFontSize((s) => Math.min(FONT_MAX, s + 2))}
          />
        </div>
      </div>

      {/* ── Banner surah ── */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 16,
          padding: '18px 20px',
          border: `1px solid ${token.colorBorderSecondary}`,
          borderRadius: 14,
          background: token.colorBgContainer,
          marginBottom: 14,
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, minWidth: 0 }}>
          <span
            style={{
              width: 44,
              height: 44,
              borderRadius: 11,
              background: token.colorPrimaryBg,
              color: token.colorPrimary,
              fontSize: 14,
              fontWeight: 700,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {number}
          </span>
          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700, letterSpacing: '-0.02em' }}>
                {surah?.nameLatin ?? `Surah ${number}`}
              </h2>
              {meta?.meaning && (
                <span
                  style={{
                    fontSize: 11,
                    fontWeight: 600,
                    padding: '2px 8px',
                    borderRadius: 6,
                    background: token.colorFillSecondary,
                    color: token.colorTextSecondary,
                  }}
                >
                  {meta.meaning}
                </span>
              )}
            </div>
            <p style={{ margin: '2px 0 0', fontSize: 12, color: token.colorTextSecondary }}>
              {surah ? `${surah.ayatCount} ayat · ${REVELATION_LABEL[surah.revelation]}` : null}
              {meta?.juz ? ` · Juz ${meta.juz}` : ''}
            </p>
          </div>
        </div>
        <div
          dir="rtl"
          lang="ar"
          style={{ ...QURAN_AR_STYLE, fontSize: 26, lineHeight: 1.3, color: token.colorText, flexShrink: 0 }}
        >
          {surah?.nameArabic}
        </div>
      </div>

      {/* ── Pemutar murottal ── */}
      {ayat.length > 0 && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            padding: '10px 14px',
            border: `1px solid ${token.colorBorderSecondary}`,
            borderRadius: 12,
            background: token.colorBgContainer,
            marginBottom: 14,
            flexWrap: 'wrap',
          }}
        >
          <SoundOutlined style={{ color: token.colorTextSecondary }} />
          <span style={{ fontSize: 12, color: token.colorTextSecondary }}>
            Murottal Syaikh Mishary Alafasy
          </span>
          <audio
            controls
            preload="none"
            style={{ flex: '1 1 260px', minWidth: 220, height: 34 }}
            src={audioUrl(number, activeAyah ?? 1)}
            aria-label={`Murottal ${surah?.nameLatin ?? ''} ayat ${activeAyah ?? 1}`}
          />
          <span style={{ fontSize: 11.5, color: token.colorTextTertiary }}>
            Ayat {activeAyah ?? 1}
          </span>
        </div>
      )}

      {/* Basmalah bukan ayat pertama kecuali Al-Fatihah: ditampilkan sebagai
          pembuka terpisah agar penomoran ayat tidak bergeser. */}
      {surah && !surah.bismillahIsAyat && (
        <div
          dir="rtl"
          lang="ar"
          style={{
            ...QURAN_AR_STYLE,
            textAlign: 'center',
            fontSize: Math.max(18, fontSize - 4),
            lineHeight: 2.1,
            margin: '0 0 20px',
            color: token.colorText,
          }}
        >
          بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
        </div>
      )}

      {query.isPending && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} active paragraph={{ rows: 2 }} title={false} />
          ))}
        </div>
      )}

      {query.isError && (
        <Alert
          type="error"
          showIcon
          message="Teks surah gagal dimuat"
          description={
            query.error instanceof Error
              ? query.error.message
              : 'Periksa koneksi internet lalu coba lagi.'
          }
          action={
            <Button size="small" icon={<ReloadOutlined />} onClick={() => void query.refetch()}>
              Coba lagi
            </Button>
          }
        />
      )}

      {!query.isPending && !query.isError && ayat.length === 0 && (
        <Empty description="Teks surah tidak tersedia saat ini" />
      )}

      {incomplete && (
        <Alert
          type="warning"
          showIcon
          style={{ marginBottom: 14 }}
          message={`Sumber hanya mengembalikan ${ayat.length} dari ${expected} ayat`}
          description="Sebagian ayat tidak termuat. Jangan jadikan halaman ini rujukan sampai lengkap."
        />
      )}

      {mode === 'mushaf' && ayat.length > 0 ? (
        <div
          style={{
            padding: '22px 20px',
            border: `1px solid ${token.colorBorderSecondary}`,
            borderRadius: 14,
            background: token.colorBgContainer,
          }}
        >
          <div
            dir="rtl"
            lang="ar"
            style={{
              ...QURAN_AR_STYLE,
              fontSize,
              lineHeight: 2.5,
              textAlign: 'right',
              color: token.colorText,
            }}
          >
            {ayat.map((a) => (
              // Nomor dibungkus bersama teks dalam satu inline-block: kalau
              // dipisah, nomor bisa jatuh ke baris sendiri (yatim) saat teks
              // hampir penuh — terlihat jelas di layar 390px.
              <span key={a.number} style={{ display: 'inline-block' }}>
                <span>{a.arabic}</span>{' '}
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    width: 26,
                    height: 26,
                    borderRadius: 999,
                    border: `1px solid ${token.colorPrimaryBorder}`,
                    color: token.colorPrimary,
                    fontSize: 12,
                    fontWeight: 700,
                    verticalAlign: 'middle',
                    margin: '0 4px',
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  {a.number}
                </span>{' '}
              </span>
            ))}
          </div>
        </div>
      ) : (
        ayat.map((a) => (
          <article
            key={a.number}
            style={{
              padding: '16px 18px',
              marginBottom: 10,
              border: `1px solid ${activeAyah === a.number ? token.colorPrimaryBorder : token.colorBorderSecondary}`,
              borderRadius: 12,
              background: token.colorBgContainer,
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                paddingBottom: 8,
                marginBottom: 10,
                borderBottom: `1px solid ${token.colorBorderSecondary}`,
              }}
            >
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  padding: '2px 8px',
                  borderRadius: 6,
                  background: token.colorPrimaryBg,
                  color: token.colorPrimary,
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                {number}:{a.number}
              </span>
              <div style={{ flex: 1 }} />
              <Tooltip title="Putar ayat ini">
                <Button
                  type="text"
                  size="small"
                  icon={<SoundOutlined />}
                  aria-label={`Putar ayat ${a.number}`}
                  onClick={() => setActiveAyah(a.number)}
                />
              </Tooltip>
              <Tooltip title={copiedAyah === a.number ? 'Tersalin' : 'Salin ayat'}>
                <Button
                  type="text"
                  size="small"
                  icon={<CopyOutlined />}
                  aria-label={`Salin ayat ${a.number}`}
                  onClick={() => void copyAyah(a.number, a.arabic, a.translation)}
                />
              </Tooltip>
            </div>

            <div
              dir="rtl"
              lang="ar"
              style={{
                ...QURAN_AR_STYLE,
                fontSize,
                lineHeight: 2.4,
                textAlign: 'right',
                color: token.colorText,
                marginBottom: a.translation ? 10 : 0,
              }}
            >
              {a.arabic || '—'}
              <span
                style={{
                  fontSize: 13,
                  fontWeight: 700,
                  color: token.colorPrimary,
                  marginInlineStart: 8,
                  verticalAlign: 'middle',
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                {a.number}
              </span>
            </div>

            {showLatin && a.transliteration && (
              <p style={{ margin: '0 0 8px', fontSize: 12.5, fontStyle: 'italic', color: token.colorPrimary }}>
                {a.transliteration}
              </p>
            )}

            {a.translation && (
              <p style={{ margin: 0, fontSize: 14, lineHeight: 1.7, color: token.colorTextSecondary }}>
                {a.translation}
              </p>
            )}
          </article>
        ))
      )}

      {!query.isPending && !query.isError && ayat.length > 0 && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 18, flexWrap: 'wrap' }}>
          <Button disabled={!prev} onClick={() => prev && go(prev.number)}>
            <ArrowLeftOutlined /> {prev ? prev.nameLatin : 'Awal mushaf'}
          </Button>
          <div style={{ flex: 1 }} />
          <Button type="primary" disabled={!next} onClick={() => next && go(next.number)}>
            {next ? next.nameLatin : 'Akhir mushaf'} <ArrowRightOutlined />
          </Button>
        </div>
      )}

      <p style={{ marginTop: 14, fontSize: 11.5, color: token.colorTextTertiary }}>
        Teks Arab dan terjemahan dari quran-api (jsDelivr); arti nama surah dari quran.com; murottal
        dari everyayah.com. Bila ada perbedaan, rujuk mushaf cetak.
      </p>
    </div>
  )
}

// Glif grid/list digambar manual: hanya butuh dua tombol, tidak sepadan
// memasang ikon library tambahan.
function GridGlyph() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" fill="currentColor">
      <rect x="0" y="0" width="6" height="6" rx="1" />
      <rect x="8" y="0" width="6" height="6" rx="1" />
      <rect x="0" y="8" width="6" height="6" rx="1" />
      <rect x="8" y="8" width="6" height="6" rx="1" />
    </svg>
  )
}

function ListGlyph() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" fill="currentColor">
      <rect x="0" y="1" width="14" height="2" rx="1" />
      <rect x="0" y="6" width="14" height="2" rx="1" />
      <rect x="0" y="11" width="14" height="2" rx="1" />
    </svg>
  )
}

export type { Surah }
