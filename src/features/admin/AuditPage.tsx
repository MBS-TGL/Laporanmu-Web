import { useEffect, useMemo, useState } from 'react'
import {
  App,
  Button,
  Card,
  Col,
  Input,
  Row,
  Select,
  Space,
  Table,
  Tag,
  Typography,
  type TableColumnsType,
} from 'antd'
import { DownloadOutlined, ReloadOutlined } from '@ant-design/icons'
import { useSearchParams } from 'react-router-dom'
import dayjs from 'dayjs'
import { useAuditLogs, useProfiles } from './hooks'
import { fetchAuditLogsForExport, TABLE_LABELS } from './api'
import { logAudit } from '../../shared/utils/auditLogger'
import { useDebounce } from '../../shared/hooks/useDebounce'
import { useShortcuts, type ShortcutItem } from '../../shared/hooks/useShortcuts'
import { downloadCsv } from '../../shared/utils/csv'
import { ShortcutsModal } from '../../shared/components/ShortcutsModal'
import type { AuditLog } from './types'

const ACTION_OPTIONS = [
  { value: 'INSERT', label: 'Tambah' },
  { value: 'UPDATE', label: 'Ubah' },
  { value: 'DELETE', label: 'Hapus' },
  { value: 'SYNC', label: 'Sinkron' },
  { value: 'EXPORT', label: 'Ekspor' },
]

const ACTION_COLOR: Record<string, string> = {
  INSERT: 'green',
  UPDATE: 'blue',
  DELETE: 'red',
  SYNC: 'purple',
  EXPORT: 'orange',
  LOGIN: 'geekblue',
  LOGOUT: 'default',
  EXECUTE: 'geekblue',
  BROADCAST: 'cyan',
}

