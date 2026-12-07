import { Button, Input, InputNumber, Segmented, Tag, theme, Tooltip, Typography } from 'antd'
import { DeleteOutlined, DownOutlined, UpOutlined } from '@ant-design/icons'
import { surahByNumber } from '../../../shared/constants/quran'
import {
  ASSESSMENT_GRADE_META,
  ASSESSMENT_GRADE_ORDER,
  effectivePredicate,
  hafalanPercent,
  HAFALAN_PREDICATE_META,
  REPEAT_CAP,
} from '../assessmentPredicate'
import type { HalaqahAssessmentItemDraft } from '../types'

interface AssessmentItemCardProps {
  item: HalaqahAssessmentItemDraft
  index: number
  total: number
  /** Level kelas untuk batas "Mengulang". `null` bila tidak diketahui. */
  level?: 'smp' | 'sma' | null
  /** Read-only saat penilaian sudah difinalkan atau tahun terkunci. */
  disabled?: boolean
  onChange: (patch: Partial<HalaqahAssessmentItemDraft>) => void
  onMove: (direction: -1 | 1) => void
  onRemove: () => void
}

/**
 * Satu surat dalam draft penilaian.
 *
 * Persentase dan predikat dihitung ulang dari angka yang diketik, bukan dari
 * state tersimpan, supaya guru langsung melihat akibat perubahan ayat salah.
 */
