import { theme } from 'antd'
import type { Dayjs } from 'dayjs'
import type { BookDay } from '../bookGrid'

interface BookPrintProps {
  rows: BookDay[]
  period: Dayjs
  studentName: string
}

export function BookPrint({ rows, period, studentName }: BookPrintProps) {
  const { token } = theme.useToken()

  return (
    <div className="prestasi-print">
      <div style={{ marginBottom: 16, textAlign: 'center' }}>
        <h2 style={{ margin: 0 }}>Buku Prestasi Halaqah</h2>
        <p style={{ margin: '4px 0' }}>
          Nama: <strong>{studentName}</strong> | Periode: <strong>{period.format('MMMM YYYY')}</strong>
        </p>
      </div>
      
      <table className="prestasi-sheet" style={{ borderCollapse: 'collapse', width: '100%', minWidth: 720 }}>
        <thead>
          <tr>
            <th style={headerStyle}>No</th>
            <th style={headerStyle}>Tanggal</th>
            <th style={headerStyle}>Ziyadah</th>
            <th style={headerStyle}>Keterangan</th>
            <th style={headerStyle}>Murojaah</th>
            <th style={headerStyle}>Keterangan</th>
            <th style={{ ...headerStyle, width: 120 }}>Paraf</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.key}>
              <td style={cellStyle}>{i + 1}</td>
              <td style={cellStyle}>{r.date.format('DD/MM')}</td>
              <td style={{ ...cellStyle, textAlign: 'left' }}>{r.cell.ziyadah.join(', ')}</td>
              <td style={{ ...cellStyle, textAlign: 'left' }}>{r.cell.ziyadahNote.join(', ')}</td>
              <td style={{ ...cellStyle, textAlign: 'left' }}>{r.cell.murojaah.join(', ')}</td>
              <td style={{ ...cellStyle, textAlign: 'left' }}>{r.cell.murojaahNote.join(', ')}</td>
              <td style={{ ...cellStyle, fontSize: 11, color: token.colorTextTertiary }}>
                {r.cell.verified ? r.cell.verifierNames.join(', ') : ''}
              </td>
            </tr>
          ))}
          {rows.length === 0 && (
            <tr>
              <td colSpan={7} style={{ ...cellStyle, padding: 24, color: token.colorTextQuaternary }}>
                Tidak ada data untuk periode ini
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  )
}

const headerStyle: React.CSSProperties = {
  background: '#f3f4f6',
  fontWeight: 700,
  fontSize: 12,
  textAlign: 'center',
}

const cellStyle: React.CSSProperties = {
  height: 28,
  textAlign: 'center',
  fontSize: 12,
}
