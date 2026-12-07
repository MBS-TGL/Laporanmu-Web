-- ============================================================
-- 0102: Katalog 114 surah Al-Qur'an (fondasi tahfidz)
--
-- Masalah yang diselesaikan: `tahfidz_records.surah` adalah teks bebas
-- (`0022_v2_modules.sql`, tanpa kunci), dan form memakai
-- `<Input placeholder="Contoh: Al-Baqarah" />` dengan `max={286}` untuk
-- SEMUA surah. Akibatnya "Al Baqoroh", "al-baqarah", dan "Baqarah" menjadi
-- tiga surah berbeda, dan ayat surah pendek bisa diisi 286.
--
-- Tabel ini menyimpan METADATA saja: nama, jumlah ayat, juz, tempat turun.
-- Teks ayat & terjemahan SENGAJA tidak disimpan di sini — teks suci tidak
-- boleh digenerate dari ingatan model. Halaman baca mengambil teks dari API
-- tepercaya saat dibuka; lihat `src/features/quran/`.
--
-- Konsep lintas lembaga: tanpa `entity_id`, dan TIDAK terikat tahun ajaran
-- (katalog Al-Qur'an berlaku universal). Karena itu sengaja tanpa
-- `academic_year_id` dan tanpa trigger `guard_year` — jangan ditambahkan.
--
-- Penomoran 0102: 0095-0101 sudah dipakai pekerjaan paralel. Cek
-- `ls supabase/migrations/` sebelum menomori berikutnya.
--
-- Penerapan: Supabase SQL Editor (jangan `supabase db push`). Idempoten.
-- ============================================================

create table if not exists public.quran_surahs (
  number smallint primary key check (number between 1 and 114),
  name_latin text not null,
  name_arabic text not null,
  ayat_count smallint not null check (ayat_count between 3 and 286),
  revelation text not null check (revelation in ('makkiyah', 'madaniyah')),
  /** Urutan turun (1..114) — beda dari urutan mushaf. */
  revelation_order smallint,
  /** true untuk 29 surah yang dibuka dengan basmalah sebagai ayat pertama. */
  bismillah_is_ayat boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.quran_surahs enable row level security;

-- Katalog publik: boleh dibaca siapa pun, termasuk halaman baca tanpa login.
drop policy if exists quran_surahs_select on public.quran_surahs;
create policy quran_surahs_select
  on public.quran_surahs for select
  to anon, authenticated
  using (true);

-- Tidak ada policy insert/update/delete: katalog hanya diubah lewat migrasi.

comment on table public.quran_surahs is
  'Metadata 114 surah. Teks ayat & terjemahan diambil dari API tepercaya, tidak disimpan di sini.';

-- ------------------------------------------------------------
-- Seed 114 surah. Urutan = urutan mushaf.
-- Nama latin mengikuti ejaan Kemenag RI (dipakai rapor & buku prestasi).
-- ------------------------------------------------------------
insert into public.quran_surahs
  (number, name_latin, name_arabic, ayat_count, revelation, revelation_order, bismillah_is_ayat)
values
  (1,'Al-Fatihah','الفاتحة',7,'makkiyah',5,true),
  (2,'Al-Baqarah','البقرة',286,'madaniyah',87,false),
  (3,'Ali Imran','آل عمران',200,'madaniyah',89,false),
  (4,'An-Nisa','النساء',176,'madaniyah',92,false),
  (5,'Al-Maidah','المائدة',120,'madaniyah',112,false),
  (6,'Al-Anam','الأنعام',165,'makkiyah',55,false),
  (7,'Al-Araf','الأعراف',206,'makkiyah',39,false),
  (8,'Al-Anfal','الأنفال',75,'madaniyah',88,false),
  (9,'At-Taubah','التوبة',129,'madaniyah',113,false),
  (10,'Yunus','يونس',109,'makkiyah',51,false),
  (11,'Hud','هود',123,'makkiyah',52,false),
  (12,'Yusuf','يوسف',111,'makkiyah',53,false),
  (13,'Ar-Rad','الرعد',43,'madaniyah',96,false),
  (14,'Ibrahim','إبراهيم',52,'makkiyah',72,false),
  (15,'Al-Hijr','الحجر',99,'makkiyah',54,false),
  (16,'An-Nahl','النحل',128,'makkiyah',70,false),
  (17,'Al-Isra','الإسراء',111,'makkiyah',50,false),
  (18,'Al-Kahf','الكهف',110,'makkiyah',69,false),
  (19,'Maryam','مريم',98,'makkiyah',44,false),
  (20,'Ta-Ha','طه',135,'makkiyah',45,false),
  (21,'Al-Anbiya','الأنبياء',112,'makkiyah',73,false),
  (22,'Al-Hajj','الحج',78,'madaniyah',103,false),
  (23,'Al-Muminun','المؤمنون',118,'makkiyah',74,false),
  (24,'An-Nur','النور',64,'madaniyah',102,false),
  (25,'Al-Furqan','الفرقان',77,'makkiyah',42,false),
  (26,'Asy-Syuara','الشعراء',227,'makkiyah',47,false),
  (27,'An-Naml','النمل',93,'makkiyah',48,false),
  (28,'Al-Qasas','القصص',88,'makkiyah',49,false),
  (29,'Al-Ankabut','العنكبوت',69,'makkiyah',85,false),
  (30,'Ar-Rum','الروم',60,'makkiyah',84,false),
  (31,'Luqman','لقمان',34,'makkiyah',57,false),
  (32,'As-Sajdah','السجدة',30,'makkiyah',75,false),
  (33,'Al-Ahzab','الأحزاب',73,'madaniyah',90,false),
  (34,'Saba','سبأ',54,'makkiyah',58,false),
  (35,'Fatir','فاطر',45,'makkiyah',43,false),
  (36,'Yasin','يس',83,'makkiyah',41,false),
  (37,'As-Saffat','الصافات',182,'makkiyah',56,false),
  (38,'Sad','ص',88,'makkiyah',38,false),
  (39,'Az-Zumar','الزمر',75,'makkiyah',59,false),
  (40,'Al-Mumin','غافر',85,'makkiyah',60,false),
  (41,'Fussilat','فصلت',54,'makkiyah',61,false),
  (42,'Asy-Syura','الشورى',53,'makkiyah',62,false),
  (43,'Az-Zukhruf','الزخرف',89,'makkiyah',63,false),
  (44,'Ad-Dukhan','الدخان',59,'makkiyah',64,false),
  (45,'Al-Jasiyah','الجاثية',37,'makkiyah',65,false),
  (46,'Al-Ahqaf','الأحقاف',35,'makkiyah',66,false),
  (47,'Muhammad','محمد',38,'madaniyah',95,false),
  (48,'Al-Fath','الفتح',29,'madaniyah',111,false),
  (49,'Al-Hujurat','الحجرات',18,'madaniyah',106,false),
  (50,'Qaf','ق',45,'makkiyah',34,false),
  (51,'Az-Zariyat','الذاريات',60,'makkiyah',67,false),
  (52,'At-Tur','الطور',49,'makkiyah',76,false),
  (53,'An-Najm','النجم',62,'makkiyah',23,false),
  (54,'Al-Qamar','القمر',55,'makkiyah',37,false),
  (55,'Ar-Rahman','الرحمن',78,'madaniyah',97,false),
  (56,'Al-Waqiah','الواقعة',96,'makkiyah',46,false),
  (57,'Al-Hadid','الحديد',29,'madaniyah',94,false),
  (58,'Al-Mujadilah','المجادلة',22,'madaniyah',105,false),
  (59,'Al-Hasyr','الحشر',24,'madaniyah',101,false),
  (60,'Al-Mumtahanah','الممتحنة',13,'madaniyah',91,false),
  (61,'As-Saff','الصف',14,'madaniyah',109,false),
  (62,'Al-Jumuah','الجمعة',11,'madaniyah',110,false),
  (63,'Al-Munafiqun','المنافقون',11,'madaniyah',104,false),
  (64,'At-Tagabun','التغابن',18,'madaniyah',108,false),
  (65,'At-Talaq','الطلاق',12,'madaniyah',99,false),
  (66,'At-Tahrim','التحريم',12,'madaniyah',107,false),
  (67,'Al-Mulk','الملك',30,'makkiyah',77,false),
  (68,'Al-Qalam','القلم',52,'makkiyah',2,false),
  (69,'Al-Haqqah','الحاقة',52,'makkiyah',78,false),
  (70,'Al-Maarij','المعارج',44,'makkiyah',79,false),
  (71,'Nuh','نوح',28,'makkiyah',71,false),
  (72,'Al-Jinn','الجن',28,'makkiyah',40,false),
  (73,'Al-Muzzammil','المزمل',20,'makkiyah',3,false),
  (74,'Al-Muddassir','المدثر',56,'makkiyah',4,false),
  (75,'Al-Qiyamah','القيامة',40,'makkiyah',31,false),
  (76,'Al-Insan','الإنسان',31,'madaniyah',98,false),
  (77,'Al-Mursalat','المرسلات',50,'makkiyah',33,false),
  (78,'An-Naba','النبأ',40,'makkiyah',80,false),
  (79,'An-Naziat','النازعات',46,'makkiyah',81,false),
  (80,'Abasa','عبس',42,'makkiyah',24,false),
  (81,'At-Takwir','التكوير',29,'makkiyah',7,false),
  (82,'Al-Infitar','الانفطار',19,'makkiyah',82,false),
  (83,'Al-Mutaffifin','المطففين',36,'makkiyah',86,false),
  (84,'Al-Insyiqaq','الانشقاق',25,'makkiyah',83,false),
  (85,'Al-Buruj','البروج',22,'makkiyah',27,false),
  (86,'At-Tariq','الطارق',17,'makkiyah',36,false),
  (87,'Al-Ala','الأعلى',19,'makkiyah',8,false),
  (88,'Al-Gasyiyah','الغاشية',26,'makkiyah',68,false),
  (89,'Al-Fajr','الفجر',30,'makkiyah',10,false),
  (90,'Al-Balad','البلد',20,'makkiyah',35,false),
  (91,'Asy-Syams','الشمس',15,'makkiyah',26,false),
  (92,'Al-Lail','الليل',21,'makkiyah',9,false),
  (93,'Ad-Duha','الضحى',11,'makkiyah',11,false),
  (94,'Asy-Syarh','الشرح',8,'makkiyah',12,false),
  (95,'At-Tin','التين',8,'makkiyah',28,false),
  (96,'Al-Alaq','العلق',19,'makkiyah',1,false),
  (97,'Al-Qadr','القدر',5,'makkiyah',25,false),
  (98,'Al-Bayyinah','البينة',8,'madaniyah',100,false),
  (99,'Az-Zalzalah','الزلزلة',8,'madaniyah',93,false),
  (100,'Al-Adiyat','العاديات',11,'makkiyah',14,false),
  (101,'Al-Qariah','القارعة',11,'makkiyah',30,false),
  (102,'At-Takasur','التكاثر',8,'makkiyah',16,false),
  (103,'Al-Asr','العصر',3,'makkiyah',13,false),
  (104,'Al-Humazah','الهمزة',9,'makkiyah',32,false),
  (105,'Al-Fil','الفيل',5,'makkiyah',19,false),
  (106,'Quraisy','قريش',4,'makkiyah',29,false),
  (107,'Al-Maun','الماعون',7,'makkiyah',17,false),
  (108,'Al-Kausar','الكوثر',3,'makkiyah',15,false),
  (109,'Al-Kafirun','الكافرون',6,'makkiyah',18,false),
  (110,'An-Nasr','النصر',3,'madaniyah',114,false),
  (111,'Al-Lahab','اللهب',5,'makkiyah',6,false),
  (112,'Al-Ikhlas','الإخلاص',4,'makkiyah',22,false),
  (113,'Al-Falaq','الفلق',5,'makkiyah',20,false),
  (114,'An-Nas','الناس',6,'makkiyah',21,false)
on conflict (number) do update set
  name_latin = excluded.name_latin,
  name_arabic = excluded.name_arabic,
  ayat_count = excluded.ayat_count,
  revelation = excluded.revelation,
  revelation_order = excluded.revelation_order,
  bismillah_is_ayat = excluded.bismillah_is_ayat;

-- ------------------------------------------------------------
-- Kaitkan setoran hafalan ke katalog. `surah` (teks) TIDAK dihapus:
-- baris lama tetap terbaca, dan kolom baru memungkinkan koreksi bertahap.
-- ------------------------------------------------------------
alter table public.tahfidz_records
  add column if not exists surah_number smallint
    references public.quran_surahs (number) on delete set null;

create index if not exists tahfidz_surah_number_idx
  on public.tahfidz_records (surah_number) where deleted_at is null;

-- Backfill baris lama yang namanya cocok persis (case/spasi/tanda hubung
-- diabaikan). Baris yang tidak cocok dibiarkan null — jangan menebak.
update public.tahfidz_records t
set surah_number = q.number
from public.quran_surahs q
where t.surah_number is null
  and lower(regexp_replace(t.surah, '[^a-zA-Z]', '', 'g'))
      = lower(regexp_replace(q.name_latin, '[^a-zA-Z]', '', 'g'));

-- Batas ayat tidak boleh melebihi jumlah ayat surahnya. Hanya berlaku bila
-- surah_number terisi, supaya baris lama tanpa katalog tidak ikut gagal.
create or replace function public.check_tahfidz_ayat_range()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_max smallint;
begin
  if new.surah_number is null then
    return new;
  end if;

  select ayat_count into v_max
  from public.quran_surahs
  where number = new.surah_number;

  if v_max is null then
    raise exception 'Surah % tidak ada di katalog', new.surah_number;
  end if;
  if new.from_ayat is not null and new.from_ayat > v_max then
    raise exception 'Ayat awal % melebihi jumlah ayat surah % (% ayat)',
      new.from_ayat, new.surah_number, v_max;
  end if;
  if new.to_ayat is not null and new.to_ayat > v_max then
    raise exception 'Ayat akhir % melebihi jumlah ayat surah % (% ayat)',
      new.to_ayat, new.surah_number, v_max;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_tahfidz_ayat_range on public.tahfidz_records;
create trigger trg_tahfidz_ayat_range
  before insert or update on public.tahfidz_records
  for each row execute function public.check_tahfidz_ayat_range();