export function AssessmentItemCard({
  item,
  index,
  total,
  level = null,
  disabled = false,
  onChange,
  onMove,
  onRemove,
}: AssessmentItemCardProps) {
  const { token } = theme.useToken()
  const surah = surahByNumber(item.surah_number)
  const percent = hafalanPercent(item.ayat_total, item.ayat_wrong)
  /**
   * Predikat di layar WAJIB memakai aturan yang sama dengan yang tercetak.
   * Sebelumnya kartu ini memakai predikat mentah, sehingga surat yang ditandai
   * "Mengulang" tetap tampil Mumtaz di sini padahal rapor mencetak Maqbul
   * (SMP) atau Jayyid (SMA) — guru melihat angka yang berbeda dari kertas.
   */
  const predicate = effectivePredicate(percent, { repeated: item.is_repeated, level })
  const rawPredicate = effectivePredicate(percent)
  const meta = predicate ? HAFALAN_PREDICATE_META[predicate] : null
  const cappedByRepeat = predicate !== null && rawPredicate !== null && predicate !== rawPredicate

  // Ayat salah tidak boleh melebihi jumlah ayat; input dijepit, bukan ditolak
  // diam-diam saat simpan.
  const wrongMax = Math.max(item.ayat_total, 0)

  return (
    <div
      style={{
        border: `1px solid ${token.colorBorderSecondary}`,
        borderRadius: token.borderRadiusLG,
        padding: 14,
        background: token.colorBgContainer,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
        <span
          aria-hidden
          style={{
            width: 22,
            height: 22,
            borderRadius: 6,
            display: 'grid',
            placeItems: 'center',
            fontSize: 12,
            fontWeight: 600,
            background: token.colorFillQuaternary,
            color: token.colorTextSecondary,
            flex: 'none',
          }}
        >
          {index + 1}
        </span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <Typography.Text strong ellipsis style={{ display: 'block' }}>
            {surah?.nameLatin ?? `Surah ${item.surah_number}`}
          </Typography.Text>
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            {item.ayat_from && item.ayat_to && item.ayat_from !== item.ayat_to
              ? `ayat ${item.ayat_from}–${item.ayat_to}`
              : `ayat ${item.ayat_total}`}
          </Typography.Text>
        </div>
        {!disabled && (
          <div style={{ display: 'flex', gap: 2, flex: 'none' }}>
            <Tooltip title="Naikkan">
              <Button
                type="text"
                size="small"
                icon={<UpOutlined />}
                disabled={index === 0}
                aria-label="Naikkan urutan"
                onClick={() => onMove(-1)}
              />
            </Tooltip>
            <Tooltip title="Turunkan">
              <Button
                type="text"
                size="small"
                icon={<DownOutlined />}
                disabled={index === total - 1}
                aria-label="Turunkan urutan"
                onClick={() => onMove(1)}
              />
            </Tooltip>
            <Tooltip title="Hapus surat">
              <Button
                type="text"
                size="small"
                danger
                icon={<DeleteOutlined />}
                aria-label="Hapus surat"
                onClick={onRemove}
              />
            </Tooltip>
          </div>
        )}
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))',
          gap: 10,
          marginBottom: 12,
        }}
      >
        <label style={{ display: 'block' }}>
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            Jumlah ayat
          </Typography.Text>
          <InputNumber
            style={{ width: '100%' }}
            min={1}
            max={286}
            precision={0}
            value={item.ayat_total}
            disabled={disabled}
            aria-label="Jumlah ayat"
            onChange={(value) => onChange({ ayat_total: Number(value) || 0 })}
          />
        </label>
        <label style={{ display: 'block' }}>
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            Ayat salah
          </Typography.Text>
          <InputNumber
            style={{ width: '100%' }}
            min={0}
            max={wrongMax}
            precision={0}
            value={item.ayat_wrong}
            disabled={disabled}
            aria-label="Ayat salah"
            onChange={(value) => onChange({ ayat_wrong: Number(value) || 0 })}
          />
        </label>
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'flex-end',
            alignItems: 'flex-start',
          }}
        >
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            Persentase
          </Typography.Text>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 6, flexWrap: 'wrap', minWidth: 0 }}>
            <span
              style={{
                fontSize: 20,
                fontWeight: 700,
                fontVariantNumeric: 'tabular-nums',
                lineHeight: 1.2,
              }}
            >
              {percent}%
            </span>
            {meta && (
              <Tag color={predicate === 'dhaif' ? 'red' : predicate === 'maqbul' ? 'orange' : 'green'}>
                {meta.label}
              </Tag>
            )}
            {cappedByRepeat && rawPredicate && (
              <Tooltip
                title={`Surat ditandai mengulang, jadi predikat dibatasi maksimal ${REPEAT_CAP[level ?? 'smp'] === 'maqbul' ? 'Maqbul (SMP)' : 'Jayyid (SMA)'}. Tanpa batas itu hasilnya ${HAFALAN_PREDICATE_META[rawPredicate].label}.`}
              >
                <Typography.Text
                  type="secondary"
                  style={{ fontSize: 11, whiteSpace: 'nowrap' }}
                >
                  dibatasi karena mengulang
                </Typography.Text>
              </Tooltip>
            )}
          </div>
        </div>
      </div>

      {/*
       * Dua kolom hanya bila kartu cukup lebar. Di drawer ponsel (100% layar),
       * tiga tombol predikat tidak muat dalam setengah lebar dan terpotong di
       * kanan tanpa bisa digulir. `auto-fit` menumpuknya saat sempit.
       */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
          gap: 12,
          marginBottom: 10,
        }}
      >
        <div>
          <Typography.Text type="secondary" style={{ fontSize: 12, display: 'block', marginBottom: 4 }}>
            Makharijul huruf
          </Typography.Text>
          <Segmented
            block
            size="small"
            disabled={disabled}
            value={item.makharijul ?? undefined}
            onChange={(value) => onChange({ makharijul: value as HalaqahAssessmentItemDraft['makharijul'] })}
            options={ASSESSMENT_GRADE_ORDER.map((key) => ({
              value: key,
              label: ASSESSMENT_GRADE_META[key].label,
            }))}
          />
        </div>
        <div>
          <Typography.Text type="secondary" style={{ fontSize: 12, display: 'block', marginBottom: 4 }}>
            Tajwid
          </Typography.Text>
          <Segmented
            block
            size="small"
            disabled={disabled}
            value={item.tajwid_grade ?? undefined}
            onChange={(value) =>
              onChange({ tajwid_grade: value as HalaqahAssessmentItemDraft['tajwid_grade'] })
            }
            options={ASSESSMENT_GRADE_ORDER.map((key) => ({
              value: key,
              label: ASSESSMENT_GRADE_META[key].label,
            }))}
          />
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 8 }}>
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
          <input
            type="checkbox"
            checked={item.is_repeated}
            disabled={disabled}
            onChange={(event) => onChange({ is_repeated: event.target.checked })}
          />
          Mengulang
        </label>
        <Typography.Text type="secondary" style={{ fontSize: 12 }}>
          Centang bila surat ini diulang, bukan hafalan baru.
        </Typography.Text>
      </div>

      <Input.TextArea
        rows={2}
        maxLength={300}
        value={item.note ?? ''}
        disabled={disabled}
        placeholder="Catatan per surat (opsional)"
        aria-label="Catatan per surat"
        onChange={(event) => onChange({ note: event.target.value })}
      />
    </div>
  )
}
