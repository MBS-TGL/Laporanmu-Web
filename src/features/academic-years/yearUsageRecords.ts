import { formatYearDate } from './yearMeta'

export interface UsageLookups {
  students: Record<string, string>
  classes: Record<string, string>
  employees: Record<string, string>
  subjects: Record<string, string>
  books: Record<string, string>
  inventory: Record<string, string>
  positions: Record<string, string>
}

export function emptyUsageLookups(): UsageLookups {
  return {
    students: {},
    classes: {},
    employees: {},
    subjects: {},
    books: {},
    inventory: {},
    positions: {},
  }
}

type RelationToken =
  | '@student'
  | '@class'
  | '@employee'
  | '@subject'
  | '@book'
  | '@inventory'
  | '@position'

const RELATION_LABELS: Record<RelationToken, string> = {
  '@student': 'Santri',
  '@class': 'Kelas',
  '@employee': 'Pegawai',
  '@subject': 'Mapel',
  '@book': 'Buku',
  '@inventory': 'Aset',
  '@position': 'Jabatan',
}

const FIELD_LABELS: Record<string, string> = {
  status: 'Status',
  amount: 'Nominal',
  total: 'Total',
  quantity: 'Jumlah',
  unit_price: 'Harga satuan',
  period: 'Periode',
  month: 'Bulan',
  year: 'Tahun',
  semester: 'Semester',
  student_name: 'Santri',
  class_name: 'Kelas',
  destination: 'Tujuan',
  purpose: 'Keperluan',
  leave_date: 'Tanggal izin',
  return_deadline: 'Batas kembali',
  start_date: 'Mulai',
  end_date: 'Selesai',
  start_time: 'Jam mulai',
  end_time: 'Jam selesai',
  date: 'Tanggal',
  time: 'Jam',
  recorded_at: 'Dicatat',
  achieved_at: 'Tanggal',
  issued_at: 'Tarikh',
  issued_date: 'Tanggal surat',
  borrowed_at: 'Dipinjam',
  due_date: 'Jatuh tempo',
  returned_at: 'Dikembalikan',
  reserved_at: 'Direservasi',
  scheduled_at: 'Dijadwalkan',
  completed_at: 'Selesai',
  reported_at: 'Dilaporkan',
  resolved_at: 'Diselesaikan',
  paid_at: 'Dibayar',
  received_at: 'Diterima',
  sold_at: 'Terjual',
  submitted_at: 'Dikumpulkan',
  published_at: 'Diterbitkan',
  exam_date: 'Tanggal ujian',
  activity_date: 'Tanggal kegiatan',
  meeting_date: 'Tanggal pertemuan',
  departure_at: 'Berangkat',
  points: 'Poin',
  predicate: 'Predikat',
  grade: 'Tingkat',
  major: 'Jurusan',
  level: 'Tingkat',
  rank: 'Peringkat',
  category: 'Kategori',
  type: 'Jenis',
  kind: 'Jenis',
  title: 'Judul',
  notes: 'Catatan',
  note: 'Catatan',
  description: 'Deskripsi',
  complaint: 'Keluhan',
  diagnosis: 'Diagnosis',
  method: 'Metode',
  direction: 'Arah',
  donor_name: 'Donatur',
  donor_type: 'Jenis donatur',
  letter_no: 'Nomor surat',
  subject: 'Perihal',
  recipient: 'Penerima',
  sender: 'Pengirim',
  room: 'Ruang',
  exam_type: 'Jenis ujian',
  priority: 'Prioritas',
  frequency: 'Frekuensi',
  planned_amount: 'Rencana',
  realized_amount: 'Realisasi',
  base_amount: 'Gaji pokok',
  allowances: 'Tunjangan',
  deductions: 'Potongan',
  score: 'Nilai',
  max_score: 'Nilai maksimal',
  bobot: 'Bobot',
  target_juz: 'Target juz',
  completed_juz: 'Juz tuntas',
  surah: 'Surah',
  surah_number: 'Nomor surah',
  ayat_from: 'Ayat dari',
  ayat_to: 'Ayat sampai',
  quality: 'Kualitas',
  tajwid_grade: 'Nilai tajwid',
  tajwid_total: 'Total tajwid',
  tajwid_correct: 'Benar tajwid',
  session: 'Sesi',
  log_date: 'Tanggal',
  total_points: 'Total poin',
  filled_count: 'Butir terisi',
  fine_amount: 'Denda',
  fine_paid: 'Denda dibayar',
  benefit_kind: 'Bentuk bantuan',
  discount_target: 'Target potongan',
  number: 'Nomor',
  expiry_date: 'Kedaluwarsa',
  approved_at: 'Disetujui',
  reason: 'Alasan',
  findings: 'Temuan',
  follow_up: 'Tindak lanjut',
  treatment: 'Penanganan',
  medicine_name: 'Obat',
  item_name: 'Nama barang',
  cost: 'Biaya',
  is_primary: 'Jabatan utama',
  realization_note: 'Catatan penyelesaian',
  resolution_note: 'Catatan penyelesaian',
  student_id: 'ID Santri',
  class_id: 'ID Kelas',
  employee_id: 'ID Pegawai',
  teacher_id: 'ID Guru',
  supervisor_id: 'ID Pengawas',
  homeroom_teacher_id: 'ID Wali Kelas',
  subject_id: 'ID Mapel',
  book_id: 'ID Buku',
  item_id: 'ID Aset',
  inventory_item_id: 'ID Aset',
  position_id: 'ID Jabatan',
  assessment_id: 'ID Penilaian',
  material_id: 'ID Materi',
  obligation_id: 'ID Tagihan',
  account_id: 'ID Rekening',
  product_id: 'ID Produk',
  exam_id: 'ID Ujian',
  rule_id: 'ID Aturan',
  reporter_id: 'ID Pelapor',
  created_by: 'Dibuat oleh',
  updated_by: 'Diubah oleh',
  recorded_by: 'Dicatat oleh',
  approved_by: 'Disetujui oleh',
  finalized_by: 'Difinalkan oleh',
  issued_by: 'Diterbitkan oleh',
  graded_by: 'Dinilai oleh',
  assigned_to: 'Ditugaskan ke',
  requester_id: 'Pemohon',
  borrower_id: 'Peminjam',
  medicine_id: 'ID Obat',
  medicine_qty: 'Jumlah obat',
  class_ids: 'Daftar kelas',
  kkm_override: 'KKM khusus',
  program_id: 'ID Program',
  schedule_id: 'ID Jadwal',
  group_id: 'ID Kelompok',
  dim_id: 'ID Dimensi',
  ekskul_id: 'ID Ekstrakurikuler',
  component_id: 'ID Komponen',
  qr_point_id: 'ID Titik QR',
  shift_id: 'ID Shift',
  device_info: 'Info perangkat',
  distance_m: 'Jarak (m)',
  verify_token: 'Token verifikasi',
  related_report_id: 'ID Rapor',
  numbering_rule_id: 'ID Aturan Nomor',
  file_url: 'Berkas',
  attachment_url: 'Lampiran',
  requirements: 'Persyaratan',
  body_text: 'Isi surat',
  name: 'Nama',
  sort_order: 'Urutan',
  is_break: 'Jenis jam',
  is_active: 'Status',
  is_repeated: 'Mengulang',
  achievement_type: 'Jenis prestasi',
  due_at: 'Tenggat',
  target_level: 'Target tingkat',
  location: 'Lokasi',
  color: 'Warna',
  assessment_date: 'Tanggal penilaian',
  nilai_akhlak: 'Nilai akhlak',
  nilai_ibadah: 'Nilai ibadah',
  nilai_kebersihan: 'Nilai kebersihan',
  nilai_quran: 'Nilai Al-Qur\'an',
  nilai_bahasa: 'Nilai bahasa',
  berat_badan: 'Berat badan',
  tinggi_badan: 'Tinggi badan',
  ziyadah: 'Ziyadah',
  murojaah: 'Murojaah',
  total_hafalan: 'Total hafalan',
  sholat: 'Sholat',
  hari_sakit: 'Hari sakit',
  hari_izin: 'Hari izin',
  hari_alpa: 'Hari alpa',
  hari_pulang: 'Hari pulang',
  catatan: 'Catatan',
  pelanggaran: 'Pelanggaran',
  prestasi: 'Prestasi',
  musyrif_name: 'Musyrif',
  report_type: 'Jenis rapor',
  tajwid_material: 'Materi tajwid',
  adab_comment: 'Catatan adab',
  tafhizh_comment: 'Catatan tahfizh',
  tajwid_comment: 'Catatan tajwid',
  tasmi_note: 'Catatan tasmi',
  narrator_name: 'Penyimak',
  ayat_total: 'Total ayat',
  ayat_wrong: 'Ayat salah',
  makharijul: 'Makharijul',
  from_ayat: 'Dari ayat',
  to_ayat: 'Sampai ayat',
  verified_by: 'Diverifikasi oleh',
  verified_at: 'Diverifikasi',
  started_at: 'Mulai',
  ended_at: 'Selesai',
  period_start: 'Periode mulai',
  period_end: 'Periode selesai',
  finalized_at: 'Difinalkan',
  occurred_at: 'Waktu kejadian',
  next_session_date: 'Sesi berikutnya',
  counselor_name: 'Konselor',
  action_plan: 'Rencana tindak lanjut',
  urgency: 'Urgensi',
  condition_on_return: 'Kondisi kembali',
  expires_at: 'Kedaluwarsa',
  requested_by: 'Pemohon',
  purchased_at: 'Dibeli',
  requested_at: 'Diminta',
  decided_by: 'Diputuskan oleh',
  decided_at: 'Diputuskan',
  decision_note: 'Catatan keputusan',
  decree_no: 'Nomor SK',
  group_key: 'Kunci grup',
  balance_after: 'Saldo setelah transaksi',
  days: 'Rekap harian',
  extras: 'Data tambahan',
  graded_at: 'Dinilai',
  items: 'Butir',
  label: 'Label',
  mode: 'Mode',
  organizer: 'Penyelenggara',
  phone: 'Telepon',
  reported_by: 'Dilaporkan oleh',
  scanned_at: 'Waktu scan',
  scores: 'Nilai',
}

