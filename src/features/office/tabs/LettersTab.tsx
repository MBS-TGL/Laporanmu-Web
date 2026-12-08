import { useMemo, useState } from 'react'
import {
  App,
  Button,
  Card,
  Empty,
  Grid,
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
import { usePermissions } from '../../../shared/hooks/useProfile'
import { useTablePagination } from '../../../shared/hooks/useTablePagination'
import { useSearchField, useUrlView } from '../../../shared/view/useUrlView'
import { LETTERS_CODEC, LETTERS_VIEW_PARAMS } from '../lettersView'
import { letterErrorMessage } from '../api'
import { useDeleteLetter, useLetters } from '../hooks'
import { LETTER_GROUP_META, LETTER_GROUP_ORDER, specFor } from '../letters'
import { LetterModal } from '../components/LetterModal'
import { LettersListMobile } from '../components/LettersListMobile'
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
  const screens = Grid.useBreakpoint()

  // Filter hidup di URL (docs/UI-PATTERN.md §11). Saat `fixedGroup` diberikan
  // (tab Surat Resmi BK), kelompok dikunci pemanggil dan URL-nya diabaikan.
  const { view, setView } = useUrlView(LETTERS_CODEC, {
    ownedParams: LETTERS_VIEW_PARAMS,
    persistKey: 'office-letters-view',
  })
  const { search, setSearch } = useSearchField(view.search, setView)
  const groupFilter = fixedGroup ?? (view.group || undefined)
  const directionFilter = view.direction || undefined
  const [printLetter, setPrintLetter] = useState<OfficialLetter | null>(null)
  const [createOpen, setCreateOpen] = useState(false)

  const lettersQuery = useLetters()
  const deleteMutation = useDeleteLetter()
  const letters = useMemo(() => lettersQuery.data ?? [], [lettersQuery.data])

  const filtered = useMemo(() => {
    const q = view.search.trim().toLowerCase()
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
  }, [letters, view.search, groupFilter, directionFilter])

  const pg = useTablePagination(filtered.length, {
    label: 'surat',
    defaultPageSize: 15,
    page: view.page,
    onPageChange: (page) => setView({ page }),
  })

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

  // Satu handler untuk tabel dan kartu: konfirmasi dan pesan tidak boleh
  // punya dua implementasi yang bisa menyimpang.
  const handleDelete = (row: OfficialLetter) => {
    deleteMutation
      .mutateAsync(row.id)
      .then(() => message.success('Surat dihapus dari arsip'))
      .catch((err: unknown) => message.error(letterErrorMessage(err)))
  }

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
              onConfirm={() => handleDelete(row)}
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
          onClick={() => setView({ direction: directionFilter === 'outgoing' ? '' : 'outgoing', page: 1 })}
        />
        <StatChip
          icon={<InboxOutlined />}
          label="Surat Masuk"
          value={counts.incoming}
          color="sky"
          loading={lettersQuery.isPending}
          active={directionFilter === 'incoming'}
          onClick={() => setView({ direction: directionFilter === 'incoming' ? '' : 'incoming', page: 1 })}
        />
        {fixedGroup === undefined && (
          <StatChip
            icon={<FileTextOutlined />}
            label="Surat BK"
            value={counts.bk}
            color="rose"
            loading={lettersQuery.isPending}
            active={groupFilter === 'bk'}
            onClick={() => setView({ group: groupFilter === 'bk' ? '' : 'bk', page: 1 })}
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
            onChange={(event) => setSearch(event.target.value)}
            style={{ maxWidth: 340 }}
          />
          {fixedGroup === undefined && (
            <Select
              placeholder="Kelompok surat"
              allowClear
              style={{ width: 200 }}
              value={groupFilter}
              onChange={(value) => setView({ group: value ?? '', page: 1 })}
              options={LETTER_GROUP_ORDER.map((key) => ({
                value: key,
                label: LETTER_GROUP_META[key].label,
              }))}
            />
          )}
        </div>

        {screens.md === false ? (
          <LettersListMobile
            rows={filtered}
            loading={lettersQuery.isPending}
            canDelete={canDelete}
            hasFilters={Boolean(view.search.trim() || groupFilter || directionFilter)}
            page={pg.page}
            pageSize={pg.pageSize}
            onPageChange={pg.setPage}
            onPrint={setPrintLetter}
            onDelete={handleDelete}
          />
        ) : (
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
        )}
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
