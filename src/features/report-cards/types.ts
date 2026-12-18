import type { ReportLabels } from './print/labels'
import type { PrintSettings } from './print/adapters'

export type ReportCardType = 'monthly' | 'pondok_oral' | 'pondok_subject' | 'general'

export type SemesterType = Exclude<ReportCardType, 'monthly'>

/** Baris ekstrakurikuler rapor umum: nama kegiatan, predikat A-D, dan deskripsi. */
export interface EkskulRow {
  name: string
  predicate?: string | null
  note: string | null
}

export interface MonthlyReport {
  id: string
  student_id: string
  month: number
  year: number
  /** Tahun ajaran pemilik baris (arsip, 0087). */
  academic_year_id?: string | null
  /** Snapshot kelas saat rapor disimpan (arsip, 0087). */
  class_id?: string | null
  finalized_at?: string | null
  finalized_by?: string | null
  /** Snapshot tampilan saat rapor difinalkan (0091). */
  snapshot?: ReportSnapshot | null
  character_score: number | null
  worship_score: number | null
  cleanliness_score: number | null
  quran_score: number | null
  language_score: number | null
  weight_kg: number | null
  height_cm: number | null
  ziyadah: string | null
  murojaah: string | null
  total_hafalan: string | null
  sholat: string | null
  sick_days: number
  excused_days: number
  absent_days: number
  early_leave_days: number
  notes: string | null
  violations: string | null
  achievements: string | null
  musyrif_name: string | null
  created_at?: string
  updated_at?: string
}

// Baris siap upsert (kolom skor datar)
export interface MonthlyReportPayload {
  student_id: string
  month: number
  year: number
  academic_year_id: string | null
  class_id: string | null
  musyrif_name: string | null
  character_score: number | null
  worship_score: number | null
  cleanliness_score: number | null
  quran_score: number | null
  language_score: number | null
  weight_kg: number | null
  height_cm: number | null
  ziyadah: string | null
  murojaah: string | null
  total_hafalan: string | null
  sholat: string | null
  sick_days: number
  excused_days: number
  absent_days: number
  early_leave_days: number
  notes: string | null
  violations: string | null
  achievements: string | null
  updated_by: string | null
}

export interface SemesterReport {
  id: string
  student_id: string
  report_type: SemesterType
  semester: 1 | 2
  academic_year_id: string
  class_id?: string | null
  scores: Record<string, number | null>
  extras: {
    weight_kg?: number | null
    height_cm?: number | null
    sholat?: string | null
    sick_days?: number
    excused_days?: number
    absent_days?: number
    early_leave_days?: number
    notes?: string | null
    /** Ringkasan hafalan di luar Juz 30-26 (mis. "Juz 30–25, 1–5") — hanya tampil bila terisi. */
    hafalan_note?: string | null
    /**
     * Juz yang diuji/dicapai santri ini pada semester ini (rapor lisan).
     * Kosong = perilaku lama (Juz 30-26). Urutan dipertahankan sesuai pilihan guru.
     */
    oral_juz?: number[]
    /** Penilaian ekskul semester (Kurikulum Merdeka) — nama, nilai, dan keterangan/capaian */
    ekskul?: EkskulRow[]
  }
  musyrif_name: string | null
  created_at?: string
  updated_at?: string
  /** Snapshot kop/template/label saat rapor difinalkan (0087). */
  snapshot?: ReportSnapshot | null
  finalized_at?: string | null
  finalized_by?: string | null
}

export interface SemesterReportPayload {
  student_id: string
  report_type: SemesterType
  semester: 1 | 2
  academic_year_id: string
  class_id?: string | null
  scores: Record<string, number | null>
  extras: SemesterReport['extras']
  musyrif_name: string | null
  updated_by: string | null
}

export interface ReportCardStudent {
  id: string
  name: string
  registration_code: string
  nisn?: string | null
  gender: 'L' | 'P' | null
  dorm_id: string | null
  guardian_name: string | null
  dorms?: { name: string } | null
}

/**
 * Salinan tampilan yang dibekukan saat rapor difinalkan. Dipakai `PrintCard`
 * agar rapor periode lama tidak berubah saat template/kop sekolah diubah.
 */
