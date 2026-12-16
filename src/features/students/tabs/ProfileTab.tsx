import {
  Button,
  Empty,
  Pagination,
  Table,
  Tag,
  Tooltip,
  Typography,
  theme,
  type TableColumnsType,
  type TablePaginationConfig,
  type TableProps,
} from 'antd'
import { EditOutlined } from '@ant-design/icons'
import { StudentName } from '../../../shared/components/StudentName'
import { ALUMNI_STATUS_META, type ProfileRow } from '../tracerTypes'

// AntD mengizinkan `pagination={false}`; kartu mobile butuh nilainya, jadi
// dipersempit di satu tempat.
const paginationConfig = (
  p: TableProps<ProfileRow>['pagination'],
): TablePaginationConfig | null => (p && typeof p === 'object' ? p : null)

interface ProfileTabProps {
  rows: ProfileRow[]
  loading: boolean
  isError: boolean
  errorMessage?: string
  canWrite: boolean
  isMobile: boolean
  pagination: TableProps<ProfileRow>['pagination']
  totalRows: number
  hasActiveFilter: boolean
  onEdit: (row: ProfileRow) => void
  onClearFilters: () => void
}

const statusMeta = (row: ProfileRow) =>
  // Baris dari DB bisa berisi status lama: jangan percaya, `meta.label` pada
  // undefined akan melempar galat.
  ALUMNI_STATUS_META[row.profile?.current_status ?? 'unknown'] ?? ALUMNI_STATUS_META.unknown

/** Teks kosong yang jujur: gagal memuat bukan "belum ada data". */
function emptyDescription(isError: boolean, hasActiveFilter: boolean) {
  if (isError) return 'Gagal memuat data tracer. Periksa koneksi atau hak akses'
  if (hasActiveFilter) return 'Tidak ada alumni yang cocok dengan filter'
  return 'Belum ada alumni lulus'
}

/**
 * Daftar alumni dengan status setelah lulus. Presentasional saja: seluruh
 * state (pencarian, filter, pagination) hidup di `TracerPage`, pola yang sama
 * dengan `AlumniTab` dan `WaliTab`.
 */
