import type { ReportLabels } from './labels'
import type { V1ReportType } from './predicates'

export type LabelGroupId =
  | 'identity'
  | 'title'
  | 'period'
  | 'table'
  | 'support'
  | 'signature'
  | 'footer'
  | 'criteria'
  | 'static'

export interface LabelGroupMeta {
  id: LabelGroupId
  label: string
  description: string
}

export const LABEL_GROUPS: LabelGroupMeta[] = [
  { id: 'identity', label: 'Identitas Sekolah', description: 'Kop, alamat, pimpinan, dan warna rapor' },
  { id: 'title', label: 'Judul Rapor', description: 'Judul cetak untuk masing-masing jenis rapor' },
  { id: 'period', label: 'Periode', description: 'Semester dan awalan keterangan periode' },
  { id: 'table', label: 'Tabel Nilai', description: 'KKM, jumlah, dan rata-rata' },
  { id: 'support', label: 'Data Pendukung', description: 'Ketertiban, hafalan, absensi, fisik, dan catatan' },
  { id: 'signature', label: 'Tanda Tangan', description: 'Peran dan label kolom tanda tangan' },
  { id: 'footer', label: 'Footer & Verifikasi', description: 'Nomor rapor, waktu cetak, dan teks QR' },
  { id: 'static', label: 'Teks Tabel & Info', description: 'Label baris info santri, nilai, dan hafalan' },
  { id: 'criteria', label: 'Nama Kriteria', description: 'Label baris aspek penilaian per tipe rapor' },
]

export type LabelFieldKey = Exclude<keyof ReportLabels, 'criteria_labels'>

export interface LabelFieldMeta {
  key: LabelFieldKey
  label: string
  group: Exclude<LabelGroupId, 'identity' | 'criteria'>
  types?: V1ReportType[]
  multiline?: boolean
}

const TITLE_FIELDS: LabelFieldMeta[] = [
  { key: 'monthly_report', label: 'Judul Evaluasi Harian', group: 'title', types: ['bulanan'] },
  { key: 'ujian_lisan_report', label: 'Judul Ujian Lisan', group: 'title', types: ['pondok_lisan'] },
  { key: 'ujian_pondok_report', label: 'Judul Ujian Tulis', group: 'title', types: ['pondok_mapel'] },
  { key: 'oral_exam_result', label: 'Hasil Ujian Lisan', group: 'title', types: ['pondok_lisan'] },
  { key: 'written_exam_result', label: 'Hasil Ujian Tulis', group: 'title', types: ['pondok_mapel'] },
  { key: 'general_report', label: 'Judul Rapor Umum', group: 'title', types: ['umum'] },
]

const PERIOD_FIELDS: LabelFieldMeta[] = [
  { key: 'semester_ganjil', label: 'Semester Ganjil', group: 'period', types: ['pondok_lisan', 'pondok_mapel', 'umum'] },
  { key: 'semester_genap', label: 'Semester Genap', group: 'period', types: ['pondok_lisan', 'pondok_mapel', 'umum'] },
  { key: 'period_prefix_lisan', label: 'Awalan periode lisan', group: 'period', types: ['pondok_lisan'] },
  { key: 'period_prefix_pondok', label: 'Awalan periode tulis', group: 'period', types: ['pondok_mapel'] },
  { key: 'period_prefix_general', label: 'Awalan periode umum', group: 'period', types: ['umum'] },
  { key: 'month', label: 'Kata "Bulan"', group: 'period', types: ['bulanan'] },
]

