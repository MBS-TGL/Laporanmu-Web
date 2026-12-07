/**
 * Metadata 114 surah — cermin `public.quran_surahs` (migrasi 0100).
 *
 * Disimpan juga di klien dengan dua alasan:
 * 1. Form setoran halaqah tetap bisa memvalidasi ayat walau migrasi belum
 *    dijalankan atau query katalog sedang gagal.
 * 2. Halaman publik tidak perlu menunggu request hanya untuk menampilkan
 *    daftar surah.
 *
 * SUMBER KEBENARAN tetap tabel DB. Kalau keduanya berbeda, DB yang menang;
 * jangan menambah surah di sini tanpa menambah di migrasi.
 *
 * Teks ayat & terjemahan SENGAJA tidak ada di sini. Teks suci tidak boleh
 * digenerate dari ingatan model.
 */

export interface Surah {
  number: number
  nameLatin: string
  nameArabic: string
  ayatCount: number
  revelation: 'makkiyah' | 'madaniyah'
  revelationOrder: number
  /** Basmalah dihitung sebagai ayat pertama (hanya Al-Fatihah). */
  bismillahIsAyat: boolean
}

export const SURAHS: Surah[] = [
  { number: 1, nameLatin: 'Al-Fatihah', nameArabic: 'الفاتحة', ayatCount: 7, revelation: 'makkiyah', revelationOrder: 5, bismillahIsAyat: true },
  { number: 2, nameLatin: 'Al-Baqarah', nameArabic: 'البقرة', ayatCount: 286, revelation: 'madaniyah', revelationOrder: 87, bismillahIsAyat: false },
  { number: 3, nameLatin: 'Ali Imran', nameArabic: 'آل عمران', ayatCount: 200, revelation: 'madaniyah', revelationOrder: 89, bismillahIsAyat: false },
  { number: 4, nameLatin: 'An-Nisa', nameArabic: 'النساء', ayatCount: 176, revelation: 'madaniyah', revelationOrder: 92, bismillahIsAyat: false },
  { number: 5, nameLatin: 'Al-Maidah', nameArabic: 'المائدة', ayatCount: 120, revelation: 'madaniyah', revelationOrder: 112, bismillahIsAyat: false },
  { number: 6, nameLatin: 'Al-Anam', nameArabic: 'الأنعام', ayatCount: 165, revelation: 'makkiyah', revelationOrder: 55, bismillahIsAyat: false },
  { number: 7, nameLatin: 'Al-Araf', nameArabic: 'الأعراف', ayatCount: 206, revelation: 'makkiyah', revelationOrder: 39, bismillahIsAyat: false },
  { number: 8, nameLatin: 'Al-Anfal', nameArabic: 'الأنفال', ayatCount: 75, revelation: 'madaniyah', revelationOrder: 88, bismillahIsAyat: false },
  { number: 9, nameLatin: 'At-Taubah', nameArabic: 'التوبة', ayatCount: 129, revelation: 'madaniyah', revelationOrder: 113, bismillahIsAyat: false },
  { number: 10, nameLatin: 'Yunus', nameArabic: 'يونس', ayatCount: 109, revelation: 'makkiyah', revelationOrder: 51, bismillahIsAyat: false },
  { number: 11, nameLatin: 'Hud', nameArabic: 'هود', ayatCount: 123, revelation: 'makkiyah', revelationOrder: 52, bismillahIsAyat: false },
  { number: 12, nameLatin: 'Yusuf', nameArabic: 'يوسف', ayatCount: 111, revelation: 'makkiyah', revelationOrder: 53, bismillahIsAyat: false },
  { number: 13, nameLatin: 'Ar-Rad', nameArabic: 'الرعد', ayatCount: 43, revelation: 'madaniyah', revelationOrder: 96, bismillahIsAyat: false },
  { number: 14, nameLatin: 'Ibrahim', nameArabic: 'إبراهيم', ayatCount: 52, revelation: 'makkiyah', revelationOrder: 72, bismillahIsAyat: false },
  { number: 15, nameLatin: 'Al-Hijr', nameArabic: 'الحجر', ayatCount: 99, revelation: 'makkiyah', revelationOrder: 54, bismillahIsAyat: false },
  { number: 16, nameLatin: 'An-Nahl', nameArabic: 'النحل', ayatCount: 128, revelation: 'makkiyah', revelationOrder: 70, bismillahIsAyat: false },
  { number: 17, nameLatin: 'Al-Isra', nameArabic: 'الإسراء', ayatCount: 111, revelation: 'makkiyah', revelationOrder: 50, bismillahIsAyat: false },
  { number: 18, nameLatin: 'Al-Kahf', nameArabic: 'الكهف', ayatCount: 110, revelation: 'makkiyah', revelationOrder: 69, bismillahIsAyat: false },
  { number: 19, nameLatin: 'Maryam', nameArabic: 'مريم', ayatCount: 98, revelation: 'makkiyah', revelationOrder: 44, bismillahIsAyat: false },
  { number: 20, nameLatin: 'Ta-Ha', nameArabic: 'طه', ayatCount: 135, revelation: 'makkiyah', revelationOrder: 45, bismillahIsAyat: false },
  { number: 21, nameLatin: 'Al-Anbiya', nameArabic: 'الأنبياء', ayatCount: 112, revelation: 'makkiyah', revelationOrder: 73, bismillahIsAyat: false },
  { number: 22, nameLatin: 'Al-Hajj', nameArabic: 'الحج', ayatCount: 78, revelation: 'madaniyah', revelationOrder: 103, bismillahIsAyat: false },
  { number: 23, nameLatin: 'Al-Muminun', nameArabic: 'المؤمنون', ayatCount: 118, revelation: 'makkiyah', revelationOrder: 74, bismillahIsAyat: false },
  { number: 24, nameLatin: 'An-Nur', nameArabic: 'النور', ayatCount: 64, revelation: 'madaniyah', revelationOrder: 102, bismillahIsAyat: false },
  { number: 25, nameLatin: 'Al-Furqan', nameArabic: 'الفرقان', ayatCount: 77, revelation: 'makkiyah', revelationOrder: 42, bismillahIsAyat: false },
  { number: 26, nameLatin: 'Asy-Syuara', nameArabic: 'الشعراء', ayatCount: 227, revelation: 'makkiyah', revelationOrder: 47, bismillahIsAyat: false },
  { number: 27, nameLatin: 'An-Naml', nameArabic: 'النمل', ayatCount: 93, revelation: 'makkiyah', revelationOrder: 48, bismillahIsAyat: false },
  { number: 28, nameLatin: 'Al-Qasas', nameArabic: 'القصص', ayatCount: 88, revelation: 'makkiyah', revelationOrder: 49, bismillahIsAyat: false },
  { number: 29, nameLatin: 'Al-Ankabut', nameArabic: 'العنكبوت', ayatCount: 69, revelation: 'makkiyah', revelationOrder: 85, bismillahIsAyat: false },
  { number: 30, nameLatin: 'Ar-Rum', nameArabic: 'الروم', ayatCount: 60, revelation: 'makkiyah', revelationOrder: 84, bismillahIsAyat: false },
  { number: 31, nameLatin: 'Luqman', nameArabic: 'لقمان', ayatCount: 34, revelation: 'makkiyah', revelationOrder: 57, bismillahIsAyat: false },
  { number: 32, nameLatin: 'As-Sajdah', nameArabic: 'السجدة', ayatCount: 30, revelation: 'makkiyah', revelationOrder: 75, bismillahIsAyat: false },
  { number: 33, nameLatin: 'Al-Ahzab', nameArabic: 'الأحزاب', ayatCount: 73, revelation: 'madaniyah', revelationOrder: 90, bismillahIsAyat: false },
  { number: 34, nameLatin: 'Saba', nameArabic: 'سبأ', ayatCount: 54, revelation: 'makkiyah', revelationOrder: 58, bismillahIsAyat: false },
  { number: 35, nameLatin: 'Fatir', nameArabic: 'فاطر', ayatCount: 45, revelation: 'makkiyah', revelationOrder: 43, bismillahIsAyat: false },
  { number: 36, nameLatin: 'Yasin', nameArabic: 'يس', ayatCount: 83, revelation: 'makkiyah', revelationOrder: 41, bismillahIsAyat: false },
  { number: 37, nameLatin: 'As-Saffat', nameArabic: 'الصافات', ayatCount: 182, revelation: 'makkiyah', revelationOrder: 56, bismillahIsAyat: false },
  { number: 38, nameLatin: 'Sad', nameArabic: 'ص', ayatCount: 88, revelation: 'makkiyah', revelationOrder: 38, bismillahIsAyat: false },
  { number: 39, nameLatin: 'Az-Zumar', nameArabic: 'الزمر', ayatCount: 75, revelation: 'makkiyah', revelationOrder: 59, bismillahIsAyat: false },
  { number: 40, nameLatin: 'Al-Mumin', nameArabic: 'غافر', ayatCount: 85, revelation: 'makkiyah', revelationOrder: 60, bismillahIsAyat: false },
  { number: 41, nameLatin: 'Fussilat', nameArabic: 'فصلت', ayatCount: 54, revelation: 'makkiyah', revelationOrder: 61, bismillahIsAyat: false },
  { number: 42, nameLatin: 'Asy-Syura', nameArabic: 'الشورى', ayatCount: 53, revelation: 'makkiyah', revelationOrder: 62, bismillahIsAyat: false },
  { number: 43, nameLatin: 'Az-Zukhruf', nameArabic: 'الزخرف', ayatCount: 89, revelation: 'makkiyah', revelationOrder: 63, bismillahIsAyat: false },
  { number: 44, nameLatin: 'Ad-Dukhan', nameArabic: 'الدخان', ayatCount: 59, revelation: 'makkiyah', revelationOrder: 64, bismillahIsAyat: false },
  { number: 45, nameLatin: 'Al-Jasiyah', nameArabic: 'الجاثية', ayatCount: 37, revelation: 'makkiyah', revelationOrder: 65, bismillahIsAyat: false },
  { number: 46, nameLatin: 'Al-Ahqaf', nameArabic: 'الأحقاف', ayatCount: 35, revelation: 'makkiyah', revelationOrder: 66, bismillahIsAyat: false },
  { number: 47, nameLatin: 'Muhammad', nameArabic: 'محمد', ayatCount: 38, revelation: 'madaniyah', revelationOrder: 95, bismillahIsAyat: false },
  { number: 48, nameLatin: 'Al-Fath', nameArabic: 'الفتح', ayatCount: 29, revelation: 'madaniyah', revelationOrder: 111, bismillahIsAyat: false },
  { number: 49, nameLatin: 'Al-Hujurat', nameArabic: 'الحجرات', ayatCount: 18, revelation: 'madaniyah', revelationOrder: 106, bismillahIsAyat: false },
  { number: 50, nameLatin: 'Qaf', nameArabic: 'ق', ayatCount: 45, revelation: 'makkiyah', revelationOrder: 34, bismillahIsAyat: false },
  { number: 51, nameLatin: 'Az-Zariyat', nameArabic: 'الذاريات', ayatCount: 60, revelation: 'makkiyah', revelationOrder: 67, bismillahIsAyat: false },
  { number: 52, nameLatin: 'At-Tur', nameArabic: 'الطور', ayatCount: 49, revelation: 'makkiyah', revelationOrder: 76, bismillahIsAyat: false },
  { number: 53, nameLatin: 'An-Najm', nameArabic: 'النجم', ayatCount: 62, revelation: 'makkiyah', revelationOrder: 23, bismillahIsAyat: false },
  { number: 54, nameLatin: 'Al-Qamar', nameArabic: 'القمر', ayatCount: 55, revelation: 'makkiyah', revelationOrder: 37, bismillahIsAyat: false },
  { number: 55, nameLatin: 'Ar-Rahman', nameArabic: 'الرحمن', ayatCount: 78, revelation: 'madaniyah', revelationOrder: 97, bismillahIsAyat: false },
  { number: 56, nameLatin: 'Al-Waqiah', nameArabic: 'الواقعة', ayatCount: 96, revelation: 'makkiyah', revelationOrder: 46, bismillahIsAyat: false },
  { number: 57, nameLatin: 'Al-Hadid', nameArabic: 'الحديد', ayatCount: 29, revelation: 'madaniyah', revelationOrder: 94, bismillahIsAyat: false },
  { number: 58, nameLatin: 'Al-Mujadilah', nameArabic: 'المجادلة', ayatCount: 22, revelation: 'madaniyah', revelationOrder: 105, bismillahIsAyat: false },
  { number: 59, nameLatin: 'Al-Hasyr', nameArabic: 'الحشر', ayatCount: 24, revelation: 'madaniyah', revelationOrder: 101, bismillahIsAyat: false },
  { number: 60, nameLatin: 'Al-Mumtahanah', nameArabic: 'الممتحنة', ayatCount: 13, revelation: 'madaniyah', revelationOrder: 91, bismillahIsAyat: false },
  { number: 61, nameLatin: 'As-Saff', nameArabic: 'الصف', ayatCount: 14, revelation: 'madaniyah', revelationOrder: 109, bismillahIsAyat: false },
  { number: 62, nameLatin: 'Al-Jumuah', nameArabic: 'الجمعة', ayatCount: 11, revelation: 'madaniyah', revelationOrder: 110, bismillahIsAyat: false },
  { number: 63, nameLatin: 'Al-Munafiqun', nameArabic: 'المنافقون', ayatCount: 11, revelation: 'madaniyah', revelationOrder: 104, bismillahIsAyat: false },
  { number: 64, nameLatin: 'At-Tagabun', nameArabic: 'التغابن', ayatCount: 18, revelation: 'madaniyah', revelationOrder: 108, bismillahIsAyat: false },
  { number: 65, nameLatin: 'At-Talaq', nameArabic: 'الطلاق', ayatCount: 12, revelation: 'madaniyah', revelationOrder: 99, bismillahIsAyat: false },
  { number: 66, nameLatin: 'At-Tahrim', nameArabic: 'التحريم', ayatCount: 12, revelation: 'madaniyah', revelationOrder: 107, bismillahIsAyat: false },
  { number: 67, nameLatin: 'Al-Mulk', nameArabic: 'الملك', ayatCount: 30, revelation: 'makkiyah', revelationOrder: 77, bismillahIsAyat: false },
  { number: 68, nameLatin: 'Al-Qalam', nameArabic: 'القلم', ayatCount: 52, revelation: 'makkiyah', revelationOrder: 2, bismillahIsAyat: false },
  { number: 69, nameLatin: 'Al-Haqqah', nameArabic: 'الحاقة', ayatCount: 52, revelation: 'makkiyah', revelationOrder: 78, bismillahIsAyat: false },
  { number: 70, nameLatin: 'Al-Maarij', nameArabic: 'المعارج', ayatCount: 44, revelation: 'makkiyah', revelationOrder: 79, bismillahIsAyat: false },
  { number: 71, nameLatin: 'Nuh', nameArabic: 'نوح', ayatCount: 28, revelation: 'makkiyah', revelationOrder: 71, bismillahIsAyat: false },
  { number: 72, nameLatin: 'Al-Jinn', nameArabic: 'الجن', ayatCount: 28, revelation: 'makkiyah', revelationOrder: 40, bismillahIsAyat: false },
  { number: 73, nameLatin: 'Al-Muzzammil', nameArabic: 'المزمل', ayatCount: 20, revelation: 'makkiyah', revelationOrder: 3, bismillahIsAyat: false },
  { number: 74, nameLatin: 'Al-Muddassir', nameArabic: 'المدثر', ayatCount: 56, revelation: 'makkiyah', revelationOrder: 4, bismillahIsAyat: false },
  { number: 75, nameLatin: 'Al-Qiyamah', nameArabic: 'القيامة', ayatCount: 40, revelation: 'makkiyah', revelationOrder: 31, bismillahIsAyat: false },
  { number: 76, nameLatin: 'Al-Insan', nameArabic: 'الإنسان', ayatCount: 31, revelation: 'madaniyah', revelationOrder: 98, bismillahIsAyat: false },
  { number: 77, nameLatin: 'Al-Mursalat', nameArabic: 'المرسلات', ayatCount: 50, revelation: 'makkiyah', revelationOrder: 33, bismillahIsAyat: false },
  { number: 78, nameLatin: 'An-Naba', nameArabic: 'النبأ', ayatCount: 40, revelation: 'makkiyah', revelationOrder: 80, bismillahIsAyat: false },
  { number: 79, nameLatin: 'An-Naziat', nameArabic: 'النازعات', ayatCount: 46, revelation: 'makkiyah', revelationOrder: 81, bismillahIsAyat: false },
  { number: 80, nameLatin: 'Abasa', nameArabic: 'عبس', ayatCount: 42, revelation: 'makkiyah', revelationOrder: 24, bismillahIsAyat: false },
  { number: 81, nameLatin: 'At-Takwir', nameArabic: 'التكوير', ayatCount: 29, revelation: 'makkiyah', revelationOrder: 7, bismillahIsAyat: false },
  { number: 82, nameLatin: 'Al-Infitar', nameArabic: 'الانفطار', ayatCount: 19, revelation: 'makkiyah', revelationOrder: 82, bismillahIsAyat: false },
  { number: 83, nameLatin: 'Al-Mutaffifin', nameArabic: 'المطففين', ayatCount: 36, revelation: 'makkiyah', revelationOrder: 86, bismillahIsAyat: false },
  { number: 84, nameLatin: 'Al-Insyiqaq', nameArabic: 'الانشقاق', ayatCount: 25, revelation: 'makkiyah', revelationOrder: 83, bismillahIsAyat: false },
  { number: 85, nameLatin: 'Al-Buruj', nameArabic: 'البروج', ayatCount: 22, revelation: 'makkiyah', revelationOrder: 27, bismillahIsAyat: false },
  { number: 86, nameLatin: 'At-Tariq', nameArabic: 'الطارق', ayatCount: 17, revelation: 'makkiyah', revelationOrder: 36, bismillahIsAyat: false },
  { number: 87, nameLatin: 'Al-Ala', nameArabic: 'الأعلى', ayatCount: 19, revelation: 'makkiyah', revelationOrder: 8, bismillahIsAyat: false },
  { number: 88, nameLatin: 'Al-Gasyiyah', nameArabic: 'الغاشية', ayatCount: 26, revelation: 'makkiyah', revelationOrder: 68, bismillahIsAyat: false },
  { number: 89, nameLatin: 'Al-Fajr', nameArabic: 'الفجر', ayatCount: 30, revelation: 'makkiyah', revelationOrder: 10, bismillahIsAyat: false },
  { number: 90, nameLatin: 'Al-Balad', nameArabic: 'البلد', ayatCount: 20, revelation: 'makkiyah', revelationOrder: 35, bismillahIsAyat: false },
  { number: 91, nameLatin: 'Asy-Syams', nameArabic: 'الشمس', ayatCount: 15, revelation: 'makkiyah', revelationOrder: 26, bismillahIsAyat: false },
  { number: 92, nameLatin: 'Al-Lail', nameArabic: 'الليل', ayatCount: 21, revelation: 'makkiyah', revelationOrder: 9, bismillahIsAyat: false },
  { number: 93, nameLatin: 'Ad-Duha', nameArabic: 'الضحى', ayatCount: 11, revelation: 'makkiyah', revelationOrder: 11, bismillahIsAyat: false },
  { number: 94, nameLatin: 'Asy-Syarh', nameArabic: 'الشرح', ayatCount: 8, revelation: 'makkiyah', revelationOrder: 12, bismillahIsAyat: false },
  { number: 95, nameLatin: 'At-Tin', nameArabic: 'التين', ayatCount: 8, revelation: 'makkiyah', revelationOrder: 28, bismillahIsAyat: false },
  { number: 96, nameLatin: 'Al-Alaq', nameArabic: 'العلق', ayatCount: 19, revelation: 'makkiyah', revelationOrder: 1, bismillahIsAyat: false },
  { number: 97, nameLatin: 'Al-Qadr', nameArabic: 'القدر', ayatCount: 5, revelation: 'makkiyah', revelationOrder: 25, bismillahIsAyat: false },
  { number: 98, nameLatin: 'Al-Bayyinah', nameArabic: 'البينة', ayatCount: 8, revelation: 'madaniyah', revelationOrder: 100, bismillahIsAyat: false },
  { number: 99, nameLatin: 'Az-Zalzalah', nameArabic: 'الزلزلة', ayatCount: 8, revelation: 'madaniyah', revelationOrder: 93, bismillahIsAyat: false },
  { number: 100, nameLatin: 'Al-Adiyat', nameArabic: 'العاديات', ayatCount: 11, revelation: 'makkiyah', revelationOrder: 14, bismillahIsAyat: false },
  { number: 101, nameLatin: 'Al-Qariah', nameArabic: 'القارعة', ayatCount: 11, revelation: 'makkiyah', revelationOrder: 30, bismillahIsAyat: false },
  { number: 102, nameLatin: 'At-Takasur', nameArabic: 'التكاثر', ayatCount: 8, revelation: 'makkiyah', revelationOrder: 16, bismillahIsAyat: false },
  { number: 103, nameLatin: 'Al-Asr', nameArabic: 'العصر', ayatCount: 3, revelation: 'makkiyah', revelationOrder: 13, bismillahIsAyat: false },
  { number: 104, nameLatin: 'Al-Humazah', nameArabic: 'الهمزة', ayatCount: 9, revelation: 'makkiyah', revelationOrder: 32, bismillahIsAyat: false },
  { number: 105, nameLatin: 'Al-Fil', nameArabic: 'الفيل', ayatCount: 5, revelation: 'makkiyah', revelationOrder: 19, bismillahIsAyat: false },
  { number: 106, nameLatin: 'Quraisy', nameArabic: 'قريش', ayatCount: 4, revelation: 'makkiyah', revelationOrder: 29, bismillahIsAyat: false },
  { number: 107, nameLatin: 'Al-Maun', nameArabic: 'الماعون', ayatCount: 7, revelation: 'makkiyah', revelationOrder: 17, bismillahIsAyat: false },
  { number: 108, nameLatin: 'Al-Kausar', nameArabic: 'الكوثر', ayatCount: 3, revelation: 'makkiyah', revelationOrder: 15, bismillahIsAyat: false },
  { number: 109, nameLatin: 'Al-Kafirun', nameArabic: 'الكافرون', ayatCount: 6, revelation: 'makkiyah', revelationOrder: 18, bismillahIsAyat: false },
  { number: 110, nameLatin: 'An-Nasr', nameArabic: 'النصر', ayatCount: 3, revelation: 'madaniyah', revelationOrder: 114, bismillahIsAyat: false },
  { number: 111, nameLatin: 'Al-Lahab', nameArabic: 'اللهب', ayatCount: 5, revelation: 'makkiyah', revelationOrder: 6, bismillahIsAyat: false },
  { number: 112, nameLatin: 'Al-Ikhlas', nameArabic: 'الإخلاص', ayatCount: 4, revelation: 'makkiyah', revelationOrder: 22, bismillahIsAyat: false },
  { number: 113, nameLatin: 'Al-Falaq', nameArabic: 'الفلق', ayatCount: 5, revelation: 'makkiyah', revelationOrder: 20, bismillahIsAyat: false },
  { number: 114, nameLatin: 'An-Nas', nameArabic: 'الناس', ayatCount: 6, revelation: 'makkiyah', revelationOrder: 21, bismillahIsAyat: false },
]

const BY_NUMBER = new Map(SURAHS.map((s) => [s.number, s]))

export function surahByNumber(number: number | null | undefined): Surah | undefined {
  if (!number) return undefined
  return BY_NUMBER.get(number)
}

/** Jumlah ayat surah, atau undefined bila nomor tidak dikenal. */
export function ayatCountOf(number: number | null | undefined): number | undefined {
  return surahByNumber(number)?.ayatCount
}

/** Opsi Select: "2 · Al-Baqarah (286 ayat)". */
export function surahOptions(): { value: number; label: string }[] {
  return SURAHS.map((s) => ({
    value: s.number,
    label: `${s.number} · ${s.nameLatin} (${s.ayatCount} ayat)`,
  }))
}

export const REVELATION_LABEL: Record<Surah['revelation'], string> = {
  makkiyah: 'Makkiyah',
  madaniyah: 'Madaniyah',
}