export function ProfileTab({
  rows,
  loading,
  isError,
  errorMessage,
  canWrite,
  isMobile,
  pagination,
  totalRows,
  hasActiveFilter,
  onEdit,
  onClearFilters,
}: ProfileTabProps) {
  const { token } = theme.useToken()
  const pg = paginationConfig(pagination)

  const columns: TableColumnsType<ProfileRow> = [
    {
      title: 'Alumni',
      key: 'name',
      render: (_v, row) => (
        <div style={{ minWidth: 0 }}>
          <StudentName name={row.student.name} onClick={canWrite ? () => onEdit(row) : undefined} />
          <Typography.Text
            type="secondary"
            style={{ fontSize: 11.5, display: 'block', marginTop: 2 }}
          >
            {row.student.registration_code}
            {row.student.graduation_year ? ` · lulus ${row.student.graduation_year}` : ''}
            {row.student.level ? ` · ${row.student.level}` : ''}
          </Typography.Text>
        </div>
      ),
    },
    {
      title: 'Kegiatan',
      key: 'status',
      width: 150,
      render: (_v, row) => {
        if (!row.profile) return <Typography.Text type="secondary">Belum diisi</Typography.Text>
        const meta = statusMeta(row)
        return <Tag color={meta.color}>{meta.label}</Tag>
      },
    },
    {
      title: 'Institusi',
      key: 'institution',
      render: (_v, row) =>
        row.profile?.institution ? (
          <div style={{ minWidth: 0 }}>
            <Typography.Text style={{ fontSize: 13 }}>{row.profile.institution}</Typography.Text>
            {row.profile.program && (
              <Typography.Text type="secondary" style={{ fontSize: 11.5, display: 'block' }}>
                {row.profile.program}
              </Typography.Text>
            )}
          </div>
        ) : (
          <span style={{ color: token.colorTextQuaternary }}>-</span>
        ),
    },
    {
      title: 'Kota',
      key: 'city',
      width: 140,
      responsive: ['lg'],
      render: (_v, row) =>
        row.profile?.city ? (
          <Typography.Text style={{ fontSize: 13 }}>{row.profile.city}</Typography.Text>
        ) : (
          <span style={{ color: token.colorTextQuaternary }}>-</span>
        ),
    },
    {
      title: 'Aksi',
      key: 'actions',
      width: 80,
      align: 'right',
      responsive: ['md'],
      render: (_v, row) =>
        canWrite ? (
          <Tooltip title={`Ubah profil ${row.student.name}`}>
            <Button
              type="text"
              aria-label={`Ubah profil ${row.student.name}`}
              icon={<EditOutlined />}
              onClick={() => onEdit(row)}
            />
          </Tooltip>
        ) : null,
    },
  ]

  if (isMobile) {
    if (!loading && rows.length === 0) {
      return (
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description={emptyDescription(isError, hasActiveFilter)}
        />
      )
    }
    return (
      <div style={{ display: 'grid', gap: 10 }}>
        {rows.map((row) => {
          const meta = statusMeta(row)
          return (
            <div
              key={row.student.id}
              style={{
                padding: 12,
                border: `1px solid ${token.colorBorderSecondary}`,
                borderRadius: 10,
                background: token.colorBgContainer,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  flexWrap: 'wrap',
                  minHeight: 44,
                }}
              >
                <StudentName
                  name={row.student.name}
                  onClick={canWrite ? () => onEdit(row) : undefined}
                  style={{ fontSize: 15 }}
                />
                {row.profile ? (
                  <Tag color={meta.color} style={{ marginInlineEnd: 0 }}>
                    {meta.label}
                  </Tag>
                ) : (
                  <Tag style={{ marginInlineEnd: 0 }}>Belum diisi</Tag>
                )}
              </div>
              <div style={{ fontSize: 12, color: token.colorTextTertiary, marginTop: 2 }}>
                {row.student.registration_code}
                {row.student.graduation_year ? ` · lulus ${row.student.graduation_year}` : ''}
                {row.student.level ? ` · ${row.student.level}` : ''}
              </div>
              {row.profile?.institution && (
                <div style={{ fontSize: 13, marginTop: 6, color: token.colorText }}>
                  {row.profile.institution}
                  {row.profile.program ? ` · ${row.profile.program}` : ''}
                </div>
              )}
              {row.profile?.city && (
                <div style={{ fontSize: 12, color: token.colorTextSecondary, marginTop: 2 }}>
                  {row.profile.city}
                </div>
              )}
              {canWrite && (
                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                  <Button
                    type="text"
                    icon={<EditOutlined />}
                    aria-label={`Ubah profil ${row.student.name}`}
                    onClick={() => onEdit(row)}
                    style={{ minWidth: 44, height: 44 }}
                  >
                    Ubah
                  </Button>
                </div>
              )}
            </div>
          )
        })}
        {/* Kartu tidak membawa pagination sendiri: tanpa kontrol ini hanya
            halaman pertama yang bisa dijangkau di ponsel. */}
        {pg && (pg.total ?? 0) > (pg.pageSize ?? 10) && (
          <Pagination
            current={pg.current}
            pageSize={pg.pageSize}
            total={pg.total}
            simple
            onChange={(page, size) => {
              if (size !== pg.pageSize) pg.onChange?.(1, size)
              else pg.onChange?.(page, size)
            }}
            style={{ display: 'flex', justifyContent: 'center', marginTop: 14 }}
          />
        )}
      </div>
    )
  }

  return (
    <Table<ProfileRow>
      rowKey={(r) => r.student.id}
      columns={columns}
      dataSource={rows}
      loading={loading}
      pagination={pagination}
      scroll={{ x: true }}
      locale={{
        emptyText: (
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description={
              <div>
                <div>{emptyDescription(isError, hasActiveFilter)}</div>
                {errorMessage && (
                  <div style={{ fontSize: 12.5, color: token.colorTextTertiary, marginTop: 4 }}>
                    {errorMessage}
                  </div>
                )}
                {totalRows === 0 && hasActiveFilter && (
                  <Button size="small" onClick={onClearFilters} style={{ marginTop: 10 }}>
                    Reset filter
                  </Button>
                )}
              </div>
            }
          />
        ),
      }}
    />
  )
}