const TABLE_FIELDS: LabelFieldMeta[] = [
  { key: 'kkm_label', label: 'KKM', group: 'table', types: ['pondok_mapel'] },
  { key: 'total_label', label: 'Jumlah Nilai', group: 'table', types: ['pondok_lisan', 'pondok_mapel'] },
  { key: 'avg_label', label: 'Rata-rata', group: 'table', types: ['pondok_lisan', 'pondok_mapel'] },
  { key: 'ranking_label', label: 'Ranking', group: 'table', types: ['pondok_mapel'] },
  { key: 'num', label: 'Nomor urut', group: 'table' },
  { key: 'subject', label: 'Aspek penilaian', group: 'table' },
  { key: 'subjectExam', label: 'Mata pelajaran ujian', group: 'table', types: ['pondok_lisan', 'pondok_mapel'] },
  { key: 'subjectLisan', label: 'Materi ujian', group: 'table', types: ['pondok_lisan'] },
  { key: 'oral_exam_title', label: 'Judul tabel ujian lisan', group: 'table', types: ['pondok_lisan'] },
  { key: 'written_exam_title', label: 'Judul tabel ujian tulis', group: 'table', types: ['pondok_mapel'] },
  { key: 'score', label: 'Nilai', group: 'table' },
  { key: 'grade', label: 'Predikat', group: 'table' },
  { key: 'gradeScale', label: 'Skala penilaian', group: 'table' },
  { key: 'gradeSystem', label: 'Sistem penilaian', group: 'table', types: ['pondok_lisan', 'pondok_mapel'] },
]

const SUPPORT_FIELDS: LabelFieldMeta[] = [
  { key: 'section_perilaku', label: 'Judul ketertiban', group: 'support', types: ['bulanan', 'umum'] },
  { key: 'pelanggaran_label', label: 'Pelanggaran', group: 'support', types: ['bulanan', 'umum'] },
  { key: 'prestasi_label', label: 'Prestasi', group: 'support', types: ['bulanan', 'umum'] },
  { key: 'sholat_label', label: 'Sholat', group: 'support', types: ['bulanan', 'umum'] },
  { key: 'section_hafalan', label: 'Judul hafalan', group: 'support', types: ['bulanan'] },
  { key: 'section_attendance', label: 'Judul absensi', group: 'support', types: ['bulanan', 'umum'] },
  { key: 'section_physical', label: 'Judul fisik', group: 'support', types: ['bulanan', 'umum'] },
  { key: 'catatan_label', label: 'Catatan wali kelas', group: 'support', types: ['bulanan', 'umum'] },
  { key: 'day_suffix', label: 'Satuan hari', group: 'support', types: ['bulanan', 'umum'] },
]

const SIGNATURE_FIELDS: LabelFieldMeta[] = [
  { key: 'guardian', label: 'Wali santri', group: 'signature' },
  { key: 'musyrif', label: 'Wali kelas', group: 'signature' },
  { key: 'role_wali_kelas', label: 'Wali kelas (judul)', group: 'signature', types: ['bulanan', 'umum'] },
  { key: 'role_wali_kelas_ujian', label: 'Wali kelas (ujian)', group: 'signature', types: ['pondok_lisan', 'pondok_mapel'] },
  { key: 'role_kepala_sekolah', label: 'Kepala sekolah', group: 'signature', types: ['pondok_lisan', 'pondok_mapel'] },
  { key: 'role_pengasuh', label: 'Pengasuh', group: 'signature', types: ['bulanan', 'umum'] },
  { key: 'guardianLisan', label: 'Wali ujian lisan', group: 'signature', types: ['pondok_lisan'] },
  { key: 'top_label_mengetahui', label: 'Keterangan atas tanda tangan', group: 'signature', types: ['bulanan', 'umum'] },
]

const FOOTER_FIELDS: LabelFieldMeta[] = [
  { key: 'report_number_prefix', label: 'Awalan nomor rapor', group: 'footer' },
  { key: 'report_no_label', label: 'Label nomor rapor', group: 'footer' },
  { key: 'print_time_label', label: 'Label waktu cetak', group: 'footer' },
  { key: 'footer_portal', label: 'Nama portal', group: 'footer' },
  { key: 'footer_qr_manual', label: 'Petunjuk QR manual', group: 'footer' },
  { key: 'footer_qr_signature', label: 'Petunjuk QR tanda tangan', group: 'footer' },
]

