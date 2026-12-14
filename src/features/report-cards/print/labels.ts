export const BULAN = [
  { id: 1, ar: 'يناير', id_str: 'Januari' },
  { id: 2, ar: 'فبراير', id_str: 'Februari' },
  { id: 3, ar: 'مارس', id_str: 'Maret' },
  { id: 4, ar: 'أبريل', id_str: 'April' },
  { id: 5, ar: 'مايو', id_str: 'Mei' },
  { id: 6, ar: 'يونيو', id_str: 'Juni' },
  { id: 7, ar: 'يوليو', id_str: 'Juli' },
  { id: 8, ar: 'أغسطس', id_str: 'Agustus' },
  { id: 9, ar: 'سبتمبر', id_str: 'September' },
  { id: 10, ar: 'أكتوبر', id_str: 'Oktober' },
  { id: 11, ar: 'نوفمبر', id_str: 'November' },
  { id: 12, ar: 'ديسمبر', id_str: 'Desember' },
] as const

export const MONTH_NAMES = BULAN.map((bulan) => bulan.id_str)

export const LIST_KAMAR = [
  { id: 'Fachruddin', ar: 'فخر الدين' },
  { id: 'Ibrahim', ar: 'إبراهيم' },
  { id: 'Ahmad Dahlan', ar: 'أحمد دحلان' },
  { id: 'Mas Mansyur', ar: 'ماس منصور' },
  { id: 'Buya Hamka', ar: 'بويا هامكا' },
]

export const toArabicNum = (value: string | number): string =>
  String(value).replace(/[0-9]/g, (digit) => '٠١٢٣٤٥٦٧٨٩'[Number(digit)])

export const LABEL = {
  ar: {
    studentName: 'اسم الطالب',
    room: 'الغرفة',
    class: 'الفصل',
    year: 'العام الدراسي',
    subject: 'جوانب التقييم',
    subjectExam: 'المواد الدراسية',
    score: 'النقاط',
    grade: 'التقدير',
    num: 'الرقم',
    weight: 'وزن البدن',
    height: 'طول البدن',
    ziyadah: 'الزيادة',
    murojaah: 'المراجعة',
    totalHafalan: 'المحفوظات',
    sick: 'للمرض',
    home: 'للرجوع',
    izin: 'الإذن',
    alpa: 'بلا إذن',
    gradeScale: 'نظام التقدير',
    musyrif: 'مربي الفصل',
    guardian: 'ولي الأمر',
    month: 'شهر',
    subjectLisan: 'مواد الاختبار',
    totalLisan: 'المجموع الإجمالي',
    avgLisan: 'المعدّل',
    guardianLisan: 'ولي الأمر',
    practicalTitle: 'الاختبار التطبيقي',
    practicalSubject: 'المواد التطبيقية',
    practicalPredicate: 'التقدير التطبيقي',
    gradeSystem: 'نظام التقدير',
    hafalanLisan: 'الحفظ',
  },
  id: {
    studentName: 'Nama Santri',
    room: 'Kamar',
    class: 'Kelas',
    year: 'Tahun Ajaran',
    subject: 'Aspek Penilaian',
    subjectExam: 'Mata Pelajaran',
    score: 'Nilai',
    grade: 'Predikat',
    num: 'No',
    weight: 'Berat Badan',
    height: 'Tinggi Badan',
    ziyadah: 'Ziyadah',
    murojaah: "Muroja'ah",
    totalHafalan: 'Hafalan',
    sick: 'Sakit',
    home: 'Pulang',
    izin: 'Izin',
    alpa: 'Alpa',
    gradeScale: 'Skala Penilaian',
    musyrif: 'Wali Kelas',
    guardian: 'Wali Santri',
    month: 'Bulan',
    subjectLisan: 'Materi Ujian',
    totalLisan: 'Jumlah Nilai',
    avgLisan: 'Rata-rata',
    guardianLisan: 'Orang Tua/Wali Murid',
    practicalTitle: 'Ujian Praktik',
    practicalSubject: 'Materi Praktik',
    practicalPredicate: 'Predikat Praktik',
    gradeSystem: 'Sistem Penilaian',
    hafalanLisan: 'Hafalan',
  },
} as const

export interface ReportLabelPair {
  id: string
  ar: string
}

/** Override label aspek per kunci kriteria; bagian yang kosong memakai default. */
export interface CriterionLabel {
  id?: string
  ar?: string
}

type StaticLabelKey = keyof typeof LABEL.id

