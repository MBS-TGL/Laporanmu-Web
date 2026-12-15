import { QRCodeSVG } from 'qrcode.react'
import { RAPORT_AR_FONT } from './fonts'

interface SignatureBlockProps {
  label: string
  labelKey?: string
  topLabel?: string
  nama: string
  mode: 'basah' | 'qrcode'
  qrValue?: string
  isAr?: boolean
  /** Ruang tanda tangan dipangkas (kertas A4 yang lebih pendek). */
  compact?: boolean
  /** Ukuran font label/nama; kosong = default per bahasa. */
  labelSize?: string
  nameSize?: string
  /** Font khusus; kosong = Amiri untuk Arab, inherit untuk Indonesia. */
  fontFamily?: string
  /** Ketebalan label/nama; default 700. */
  fontWeight?: number
}

export function SignatureBlock({
  label,
  labelKey,
  topLabel,
  nama,
  mode,
  qrValue,
  isAr = false,
  compact = false,
  labelSize,
  nameSize,
  fontFamily,
  fontWeight,
}: SignatureBlockProps) {
  const resolvedLabelSize = labelSize ?? (isAr ? '13pt' : '10.5pt')
  const resolvedNameSize = nameSize ?? (isAr ? '14pt' : '11.5pt')
  const resolvedFontFamily = fontFamily ?? (isAr ? RAPORT_AR_FONT : 'inherit')
  const resolvedWeight = fontWeight ?? 700

  return (
    <div
      style={{
        flex: 1,
        minWidth: 0,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        textAlign: 'center',
        position: 'relative',
      }}
    >
      {topLabel && (
        <div
          style={{
            position: 'absolute',
            top: '-25px',
            left: 0,
            right: 0,
            fontSize: isAr ? '14pt' : '12pt',
            fontWeight: 600,
            color: '#111827',
            textAlign: 'center',
            lineHeight: 1.3,
            whiteSpace: 'pre-line',
            pointerEvents: 'none',
          }}
        >
          {topLabel}
        </div>
      )}

      <div
        data-label-key={labelKey}
        style={{
          width: '100%',
          height: isAr ? '42px' : '40px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: resolvedLabelSize,
          fontWeight: resolvedWeight,
          fontFamily: resolvedFontFamily,
          whiteSpace: 'pre-line',
          lineHeight: isAr ? 1.2 : 1.15,
          textAlign: 'center',
          color: '#111827',
          position: 'relative',
        }}
      >
        {label}
      </div>

      <div
        style={{
          width: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
        }}
      >
        <div
          style={{
            // Ruang tanda tangan basah. Dipangkas dari 58px ke 46px: pada A4
            // sisa ruang inilah yang menentukan apakah blok footer masih muat
            // di halaman pertama. 46px masih cukup untuk tanda tangan spidol.
            height: compact ? '46px' : '58px',
            width: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {mode === 'qrcode' && qrValue && (
            <QRCodeSVG
              value={qrValue}
              size={52}
              level="M"
              bgColor="#ffffff"
              fgColor="#111827"
              style={{ display: 'block', backgroundColor: '#fff', padding: 2 }}
            />
          )}
        </div>

        <div style={{ width: isAr ? '148px' : '128px', borderTop: '1px solid rgb(156, 163, 175)' }} />

        <div
          style={{
            width: '100%',
            fontWeight: resolvedWeight,
            fontSize: resolvedNameSize,
            fontFamily: resolvedFontFamily,
            marginTop: '8px',
            textAlign: 'center',
            color: '#111827',
            lineHeight: isAr ? 1.35 : 1.25,
          }}
        >
          {nama || '......................'}
        </div>
      </div>
    </div>
  )
}
