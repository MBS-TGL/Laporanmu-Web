import { useCallback, useEffect, useMemo, useState } from 'react'
import { Alert, Button, Card, Form, Grid, Input, Skeleton, Tag, Typography } from 'antd'
import {
  PrinterOutlined,
  QrcodeOutlined,
  SearchOutlined,
} from '@ant-design/icons'
import { useSearchParams } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { getGradePredicateMonthly } from '../report-cards/constants'
import { AuthLayout, FONT_FAMILY } from '../../shared/components/AuthLayout'

interface LetterVerifyResult {
  valid: boolean
  letter_no: string
  type: string
  /** Kelompok surat; menentukan apakah kartu ini menampilkan santri. */
  group_key?: string
  direction?: 'outgoing' | 'incoming'
  subject: string
  body_text: string
  issued_date: string
  recipient?: string | null
  /** Null untuk surat yang tidak terikat santri (tugas, undangan, sertifikat). */
  student_name: string | null
  class_name: string | null
  error?: string
}

interface VerifySemesterResult {
  student: {
    name: string
    nisn: string | null
    gender: 'L' | 'P' | null
    class_name: string | null
  }
  report: {
    semester: 1 | 2
    report_type: string
    academic_year_id: string
    scores: Record<string, number | null>
    extras: Record<string, unknown> | null
    musyrif_name: string | null
  }
  academic_year: string | null
  error?: string
}

interface VerifyResult {
  student: {
    name: string
    nisn: string | null
    gender: 'L' | 'P' | null
    class_name: string | null
  }
  report: {
    month: number
    year: number
    character_score: number | null
    worship_score: number | null
    cleanliness_score: number | null
    quran_score: number | null
    language_score: number | null
    ziyadah: string | null
    murojaah: string | null
    total_hafalan: string | null
    sick_days: number
    excused_days: number
    absent_days: number
    early_leave_days: number
    musyrif_name: string | null
  }
}

const MONTH_NAMES = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
]

function parseReportNo(no: string): { month: number; year: number } | null {
  const parts = no.split('/').map((p) => p.trim().toUpperCase())
  const token = parts.find((p) => /^[A-Z]{3,4}\d{4}$/.test(p))
  if (!token) return null
  const letters = token.replace(/\d/g, '')
  const year = Number(token.replace(/\D/g, ''))
  const monthMap: Record<string, number> = {
    JAN: 1, FEB: 2, PEB: 2, MAR: 3, APR: 4, MEI: 5, JUN: 6,
    JUL: 7, AGU: 8, AGS: 8, SEP: 9, OKT: 10, NOV: 11, DES: 12, DEC: 12,
  }
  const month = monthMap[letters.slice(0, 3)]
  if (!month || !year) return null
  return { month, year }
}

