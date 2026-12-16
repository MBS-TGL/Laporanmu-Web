import { useMemo, useState } from 'react'
import { Alert, Button, Empty, Input, theme } from 'antd'
import { DownOutlined, RightOutlined, SearchOutlined } from '@ant-design/icons'
import type { YearUsageGroup, YearUsageItem } from '../yearUsage'
import { YearModuleIcon } from './yearModuleIcon'

interface YearRecapListProps {
  summary: { groups: YearUsageGroup[]; total: number; kinds: number }
  partial: boolean
  onOpenItem: (item: YearUsageItem & { module: string }) => void
}

export function YearRecapList({ summary, partial, onOpenItem }: YearRecapListProps) {
  const { token } = theme.useToken()
  const [search, setSearch] = useState('')
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set())

  const filteredGroups = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return summary.groups
    return summary.groups
      .map((group) => {
        const moduleMatches = group.module.toLowerCase().includes(q)
        const items = moduleMatches
          ? group.items
          : group.items.filter(
              (item) =>
                item.label.toLowerCase().includes(q) || item.table.toLowerCase().includes(q),
            )
        return {
          ...group,
          items,
          total: items.reduce((sum, item) => sum + item.count, 0),
        }
      })
      .filter((group) => group.items.length > 0)
  }, [summary.groups, search])

  const allCollapsed =
    filteredGroups.length > 0 && filteredGroups.every((group) => collapsed.has(group.module))

  const toggleGroup = (module: string) => {
    setCollapsed((prev) => {
      const next = new Set(prev)
      if (next.has(module)) next.delete(module)
      else next.add(module)
      return next
    })
  }

  const toggleAll = () => {
    if (allCollapsed) setCollapsed(new Set())
    else setCollapsed(new Set(filteredGroups.map((group) => group.module)))
  }

  const statBox = (label: string, value: number) => (
    <div
      style={{
        padding: '10px 12px',
        border: `1px solid ${token.colorBorderSecondary}`,
        borderRadius: 10,
        background: token.colorBgContainer,
      }}
    >
      <div style={{ fontSize: 12, color: token.colorTextTertiary }}>{label}</div>
      <div
        style={{
          fontSize: 20,
          fontWeight: 700,
          fontVariantNumeric: 'tabular-nums',
          marginTop: 2,
        }}
      >
        {value.toLocaleString('id-ID')}
      </div>
    </div>
  )

  return (
    <div>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
          gap: 10,
          marginBottom: 14,
        }}
      >
        {statBox('Total data', summary.total)}
        {statBox('Jenis data', summary.kinds)}
      </div>

      {partial && (
        <Alert
          type="info"
          showIcon
          style={{ marginBottom: 14 }}
          message="Rekap ringkas"
          description="Belum semua jenis data dapat dihitung di lingkungan ini. Modul utama tetap ditampilkan."
        />
      )}

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
        <Input
          allowClear
          prefix={<SearchOutlined />}
          placeholder="Cari modul atau jenis data..."
          value={search}
          onChange={(e) => {
            setSearch(e.target.value)
            setCollapsed(new Set())
          }}
          style={{ flex: '1 1 200px', minWidth: 180 }}
        />
        <Button onClick={toggleAll}>{allCollapsed ? 'Buka semua' : 'Tutup semua'}</Button>
      </div>

      {filteredGroups.length === 0 ? (
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description="Tidak ada modul atau jenis data yang cocok"
        >
          <Button onClick={() => setSearch('')}>Reset pencarian</Button>
        </Empty>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {filteredGroups.map((group) => {
            const expanded = !collapsed.has(group.module)
            return (
              <section
                key={group.module}
                style={{
                  border: `1px solid ${token.colorBorderSecondary}`,
                  borderRadius: 10,
                  overflow: 'hidden',
                }}
              >
                <Button
                  type="text"
                  block
                  aria-expanded={expanded}
                  onClick={() => toggleGroup(group.module)}
                  style={{
                    height: 'auto',
                    padding: '8px 12px',
                    borderRadius: 0,
                    background: token.colorFillQuaternary,
                    textAlign: 'left',
                  }}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: 10, width: '100%' }}>
                    <span
                      style={{
                        display: 'grid',
                        placeItems: 'center',
                        width: 30,
                        height: 30,
                        borderRadius: 9,
                        background: token.colorBgContainer,
                        border: `1px solid ${token.colorBorderSecondary}`,
                        color: token.colorTextSecondary,
                        flexShrink: 0,
                      }}
                    >
                      <YearModuleIcon module={group.module} />
                    </span>
                    <span
                      style={{
                        flex: 1,
                        minWidth: 0,
                        fontWeight: 600,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {group.module}
                    </span>
                    <span
                      style={{
                        fontSize: 12,
                        fontWeight: 600,
                        fontVariantNumeric: 'tabular-nums',
                        color: token.colorTextSecondary,
                      }}
                    >
                      {group.total.toLocaleString('id-ID')}
                    </span>
                    {expanded ? (
                      <DownOutlined style={{ fontSize: 10, color: token.colorTextTertiary }} />
                    ) : (
                      <RightOutlined style={{ fontSize: 11, color: token.colorTextTertiary }} />
                    )}
                  </span>
                </Button>

                {expanded && (
                  <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
                    {group.items.map((item) => (
                      <li key={item.table}>
                        <Button
                          type="text"
                          block
                          onClick={() => onOpenItem({ ...item, module: group.module })}
                          style={{
                            height: 'auto',
                            padding: '8px 12px 8px 30px',
                            borderRadius: 0,
                            borderTop: `1px solid ${token.colorBorderSecondary}`,
                            textAlign: 'left',
                          }}
                        >
                          <span
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: 10,
                              width: '100%',
                            }}
                          >
                            <span
                              style={{
                                flex: 1,
                                minWidth: 0,
                                color: token.colorTextSecondary,
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap',
                              }}
                            >
                              {item.label}
                            </span>
                            <span
                              style={{
                                fontWeight: 600,
                                fontVariantNumeric: 'tabular-nums',
                                color: token.colorText,
                              }}
                            >
                              {item.count.toLocaleString('id-ID')}
                            </span>
                            <RightOutlined
                              style={{ fontSize: 10, color: token.colorTextQuaternary }}
                            />
                          </span>
                        </Button>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            )
          })}
        </div>
      )}

      <div style={{ marginTop: 14, fontSize: 12, color: token.colorTextTertiary }}>
        Klik jenis data untuk melihat baris yang terhubung. Hanya menghitung baris yang terikat
        langsung lewat kolom tahun ajaran; data terhapus tidak dihitung.
      </div>
    </div>
  )
}