const STATIC_LABEL_PAIRS = Object.keys(LABEL.id).reduce((acc, key) => {
  const typedKey = key as StaticLabelKey
  acc[typedKey] = { id: LABEL.id[typedKey], ar: LABEL.ar[typedKey] }
  return acc
}, {} as Record<StaticLabelKey, ReportLabelPair>)

export interface ReportLabels extends Record<StaticLabelKey, ReportLabelPair> {
  monthly_report: ReportLabelPair
  section_physical: ReportLabelPair
  section_hafalan: ReportLabelPair
  section_attendance: ReportLabelPair
  catatan_label: ReportLabelPair
  total_label: ReportLabelPair
  avg_label: ReportLabelPair
  kkm_label: ReportLabelPair
  ujian_lisan_report: ReportLabelPair
  ujian_pondok_report: ReportLabelPair
  general_report: ReportLabelPair
  semester_ganjil: ReportLabelPair
  semester_genap: ReportLabelPair
  period_prefix_lisan: ReportLabelPair
  period_prefix_pondok: ReportLabelPair
  period_prefix_general: ReportLabelPair
  section_perilaku: ReportLabelPair
  pelanggaran_label: ReportLabelPair
  prestasi_label: ReportLabelPair
  sholat_label: ReportLabelPair
  role_kepala_sekolah: ReportLabelPair
  role_wali_kelas: ReportLabelPair
  role_wali_kelas_ujian: ReportLabelPair
  role_pengasuh: ReportLabelPair
  top_label_mengetahui: ReportLabelPair
  absen_number_label: ReportLabelPair
  class_name_label: ReportLabelPair
  ranking_label: ReportLabelPair
  oral_exam_result: ReportLabelPair
  written_exam_result: ReportLabelPair
  oral_exam_title: ReportLabelPair
  written_exam_title: ReportLabelPair
  majelis_line: ReportLabelPair
  day_suffix: ReportLabelPair
  footer_portal: ReportLabelPair
  footer_qr_manual: ReportLabelPair
  footer_qr_signature: ReportLabelPair
  report_no_label: ReportLabelPair
  print_time_label: ReportLabelPair
  criteria_labels: Record<string, CriterionLabel>
  report_number_prefix: string
}

export const DEFAULT_REPORT_LABELS: ReportLabels = {
  ...STATIC_LABEL_PAIRS,
  monthly_report: { id: 'Evaluasi Harian Santri', ar: 'التقييم اليومي' },
  section_physical: { id: 'PERKEMBANGAN FISIK', ar: 'التطور البدني' },
  section_hafalan: { id: 'PERKEMBANGAN HAFALAN', ar: 'تطور الحفظ' },
  section_attendance: { id: 'ABSENSI', ar: 'الغياب' },
  catatan_label: { id: 'Catatan Wali Kelas', ar: 'ملاحظة' },
  total_label: { id: 'Jumlah Nilai', ar: 'المجموع الإجمالي' },
  avg_label: { id: 'Rata-rata', ar: 'المعدل' },
  kkm_label: { id: 'KKM', ar: 'KKM' },
  ujian_lisan_report: { id: 'Rapor Ujian Lisan', ar: 'تقرير الاختبار الشفهي' },
  ujian_pondok_report: { id: 'Rapor Ujian Tulis', ar: 'تقرير الاختبار التحريري' },
  general_report: { id: 'Rapor Umum', ar: 'تقرير عام' },
  semester_ganjil: { id: 'Ganjil', ar: 'الأول' },
  semester_genap: { id: 'Genap', ar: 'الثاني' },
  period_prefix_lisan: { id: 'Semester', ar: 'للفصل الدراسي' },
  period_prefix_pondok: { id: 'Semester', ar: 'لآخر السنة للفصل الدراسى' },
  period_prefix_general: { id: 'Semester', ar: 'الفصل الدراسي' },
  section_perilaku: { id: 'KETERTIBAN', ar: 'ملاحظات السلوك' },
  pelanggaran_label: { id: 'Pelanggaran', ar: 'المخالفات' },
  prestasi_label: { id: 'Prestasi', ar: 'الإنجازات' },
  sholat_label: { id: 'Sholat', ar: 'الصلاة' },
  role_kepala_sekolah: { id: 'Kepala Sekolah', ar: 'رئيس المدرسة' },
  role_wali_kelas: { id: 'Wali Kelas', ar: 'مربي الفصل' },
  role_wali_kelas_ujian: { id: 'Wali Kelas', ar: 'رائد الفصل' },
  role_pengasuh: { id: 'Pengasuh', ar: 'المشرف' },
  top_label_mengetahui: { id: 'Mengetahui,', ar: '' },
  absen_number_label: { id: 'No. Absen', ar: 'رقم الطالب' },
  class_name_label: { id: 'Nama Kelas', ar: 'الفصل' },
  ranking_label: { id: 'Ranking', ar: 'الرتبة' },
  oral_exam_result: { id: 'Hasil Ujian Lisan', ar: 'نتيجة الاختبار الشفهي' },
  written_exam_result: { id: 'Hasil Ujian Tulis', ar: 'نتيجة الإختبار' },
  oral_exam_title: { id: 'Ujian Lisan', ar: 'الاختبار الشفهي' },
  written_exam_title: { id: 'Ujian Tulis', ar: 'الاختبار للدراسة الإسلامية' },
  majelis_line: {
    id: 'Majelis Pendidikan Dasar dan Menengah Pimpinan Cabang Muhammadiyah',
    ar: 'المجلس التعليمي للمرحلتين الابتدائية والمتوسطة التابع للرئاسة الفرعية للجمعية المحمدية',
  },
  day_suffix: { id: 'hari', ar: 'يَوْم' },
  footer_portal: { id: 'LaporanMu Academic Portal', ar: 'بوابة LaporanMu الأكاديمية' },
  footer_qr_manual: { id: 'Pindai QR untuk verifikasi keaslian raport', ar: 'امسح الرمز للتحقق من صحة التقرير' },
  footer_qr_signature: { id: 'Pindai QR pada kolom tanda tangan untuk verifikasi', ar: 'امسح رمز QR على التوقيع للتحقق' },
  report_no_label: { id: 'No. Rapor: ', ar: 'رقم التقرير: ' },
  print_time_label: { id: 'Waktu Cetak: ', ar: 'تاريخ الطباعة: ' },
  criteria_labels: {},
  report_number_prefix: 'RPT',
}