export function VerifyPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [form] = Form.useForm<{ studentId: string }>()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<VerifyResult | null>(null)
  const [semesterResult, setSemesterResult] = useState<VerifySemesterResult | null>(null)
  const [letterResult, setLetterResult] = useState<LetterVerifyResult | null>(null)
  const screens = Grid.useBreakpoint()
  const isMobile = screens.md === false

  const paramStudent = searchParams.get('s') ?? searchParams.get('id') ?? ''
  const paramNo = searchParams.get('no') ?? ''
  const paramToken = searchParams.get('token') ?? ''
  const paramType = searchParams.get('type') ?? ''
  const paramSemester = searchParams.get('semester') ?? ''
  const paramAy = searchParams.get('ay') ?? ''
  const isSemesterLink = Boolean(paramType && paramType !== 'monthly')

  useEffect(() => {
    document.title = 'Verifikasi Dokumen · Laporanmu'
  }, [])

  useEffect(() => {
    if (!paramToken) return
    let cancelled = false
    const verifyLetter = async () => {
      setLoading(true)
      setError(null)
      const { data, error: rpcError } = await supabase.rpc('verify_official_letter', {
        p_token: paramToken.trim(),
      })
      if (cancelled) return
      setLoading(false)
      const res = data as unknown as LetterVerifyResult
      if (rpcError || !res || !res.valid) {
        setError(res?.error || rpcError?.message || 'Surat resmi tidak ditemukan atau token tidak valid.')
        setLetterResult(null)
        return
      }
      setLetterResult(res)
    }
    void verifyLetter()
    return () => {
      cancelled = true
    }
  }, [paramToken])

  const deepPeriod = useMemo(() => parseReportNo(paramNo), [paramNo])
  const periodUnreadable = Boolean(paramNo) && !deepPeriod && !isSemesterLink

  const verify = useCallback(async (studentId: string, month: number | null, year: number | null) => {
    if (!studentId) return
    setLoading(true)
    setError(null)
    const { data, error: rpcError } = await supabase.rpc('verify_report', {
      p_student_id: studentId,
      p_month: month,
      p_year: year,
    })
    setLoading(false)
    const res = data as unknown as VerifyResult | { error: string } | null
    if (rpcError || !res || 'error' in res) {
      setError(
        res && 'error' in res ? res.error : rpcError?.message || 'Gagal memverifikasi dokumen. Periksa ID santri kembali.',
      )
      setResult(null)
      return
    }
    setResult(res)
  }, [])

  const verifySemester = useCallback(
    async (studentId: string) => {
      if (!studentId) return
      setLoading(true)
      setError(null)
      const { data, error: rpcError } = await supabase.rpc('verify_semester_report', {
        p_student_id: studentId,
        p_report_type: paramType,
        p_semester: Number(paramSemester) === 2 ? 2 : 1,
        p_academic_year_id: paramAy || null,
      })
      setLoading(false)
      const res = data as unknown as VerifySemesterResult | null
      if (rpcError || !res || res.error) {
        setError(res?.error ?? rpcError?.message ?? 'Gagal memverifikasi dokumen rapor semester.')
        setSemesterResult(null)
        return
      }
      setSemesterResult(res)
    },
    [paramType, paramSemester, paramAy],
  )

  useEffect(() => {
    // Tautan surat resmi (?token=) punya alurnya sendiri dan tidak memakai form ini.
    if (!paramStudent || paramToken) return
    const timer = setTimeout(() => form.submit(), 300)
    return () => clearTimeout(timer)
  }, [paramStudent, paramToken, form])

  const handleSubmit = async (values: { studentId: string }) => {
    const studentId = values.studentId.trim()
    if (isSemesterLink) {
      await verifySemester(studentId)
      return
    }
    await verify(studentId, deepPeriod?.month ?? null, deepPeriod?.year ?? null)
  }

  const handleReset = () => {
    setResult(null)
    setSemesterResult(null)
    setLetterResult(null)
    setError(null)
    form.setFieldsValue({ studentId: '' })
    // Bersihkan parameter URL agar form benar-benar kosong dan tidak terisi ulang.
    setSearchParams({}, { replace: true })
  }

  const hasResult = Boolean(result || semesterResult || letterResult)

  return (
    <AuthLayout
      subtitle="Verifikasi keaslian dokumen rapor dan surat resmi santri"
      maxWidth={hasResult || loading ? 640 : 440}
      footerLinks={[
        { to: '/check', label: 'Portal Wali Santri' },
        { to: '/login', label: 'Masuk Staf' },
        { to: '/', label: 'Kembali ke Beranda' },
      ]}
    >
      {/* Loading State Skeleton saat form submit / validasi RPC berjalan */}
      {loading && !hasResult ? (
        <Card
          className="auth-card-shadow"
          style={{
            borderRadius: 12,
            border: '1px solid #e2e8f0',
            backgroundColor: '#ffffff',
          }}
          styles={{ body: { padding: isMobile ? '24px 18px' : '32px 28px' } }}
        >
          <div style={{ textAlign: 'center', marginBottom: 22 }}>
            <Skeleton.Button active shape="round" style={{ width: 190, height: 26, margin: '0 auto 12px', display: 'block' }} />
            <Skeleton.Input active size="small" style={{ width: 220, display: 'block', margin: '0 auto 8px' }} />
            <Skeleton.Input active size="small" style={{ width: 160, display: 'block', margin: '0 auto' }} />
          </div>

          {/* Skeleton Tabel Nilai / Rincian Dokumen */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, margin: '20px 0 16px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: '1px solid #f1f5f9' }}>
              <Skeleton.Input active size="small" style={{ width: 90 }} />
              <Skeleton.Input active size="small" style={{ width: 40 }} />
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: '1px solid #f1f5f9' }}>
              <Skeleton.Input active size="small" style={{ width: 110 }} />
              <Skeleton.Input active size="small" style={{ width: 40 }} />
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: '1px solid #f1f5f9' }}>
              <Skeleton.Input active size="small" style={{ width: 100 }} />
              <Skeleton.Input active size="small" style={{ width: 40 }} />
            </div>
          </div>

          <Skeleton.Button active block style={{ height: 48, borderRadius: 8, marginBottom: 14 }} />

          <div style={{ textAlign: 'center', marginTop: 8 }}>
            <Typography.Text type="secondary" style={{ fontSize: 12, color: '#94a3b8' }}>
              Mencocokkan tanda tangan digital & arsip resmi sekolah...
            </Typography.Text>
          </div>
        </Card>
      ) : !hasResult ? (
        /* Form Card (Saat belum ada hasil) */
        <Card
          className="auth-card-shadow"
          style={{
            borderRadius: 12,
            border: '1px solid #e2e8f0',
            backgroundColor: '#ffffff',
          }}
          styles={{ body: { padding: isMobile ? '20px 18px' : '26px 24px' } }}
        >
          <div style={{ marginBottom: 18 }}>
            <Typography.Title
              level={4}
              style={{
                margin: 0,
                fontSize: 17,
                fontWeight: 700,
                letterSpacing: '-0.02em',
                color: '#0f172a',
                fontFamily: FONT_FAMILY,
              }}
            >
              Periksa Keaslian Dokumen
            </Typography.Title>
            <Typography.Text
              style={{
                fontSize: 12.5,
                color: '#64748b',
                display: 'block',
                marginTop: 2,
                fontFamily: FONT_FAMILY,
              }}
            >
              Tempel ID santri yang tertera pada QR Code atau lembar rapor
            </Typography.Text>
          </div>

          {error && (
            <Alert
              role="alert"
              type="error"
              showIcon={false}
              message={error}
              style={{
                marginBottom: 16,
                borderRadius: 6,
                fontSize: 12.5,
                padding: '8px 12px',
              }}
            />
          )}

          <Form
            form={form}
            layout="vertical"
            onFinish={handleSubmit}
            requiredMark={false}
            initialValues={{ studentId: paramStudent }}
          >
            <Form.Item
              name="studentId"
              label={
                <span style={{ fontSize: 12.5, fontWeight: 600, color: '#1e293b' }}>
                  ID Santri
                </span>
              }
              rules={[{ required: true, message: 'ID santri wajib diisi' }]}
              extra={
                <span style={{ fontSize: 11.5, color: '#94a3b8' }}>
                  ID santri tertera pada QR / dokumen rapor (bukan NISN)
                </span>
              }
              style={{ marginBottom: 16 }}
            >
              <Input
                autoFocus
                className="clean-input"
                prefix={<QrcodeOutlined style={{ color: '#94a3b8', marginRight: 6, fontSize: 13 }} />}
                placeholder="Contoh: a8f9c2d1-..."
                size="large"
                disabled={loading}
                style={{
                  height: 42,
                  borderRadius: 7,
                  fontSize: 13.5,
                  fontFamily: FONT_FAMILY,
                }}
              />
            </Form.Item>

            <Form.Item style={{ marginBottom: 0 }}>
              <Button
                type="primary"
                htmlType="submit"
                block
                size="large"
                loading={loading}
                className="clean-primary-btn"
                icon={<SearchOutlined style={{ fontSize: 13 }} />}
                style={{
                  height: 42,
                  borderRadius: 7,
                  fontSize: 13.5,
                }}
              >
                Verifikasi Dokumen
              </Button>
            </Form.Item>
          </Form>

          <div
            style={{
              marginTop: 18,
              padding: '12px 14px',
              borderRadius: 8,
              backgroundColor: '#f8fafc',
              border: '1px solid #e2e8f0',
              fontSize: 12,
              color: '#64748b',
              lineHeight: 1.5,
            }}
          >
            <b>Panduan:</b> Sistem akan mencocokkan kode unik dokumen secara langsung dengan arsip resmi sekolah. Hasil verifikasi dapat dicetak sebagai bukti keabsahan.
          </div>
        </Card>
      ) : null}

      {result && !loading && periodUnreadable && (
        <Alert
          type="warning"
          showIcon={false}
          message={`Periode pada nomor dokumen (${paramNo}) tidak dapat dibaca, sehingga yang ditampilkan adalah rapor terbaru. Pastikan periodenya sama dengan dokumen Anda.`}
          style={{ marginBottom: 12, borderRadius: 6, fontSize: 12.5 }}
        />
      )}

      {/* Card Hasil: Rapor Bulanan */}
      {result && !loading && (
        <Card
          className="auth-card-shadow"
          style={{
            borderRadius: 12,
            border: '1px solid #e2e8f0',
            backgroundColor: '#ffffff',
          }}
          styles={{ body: { padding: isMobile ? '20px 18px' : '28px 24px' } }}
        >
          <div style={{ textAlign: 'center', marginBottom: 20 }}>
            <Tag color="green" style={{ fontSize: 12.5, padding: '3px 12px', borderRadius: 999 }}>
              ✓ Dokumen Rapor Sah & Terdaftar
            </Tag>
            <Typography.Title level={4} style={{ margin: '10px 0 2px', fontSize: 18, fontWeight: 700 }}>
              {result.student.name}
            </Typography.Title>
            <Typography.Text type="secondary" style={{ fontSize: 12.5 }}>
              {result.student.class_name ?? '—'}
              {result.student.nisn ? ` · NISN ${result.student.nisn}` : ''}
            </Typography.Text>
          </div>

          <div style={{ marginBottom: 14 }}>
            <Typography.Text strong style={{ fontSize: 13, color: '#0f172a' }}>
              Penilaian Karakter — {MONTH_NAMES[result.report.month - 1]} {result.report.year}
            </Typography.Text>
          </div>

          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13, marginBottom: 16 }}>
            <tbody>
              {(
                [
                  ['Akhlak', result.report.character_score],
                  ['Ibadah', result.report.worship_score],
                  ['Kebersihan', result.report.cleanliness_score],
                  ["Al-Qur'an", result.report.quran_score],
                  ['Bahasa', result.report.language_score],
                ] as const
              ).map(([label, score]) => (
                <tr key={label} style={{ borderBottom: '1px solid #f1f5f9' }}>
                  <td style={{ padding: '8px 4px', color: '#64748b' }}>{label}</td>
                  <td style={{ padding: '8px 4px', textAlign: 'right', fontWeight: 600 }}>{score ?? '—'}</td>
                  <td style={{ padding: '8px 4px', textAlign: 'right', color: '#64748b', width: 90 }}>
                    {getGradePredicateMonthly(score)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div style={{ background: '#f8fafc', padding: '12px 14px', borderRadius: 8, border: '1px solid #e2e8f0', marginBottom: 16, fontSize: 12.5 }}>
            <div style={{ fontWeight: 600, color: '#1e293b', marginBottom: 4 }}>Presensi & Riwayat Fisik:</div>
            <div style={{ color: '#64748b', lineHeight: 1.6 }}>
              Sakit: <b>{result.report.sick_days}</b> · Izin: <b>{result.report.excused_days}</b> · Alpa: <b>{result.report.absent_days}</b> · Pulang: <b>{result.report.early_leave_days}</b>
              {result.report.total_hafalan ? ` · Hafalan: ${result.report.total_hafalan}` : ''}
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, borderTop: '1px solid #f1f5f9', paddingTop: 14 }}>
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
              Musyrif: {result.report.musyrif_name ?? '—'}
            </Typography.Text>
            <div className="no-print" style={{ display: 'flex', gap: 8 }}>
              <Button size="small" onClick={handleReset}>
                Periksa Lainnya
              </Button>
              <Button type="primary" size="small" icon={<PrinterOutlined />} onClick={() => window.print()}>
                Cetak Bukti
              </Button>
            </div>
          </div>
        </Card>
      )}

      {/* Card Hasil: Rapor Semester */}
      {semesterResult && !loading && (
        <Card
          className="auth-card-shadow"
          style={{
            borderRadius: 12,
            border: '1px solid #e2e8f0',
            backgroundColor: '#ffffff',
          }}
          styles={{ body: { padding: isMobile ? '20px 18px' : '28px 24px' } }}
        >
          <div style={{ textAlign: 'center', marginBottom: 20 }}>
            <Tag color="green" style={{ fontSize: 12.5, padding: '3px 12px', borderRadius: 999 }}>
              ✓ Dokumen Rapor Semester Sah & Terdaftar
            </Tag>
            <Typography.Title level={4} style={{ margin: '10px 0 2px', fontSize: 18, fontWeight: 700 }}>
              {semesterResult.student.name}
            </Typography.Title>
            <Typography.Text type="secondary" style={{ fontSize: 12.5 }}>
              {semesterResult.student.class_name ?? '—'}
              {semesterResult.student.nisn ? ` · NISN ${semesterResult.student.nisn}` : ''}
            </Typography.Text>
            <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>
              Semester {semesterResult.report.semester} {semesterResult.academic_year ? `· TP ${semesterResult.academic_year}` : ''}
            </div>
          </div>

          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13, marginBottom: 16 }}>
            <tbody>
              {Object.entries(semesterResult.report.scores ?? {}).map(([key, value]) => (
                <tr key={key} style={{ borderBottom: '1px solid #f1f5f9' }}>
                  <td style={{ padding: '8px 4px', color: '#64748b' }}>{key}</td>
                  <td style={{ padding: '8px 4px', textAlign: 'right', fontWeight: 600 }}>{value ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, borderTop: '1px solid #f1f5f9', paddingTop: 14 }}>
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
              Musyrif: {semesterResult.report.musyrif_name ?? '—'}
            </Typography.Text>
            <div className="no-print" style={{ display: 'flex', gap: 8 }}>
              <Button size="small" onClick={handleReset}>
                Periksa Lainnya
              </Button>
              <Button type="primary" size="small" icon={<PrinterOutlined />} onClick={() => window.print()}>
                Cetak Bukti
              </Button>
            </div>
          </div>
        </Card>
      )}

      {/* Card Hasil: Surat Resmi */}
      {letterResult && !loading && (
        <Card
          className="auth-card-shadow"
          style={{
            borderRadius: 12,
            border: '1px solid #e2e8f0',
            backgroundColor: '#ffffff',
          }}
          styles={{ body: { padding: isMobile ? '20px 18px' : '28px 24px' } }}
        >
          <div style={{ textAlign: 'center', marginBottom: 18 }}>
            <Tag color="green" style={{ fontSize: 12.5, padding: '3px 12px', borderRadius: 999 }}>
              ✓ Dokumen Surat Resmi Sah & Terdaftar
            </Tag>
            <Typography.Title level={4} style={{ margin: '10px 0 2px', fontSize: 18, fontWeight: 700 }}>
              {letterResult.subject}
            </Typography.Title>
            <Typography.Text type="secondary" style={{ fontSize: 12.5 }}>
              No: {letterResult.letter_no}
            </Typography.Text>
          </div>

          <div style={{ background: '#f8fafc', padding: '12px 14px', borderRadius: 8, border: '1px solid #e2e8f0', marginBottom: 16 }}>
            <div style={{ display: 'grid', gridTemplateColumns: '120px 1fr', gap: '6px 12px', fontSize: 12.5 }}>
              {letterResult.student_name ? (
                <>
                  <span style={{ color: '#64748b' }}>Nama Santri:</span>
                  <b>{letterResult.student_name}</b>
                  <span style={{ color: '#64748b' }}>Kelas:</span>
                  <span>{letterResult.class_name ?? '—'}</span>
                </>
              ) : (
                <>
                  <span style={{ color: '#64748b' }}>Penerima:</span>
                  <span>{letterResult.recipient || '—'}</span>
                </>
              )}
              <span style={{ color: '#64748b' }}>Tanggal Terbit:</span>
              <span>{new Date(letterResult.issued_date).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}</span>
            </div>
          </div>

          <div style={{ whiteSpace: 'pre-wrap', background: '#ffffff', border: '1px solid #e2e8f0', padding: 12, borderRadius: 8, fontSize: 12.5, color: '#334155', marginBottom: 16 }}>
            {letterResult.body_text}
          </div>

          <div className="no-print" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, borderTop: '1px solid #f1f5f9', paddingTop: 14 }}>
            <Button size="small" onClick={handleReset}>
              Periksa Lainnya
            </Button>
            <Button type="primary" size="small" icon={<PrinterOutlined />} onClick={() => window.print()}>
              Cetak Bukti
            </Button>
          </div>
        </Card>
      )}
    </AuthLayout>
  )
}

export default VerifyPage
