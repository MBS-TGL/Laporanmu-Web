import { Alert, Button, Segmented, Select, theme } from 'antd'
import { PlusOutlined, UserAddOutlined } from '@ant-design/icons'
import { StudentMultiSelect } from '../../../shared/components/StudentSelect'

export type AddMode = 'santri' | 'kelas'

export interface ClassAddPreview {
  newCount: number
  skippedCount: number
  sampleNames: string[]
}

interface MemberAddProps {
  compact: boolean
  mode: AddMode
  onModeChange: (mode: AddMode) => void
  picked: string[]
  onPickedChange: (ids: string[]) => void
  onAdd: () => void
  addPending: boolean
  classIds: string[]
  onClassIdsChange: (ids: string[]) => void
  classes: { id: string; name: string }[]
  classesLoading: boolean
  preview: ClassAddPreview | null
  onAddClass: () => void
}

export function MemberAdd({
  compact,
  mode,
  onModeChange,
  picked,
  onPickedChange,
  onAdd,
  addPending,
  classIds,
  onClassIdsChange,
  classes,
  classesLoading,
  preview,
  onAddClass,
}: MemberAddProps) {
  const { token } = theme.useToken()

  return (
    <section
      aria-label="Tambah anggota"
      style={{
        padding: 14,
        borderRadius: 14,
        border: `1px solid ${token.colorBorderSecondary}`,
        background: token.colorFillAlter,
        marginBottom: 16,
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 10,
          marginBottom: 12,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
          <span
            aria-hidden
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: 32,
              height: 32,
              borderRadius: 9,
              background: token.colorPrimaryBg,
              color: token.colorPrimary,
              fontSize: 15,
              flexShrink: 0,
            }}
          >
            <UserAddOutlined />
          </span>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 13.5, fontWeight: 700, color: token.colorText }}>
              Tambah Anggota
            </div>
            <div style={{ fontSize: 12, color: token.colorTextTertiary, marginTop: 1 }}>
              Pilih santri satu per satu atau sekaligus per kelas
            </div>
          </div>
        </div>
        <Segmented
          block={compact}
          value={mode}
          onChange={(v) => onModeChange(v as AddMode)}
          options={[
            { label: 'Pilih Santri', value: 'santri' },
            { label: 'Per Kelas', value: 'kelas' },
          ]}
          style={compact ? undefined : { flexShrink: 0 }}
        />
      </div>

      {mode === 'santri' ? (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: compact ? 'wrap' : 'nowrap' }}>
          {/* minWidth 0: tag nama panjang tidak boleh mendorong tombol Tambah keluar */}
          <div style={{ flex: '1 1 200px', minWidth: 0 }}>
            <StudentMultiSelect
              value={picked}
              onChange={onPickedChange}
              placeholder={compact ? 'Cari santri…' : 'Ketik nama atau kode registrasi santri'}
            />
          </div>
          <Button
            type="primary"
            icon={<PlusOutlined />}
            disabled={picked.length === 0}
            loading={addPending}
            onClick={onAdd}
            style={{ flexShrink: 0, minWidth: compact ? undefined : 104 }}
          >
            Tambah
          </Button>
        </div>
      ) : (
        <>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: compact ? 'wrap' : 'nowrap' }}>
            <Select
              mode="multiple"
              placeholder={compact ? 'Pilih kelas' : 'Pilih satu atau banyak kelas'}
              value={classIds}
              onChange={onClassIdsChange}
              options={classes.map((c) => ({ value: c.id, label: c.name }))}
              loading={classesLoading}
              optionFilterProp="label"
              style={{ flex: '1 1 200px', minWidth: 0 }}
            />
            <Button
              type="primary"
              icon={<PlusOutlined />}
              disabled={preview === null || preview.newCount === 0}
              loading={addPending}
              onClick={onAddClass}
              style={{ flexShrink: 0, minWidth: compact ? undefined : 104 }}
            >
              Tambah
            </Button>
          </div>

          {preview && (
            <>
              <div
                style={{
                  marginTop: 10,
                  fontSize: 12.5,
                  lineHeight: 1.5,
                  color: token.colorTextSecondary,
                }}
              >
                Akan ditambahkan{' '}
                <strong style={{ color: token.colorText, fontVariantNumeric: 'tabular-nums' }}>
                  {preview.newCount === 1 ? '1 santri' : `${preview.newCount} santri`}
                </strong>
                {preview.sampleNames.length > 0 && (
                  <>
                    {' '}
                    · Contoh:{' '}
                    {preview.sampleNames.join(', ')}
                    {preview.newCount > preview.sampleNames.length
                      ? ` (+${preview.newCount - preview.sampleNames.length} lainnya)`
                      : ''}
                  </>
                )}
              </div>
              {preview.skippedCount > 0 && (
                <Alert
                  type="warning"
                  showIcon
                  style={{ marginTop: 8, borderRadius: 10 }}
                  message={
                    preview.skippedCount === 1
                      ? '1 santri sudah tergabung, otomatis dilewati'
                      : `${preview.skippedCount} santri sudah tergabung, otomatis dilewati`
                  }
                />
              )}
            </>
          )}
        </>
      )}
    </section>
  )
}
