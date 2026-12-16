import { Card, Col, Row } from 'antd'
import dayjs from 'dayjs'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

export interface TrendPoint {
  date: string
  violations: number
  achievements: number
}

export interface StatusPoint {
  label: string
  count: number
}

interface DashboardChartsProps {
  trendData: TrendPoint[]
  statusData: StatusPoint[]
}

/**
 * Dua chart dashboard dipisah ke chunk sendiri (lazy dari DashboardPage):
 * recharts ~316 KB tidak lagi menahan render kartu & daftar dashboard
 * sebelum chart siap. Animasi mount dimatikan agar tidak membakar main thread.
 */
export function DashboardCharts({ trendData, statusData }: DashboardChartsProps) {
  return (
    <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
      <Col xs={24} lg={14}>
        <Card title="Tren Catatan Poin (30 hari)">
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={trendData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis
                dataKey="date"
                tickFormatter={(v: string) => dayjs(v).format('DD/MM')}
                fontSize={11}
                interval={4}
              />
              <YAxis allowDecimals={false} fontSize={11} />
              <Tooltip labelFormatter={(v) => dayjs(v as string).format('DD MMM YYYY')} />
              <Legend />
              <Line
                type="monotone"
                dataKey="violations"
                name="Pelanggaran"
                isAnimationActive={false}
                stroke="#ef4444"
                strokeWidth={2}
                dot={false}
              />
              <Line
                type="monotone"
                dataKey="achievements"
                name="Prestasi"
                isAnimationActive={false}
                stroke="#22c55e"
                strokeWidth={2}
                dot={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </Card>
      </Col>
      <Col xs={24} lg={10}>
        <Card title="Distribusi Status Santri">
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={statusData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="label" fontSize={11} />
              <YAxis allowDecimals={false} fontSize={11} />
              <Tooltip />
              <Bar dataKey="count" name="Jumlah siswa" fill="#6366f1" radius={[4, 4, 0, 0]} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        </Card>
      </Col>
    </Row>
  )
}
