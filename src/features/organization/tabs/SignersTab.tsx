import { useMemo } from 'react'
import {
  Alert,
  Button,
  Card,
  Grid,
  Skeleton,
  Space,
  Table,
  Tooltip,
  theme,
  type TableColumnsType,
} from 'antd'
import { ReloadOutlined } from '@ant-design/icons'
import { useTabActions } from '../../../shared/components/ActionsSlot'
import { CardList, CardRow } from '../../../shared/components/CardList'
import {
  buildSignerRows,
  OFFICIAL_DOCUMENTS,
  signerSummary,
  type SignerRow,
} from '../documentSigners'
import type { DocumentSignerOverride, PositionAssignment, StaffPosition } from '../types'

interface SignersTabProps {
  active: boolean
  positions: StaffPosition[]
  assignments: PositionAssignment[]
  overrides: DocumentSignerOverride[]
  loading: boolean
  error: unknown
  canWrite: boolean
  onRetry: () => void
  onConfigure: (row: SignerRow) => void
}

export function SignersTab({
  active,
  positions,
  assignments,
  overrides,
  loading,
  error,
  canWrite,
  onRetry,
  onConfigure,
}: SignersTabProps) {
  const { token } = theme.useToken()
  const screens = Grid.useBreakpoint()
  const isMobile = !screens.md

  const rows = useMemo(
    () => buildSignerRows(OFFICIAL_DOCUMENTS, positions, assignments, overrides),
    [positions, assignments, overrides],
  )
  const summary = useMemo(() => signerSummary(rows), [rows])

  const tabActions = useTabActions(
    active,
    <Space wrap>
      <Tooltip title="Muat ulang">
        <Button
          aria-label="Muat ulang data penanda tangan"
          icon={<ReloadOutlined spin={loading} />}
          onClick={onRetry}
        />
      </Tooltip>
    </Space>,
  )

  if (error) {
    return (
      <div>
        {tabActions}
        <Alert
          type="error"
          showIcon
          message="Data penanda tangan gagal dimuat"
          description={(error as Error)?.message}
          action={
            <Button icon={<ReloadOutlined />} onClick={onRetry}>
              Coba lagi
            </Button>
          }
          style={{ borderRadius: 10 }}
        />
      </div>
    )
  }

  if (loading) {
    return (
      <div>
        {tabActions}
        <Card>
          <Skeleton active paragraph={{ rows: 6 }} />
        </Card>
      </div>
    )
  }

  const columns: TableColumnsType<SignerRow> = [
    {
      title: 'Dokumen Resmi',
      key: 'document',
      render: (_, row) => (
        <div style={{ minWidth: 0 }}>
          <div
            style={{
              fontSize: 13.5,
              fontWeight: 600,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
            title={row.document.label}
          >
            {row.document.label}
          </div>
          <div
            style={{
              fontSize: 12,
              color: token.colorTextTertiary,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
            title={row.document.context}
          >
            {row.document.context}
          </div>
        </div>
      ),
    },
    {
      title: 'Jabatan & Pemegang',
      key: 'holder',
      render: (_, row) => (
        <div style={{ minWidth: 0 }}>
          <div
            style={{
              fontSize: 13.5,
              fontWeight: row.holder ? 600 : 400,
              color: row.holder ? token.colorText : token.colorTextSecondary,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
            title={row.holder?.employees?.name ?? 'Belum ada pemegang utama'}
          >
            {row.holder?.employees?.name ?? 'Belum ada pemegang utama'}
          </div>
          <div
            style={{
              fontSize: 12,
              color: token.colorTextTertiary,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
            title={row.position?.label ?? 'Belum dipetakan'}
          >
            {row.position?.label ?? 'Belum dipetakan'}
          </div>
        </div>
      ),
    },
    {
      title: 'Nomor SK',
      key: 'decree',
      width: 170,
      render: (_, row) =>
        row.decreeNo ? (
          <span
            style={{
              display: 'block',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
            title={row.decreeNo}
          >
            {row.decreeNo}
          </span>
        ) : (
          <span style={{ color: token.colorWarningText }}>Belum diisi</span>
        ),
    },
    {
      title: 'Spesimen TTD',
      key: 'specimen',
      width: 145,
      responsive: ['lg'],
      render: (_, row) =>
        row.hasSpecimen ? (
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <span
              aria-hidden="true"
              style={{
                width: 7,
                height: 7,
                borderRadius: '50%',
                background: token.colorSuccess,
                flexShrink: 0,
              }}
            />
            <span style={{ color: token.colorSuccessText, fontSize: 13 }}>Terunggah</span>
          </span>
        ) : (
          <span style={{ color: token.colorTextTertiary, fontSize: 13 }}>Belum ada</span>
        ),
    },
    {
      title: 'Aksi',
      key: 'actions',
      width: 160,
      align: 'right',
      render: (_, row) =>
        canWrite ? (
          <Button size="small" onClick={() => onConfigure(row)}>
            {row.actionLabel}
          </Button>
        ) : (
          <span style={{ color: token.colorTextQuaternary }}>-</span>
        ),
    },
  ]

  return (
    <div>
      {tabActions}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          padding: '10px 14px',
          marginBottom: 14,
          borderRadius: 10,
          border: `1px solid ${token.colorBorderSecondary}`,
          background: token.colorFillQuaternary,
          fontSize: 13,
          color: token.colorTextSecondary,
        }}
      >
        <span>
          <strong style={{ color: token.colorText }}>{summary.mapped}</strong> dokumen resmi
          terpetakan · <strong style={{ color: token.colorText }}>{summary.specimens}</strong>{' '}
          spesimen TTD aktif
        </span>
        {summary.missingDecree > 0 && (
          <span style={{ color: token.colorWarningText }}>
            {summary.missingDecree} jabatan penanda tangan belum memiliki Nomor SK
          </span>
        )}
      </div>

      {isMobile ? (
        <CardList<SignerRow>
          items={rows}
          getKey={(row) => row.document.key}
          emptyText="Belum ada dokumen resmi terpetakan"
          renderRow={(row) => (
            <CardRow
              title={row.document.label}
              subtitle={row.document.context}
              fields={[
                {
                  label: 'Pemegang',
                  value: row.holder?.employees?.name ?? 'Belum ada pemegang utama',
                },
                { label: 'Jabatan', value: row.position?.label ?? 'Belum dipetakan' },
                {
                  label: 'Nomor SK',
                  value: (
                    <span style={{ color: row.decreeNo ? undefined : token.colorWarningText }}>
                      {row.decreeNo ?? 'Belum diisi'}
                    </span>
                  ),
                },
                {
                  label: 'Spesimen TTD',
                  value: (
                    <span
                      style={{
                        color: row.hasSpecimen ? token.colorSuccessText : token.colorTextTertiary,
                      }}
                    >
                      {row.hasSpecimen ? 'Terunggah' : 'Belum ada'}
                    </span>
                  ),
                },
              ]}
              actions={
                canWrite ? (
                  <Button
                    onClick={() => onConfigure(row)}
                    style={{ minHeight: 44 }}
                  >
                    {row.actionLabel}
                  </Button>
                ) : undefined
              }
            />
          )}
        />
      ) : (
        <Card>
          <Table<SignerRow>
            rowKey={(row) => row.document.key}
            size="middle"
            tableLayout="fixed"
            columns={columns}
            dataSource={rows}
            pagination={false}
            locale={{ emptyText: 'Belum ada dokumen resmi terpetakan' }}
          />
        </Card>
      )}
    </div>
  )
}
