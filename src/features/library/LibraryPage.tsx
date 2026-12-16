import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  App,
  Button,
  Card,
  Empty,
  Grid,
  Input,
  Pagination,
  Popconfirm,
  Segmented,
  Select,
  Space,
  Table,
  Tag,
  Tooltip,
  type InputRef,
  type TableColumnsType,
} from 'antd'
import {
  BellOutlined,
  BookOutlined,
  CheckCircleOutlined,
  DeleteOutlined,
  EditOutlined,
  ExportOutlined,
  ImportOutlined,
  PlusOutlined,
  QuestionCircleOutlined,
  SearchOutlined,
  SyncOutlined,
  UndoOutlined,
} from '@ant-design/icons'
import dayjs from 'dayjs'
import { PageHeader } from '../../shared/components/PageHeader'
import { TabBar } from '../../shared/components/TabBar'
import { ShortcutsModal } from '../../shared/components/ShortcutsModal'
import { StatChip } from '../../shared/components/StatChip'
import { StatusTag } from '../../shared/components/StatusTag'
import { YearSelect } from '../../shared/components/YearSelect'
import { useActiveYear } from '../../shared/hooks/useActiveYear'
import { useDebounce } from '../../shared/hooks/useDebounce'
import { useShortcuts, type ShortcutItem } from '../../shared/hooks/useShortcuts'
import { usePermissions } from '../../shared/hooks/useProfile'
import { useTablePagination } from '../../shared/hooks/useTablePagination'
import {
  useBooks,
  useCreateBook,
  useCreateLoan,
  useDeleteBook,
  useDeleteLoan,
  useLoans,
  useReturnLoan,
  useUpdateBook,
} from './hooks'
import { BookForm } from './components/BookForm'
import { LoanModal } from './components/LoanModal'
import { BookListMobile, LoanListMobile } from './components/LibraryListsMobile'
import { FinesTab } from './components/FinesTab'
import { ReservationsTab } from './components/ReservationsTab'
import type { Book, BookFormValues, BookLoan, LoanFormValues, LoanView } from './types'
import { RETURN_CONDITION_LABEL } from './types'
import { useStudentDetail } from '../students/useStudentDetail'
import { ExportModal } from '../../shared/export/ExportModal'
import { sendOverdueReminder } from './waAuto'
import { LOAN_STATUS_META, loanStatus } from './meta'
import { useUrlView, useSearchField } from '../../shared/view/useUrlView'
import { useUrlTab } from '../../shared/hooks/useUrlTab'
import { LIBRARY_CODEC, LIBRARY_VIEW_PARAMS } from './libraryView'

const STATUS_META = LOAN_STATUS_META

