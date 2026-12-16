import { useState } from 'react'
import { useParams } from 'react-router-dom'
import {
  Alert,
  App,
  Button,
  Card,
  Form,
  Input,
  Popconfirm,
  Progress,
  Radio,
  Spin,
  Typography,
  theme,
} from 'antd'
import { CheckCircleOutlined, SendOutlined, SolutionOutlined } from '@ant-design/icons'
import { PortalCard } from './PortalCard'
import { rpcTracerStart, rpcTracerSubmit } from '../students/tracerApi'
import type { TracerQuestion, TracerStartResult } from '../students/tracerTypes'

type Phase = 'entry' | 'fill' | 'done'

/**
 * Halaman isian tracer alumni (publik, tanpa akun): token dari sekolah +
 * kode registrasi/nis/nisn alumni. Satu isian per angkatan.
 */
export function TracerPage() {
  const { token: urlToken = '' } = useParams()
  const { message } = App.useApp()
  const { token: themeToken } = theme.useToken()

  const [phase, setPhase] = useState<Phase>('entry')
  const [booting, setBooting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [session, setSession] = useState<{ token: string; code: string } | null>(null)
  const [data, setData] = useState<TracerStartResult | null>(null)
  const [answers, setAnswers] = useState<Record<string, unknown>>({})
  const [submitting, setSubmitting] = useState(false)

  const questions: TracerQuestion[] = data?.questions ?? []
  const answeredCount = questions.filter((q) => {
    const v = answers[q.id]
    return v !== undefined && v !== null && String(v).trim() !== ''
  }).length

  const start = async (activeToken: string, code: string) => {
    setBooting(true)
    setError(null)
    try {
      const res = await rpcTracerStart(activeToken, code)
      setSession({ token: activeToken, code })
      if (res.status === 'submitted') {
        setData(res)
        setPhase('done')
      } else {
        setData(res)
        setAnswers((res.answers as Record<string, unknown>) ?? {})
        setPhase('fill')
      }
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBooting(false)
    }
  }

  const doSubmit = async () => {
    if (!session) return
    setSubmitting(true)
    try {
      await rpcTracerSubmit(session.token, session.code, answers)
      setPhase('done')
      message.success('Terima kasih, data Anda sudah tersimpan')
    } catch (err) {
      message.error((err as Error).message)
    } finally {
      setSubmitting(false)
    }
  }

  if (phase === 'entry') {
    return (
      <Shell>
        <PortalCard
          tint="indigo"
          icon={<SolutionOutlined />}
          title="Tracer Alumni"
          description="Masukkan token dari sekolah, lalu kode registrasi Anda untuk mengisi data setelah lulus."
          bullets={[
            'Isi kegiatan sekarang: lanjut sekolah, kuliah, bekerja, atau wirausaha',
            'Data dipakai sekolah untuk laporan akreditasi',
            'Satu angkatan hanya perlu diisi satu kali',
          ]}
          footnote="Lupa kode registrasi? Hubungi admin sekolah."
        >
          <Form
            layout="vertical"
            onFinish={(v) =>
              void start(urlToken || String(v.token ?? '').trim(), String(v.code ?? '').trim())
            }
          >
            {urlToken ? null : (
              <Form.Item
                name="token"
                label="Token angket"
                rules={[{ required: true, message: 'Token wajib diisi' }]}
              >
                <Input placeholder="XXXX-XXXX-XXXX" autoComplete="off" />
              </Form.Item>
            )}
            <Form.Item
              name="code"
              label="Kode registrasi / NIS / NISN"
              rules={[{ required: true, message: 'Kode wajib diisi' }]}
            >
              <Input placeholder="Contoh: 2026-0001" autoComplete="off" />
            </Form.Item>
            {error ? <Alert type="error" showIcon message={error} style={{ marginBottom: 12 }} /> : null}
            <Button type="primary" htmlType="submit" block loading={booting} icon={<SendOutlined />}>
              Mulai mengisi
            </Button>
          </Form>
        </PortalCard>
      </Shell>
    )
  }

  if (phase === 'done') {
    return (
      <Shell>
        <Card styles={{ body: { textAlign: 'center', padding: '36px 24px' } }}>
          <CheckCircleOutlined style={{ fontSize: 44, color: themeToken.colorSuccess }} />
          <Typography.Title level={4} style={{ marginTop: 14, marginBottom: 4 }}>
            Sudah terisi
          </Typography.Title>
          <Typography.Text type="secondary">
            {data?.student_name ? `${data.student_name}, ` : ''}
            terima kasih sudah mengisi tracer alumni.
          </Typography.Text>
        </Card>
      </Shell>
    )
  }

  const setAnswer = (id: string, value: unknown) =>
    setAnswers((prev) => ({ ...prev, [id]: value }))

  return (
    <Shell wide>
      <div
        style={{
          background: themeToken.colorBgContainer,
          borderRadius: 14,
          border: `1px solid ${themeToken.colorBorderSecondary}`,
          padding: '16px 20px',
          marginBottom: 16,
        }}
      >
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 8,
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <div>
            <Typography.Text strong style={{ fontSize: 15, display: 'block' }}>
              {data?.campaign_title ?? 'Tracer Alumni'}
            </Typography.Text>
            <Typography.Text type="secondary" style={{ fontSize: 12.5 }}>
              {data?.student_name} · angkatan {data?.graduation_year}
              {data?.level ? ` · ${data.level}` : ''} · {questions.length} pertanyaan
            </Typography.Text>
          </div>
          <Typography.Text
            type="secondary"
            style={{ fontVariantNumeric: 'tabular-nums', fontSize: 12.5 }}
          >
            {answeredCount}/{questions.length} terisi
          </Typography.Text>
        </div>
        <Progress
          percent={questions.length > 0 ? Math.round((answeredCount / questions.length) * 100) : 0}
          showInfo={false}
          size={['100%', 4]}
          strokeColor={themeToken.colorPrimary}
          style={{ marginTop: 8 }}
        />
      </div>

      {booting ? (
        <div style={{ textAlign: 'center', padding: 40 }}>
          <Spin />
        </div>
      ) : (
        <div style={{ display: 'grid', gap: 14, maxWidth: 820, margin: '0 auto' }}>
          {questions.map((q, idx) => (
            <Card key={q.id} styles={{ body: { padding: '14px 18px' } }}>
              <div style={{ marginBottom: 10 }}>
                <Typography.Text strong style={{ fontSize: 14.5, lineHeight: 1.6 }}>
                  {idx + 1}. {q.text}
                </Typography.Text>
              </div>
              {q.type === 'pilihan' && q.options ? (
                <Radio.Group
                  value={answers[q.id]}
                  onChange={(e) => setAnswer(q.id, e.target.value)}
                  style={{ display: 'grid', gap: 8 }}
                >
                  {q.options.map((o) => (
                    <Radio key={o.key} value={o.key}>
                      {o.text}
                    </Radio>
                  ))}
                </Radio.Group>
              ) : (
                <Input
                  value={typeof answers[q.id] === 'string' ? (answers[q.id] as string) : ''}
                  onChange={(e) => setAnswer(q.id, e.target.value)}
                  placeholder="Ketik jawaban"
                  maxLength={300}
                />
              )}
            </Card>
          ))}
        </div>
      )}

      <div style={{ maxWidth: 820, margin: '18px auto 0', textAlign: 'right' }}>
        {answeredCount < questions.length ? (
          <Typography.Text type="secondary" style={{ marginRight: 12, fontSize: 12.5 }}>
            {questions.length - answeredCount} pertanyaan belum dijawab
          </Typography.Text>
        ) : null}
        <Popconfirm
          title="Kirim sekarang?"
          description="Jawaban masih bisa diubah dengan membuka tautan ini lagi."
          okText="Ya, Kirim"
          cancelText="Periksa lagi"
          okButtonProps={{ loading: submitting }}
          onConfirm={() => void doSubmit()}
        >
          <Button type="primary" size="large" icon={<SendOutlined />} loading={submitting}>
            Kirim
          </Button>
        </Popconfirm>
      </div>
    </Shell>
  )
}

function Shell({ children, wide }: { children: React.ReactNode; wide?: boolean }) {
  const { token } = theme.useToken()
  return (
    <div
      style={{
        minHeight: '100dvh',
        background: token.colorBgLayout,
        padding: '24px 16px',
      }}
    >
      <div style={{ maxWidth: wide ? 820 : 720, margin: '0 auto' }}>
        <div style={{ textAlign: 'center', marginBottom: 16 }}>
          <img src="/logo-icon.png" alt="Logo Laporanmu" width={44} height={44} style={{ marginBottom: 6 }} />
          <Typography.Title level={4} style={{ margin: 0 }}>
            Laporanmu
          </Typography.Title>
        </div>
        {children}
        <div style={{ textAlign: 'center', marginTop: 20 }}>
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            Laporanmu · halaman isian tracer alumni
          </Typography.Text>
        </div>
      </div>
    </div>
  )
}