export interface ReportSnapshot {
  version: 1
  settings: PrintSettings
  className: string
  /**
   * Grade kelas saat finalisasi. Dibekukan karena aturan "Mengulang" pada tabel
   * halaqah bergantung pada SMP/SMA: tanpa ini, rapor yang dicetak ulang setelah
   * santri naik kelas bisa berubah predikatnya. Opsional agar snapshot lama (yang
   * belum menyimpannya) tetap terbaca; bila kosong, aturan tidak diterapkan.
   */
  grade?: string | null
  /**
   * Capaian juz per santri saat finalisasi (studentId -> daftar juz).
   *
   * Baris "Tahfidz Juz N" pada rapor lisan mengikuti daftar ini. Tanpa dibekukan,
   * mengubah capaian juz setelah rapor difinalkan akan mengubah isi rapor yang
   * sudah ditandatangani saat dicetak ulang. Opsional: snapshot lama tidak
   * menyimpannya, dan untuk itu pembaca jatuh ke data live seperti sebelumnya.
   */
  oralJuz?: Record<string, number[]>
  /**
   * Teks Prestasi per santri saat finalisasi. Dibekukan karena baris Prestasi
   * di rapor kini diturunkan dari `student_achievements`; tanpa ini, menambah
   * atau mengarsipkan prestasi setelah final akan mengubah cetak ulang arsip.
   * Opsional: snapshot lama tidak menyimpannya dan memakai teks tersimpan.
   */
  achievements?: Record<string, string>
  academicYear: string
  musyrif: string | null
  criteriaLabels: Record<string, { id?: string; ar?: string } | undefined>
  /** Daftar santri saat finalisasi; menjaga rapor lama tetap lengkap bila kelas berubah. */
  roster?: ReportCardStudent[]
}

export interface ReportCardClass {
  id: string
  name: string
  grade: string | null
  homeroom_employee_id: string | null
  homeroom_employee?: { name: string } | null
  academic_year_id: string | null
}

export interface BehaviorItem {
  student_id: string
  points: number
  notes: string | null
  reported_at: string
  rule_name: string | null
}

export interface SchoolSettings {
  school_name: string
  /** Nama yayasan/lembaga induk di baris kop PDF (migrasi 0167). */
  agency_name?: string | null
  school_address: string | null
  headmaster_name: string | null
  caretaker_name: string | null
  color_primary: string
  color_secondary: string
  /** Kolom opsional untuk kop raport (migrasi 0062). */
  school_name_ar?: string | null
  school_subtitle_ar?: string | null
  school_address_line1?: string | null
  school_address_line2?: string | null
  logo_url?: string | null
  headmaster_name_id?: string | null
  headmaster_name_ar?: string | null
  headmaster_title_id?: string | null
  headmaster_title_ar?: string | null
  pengasuh_name_id?: string | null
  pengasuh_name_ar?: string | null
  report_color_primary?: string | null
  report_color_secondary?: string | null
  report_labels?: Partial<ReportLabels> | null
  report_template?: Record<string, unknown> | null
  app_domain?: string | null
  /** Kota/kabupaten untuk baris tanda tangan dokumen cetak (migrasi 0123). */
  school_town?: string | null
  /** Logo lembaga di kanan kop kartu (migrasi 0123). Null = kosong. */
  agency_logo_url?: string | null
}

// Baris raport yang sedang diedit di tabel input (gabungan skor + extras)
export interface MonthlyDraft {
  character_score?: number | null
  worship_score?: number | null
  cleanliness_score?: number | null
  quran_score?: number | null
  language_score?: number | null
  weight_kg?: number | null
  height_cm?: number | null
  ziyadah?: string
  murojaah?: string
  total_hafalan?: string
  sholat?: string
  sick_days?: number
  excused_days?: number
  absent_days?: number
  early_leave_days?: number
  notes?: string
  violations?: string
  achievements?: string
}

export interface SemesterDraft {
  scores: Record<string, number | null>
  weight_kg?: number | null
  height_cm?: number | null
  sholat?: string
  sick_days?: number
  excused_days?: number
  absent_days?: number
  early_leave_days?: number
  notes?: string
  hafalan_note?: string
  /** Juz yang diuji/dicapai santri ini (rapor lisan). Kosong = pakai juz bawaan. */
  oral_juz?: number[]
  ekskul?: EkskulRow[]
}