interface UsageRecordShape {
  title: string[]
  meta: string[]
}

const SHAPES: Record<string, UsageRecordShape> = {
  student_enrollments: { title: ['@class'], meta: ['@student', 'status', 'started_at'] },
  scholarships: { title: ['name'], meta: ['@student', 'amount', 'status'] },
  student_achievements: { title: ['title'], meta: ['@student', 'level', 'rank', 'achieved_at'] },
  classes: { title: ['name'], meta: ['grade', 'major'] },
  class_subjects: { title: ['@subject'], meta: ['@class', '@employee', 'kkm_override'] },
  time_slots: { title: ['name'], meta: ['start_time', 'end_time'] },
  academic_calendar_events: { title: ['title'], meta: ['category', 'start_date', 'end_date'] },
  student_attendance: { title: ['@student'], meta: ['@class', 'month', 'year'] },
  subject_attendance: { title: ['@student'], meta: ['date', 'status', 'note'] },
  attendance_events: { title: ['@student'], meta: ['mode', 'direction', 'scanned_at', 'status'] },
  assessments: { title: ['title'], meta: ['type', 'assessment_date', 'max_score'] },
  assessment_scores: { title: ['@student'], meta: ['score'] },
  grade_configs: { title: ['bobot'], meta: [] },
  student_monthly_reports: { title: ['@student'], meta: ['@class', 'month', 'year', 'finalized_at'] },
  student_semester_reports: { title: ['@student'], meta: ['@class', 'report_type', 'semester', 'finalized_at'] },
  halaqah_assessments: { title: ['@student'], meta: ['semester', '@class', 'finalized_at'] },
  halaqah_assessment_items: { title: ['surah_number'], meta: ['ayat_from', 'ayat_to', 'tajwid_grade'] },
  halaqah_attendance: { title: ['@student'], meta: ['session', 'year', 'month'] },
  tahfidz_records: { title: ['surah'], meta: ['@student', 'kind', 'quality', 'recorded_at'] },
  tahfidz_targets: { title: ['@student'], meta: ['@class', 'target_juz', 'completed_juz'] },
  wafa_progress: { title: ['@student'], meta: ['level', 'exam_date'] },
  mutabaah_logs: { title: ['@student'], meta: ['log_date', 'total_points', 'filled_count'] },
  curriculum_docs: { title: ['title'], meta: ['kind', 'grade', 'issued_at'] },
  supervisions: { title: ['@employee'], meta: ['scheduled_at', 'status', 'score'] },
  lms_materials: { title: ['title'], meta: ['kind', '@class', 'due_at'] },
  lms_submissions: { title: ['@student'], meta: ['status', 'score', 'submitted_at'] },
  exam_schedules: { title: ['title'], meta: ['exam_type', 'exam_date', 'start_time', 'end_time', 'room'] },
  graduation_checks: { title: ['@student'], meta: ['status', 'approved_at'] },
  cocurricular_scores: { title: ['@student'], meta: ['semester', 'predicate'] },
  cocurricular_activities: { title: ['title'], meta: ['semester', 'activity_date'] },
  cocurricular_meeting_scores: { title: ['@student'], meta: ['semester', 'meeting_date', 'predicate'] },
  ekskul_attendance: { title: ['@student'], meta: ['year', 'month'] },
  spp_components: { title: ['name'], meta: ['amount', 'frequency', 'grade'] },
  spp_obligations: { title: ['@student'], meta: ['period', 'amount', 'due_date'] },
  spp_payments: { title: ['amount'], meta: ['method', 'paid_at', 'note'] },
  savings_transactions: { title: ['kind'], meta: ['amount', 'occurred_at', 'note'] },
  coop_sales: { title: ['@student'], meta: ['quantity', 'total', 'sold_at'] },
  zis_donations: { title: ['donor_name'], meta: ['amount', 'method', 'received_at'] },
  rkas_items: { title: ['label'], meta: ['category', 'planned_amount', 'realized_amount'] },
  payroll_runs: { title: ['status'], meta: ['period_start', 'period_end'] },
  payroll_items: { title: ['@employee'], meta: ['period_start', 'base_amount', 'allowances', 'deductions'] },
  leave_permits: { title: ['@student'], meta: ['destination', 'leave_date', 'status'] },
  mass_returns: { title: ['title'], meta: ['departure_at', 'return_deadline'] },
  gate_logs: { title: ['@student'], meta: ['direction', 'occurred_at', 'note'] },
  reports: { title: ['@student'], meta: ['points', 'notes', 'reported_at'] },
  counseling_logs: { title: ['student_name', '@student'], meta: ['date', 'category', 'status', 'complaint'] },
  health_logs: { title: ['student_name', '@student'], meta: ['date', 'complaint', 'status'] },
  book_loans: { title: ['@book'], meta: ['@student', 'borrowed_at', 'due_date', 'returned_at'] },
  book_reservations: { title: ['@book'], meta: ['@student', 'reserved_at', 'status'] },
  asset_loans: { title: ['@inventory'], meta: ['quantity', 'borrowed_at', 'due_date', 'status'] },
  asset_maintenance: { title: ['title'], meta: ['status', 'scheduled_at', 'cost'] },
  asset_tickets: { title: ['title'], meta: ['priority', 'status', 'reported_at'] },
  procurement_requests: { title: ['title'], meta: ['item_name', 'quantity', 'total', 'status'] },
  staff_documents: { title: ['title'], meta: ['kind', 'number', 'issued_date'] },
  staff_leaves: { title: ['@employee'], meta: ['kind', 'start_date', 'end_date', 'status'] },
  position_assignments: { title: ['@position'], meta: ['@employee', 'started_at', 'is_primary'] },
  official_letters: { title: ['subject', 'letter_no'], meta: ['direction', 'recipient', 'issued_date'] },
  helpdesk_tickets: { title: ['title'], meta: ['category', 'priority', 'status', 'reported_at'] },
}