/** Ubah "\\n" literalan menjadi baris baru sungguhan agar bisa dipakai di kertas. */
export function normalizeLabelText(value: string): string {
  return value.replace(/\\n/g, '\n')
}

function mergePairs(
  base: ReportLabelPair,
  saved: unknown,
): ReportLabelPair {
  if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return base
  const raw = saved as Partial<ReportLabelPair>
  return {
    id: typeof raw.id === 'string' ? normalizeLabelText(raw.id) : base.id,
    ar: typeof raw.ar === 'string' ? normalizeLabelText(raw.ar) : base.ar,
  }
}

/** Gabung beberapa lapis label (default -> global -> per tipe), field per field. */
export function mergeLabelLayers(
  layers: (Partial<ReportLabels> | null | undefined)[],
): ReportLabels {
  const result = { ...DEFAULT_REPORT_LABELS } as ReportLabels
  const mutable = result as unknown as Record<string, unknown>
  const criteria: Record<string, CriterionLabel> = {}
  for (const layer of layers) {
    if (!layer || typeof layer !== 'object') continue
    const rawLayer = layer as Record<string, unknown>
    for (const key of Object.keys(DEFAULT_REPORT_LABELS) as (keyof ReportLabels)[]) {
      if (key === 'criteria_labels') {
        const rawMap = rawLayer.criteria_labels
        if (!rawMap || typeof rawMap !== 'object' || Array.isArray(rawMap)) continue
        for (const [criterionKey, raw] of Object.entries(rawMap)) {
          if (!raw || typeof raw !== 'object' || Array.isArray(raw)) continue
          const value = raw as CriterionLabel
          const prev = criteria[criterionKey] ?? {}
          criteria[criterionKey] = {
            id: typeof value.id === 'string' && value.id ? normalizeLabelText(value.id) : prev.id,
            ar: typeof value.ar === 'string' && value.ar ? normalizeLabelText(value.ar) : prev.ar,
          }
        }
        continue
      }
      const value = rawLayer[key]
      if (value === undefined) continue
      const base = mutable[key]
      if (typeof base === 'string') {
        if (typeof value === 'string' && value) mutable[key] = normalizeLabelText(value)
      } else {
        mutable[key] = mergePairs(base as ReportLabelPair, value)
      }
    }
  }
  result.criteria_labels = criteria
  return result
}

/** Gabung label tersimpan dengan default. Aman terhadap jsonb null/partial. */
export function getReportLabels(settings: {
  report_labels?: Partial<ReportLabels> | null
}): ReportLabels {
  return mergeLabelLayers([settings.report_labels])
}
