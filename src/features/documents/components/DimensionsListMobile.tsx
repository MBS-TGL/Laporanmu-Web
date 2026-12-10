import { Button, Empty, Input, Skeleton, Switch, Typography, theme } from 'antd'
import { UnorderedListOutlined } from '@ant-design/icons'
import { isDimensionDirty, type DimensionFields } from '../dimensions'
import type { CocurricularDim } from '../api'

interface DimensionsListMobileProps {
  rows: CocurricularDim[]
  drafts: Record<string, DimensionFields>
  loading: boolean
  canWrite: boolean
  onChange: (dim: CocurricularDim, patch: Partial<DimensionFields>) => void
  onManage: (dim: CocurricularDim) => void
}

/**
 * Editor dimensi versi ponsel (docs/UI-PATTERN.md §8). Kolom tabel yang
 * di-scroll horizontal diganti kartu bertumpuk: tiap dimensi tetap punya
 * input nama, deskripsi, status aktif, dan tombol kelola sub dimensi.
 */
export function DimensionsListMobile({
  rows,
  drafts,
  loading,
  canWrite,
  onChange,
  onManage,
}: DimensionsListMobileProps) {
  const { token } = theme.useToken()

  if (loading) {
    return (
      <div style={{ display: 'grid', gap: 10 }}>
        {Array.from({ length: 3 }).map((_, index) => (
          <Skeleton key={index} active paragraph={{ rows: 2 }} />
        ))}
      </div>
    )
  }

  if (rows.length === 0) {
    return (
      <Empty
        image={Empty.PRESENTED_IMAGE_SIMPLE}
        description="Belum ada dimensi profil lulusan. Terapkan migrasi 0146 untuk mengisi delapan dimensi standar."
      />
    )
  }

  return (
    <div style={{ display: 'grid', gap: 10 }}>
      {rows.map((dim) => {
        const draft = drafts[dim.code]
        const value = draft ?? {
          name: dim.name,
          description: dim.description ?? '',
          is_active: dim.is_active,
        }
        const dirty = isDimensionDirty(dim, draft)

        return (
          <div
            key={dim.id}
            style={{
              display: 'grid',
              gap: 8,
              padding: 12,
              border: `1px solid ${dirty ? token.colorWarningBorder : token.colorBorderSecondary}`,
              borderRadius: 10,
              background: token.colorBgContainer,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ flex: 1, minWidth: 0, fontSize: 12.5, fontWeight: 700 }}>
                {dim.code}
              </span>
              <span style={{ fontSize: 12, color: token.colorTextSecondary }}>Aktif</span>
              <Switch
                checked={value.is_active}
                onChange={(checked) => onChange(dim, { is_active: checked })}
                disabled={!canWrite}
                aria-label={`Aktifkan ${dim.code}`}
              />
            </div>

            <label style={{ display: 'grid', gap: 4 }}>
              <Typography.Text type="secondary" style={{ fontSize: 11.5 }}>
                Nama resmi
              </Typography.Text>
              <Input
                value={value.name}
                onChange={(event) => onChange(dim, { name: event.target.value })}
                disabled={!canWrite}
                maxLength={160}
              />
            </label>

            <label style={{ display: 'grid', gap: 4 }}>
              <Typography.Text type="secondary" style={{ fontSize: 11.5 }}>
                Deskripsi singkat
              </Typography.Text>
              <Input.TextArea
                value={value.description}
                onChange={(event) => onChange(dim, { description: event.target.value })}
                disabled={!canWrite}
                autoSize={{ minRows: 2, maxRows: 4 }}
                maxLength={600}
              />
            </label>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              {dirty && (
                <Typography.Text type="warning" style={{ fontSize: 11.5, flex: 1 }}>
                  Belum disimpan
                </Typography.Text>
              )}
              <Button
                icon={<UnorderedListOutlined />}
                onClick={() => onManage(dim)}
                style={{ marginLeft: 'auto' }}
              >
                Kelola sub dimensi
              </Button>
            </div>
          </div>
        )
      })}
    </div>
  )
}