const DATE_KEY = /(_at|_date|^date$|^time$|^period_start$|^period_end$|^exam_date$|^meeting_date$|^activity_date$)/
const MONEY_KEY = /(amount|total|unit_price|planned_amount|realized_amount|base_amount|allowances|deductions|cost|fine|balance)/i
const INTERNAL_FIELDS = new Set([
  'id',
  'entity_id',
  'academic_year_id',
  'deleted_at',
  'created_at',
  'updated_at',
  'snapshot',
  'verify_token',
])

function formatDateTime(value: string): string {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return formatYearDate(value)
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function formatUsageValue(key: string, value: unknown): string {
  if (value === null || value === undefined || value === '') return ''
  if (typeof value === 'boolean') {
    if (key === 'is_break') return value ? 'Non-KBM' : 'Jam KBM'
    if (key === 'is_active') return value ? 'Aktif' : 'Nonaktif'
    return value ? 'Ya' : 'Tidak'
  }
  if (typeof value === 'number') {
    return MONEY_KEY.test(key) ? value.toLocaleString('id-ID') : String(value)
  }
  if (Array.isArray(value)) {
    return value.every((item) => typeof item !== 'object') ? value.join(', ') : ''
  }
  if (typeof value === 'object') return ''
  const text = String(value)
  if (/^\d{2}:\d{2}:\d{2}$/.test(text)) return text.slice(0, 5)
  if (DATE_KEY.test(key) || /^\d{4}-\d{2}-\d{2}T/.test(text)) return formatDateTime(text)
  if (MONEY_KEY.test(key) && /^-?\d+(\.\d+)?$/.test(text)) {
    return Number(text).toLocaleString('id-ID')
  }
  return text
}

function relationValue(token: RelationToken, row: Record<string, unknown>, lookups: UsageLookups): string {
  const pick = (...keys: string[]) => keys.find((key) => typeof row[key] === 'string' && row[key])
  const lookup = (map: Record<string, string>, idKey: string | undefined) =>
    idKey ? map[String(row[idKey] ?? '')] ?? '' : ''

  switch (token) {
    case '@student':
      return lookup(lookups.students, 'student_id')
    case '@class':
      return lookup(lookups.classes, 'class_id')
    case '@employee':
      return lookup(lookups.employees, pick('employee_id', 'teacher_id', 'supervisor_id', 'homeroom_teacher_id'))
    case '@subject':
      return lookup(lookups.subjects, 'subject_id')
    case '@book':
      return lookup(lookups.books, 'book_id')
    case '@inventory':
      return lookup(lookups.inventory, pick('item_id', 'inventory_item_id'))
    case '@position':
      return lookup(lookups.positions, 'position_id')
    default:
      return ''
  }
}

function resolveToken(
  token: string,
  row: Record<string, unknown>,
  lookups: UsageLookups,
): { label: string; value: string } {
  if (token.startsWith('@')) {
    const relation = token as RelationToken
    return { label: RELATION_LABELS[relation] ?? token.slice(1), value: relationValue(relation, row, lookups) }
  }
  return {
    label: FIELD_LABELS[token] ?? token.replace(/_/g, ' '),
    value: formatUsageValue(token, row[token]),
  }
}

export function describeUsageRecord(
  table: string,
  row: Record<string, unknown>,
  lookups: UsageLookups,
  fallbackLabel: string,
): { title: string; meta: string } {
  const shape = SHAPES[table] ?? {
    title: ['name', 'title', 'label', 'subject', 'student_name', 'donor_name', 'complaint', 'letter_no'],
    meta: ['status', 'date', 'amount', 'total', 'notes'],
  }

  const title =
    shape.title
      .map((token) => resolveToken(token, row, lookups).value)
      .find((value) => value.trim() !== '') ?? fallbackLabel

  const meta = shape.meta
    .map((token) => resolveToken(token, row, lookups))
    .filter((part) => part.value.trim() !== '')
    .map((part) => `${part.label}: ${part.value}`)
    .join(' · ')

  return { title, meta }
}

const RELATION_DETAIL_FIELDS: {
  key: string
  label: string
  lookup: keyof UsageLookups
}[] = [
  { key: 'student_id', label: 'Santri', lookup: 'students' },
  { key: 'class_id', label: 'Kelas', lookup: 'classes' },
  { key: 'employee_id', label: 'Pegawai', lookup: 'employees' },
  { key: 'teacher_id', label: 'Guru', lookup: 'employees' },
  { key: 'supervisor_id', label: 'Pengawas', lookup: 'employees' },
  { key: 'homeroom_teacher_id', label: 'Wali kelas', lookup: 'employees' },
  { key: 'subject_id', label: 'Mapel', lookup: 'subjects' },
  { key: 'book_id', label: 'Buku', lookup: 'books' },
  { key: 'item_id', label: 'Aset', lookup: 'inventory' },
  { key: 'inventory_item_id', label: 'Aset', lookup: 'inventory' },
  { key: 'position_id', label: 'Jabatan', lookup: 'positions' },
]

export function describeUsageRecordDetails(
  row: Record<string, unknown>,
  lookups?: UsageLookups,
): { label: string; value: string }[] {
  const details: { label: string; value: string }[] = []
  const handled = new Set<string>()

  if (lookups) {
    for (const relation of RELATION_DETAIL_FIELDS) {
      const raw = row[relation.key]
      if (typeof raw !== 'string' || !raw) continue
      handled.add(relation.key)
      const resolved = lookups[relation.lookup][raw]
      if (resolved) details.push({ label: relation.label, value: resolved })
    }
  }

  for (const [key, raw] of Object.entries(row)) {
    if (INTERNAL_FIELDS.has(key) || handled.has(key) || key.endsWith('_id')) continue
    const value = formatUsageValue(key, raw)
    if (!value) continue
    details.push({ label: FIELD_LABELS[key] ?? key.replace(/_/g, ' '), value })
  }
  return details
}