export function AuditPage() {
  const { message } = App.useApp()
  const [searchParams, setSearchParams] = useSearchParams()
  const action = searchParams.get('action') ?? undefined
  const tableName = searchParams.get('table') ?? undefined
  const userId = searchParams.get('user') ?? undefined
  const recordId = searchParams.get('record_id') ?? undefined
  const search = searchParams.get('q') ?? ''
  const fromDate = searchParams.get('from') ?? undefined
  const toDate = searchParams.get('to') ?? undefined
  const page = Number(searchParams.get('p') ?? '1') || 1
  const pageSize = 20

  const applyFilters = (updates: Record<string, string | undefined>) => {
    const sp = new URLSearchParams(searchParams)
    for (const [k, v] of Object.entries(updates)) {
      if (!v) sp.delete(k)
      else sp.set(k, v)
    }
    sp.delete('p')
    setSearchParams(sp, { replace: true })
  }
  const setPage = (p: number) => {
    const sp = new URLSearchParams(searchParams)
    if (p <= 1) sp.delete('p')
    else sp.set('p', String(p))
    setSearchParams(sp, { replace: true })
  }

  const [searchInput, setSearchInput] = useState(search)
  const debouncedSearch = useDebounce(searchInput)
  useEffect(() => {
    setSearchInput(search)
  }, [search])
  useEffect(() => {
    if ((debouncedSearch || undefined) !== (search || undefined)) {
      applyFilters({ q: debouncedSearch || undefined })
    }
  }, [debouncedSearch])

  const profilesQuery = useProfiles()
  const profiles = useMemo(() => profilesQuery.data ?? [], [profilesQuery.data])

  const logsQuery = useAuditLogs({
    action,
    tableName,
    userId,
    recordId,
    search: search || undefined,
    from: fromDate,
    to: toDate,
    page,
    pageSize,
  })

  const columns: TableColumnsType<AuditLog> = useMemo(
    () => [
      {
        title: 'Waktu',
        dataIndex: 'created_at',
        key: 'created_at',
        width: 130,
        render: (v: string) => dayjs(v).format('DD/MM/YYYY HH:mm'),
      },
      {
        title: 'Aksi',
        key: 'action',
        width: 100,
        render: (_, l) => <Tag color={ACTION_COLOR[l.action] ?? 'default'}>{l.action}</Tag>,
      },
      {
        title: 'Subjek',
        key: 'subject',
        render: (_, l) => (
          <div>
            <Typography.Text style={{ fontSize: 13 }}>
              {l.table_name ? (TABLE_LABELS[l.table_name] ?? l.table_name) : '—'}
            </Typography.Text>
            {l.record_id && (
              <div>
                <Typography.Text type="secondary" style={{ fontSize: 11 }}>
                  {l.record_id.slice(0, 8)}…
                </Typography.Text>
              </div>
            )}
          </div>
        ),
      },
      {
        title: 'Pelaku',
        key: 'actor',
        width: 170,
        render: (_, l) => (
          <div>
            <Typography.Text style={{ fontSize: 13 }}>{l.actor_name ?? 'Sistem'}</Typography.Text>
            {l.actor_role && (
              <div>
                <Typography.Text type="secondary" style={{ fontSize: 11 }}>
                  {l.actor_role}
                </Typography.Text>
              </div>
            )}
          </div>
        ),
      },
      { title: 'Sumber', dataIndex: 'source', key: 'source', width: 110, render: (v: string) => <Tag>{v}</Tag> },
    ],
    [],
  )

  const expandedRowRender = (l: AuditLog) => {
    const isPairUpdate = l.old_data != null && l.new_data != null
    return (
      <div style={{ padding: 8 }}>
        <Typography.Text strong style={{ fontSize: 12 }}>
          Detail Forensik
        </Typography.Text>
        <div style={{ display: 'flex', gap: 24, flexWrap: 'wrap', margin: '6px 0 10px' }}>
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            IP: {l.ip_address ?? '—'}
          </Typography.Text>
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            URL: {l.url ?? '—'}
          </Typography.Text>
        </div>
        {l.user_agent && (
          <div style={{ marginBottom: 10 }}>
            <Typography.Text type="secondary" style={{ fontSize: 11 }}>
              User Agent
            </Typography.Text>
            <Typography.Paragraph style={{ fontSize: 11.5, marginBottom: 0, maxWidth: 640 }}>
              {l.user_agent}
            </Typography.Paragraph>
          </div>
        )}
        {isPairUpdate ? (
          <>
            <Typography.Text strong style={{ fontSize: 12 }}>
              Perubahan Data
            </Typography.Text>
            <div style={{ marginTop: 6 }}>{JSON.stringify(l.old_data)}</div>
            <div style={{ marginTop: 6 }}>{JSON.stringify(l.new_data)}</div>
          </>
        ) : (
          <>
            {l.old_data && (
              <div>
                <Typography.Text strong style={{ fontSize: 12 }}>Data Lama</Typography.Text>
                <pre>{JSON.stringify(l.old_data)}</pre>
              </div>
            )}
            {l.new_data && (
              <div>
                <Typography.Text strong style={{ fontSize: 12 }}>Data Baru</Typography.Text>
                <pre>{JSON.stringify(l.new_data)}</pre>
              </div>
            )}
          </>
        )}
        {!l.old_data && !l.new_data && (
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            Tidak ada snapshot data untuk entri ini.
          </Typography.Text>
        )}
      </div>
    )
  }

  const total = logsQuery.data?.total ?? 0
  const [exporting, setExporting] = useState(false)

  const handleExport = async () => {
    setExporting(true)
    try {
      const rows = await fetchAuditLogsForExport({
        action,
        tableName,
        userId,
        search: search || undefined,
        from: fromDate,
        to: toDate,
      })
      downloadCsv(
        `audit-log-${dayjs().format('YYYY-MM-DD')}.csv`,
        ['Waktu', 'Aksi', 'Sumber', 'Tabel', 'Record ID', 'Pelaku', 'Role', 'IP', 'URL'],
        rows.map((l) => [
          dayjs(l.created_at).format('DD/MM/YYYY HH:mm'),
          l.action,
          l.source,
          l.table_name ? (TABLE_LABELS[l.table_name] ?? l.table_name) : '',
          l.record_id,
          l.actor_name,
          l.actor_role,
          l.ip_address,
          l.url,
        ]),
      )
      void logAudit({
        action: 'EXPORT',
        source: 'SECURITY',
        tableName: 'audit_logs',
        newData: { rows: rows.length, format: 'csv' },
      })
      message.success(`${rows.length} entri diekspor ke CSV`)
    } catch (err) {
      message.error(err instanceof Error ? err.message : 'Gagal mengekspor audit log')
    } finally {
      setExporting(false)
    }
  }

  const shortcutItems = useMemo<ShortcutItem[]>(
    () => [
      {
        keys: ['R'],
        label: 'Segarkan logs',
        group: 'Aksi',
        icon: <ReloadOutlined />,
        run: () => void logsQuery.refetch(),
      },
    ],
    [logsQuery],
  )
  const shortcuts = useShortcuts({ items: shortcutItems })

  return (
    <div>
      <Card>
        <Row gutter={[12, 12]}>
          <Col xs={24} sm={12} lg={6}>
            <Input
              placeholder="Cari pelaku / tabel / aksi"
              allowClear
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
            />
          </Col>
          <Col xs={12} sm={6} lg={4}>
            <Select
              placeholder="Aksi"
              allowClear
              style={{ width: '100%' }}
              value={action}
              onChange={(v) => applyFilters({ action: v ?? undefined })}
              options={ACTION_OPTIONS}
            />
          </Col>
          <Col xs={12} sm={6} lg={4}>
            <Select
              placeholder="Tabel"
              allowClear
              style={{ width: '100%' }}
              value={tableName}
              onChange={(v) => applyFilters({ table: v ?? undefined })}
              options={Object.entries(TABLE_LABELS).map(([value, label]) => ({ value, label }))}
            />
          </Col>
          <Col xs={12} sm={6} lg={6}>
            <Select
              placeholder="Pengguna (pelaku)"
              allowClear
              style={{ width: '100%' }}
              value={userId}
              onChange={(v) => applyFilters({ user: v ?? undefined })}
              loading={profilesQuery.isLoading}
              options={profiles.map((p) => ({ value: p.id, label: `${p.name} (${p.email})` }))}
            />
          </Col>
          <Col xs={12} sm={6} lg={4}>
            <Input
              placeholder="Record ID (deep-link)"
              allowClear
              style={{ width: '100%' }}
              value={recordId ?? ''}
              onChange={(e) => applyFilters({ recordId: e.target.value.trim() || undefined })}
            />
          </Col>
        </Row>
      </Card>
      <Card>
        <Row gutter={[12, 12]}>
          <Col xs={24} sm={12} lg={6}>
            <Input
              placeholder="Cari pelaku / tabel / aksi"
              allowClear
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
            />
          </Col>
          <Col xs={12} sm={6} lg={4}>
            <Select
              placeholder="Aksi"
              allowClear
              style={{ width: '100%' }}
              value={action}
              onChange={(v) => applyFilters({ action: v ?? undefined })}
              options={ACTION_OPTIONS}
            />
          </Col>
          <Col xs={12} sm={6} lg={4}>
            <Select
              placeholder="Tabel"
              allowClear
              style={{ width: '100%' }}
              value={tableName}
              onChange={(v) => applyFilters({ table: v ?? undefined })}
              options={Object.entries(TABLE_LABELS).map(([value, label]) => ({ value, label }))}
            />
          </Col>
          <Col xs={12} sm={6} lg={6}>
            <Select
              placeholder="Pengguna (pelaku)"
              allowClear
              style={{ width: '100%' }}
              value={userId}
              onChange={(v) => applyFilters({ user: v ?? undefined })}
              loading={profilesQuery.isLoading}
              options={profiles.map((p) => ({ value: p.id, label: `${p.name} (${p.email})` }))}
            />
          </Col>
          <Col xs={12} sm={6} lg={4}>
            <Input
              placeholder="Record ID (deep-link)"
              allowClear
              style={{ width: '100%' }}
              value={recordId ?? ''}
              onChange={(e) => applyFilters({ recordId: e.target.value.trim() || undefined })}
            />
          </Col>
        </Row>
      </Card>

      <Space direction="vertical" size="middle" style={{ width: '100%', marginTop: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <Typography.Text type="secondary" style={{ fontSize: 12.5 }}>
            Total {total} entri
          </Typography.Text>
          <Button
            size="small"
            icon={<DownloadOutlined />}
            loading={exporting}
            disabled={total === 0}
            onClick={() => void handleExport()}
          >
            Ekspor CSV
          </Button>
        </div>
        <Space style={{ marginTop: 8 }}>
          <ShortcutsModal open={shortcuts.isOpen} onClose={shortcuts.close} sections={shortcuts.sections} />
        </Space>
      </Space>

      <Table<AuditLog>
        rowKey="id"
        columns={columns}
        dataSource={logsQuery.data?.data ?? []}
        loading={logsQuery.isLoading}
        locale={{ emptyText: 'Belum ada aktivitas tercatat' }}
        expandable={{
          expandedRowRender,
          rowExpandable: () => true,
        }}
        pagination={{
          current: page,
          pageSize,
          total,
          showSizeChanger: false,
          onChange: setPage,
        }}
        scroll={{ x: true }}
      />
    </div>
  )
}