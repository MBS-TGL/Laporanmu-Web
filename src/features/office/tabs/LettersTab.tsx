import { useMemo, useState } from 'react'
import {
  App,
  Button,
  Card,
  Empty,
  Input,
  Popconfirm,
  Select,
  Space,
  Table,
  Tag,
  Tooltip,
  theme,
  type TableColumnsType,
} from 'antd'
import {
  DeleteOutlined,
  FileTextOutlined,
  InboxOutlined,
  PlusOutlined,
  PrinterOutlined,
  ReloadOutlined,
  SearchOutlined,
  SendOutlined,
} from '@ant-design/icons'
import { StatChip } from '../../../shared/components/StatChip'
import { useTabActions } from '../../../shared/components/ActionsSlot'
import { useDebounce } from '../../../shared/hooks/useDebounce'
import { usePermissions } from '../../../shared/hooks/useProfile'
import { useTablePagination } from '../../../shared/hooks/useTablePagination'
import { letterErrorMessage } from '../api'
import { useDeleteLetter, useLetters } from '../hooks'
import { LETTER_GROUP_META, LETTER_GROUP_ORDER, specFor } from '../letters'
import { LetterModal } from '../components/LetterModal'
import { PrintModal } from '../components/PrintModal'
import type { LetterGroup, OfficialLetter } from '../types'

const GROUP_COLOR: Record<LetterGroup, string> = {
  bk: 'rose',
  kedinasan: 'blue',
  akademik: 'purple',
  general: 'default',
}

/**
 * Daftar seluruh surat (keluar + masuk) dari satu arsip.
 * `fixedGroup` dipakai saat komponen ini dipakai dari konteks sempit
 * (tab Surat Resmi di Bimbingan Konseling): tabelnya sama, filternya
 * dikunci, sehingga tidak ada dua daftar surat yang bisa berbeda isi.
 */