const STATIC_FIELDS: LabelFieldMeta[] = [
  { key: 'studentName', label: 'Nama santri', group: 'static' },
  { key: 'room', label: 'Kamar', group: 'static', types: ['bulanan'] },
  { key: 'class', label: 'Kelas', group: 'static' },
  { key: 'year', label: 'Tahun ajaran', group: 'static' },
  { key: 'absen_number_label', label: 'No. absen', group: 'static', types: ['pondok_lisan', 'pondok_mapel'] },
  { key: 'class_name_label', label: 'Nama kelas', group: 'static', types: ['pondok_lisan', 'pondok_mapel'] },
  { key: 'majelis_line', label: 'Baris majelis di kop ujian', group: 'static', types: ['pondok_lisan', 'pondok_mapel'] },
  { key: 'weight', label: 'Berat badan', group: 'static', types: ['bulanan', 'umum'] },
  { key: 'height', label: 'Tinggi badan', group: 'static', types: ['bulanan', 'umum'] },
  { key: 'ziyadah', label: 'Ziyadah', group: 'static', types: ['bulanan'] },
  { key: 'murojaah', label: "Muroja'ah", group: 'static', types: ['bulanan'] },
  { key: 'totalHafalan', label: 'Total hafalan', group: 'static', types: ['bulanan'] },
  { key: 'hafalanLisan', label: 'Hafalan lisan', group: 'static', types: ['pondok_lisan'] },
  { key: 'sick', label: 'Sakit', group: 'static', types: ['bulanan', 'umum'] },
  { key: 'home', label: 'Pulang', group: 'static', types: ['bulanan', 'umum'] },
  { key: 'izin', label: 'Izin', group: 'static', types: ['bulanan', 'umum'] },
  { key: 'alpa', label: 'Alpa', group: 'static', types: ['bulanan', 'umum'] },
  { key: 'practicalTitle', label: 'Ujian praktik', group: 'static', types: ['pondok_lisan'] },
  { key: 'practicalSubject', label: 'Materi praktik', group: 'static', types: ['pondok_lisan'] },
  { key: 'practicalPredicate', label: 'Predikat praktik', group: 'static', types: ['pondok_lisan'] },
  { key: 'totalLisan', label: 'Total lisan', group: 'static', types: ['pondok_lisan'] },
  { key: 'avgLisan', label: 'Rata-rata lisan', group: 'static', types: ['pondok_lisan'] },
]

export const LABEL_FIELDS: LabelFieldMeta[] = [
  ...TITLE_FIELDS,
  ...PERIOD_FIELDS,
  ...TABLE_FIELDS,
  ...SUPPORT_FIELDS,
  ...SIGNATURE_FIELDS,
  ...FOOTER_FIELDS,
  ...STATIC_FIELDS,
]

export const IDENTITY_FIELDS = [
  'agency_name',
  'school_name_id',
  'school_name_ar',
  'school_subtitle_ar',
  'school_address_line1',
  'school_address_line2',
  'logo_url',
  'headmaster_name_id',
  'headmaster_name_ar',
  'headmaster_title_id',
  'headmaster_title_ar',
  'pengasuh_name_id',
  'pengasuh_name_ar',
  'report_color_primary',
  'report_color_secondary',
  'app_domain',
  'school_town',
  'agency_logo_url',
] as const

export type IdentityField = (typeof IDENTITY_FIELDS)[number]
export type IdentityOverride = Partial<Record<IdentityField, string>>

export const IDENTITY_LABELS: Record<IdentityField, string> = {
  agency_name: 'Nama yayasan / lembaga induk (baris kop PDF)',
  school_name_id: 'Nama sekolah (Indonesia)',
  school_name_ar: 'Nama sekolah (Arab)',
  school_subtitle_ar: 'Subtitle sekolah (Arab)',
  school_address_line1: 'Alamat baris 1',
  school_address_line2: 'Alamat baris 2',
  logo_url: 'URL logo',
  headmaster_name_id: 'Nama kepala (Indonesia)',
  headmaster_name_ar: 'Nama kepala (Arab)',
  headmaster_title_id: 'Jabatan kepala (Indonesia)',
  headmaster_title_ar: 'Jabatan kepala (Arab)',
  pengasuh_name_id: 'Nama pengasuh (Indonesia)',
  pengasuh_name_ar: 'Nama pengasuh (Arab)',
  report_color_primary: 'Warna utama rapor',
  report_color_secondary: 'Warna sekunder rapor',
  app_domain: 'Domain verifikasi',
  school_town: 'Kota/kabupaten (tanda tangan)',
  agency_logo_url: 'URL logo lembaga (kanan kop)',
}

export function fieldAppliesTo(field: LabelFieldMeta, type: V1ReportType | 'global'): boolean {
  if (type === 'global' || !field.types) return true
  return field.types.includes(type)
}