export function LibraryPage() {
  const { open: openStudentDetail } = useStudentDetail()
  const { message } = App.useApp()
  const screens = Grid.useBreakpoint()
  const isMobile = !screens.md
  const { canWrite, canDelete } = usePermissions()

  // ---- Filter: hidup di URL (refresh & tautan bersama menghasilkan daftar yang sama) ----
  const { view: libView, setView: setLibView, clearView: clearLibView } = useUrlView(LIBRARY_CODEC, {
    persistKey: 'library_view',
    ownedParams: LIBRARY_VIEW_PARAMS,
  })
  const { search: bookSearch, setSearch: setBookSearchRaw } = useSearchField(libView.search, setLibView)
  const setBookSearch = useCallback((next: string) => setBookSearchRaw(next), [setBookSearchRaw])
  const debouncedBookSearch = useDebounce(bookSearch, 300)
  const category = libView.category || undefined
  const setCategory = useCallback((next: string | undefined) => setLibView({ category: next ?? '' }), [setLibView])

  // ---- Peminjaman ----
  // Tab Peminjaman punya kotak pencarian sendiri, jadi kuncinya juga sendiri
  // (`qcari`): kalau keduanya memakai `q`, mengetik di satu tab akan
  // menimpa pencarian tab lain.
  const [loanInput, setLoanInput] = useState(libView.loanSearch)
  const loanSearch = loanInput
  const setLoanSearch = setLoanInput
  const debouncedLoanSearch = useDebounce(loanSearch, 300)
  useEffect(() => {
    if (debouncedLoanSearch === libView.loanSearch) return
    setLibView({ loanSearch: debouncedLoanSearch })
  }, [debouncedLoanSearch, libView.loanSearch, setLibView])
  // Nilai dari URL (chip, tombol kembali) masuk kembali ke input.
  const [syncedLoan, setSyncedLoan] = useState(libView.loanSearch)
  if (libView.loanSearch !== syncedLoan) {
    setSyncedLoan(libView.loanSearch)
    if (libView.loanSearch !== loanInput) setLoanInput(libView.loanSearch)
  }
  const loanView = libView.loanView
  const setLoanView = useCallback((next: LoanView) => setLibView({ loanView: next }), [setLibView])

  const { tab, setTab } = useUrlTab('books', { keys: ['books', 'loans', 'fines', 'reservations'] })
  const [visited, setVisited] = useState<string[]>([tab])
  if (!visited.includes(tab)) setVisited([...visited, tab])
  const [bookFormOpen, setBookFormOpen] = useState(false)
  const [editingBook, setEditingBook] = useState<Book | null>(null)
  const [loanOpen, setLoanOpen] = useState(false)
  const [exportBooksOpen, setExportBooksOpen] = useState(false)
  const [exportLoansOpen, setExportLoansOpen] = useState(false)
  const searchRef = useRef<InputRef>(null)

  const booksQuery = useBooks()
  const { year, years, setYear } = useActiveYear()
  const loansQuery = useLoans(year?.id)
  const createBookMutation = useCreateBook()
  const updateBookMutation = useUpdateBook()
  const deleteBookMutation = useDeleteBook()
  const createLoanMutation = useCreateLoan()
  const returnLoanMutation = useReturnLoan()
  const deleteLoanMutation = useDeleteLoan()

  const allBooks = useMemo(() => booksQuery.data ?? [], [booksQuery.data])
  const allLoans = useMemo(() => loansQuery.data ?? [], [loansQuery.data])
  const isRefreshing = booksQuery.isFetching || loansQuery.isFetching

  const activeCountByBook = useMemo(() => {
    const map = new Map<string, number>()
    for (const loan of allLoans) {
      if (!loan.returned_at) map.set(loan.book_id, (map.get(loan.book_id) ?? 0) + 1)
    }
    return map
  }, [allLoans])

  const availableOf = (book: Book) => book.copies - (activeCountByBook.get(book.id) ?? 0)

  const stats = useMemo(
    () => ({
      titles: allBooks.length,
      copies: allBooks.reduce((s, b) => s + b.copies, 0),
      active: allLoans.filter((l) => loanStatus(l) === 'active').length,
      overdue: allLoans.filter((l) => loanStatus(l) === 'overdue').length,
    }),
    [allBooks, allLoans],
  )

  // ------------------------------------------------------------
  // Aksi
  // ------------------------------------------------------------

  const openCreateBook = () => {
    setEditingBook(null)
    setBookFormOpen(true)
  }

  const handleBookSubmit = (values: BookFormValues) => {
    const onError = (err: Error) => message.error(err.message || 'Gagal menyimpan buku')
    if (editingBook) {
      updateBookMutation.mutate(
        { id: editingBook.id, values },
        {
          onSuccess: () => {
            message.success('Buku diperbarui')
            setBookFormOpen(false)
          },
          onError,
        },
      )
    } else {
      createBookMutation.mutate(values, {
        onSuccess: () => {
          message.success('Buku ditambahkan')
          setBookFormOpen(false)
        },
        onError,
      })
    }
  }

  const handleDeleteBook = (id: string) => {
    deleteBookMutation.mutate(id, {
      onSuccess: () => message.success('Buku dihapus'),
      onError: (err: Error) => message.error(err.message || 'Gagal menghapus buku'),
    })
  }

  const handleLoanSubmit = (values: LoanFormValues) => {
    createLoanMutation.mutate(values, {
      onSuccess: () => {
        message.success('Peminjaman dicatat')
        setLoanOpen(false)
        setLoanView('active')
      },
      onError: (err: Error) => message.error(err.message || 'Gagal mencatat peminjaman'),
    })
  }

  const handleReturn = (loan: BookLoan) => {
    returnLoanMutation.mutate(
      { id: loan.id, condition: 'good', dueDate: loan.due_date },
      {
        onSuccess: () => message.success('Buku ditandai sudah kembali'),
        onError: (err: Error) => message.error(err.message || 'Gagal menandai pengembalian'),
      },
    )
  }

  const handleDeleteLoan = (id: string) => {
    deleteLoanMutation.mutate(id, {
      onSuccess: () => message.success('Catatan peminjaman dihapus'),
      onError: (err: Error) => message.error(err.message || 'Gagal menghapus catatan'),
    })
  }

  const bookRows = useMemo(() => {
    const q = debouncedBookSearch.trim().toLowerCase()
    return allBooks.filter((b) => {
      if (
        q &&
        !`${b.title} ${b.code ?? ''} ${b.author ?? ''} ${b.category ?? ''} ${b.shelf ?? ''}`
          .toLowerCase()
          .includes(q)
      )
        return false
      if (category && b.category !== category) return false
      return true
    })
  }, [allBooks, debouncedBookSearch, category])

  const pgBook = useTablePagination(bookRows.length, { label: 'judul' })

  const paginatedBooks = bookRows.slice(
    (pgBook.page - 1) * pgBook.pageSize,
    pgBook.page * pgBook.pageSize,
  )

  const loanRows = useMemo(() => {
    const q = debouncedLoanSearch.trim().toLowerCase()
    return allLoans.filter((l) => {
      if (
        q &&
        !`${l.students?.name ?? ''} ${l.books?.title ?? ''} ${l.books?.code ?? ''}`
          .toLowerCase()
          .includes(q)
      )
        return false
      if (loanView === 'active' && loanStatus(l) !== 'active') return false
      if (loanView === 'overdue' && loanStatus(l) !== 'overdue') return false
      if (loanView === 'returned' && !l.returned_at) return false
      return true
    })
  }, [allLoans, debouncedLoanSearch, loanView])

  const pgLoan = useTablePagination(loanRows.length, { label: 'catatan' })

  const paginatedLoans = useMemo(
    () => loanRows.slice((pgLoan.page - 1) * pgLoan.pageSize, pgLoan.page * pgLoan.pageSize),
    [loanRows, pgLoan.page, pgLoan.pageSize],
  )

  const { setPage: setBookPage } = pgBook
  const { setPage: setLoanPage } = pgLoan
  const resetFilters = useCallback(() => {
    // Satu tulisan ke URL, bukan empat setter: setSearchParams menangkap
    // searchParams dari render saat handler dibuat, jadi panggilan
    // berturut-turut saling menimpa (lihat catatan di useUrlView).
    clearLibView()
    setLoanInput('')
    setBookPage(1)
    setLoanPage(1)
  }, [clearLibView, setBookPage, setLoanPage])

  // ------------------------------------------------------------
  // Shortcut
  // ------------------------------------------------------------

  const shortcutItems = useMemo<ShortcutItem[]>(
    () => [
      {
        keys: ['N'],
        label: tab === 'books' ? 'Tambah buku' : 'Pinjamkan buku',
        group: 'Aksi',
        icon: <PlusOutlined />,
        run: () => (tab === 'books' ? openCreateBook() : setLoanOpen(true)),
        when: canWrite,
      },
      {
        keys: ['Ctrl', 'K'],
        label: 'Fokus pencarian',
        group: 'Navigasi',
        icon: <SearchOutlined />,
        run: () => searchRef.current?.focus(),
      },
      {
        keys: ['Esc'],
        label: 'Reset semua filter',
        group: 'Navigasi',
        icon: <UndoOutlined />,
        run: resetFilters,
      },
    ],
    [canWrite, tab, resetFilters],
  )

  const shortcuts = useShortcuts({
    items: [
      ...shortcutItems,
      {
        keys: ['?'],
        label: 'Palet shortcut',
        group: 'Bantuan',
        icon: <QuestionCircleOutlined />,
        run: () => shortcuts.toggle(),
      },
    ],
    isBlocked: bookFormOpen || loanOpen,
  })

  // ------------------------------------------------------------
  // Kolom tabel
  // ------------------------------------------------------------

  const categoryOptions = useMemo(() => {
    const set = new Set<string>()
    for (const b of allBooks) if (b.category) set.add(b.category)
    return [...set].sort().map((c) => ({ value: c, label: c }))
  }, [allBooks])

  const bookColumns: TableColumnsType<Book> = [
    {
      title: 'Buku',
      dataIndex: 'title',
      key: 'title',
      render: (_, row) => (
        <div>
          <span style={{ fontWeight: 500 }}>{row.title}</span>
          {row.code && <Tag style={{ marginLeft: 8, borderRadius: 6, fontSize: 11 }}>{row.code}</Tag>}
          <div style={{ fontSize: 12, color: 'rgba(0,0,0,0.45)' }}>
            {[row.author, row.publisher, row.year].filter(Boolean).join(' · ')}
          </div>
          {row.description && (
            <div style={{ fontSize: 12, color: 'rgba(0,0,0,0.45)', marginTop: 2 }}>{row.description}</div>
          )}
        </div>
      ),
    },
    {
      title: 'Kategori',
      dataIndex: 'category',
      key: 'category',
      width: 120,
      render: (v: string | null) => (v ? <Tag>{v}</Tag> : '-'),
      responsive: ['md'],
    },
    {
      title: 'Rak',
      dataIndex: 'shelf',
      key: 'shelf',
      width: 90,
      render: (v: string | null) => v ?? '-',
      responsive: ['lg'],
    },
    {
      title: 'Tersedia',
      key: 'available',
      width: 110,
      align: 'center',
      render: (_, row) => {
        const available = availableOf(row)
        return (
          <span
            style={{
              fontWeight: 600,
              color: available <= 0 ? '#f43f5e' : available < row.copies ? '#f59e0b' : '#10b981',
            }}
          >
            {available} / {row.copies}
          </span>
        )
      },
    },
    {
      title: 'Aksi',
      key: 'actions',
      width: 110,
      render: (_, row) =>
        canWrite || canDelete ? (
          <Space size="small">
            {canWrite && (
              <Tooltip title="Edit">
                <Button
                  type="text"
                  icon={<EditOutlined />}
                  onClick={() => {
                    setEditingBook(row)
                    setBookFormOpen(true)
                  }}
                />
              </Tooltip>
            )}
            {canDelete && (
              <Popconfirm
                title="Hapus buku ini?"
                description="Riwayat peminjaman lama tetap tersimpan."
                onConfirm={() => handleDeleteBook(row.id)}
                okText="Hapus"
                cancelText="Batal"
              >
                <Tooltip title="Hapus">
                  <Button type="text" danger icon={<DeleteOutlined />} />
                </Tooltip>
              </Popconfirm>
            )}
          </Space>
        ) : (
          <span style={{ color: '#bbb' }}>—</span>
        ),
    },
  ]

  const loanColumns: TableColumnsType<BookLoan> = [
    {
      title: 'Buku',
      key: 'book',
      render: (_, row) => (
        <div>
          <span style={{ fontWeight: 500 }}>{row.books?.title ?? '-'}</span>
          <div style={{ fontSize: 12, color: 'rgba(0,0,0,0.45)' }}>{row.books?.code}</div>
        </div>
      ),
    },
    {
      title: 'Peminjam',
      key: 'student',
      render: (_, row) => (
        <div>
          <Button
            type="link"
            style={{ padding: 0, height: 'auto', fontWeight: 500 }}
            onClick={() => row.students && openStudentDetail(row.students.id)}
          >
            {row.students?.name ?? '-'}
          </Button>
          <div style={{ fontSize: 12, color: 'rgba(0,0,0,0.45)' }}>
            {row.students?.registration_code}
            {row.students?.classes?.name ? ` · ${row.students.classes.name}` : ''}
          </div>
        </div>
      ),
    },
    {
      title: 'Dipinjam',
      dataIndex: 'borrowed_at',
      key: 'borrowed_at',
      width: 120,
      render: (v: string) => dayjs(v).format('DD MMM YYYY'),
      responsive: ['md'],
    },
    {
      title: 'Batas',
      dataIndex: 'due_date',
      key: 'due_date',
      width: 120,
      render: (v: string | null) => (v ? dayjs(v).format('DD MMM YYYY') : '-'),
      responsive: ['md'],
    },
    {
      title: 'Status',
      key: 'status',
      width: 120,
      render: (_, row) => {
        const status = loanStatus(row)
        const meta = STATUS_META[status]
        return <StatusTag color={meta.color}>{meta.label}</StatusTag>
      },
    },
    {
      title: 'Denda',
      key: 'fine',
      width: 120,
      align: 'right',
      responsive: ['lg'],
      sorter: (a, b) => (a.fine_amount ?? 0) - (b.fine_amount ?? 0),
      render: (_, row) => {
        if (!row.fine_amount) return <span style={{ color: '#bbb' }}>—</span>
        return (
          <Tag color={row.fine_paid ? 'green' : 'red'}>
            {new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(row.fine_amount)}
            {row.fine_paid ? ' · lunas' : ''}
          </Tag>
        )
      },
    },
    {
      title: 'Catatan',
      key: 'notes',
      render: (_, row) => row.notes ?? '—',
      responsive: ['xl'],
    },
    {
      title: 'Kondisi Kembali',
      key: 'condition_on_return',
      width: 130,
      responsive: ['lg'],
      render: (_, row) =>
        row.condition_on_return ? <Tag>{RETURN_CONDITION_LABEL[row.condition_on_return]}</Tag> : '—',
    },
    {
      title: 'Aksi',
      key: 'actions',
      width: 110,
      render: (_, row) => {
        const status = loanStatus(row)
        return (
          <Space size="small">
            {canWrite && status === 'overdue' && (
              <Tooltip title="Kirim pengingat WA ke wali">
                <Button
                  type="text"
                  icon={<BellOutlined />}
                  aria-label="Kirim pengingat keterlambatan"
                  onClick={async () => {
                    const result = await sendOverdueReminder(row)
                    if (result.ok) message.success('Pengingat dikirim ke wali')
                    else message.warning(result.reason ?? 'Gagal mengirim pengingat')
                  }}
                />
              </Tooltip>
            )}
            {canWrite && status !== 'returned' && (
              <Tooltip title="Tandai sudah kembali">
                <Button
                  type="text"
                  icon={<CheckCircleOutlined style={{ color: '#10b981' }} />}
                  loading={returnLoanMutation.isPending && returnLoanMutation.variables?.id === row.id}
                  onClick={() => handleReturn(row)}
                />
              </Tooltip>
            )}
            {canDelete && (
              <Popconfirm
                title="Hapus catatan peminjaman ini?"
                onConfirm={() => handleDeleteLoan(row.id)}
                okText="Hapus"
                cancelText="Batal"
              >
                <Tooltip title="Hapus">
                  <Button type="text" danger icon={<DeleteOutlined />} />
                </Tooltip>
              </Popconfirm>
            )}
          </Space>
        )
      },
    },
  ]

  return (
    <div>
      <PageHeader
        title="Perpustakaan"
        subtitle="Katalog buku dan peminjaman santri"
        extra={
          <Space wrap>
            <Tooltip title="Muat ulang (R)">
              <Button
                icon={<SyncOutlined spin={isRefreshing} />}
                onClick={() => {
                  void booksQuery.refetch()
                  void loansQuery.refetch()
                }}
              />
            </Tooltip>
            <Tooltip title="Palet shortcut (?)">
              <Button icon={<QuestionCircleOutlined />} onClick={shortcuts.open} />
            </Tooltip>
            <Tooltip title={tab === 'books' ? 'Ekspor katalog buku' : 'Ekspor peminjaman'}>
              <Button
                icon={<ExportOutlined />}
                onClick={() => (tab === 'books' ? setExportBooksOpen(true) : setExportLoansOpen(true))}
              />
            </Tooltip>
            {canWrite && tab === 'books' && (
              <Button type="primary" icon={<PlusOutlined />} onClick={openCreateBook}>
                Tambah Buku
              </Button>
            )}
            {canWrite && tab === 'loans' && (
              <Button type="primary" icon={<ExportOutlined />} onClick={() => setLoanOpen(true)}>
                Pinjamkan Buku
              </Button>
            )}
          </Space>
        }
      />

      <TabBar
        variant="underline"
        idPrefix="library"
        label="Bagian perpustakaan"
        items={[
          { key: 'books', label: 'Buku', panelId: 'library-panel-books' },
          { key: 'loans', label: 'Peminjaman', panelId: 'library-panel-loans' },
          { key: 'fines', label: 'Denda', panelId: 'library-panel-fines' },
          { key: 'reservations', label: 'Reservasi', panelId: 'library-panel-reservations' },
        ]}
        value={tab}
        onChange={setTab}
      />

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
        <StatChip
          icon={<BookOutlined />}
          label="Judul Buku"
          value={stats.titles}
          color="indigo"
          loading={booksQuery.isPending}
        />
        <StatChip
          icon={<BookOutlined />}
          label="Total Eksemplar"
          value={stats.copies}
          color="sky"
          loading={booksQuery.isPending}
        />
        <StatChip
          icon={<ExportOutlined />}
          label="Sedang Dipinjam"
          value={stats.active}
          color="amber"
          loading={loansQuery.isPending}
        />
        <StatChip
          icon={<ImportOutlined />}
          label="Terlambat"
          value={stats.overdue}
          color="rose"
          loading={loansQuery.isPending}
        />
      </div>

      <Card>
        {(['books', 'loans', 'fines', 'reservations'] as const)
          .filter((key) => key === tab || visited.includes(key))
          .map((key) => (
            <div
              key={key}
              role="tabpanel"
              id={`library-panel-${key}`}
              aria-labelledby={`library-tab-${key}`}
              hidden={key !== tab}
              tabIndex={0}
            >
              {key === 'books' ? (
                <>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', marginBottom: 14 }}>
                    <Input
                      ref={searchRef}
                      placeholder="Cari judul, kode, penulis, atau rak"
                      prefix={<SearchOutlined />}
                      allowClear
                      value={bookSearch}
                      onChange={(e) => {
                        setBookSearch(e.target.value)
                        pgBook.setPage(1)
                      }}
                      style={{ flex: '1 1 240px', minWidth: 220 }}
                    />
                    <Select
                      placeholder="Kategori"
                      allowClear
                      options={categoryOptions}
                      value={category}
                      onChange={(v) => {
                        setCategory(v)
                        pgBook.setPage(1)
                      }}
                      style={{ minWidth: 140 }}
                    />
                    {(bookSearch || category) && (
                      <Button
                        icon={<UndoOutlined />}
                        onClick={() => setLibView({ search: '', category: '' })}
                      >
                        Reset
                      </Button>
                    )}
                  </div>
                  {isMobile ? (
                    <>
                      <BookListMobile
                        books={paginatedBooks}
                        loading={booksQuery.isPending}
                        activeCountByBook={activeCountByBook}
                        canWrite={canWrite}
                        canDelete={canDelete}
                        hasFilters={Boolean(bookSearch || category)}
                        onEdit={(book) => {
                          setEditingBook(book)
                          setBookFormOpen(true)
                        }}
                        onDelete={handleDeleteBook}
                      />
                      {bookRows.length > pgBook.pageSize && (
                        <Pagination
                          simple
                          current={pgBook.page}
                          pageSize={pgBook.pageSize}
                          total={bookRows.length}
                          onChange={pgBook.setPage}
                          style={{ display: 'flex', justifyContent: 'center', marginTop: 14 }}
                        />
                      )}
                    </>
                  ) : (
                  <Table<Book>
                    rowKey="id"
                    columns={bookColumns}
                    dataSource={paginatedBooks}
                    loading={booksQuery.isPending}
                    locale={{
                      emptyText: (
                        <Empty
                          image={Empty.PRESENTED_IMAGE_SIMPLE}
                          description={bookSearch || category ? 'Tidak ada buku yang cocok dengan filter' : 'Belum ada buku'}
                        />
                      ),
                    }}
                    pagination={pgBook.pagination}
                    scroll={{ x: true }}
                  />
                  )}
                </>
              ) : key === 'loans' ? (
                <>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', marginBottom: 14 }}>
                    <Segmented
                      value={loanView}
                      onChange={(v) => {
                        setLoanView(v as LoanView)
                        pgLoan.setPage(1)
                      }}
                      options={[
                        { label: 'Dipinjam', value: 'active' },
                        { label: 'Terlambat', value: 'overdue' },
                        { label: 'Kembali', value: 'returned' },
                        { label: 'Semua', value: '' },
                      ]}
                    />
                    <YearSelect
                      years={years}
                      value={year?.id}
                      onChange={(id) => {
                        setYear(id)
                        pgLoan.setPage(1)
                      }}
                    />
                    <Input
                      placeholder="Cari peminjam atau buku"
                      prefix={<SearchOutlined />}
                      allowClear
                      value={loanSearch}
                      onChange={(e) => {
                        setLoanSearch(e.target.value)
                        pgLoan.setPage(1)
                      }}
                      style={{ flex: '1 1 220px', minWidth: 200 }}
                    />
                  </div>
                  {isMobile ? (
                    <>
                      <LoanListMobile
                        loans={paginatedLoans}
                        loading={loansQuery.isPending}
                        canWrite={canWrite}
                        canDelete={canDelete}
                        hasFilters={Boolean(loanSearch) || loanView !== 'active'}
                        returning={
                          returnLoanMutation.isPending ? (returnLoanMutation.variables?.id ?? null) : null
                        }
                        onReturn={handleReturn}
                        onDelete={handleDeleteLoan}
                        onRemind={async (loan) => {
                          const result = await sendOverdueReminder(loan)
                          if (result.ok) message.success('Pengingat dikirim ke wali')
                          else message.warning(result.reason ?? 'Gagal mengirim pengingat')
                        }}
                        onOpenStudent={openStudentDetail}
                      />
                      {loanRows.length > pgLoan.pageSize && (
                        <Pagination
                          simple
                          current={pgLoan.page}
                          pageSize={pgLoan.pageSize}
                          total={loanRows.length}
                          onChange={pgLoan.setPage}
                          style={{ display: 'flex', justifyContent: 'center', marginTop: 14 }}
                        />
                      )}
                    </>
                  ) : (
                  <Table<BookLoan>
                    rowKey="id"
                    columns={loanColumns}
                    dataSource={paginatedLoans}
                    loading={loansQuery.isPending}
                    rowClassName={(row) => (loanStatus(row) === 'overdue' ? 'student-row-risk' : '')}
                    locale={{
                      emptyText: (
                        <Empty
                          image={Empty.PRESENTED_IMAGE_SIMPLE}
                          description={loanSearch ? 'Tidak ada peminjaman yang cocok' : 'Belum ada peminjaman'}
                        />
                      ),
                    }}
                    pagination={pgLoan.pagination}
                    scroll={{ x: true }}
                  />
                  )}
                </>
              ) : key === 'fines' ? (
                <FinesTab loans={allLoans} />
              ) : (
                <ReservationsTab />
              )}
            </div>
          ))}
      </Card>

      <BookForm
        open={bookFormOpen}
        book={editingBook}
        submitting={createBookMutation.isPending || updateBookMutation.isPending}
        usedCategories={Array.from(
          new Set(
            (booksQuery.data ?? [])
              .map((b) => b.category?.trim())
              .filter((c): c is string => Boolean(c)),
          ),
        )}
        onCancel={() => setBookFormOpen(false)}
        onSubmit={handleBookSubmit}
      />

      <LoanModal
        open={loanOpen}
        submitting={createLoanMutation.isPending}
        onCancel={() => setLoanOpen(false)}
        onSubmit={handleLoanSubmit}
      />

      <ShortcutsModal open={shortcuts.isOpen} onClose={shortcuts.close} sections={shortcuts.sections} />

      <ExportModal<Book>
        open={exportBooksOpen}
        onClose={() => setExportBooksOpen(false)}
        title="Ekspor Katalog Buku"
        filename="Katalog Buku"
        auditTable="books"
        columns={[
          { key: 'code', header: 'Kode', value: (b) => b.code ?? '' },
          { key: 'title', header: 'Judul', value: (b) => b.title },
          { key: 'author', header: 'Penulis', value: (b) => b.author ?? '' },
          { key: 'publisher', header: 'Penerbit', value: (b) => b.publisher ?? '' },
          { key: 'year', header: 'Tahun', value: (b) => b.year ?? '' },
          { key: 'category', header: 'Kategori', value: (b) => b.category ?? '' },
          { key: 'copies', header: 'Eksemplar', value: (b) => b.copies },
          { key: 'shelf', header: 'Rak', value: (b) => b.shelf ?? '' },
          { key: 'description', header: 'Keterangan', value: (b) => b.description ?? '' },
        ]}
        scopes={[
          {
            key: 'filtered',
            label: 'Hasil filter',
            description: 'Baris yang tampil setelah pencarian dan filter kategori',
            count: bookRows.length,
            getRows: async () => bookRows,
          },
        ]}
      />

      <ExportModal<BookLoan>
        open={exportLoansOpen}
        onClose={() => setExportLoansOpen(false)}
        title="Ekspor Peminjaman"
        filename="Peminjaman Buku"
        auditTable="book_loans"
        columns={[
          { key: 'book', header: 'Judul Buku', value: (l) => l.books?.title ?? '' },
          { key: 'student', header: 'Peminjam', value: (l) => l.students?.name ?? '' },
          { key: 'code', header: 'Kode Registrasi', value: (l) => l.students?.registration_code ?? '' },
          { key: 'borrowed_at', header: 'Dipinjam', value: (l) => l.borrowed_at },
          { key: 'due_date', header: 'Batas', value: (l) => l.due_date ?? '' },
          { key: 'returned_at', header: 'Kembali', value: (l) => l.returned_at ?? '' },
          { key: 'fine_amount', header: 'Denda', value: (l) => l.fine_amount ?? 0 },
          { key: 'notes', header: 'Catatan', value: (l) => l.notes ?? '' },
        ]}
        scopes={[
          {
            key: 'filtered',
            label: 'Hasil filter',
            description: 'Baris peminjaman yang tampil saat ini',
            count: loanRows.length,
            getRows: async () => loanRows,
          },
          {
            key: 'all',
            label: 'Semua peminjaman',
            description: 'Seluruh catatan peminjaman',
            count: allLoans.length,
            getRows: async () => allLoans,
          },
        ]}
      />
    </div>
  )
}