export function LettersTab({
  active,
  fixedGroup,
}: {
  active: boolean
  fixedGroup?: LetterGroup
}) {
  const { message } = App.useApp()
  const { token } = theme.useToken()
  const { canWrite, canDelete } = usePermissions()

  const [search, setSearch] = useState('')
  const debouncedSearch = useDebounce(search, 300)
  const [groupFilter, setGroupFilter] = useState<LetterGroup | undefined>(fixedGroup)
  const [directionFilter, setDirectionFilter] = useState<'outgoing' | 'incoming' | undefined>()
  const [printLetter, setPrintLetter] = useState<OfficialLetter | null>(null)
  const [createOpen, setCreateOpen] = useState(false)

  const lettersQuery = useLetters()
  const deleteMutation = useDeleteLetter()
  const letters = useMemo(() => lettersQuery.data ?? [], [lettersQuery.data])

  const filtered = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase()
    return letters.filter((row) => {
      if (groupFilter && row.group_key !== groupFilter) return false
      if (directionFilter && row.direction !== directionFilter) return false
      if (!q) return true
      return [
        row.letter_no,
        row.subject,
        row.recipient ?? '',
        row.sender ?? '',
        row.students?.name ?? '',
        row.students?.registration_code ?? '',
      ]
        .join(' ')
        .toLowerCase()
        .includes(q)
    })
  }, [letters, debouncedSearch, groupFilter, directionFilter])

  const pg = useTablePagination(filtered.length, { label: 'surat', defaultPageSize: 15 })

  const counts = useMemo(() => {
    // Saat dikunci ke satu kelompok, angka mengikuti cakupan yang tampil.
    const scoped =
      fixedGroup === undefined ? letters : letters.filter((row) => row.group_key === fixedGroup)
    return {
      outgoing: scoped.filter((row) => row.direction === 'outgoing').length,
      incoming: scoped.filter((row) => row.direction === 'incoming').length,
      bk: scoped.filter((row) => row.group_key === 'bk').length,
    }
  }, [letters, fixedGroup])

  const columns: TableColumnsType<OfficialLetter> = [
    {
      title: 'Nomor & Tanggal',
      key: 'no',
      width: 210,
      render: (_, row) => (
        <div>
          <span style={{ fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{row.letter_no}</span>
          <div style={{ fontSize: 11.5, color: token.colorTextTertiary }}>
            {formatDate(row.issued_date)}
          </div>
        </div>
      ),
    },
    {
      title: 'Jenis',
      key: 'type',
      width: 190,
      render: (_, row) => (
        <Space size={4} wrap>
          <Tag color={GROUP_COLOR[row.group_key]} style={{ marginInlineEnd: 0 }}>
            {specFor(row.type).label}
          </Tag>
          {row.direction === 'incoming' && (
            <Tag icon={<InboxOutlined />} style={{ marginInlineEnd: 0 }}>
              Masuk
            </Tag>
          )}
        </Space>
      ),
    },
    {
      title: 'Penerima',
      key: 'recipient',
      render: (_, row) =>
        row.students?.name ? (
          <div>
            <span style={{ fontWeight: 600 }}>{row.students.name}</span>
            <div style={{ fontSize: 11.5, color: token.colorTextTertiary }}>
              {row.students.registration_code}
              {row.students.classes?.name ? ` · ${row.students.classes.name}` : ''}
            </div>
          </div>
        ) : (
          row.recipient || <span style={{ color: token.colorTextTertiary }}>—</span>
        ),
    },
    {
      title: 'Perihal',
      dataIndex: 'subject',
      key: 'subject',
      ellipsis: true,
      responsive: ['md'],
    },
    {
      title: 'Aksi',
      key: 'actions',
      width: 100,
      align: 'right',
      render: (_, row) => (
        <Space size={0}>
          <Tooltip title="Cetak surat">
            <Button
              type="text"
              size="small"
              icon={<PrinterOutlined />}
              aria-label={`Cetak surat ${row.letter_no}`}
              onClick={() => setPrintLetter(row)}
            />
          </Tooltip>
          {canDelete && (
            <Popconfirm
              title="Hapus surat ini dari arsip?"
              description="Surat ditandai terhapus. Tautan verifikasi yang sudah dibagikan berhenti berlaku."
              okText="Ya, Hapus"
              okButtonProps={{ danger: true }}
              cancelText="Batal"
              onConfirm={() => {
                deleteMutation
                  .mutateAsync(row.id)
                  .then(() => message.success('Surat dihapus dari arsip'))
                  .catch((err: unknown) => message.error(letterErrorMessage(err)))
              }}
            >
              <Button
                type="text"
                size="small"
                danger
                icon={<DeleteOutlined />}
                aria-label={`Hapus surat ${row.letter_no}`}
              />
            </Popconfirm>
          )}
        </Space>
      ),
    },
  ]

  const tabActions = useTabActions(
    active,
    <Space wrap>
      <Tooltip title="Muat ulang">
        <Button icon={<ReloadOutlined spin={lettersQuery.isFetching} />} onClick={() => void lettersQuery.refetch()} />
      </Tooltip>
      {canWrite && (
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setCreateOpen(true)}>
          Terbitkan Surat
        </Button>
      )}
    </Space>,
  )

  return (
    <div>
      {tabActions}

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
        <StatChip
          icon={<SendOutlined />}
          label="Surat Keluar"
          value={counts.outgoing}
          color="indigo"
          loading={lettersQuery.isPending}
          active={directionFilter === 'outgoing'}
          onClick={() => setDirectionFilter(directionFilter === 'outgoing' ? undefined : 'outgoing')}
        />
        <StatChip
          icon={<InboxOutlined />}
          label="Surat Masuk"
          value={counts.incoming}
          color="sky"
          loading={lettersQuery.isPending}
          active={directionFilter === 'incoming'}
          onClick={() => setDirectionFilter(directionFilter === 'incoming' ? undefined : 'incoming')}
        />
        {fixedGroup === undefined && (
          <StatChip
            icon={<FileTextOutlined />}
            label="Surat BK"
            value={counts.bk}
            color="rose"
            loading={lettersQuery.isPending}
            active={groupFilter === 'bk'}
            onClick={() => setGroupFilter(groupFilter === 'bk' ? undefined : 'bk')}
          />
        )}
      </div>

      <Card>
        <div style={{ display: 'flex', gap: 12, marginBottom: 14, flexWrap: 'wrap' }}>
          <Input
            placeholder="Cari nomor, perihal, nama santri, atau penerima"
            prefix={<SearchOutlined />}
            allowClear
            value={search}
            onChange={(event) => {
              setSearch(event.target.value)
              pg.setPage(1)
            }}
            style={{ maxWidth: 340 }}
          />
          {fixedGroup === undefined && (
            <Select
              placeholder="Kelompok surat"
              allowClear
              style={{ width: 200 }}
              value={groupFilter}
              onChange={(value) => {
                setGroupFilter(value ?? undefined)
                pg.setPage(1)
              }}
              options={LETTER_GROUP_ORDER.map((key) => ({
                value: key,
                label: LETTER_GROUP_META[key].label,
              }))}
            />
          )}
        </div>

        <Table<OfficialLetter>
          rowKey="id"
          size="middle"
          columns={columns}
          dataSource={filtered}
          loading={lettersQuery.isPending}
          scroll={{ x: 'max-content' }}
          pagination={pg.pagination}
          locale={{
            emptyText: (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description={
                  letters.length > 0
                    ? 'Tidak ada surat yang cocok dengan filter'
                    : 'Belum ada surat terbit. Mulai dari Terbitkan Surat.'
                }
              />
            ),
          }}
        />
      </Card>

      <LetterModal open={createOpen} onClose={() => setCreateOpen(false)} />

      <PrintModal
        open={printLetter !== null}
        letter={printLetter}
        onClose={() => setPrintLetter(null)}
      />
    </div>
  )
}

function formatDate(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })
}
