# PLAN: Pusat Tugas (Task Center) untuk Laporanmu v2

Dokumen ini ditulis untuk dijalankan oleh coding agent (opencode / zcode / DeepSeek harness).
Kerjakan **satu fase per sesi**. Setiap fase berdiri sendiri, punya acceptance criteria, dan ditutup dengan cek lint/typecheck/test.

---

## 0. Konteks

- **v1** (referensi, file `TasksPage.jsx`): halaman `/tasks` berbasis JSX + Tailwind. Daftar tugas di-hardcode (`TASK_GROUPS`), status selesai disimpan di `localStorage` per user per hari, dua tugas "live" dari Supabase (`gate_logs`, `reports`), flag deadline dihitung real-time, filter peran, pencarian, pintasan keyboard, banner "Tugas Mendesak", reset 2 langkah, audit via `logAudit`.
- **v2** (target): React 19 + TypeScript + Vite + **Ant Design v6** (font Plus Jakarta Sans, styling inline + `src/index.css`, **tanpa Tailwind**), React Router v7, **TanStack Query v5**, Supabase, dayjs, Vitest. Arsitektur **Feature-Sliced Design**. Ada pemilih sekolah di header (multi-sekolah, mis. "MBS Tanggul"), notifikasi lonceng, pencarian halaman Ctrl K, i18n ID/EN/AR.
- Di v2, Pusat Tugas **belum ada**; hanya Dashboard (statistik + kartu ringkasan).

## 1. Tujuan

1. Halaman `/tasks` (Pusat Tugas) di v2, fungsional setara v1.
2. Widget "Tugas Hari Ini" di Dashboard, ringkas, dengan link ke `/tasks`.
3. Status selesai tersimpan di database (bukan `localStorage`), sehingga lintas perangkat dan bisa dilihat atasan.
4. Daftar tugas bersumber dari database per sekolah (bukan hardcode).
5. Sebagian tugas tercentang otomatis berdasarkan data nyata (live source).

## 2. Non-goals (jangan dikerjakan)

- Jangan membuat sistem workflow/assignment kompleks (tugas ke orang tertentu, subtask, komentar, lampiran).
- Jangan menambah library baru kecuali sudah ada di `package.json`.
- Jangan mengubah halaman/modul lain di luar yang disebut di plan ini.
- Jangan memakai Tailwind atau menyalin class Tailwind dari v1.
- Jangan memecah file jadi banyak file kecil. Struktur dijaga minimal.

## 3. Aturan untuk agent (berlaku di semua fase)

1. **Baca dulu, baru tulis.** Mulai dengan Fase 0. Jangan menebak path, nama tabel, atau nama kolom; verifikasi di repo.
2. Ikuti konvensi yang sudah ada di repo v2 (struktur FSD, alias import, pola query TanStack Query, pola toast, pola `logAudit`, helper RLS). Tiru file yang paling mirip.
3. TypeScript ketat: tanpa `any` kecuali ada alasan. Tipe dari tabel Supabase mengikuti pola yang sudah dipakai di repo.
4. UI memakai komponen Ant Design + token tema yang sudah ada. Jangan hardcode warna hex jika ada token.
5. Teks UI lewat i18n sesuai pola repo (ID wajib; EN/AR ikuti pola, jika kunci belum ada isi fallback ID dan tandai TODO).
6. Setiap fase selesai hanya jika lolos: `tsc --noEmit` (atau script typecheck repo), `eslint`, dan `vitest run`. Perbaiki error yang kamu timbulkan sendiri; jangan mematikan aturan lint.
7. Jangan menyentuh file di luar cakupan fase. Jika perlu, catat di bagian "Catatan" pada ringkasan akhir.
8. Akhiri setiap fase dengan ringkasan singkat: file yang dibuat/diubah, asumsi yang diambil, hal yang belum selesai.

---

## FASE 0: Reconnaissance (tanpa mengubah kode)

**Tugas**
1. Petakan struktur FSD v2: di mana `pages`, `features`, `shared`, `entities`, layout, router, sidebar config berada.
2. Temukan dan catat:
   - cara membuat halaman baru + mendaftarkan route + item sidebar + entri Ctrl K (mungkin lewat helper seperti `getAccessibleNavItems()`);
   - provider auth: bentuk objek `profile` (field `id`, `role`, `school_id`/sejenis);
   - cara multi-sekolah bekerja (nama kolom tenant di tabel lain, mis. `school_id`; bagaimana sekolah aktif dipilih);
   - pola data fetching TanStack Query (query key factory, hooks, error handling);
   - pola toast/notification dan helper `logAudit`;
   - mekanisme notifikasi lonceng (tabel/hook apa);
   - struktur Dashboard dan komponen kartu yang dipakai;
   - helper RLS/policy yang sudah dipakai di migrasi SQL yang ada, dan letak folder migrasi;
   - nama tabel nyata untuk: gate log (v1: `gate_logs`), laporan poin (v1: `reports`), absensi harian kelas, ibadah santri, kesehatan, BK, PPDB.
3. Tulis hasilnya ke `docs/tasks-recon.md` (maks 1 halaman, daftar path nyata).

**Acceptance**: `docs/tasks-recon.md` ada, berisi path nyata, tidak ada perubahan kode lain.

---

## FASE 1: Porting halaman `/tasks` (tetap hardcode + localStorage dulu)

Tujuan fase ini: paritas fungsional dengan v1 di stack v2, supaya bisa dipakai cepat sebelum backend selesai.

**File (sesuaikan dengan FSD hasil Fase 0; target minimal)**
- `features/tasks/model/taskConfig.ts`: tipe `TaskGroup`, `TaskDef`, dan konstanta `TASK_GROUPS` (pindahkan dari v1, perbarui `link` ke route v2 yang benar).
- `features/tasks/model/useTaskCenter.ts`: hook yang menggabungkan waktu sekarang, data live, status selesai, dan menghitung turunan (flag deadline, urgent, count, progress, urutan).
- `features/tasks/ui/TaskRow.tsx` dan `features/tasks/ui/TasksPage.tsx` (boleh satu file `TasksPage.tsx` jika `TaskRow` kecil; ikuti preferensi file minimal).
- `pages/tasks` (atau lokasi halaman v2): re-export + route `/tasks`.

**Perilaku yang harus dipertahankan dari v1**
- Header: badge "Operasional", judul "Pusat Tugas Staf & Guru", jam live, tombol reset, tombol refresh.
- Kartu ringkasan: progress ring (`Progress type="circle"`), total / selesai / mendesak / tersisa.
- Filter: status (Semua/Belum/Selesai), peran (Semua + 4 grup), pencarian.
- Filter awal otomatis sesuai peran login (`ROLE_TO_GROUP`); peran lain melihat semua.
- Daftar per grup dengan "Selesaikan semua" dan counter `x/y`.
- Urutan tugas: mendesak → belum → selesai.
- Flag per tugas:
  - `deadline` HH:MM → "Lewat batas HH:MM" (merah), "Sisa Xj Ym" jika ≤ 60 menit (kuning), "Batas HH:MM" (netral);
  - `mustToday` → "Wajib hari ini" (kuning).
- Live source `gate` (jumlah santri di luar + yang lewat batas 2 jam / lewat `estimated_return`) dan `reports` (jumlah laporan hari ini); badge "Bersih" jika 0.
- Refresh data otomatis tiap 60 detik **hanya saat tab terlihat**; tombol refresh manual dengan cooldown 3 detik.
- Reset 2 langkah (klik pertama minta konfirmasi, hilang otomatis 4 detik).
- Audit lewat `logAudit` dengan `tableName: 'task_center'`.
- Pintasan keyboard: `/` fokus cari, `R` refresh, `0` semua peran, `1`–`9` peran. **Pastikan tidak bentrok dengan Ctrl K global**; abaikan pintasan saat fokus di input.

**Perbedaan wajib dari v1**
- Ganti `useEffect + fetch manual + setInterval` untuk data live dengan **TanStack Query** (`useQuery` dengan `refetchInterval: 60_000`, `refetchIntervalInBackground: false`, `staleTime` wajar).
- Ganti seluruh Tailwind dengan komponen Ant Design + style inline/`index.css`.
- Banner "Tugas Mendesak" v1 (popup merah di pojok) **jangan dibawa**. Gantinya: `Alert` ringan di atas daftar bila ada tugas mendesak (bisa ditutup, muncul lagi jika himpunan tugas mendesak berubah, seperti `urgentSig` di v1).
- Karena `localStorage` dipakai sementara, simpan di balik satu hook (`useTaskCompletions`) dengan antarmuka yang nanti diganti ke Supabase tanpa mengubah UI.

**Route & navigasi**: daftarkan `/tasks`, tambahkan item sidebar "Pusat Tugas" (posisi di bawah Dashboard), dan pastikan muncul di pencarian Ctrl K sesuai hak akses peran.

**Acceptance**
- `/tasks` render tanpa error di tema terang & gelap, desktop & mobile (<768px: grup menumpuk 1 kolom).
- Semua perilaku di atas bekerja; test Vitest untuk fungsi murni: perhitungan flag deadline (lewat/≤60 menit/normal), urutan tugas, progress %, urgent signature.
- Tidak ada class Tailwind dan tidak ada dependency baru.

---

## FASE 2: Database (tugas & penyelesaian)

**Migrasi SQL baru** (ikuti penamaan & folder migrasi repo; sesuaikan nama kolom tenant dengan temuan Fase 0, di bawah dipakai `school_id`):

```sql
create table if not exists public.task_definitions (
  id            uuid primary key default gen_random_uuid(),
  school_id     uuid not null,                 -- samakan tipe/FK dengan tabel lain
  group_key     text not null,                 -- 'waka' | 'guru' | 'musyrif' | 'finance' | dst
  title         text not null,
  description   text not null default '',
  link          text not null,                 -- route internal, mis. '/boarding/gate'
  role_keys     text[] not null default '{}',  -- peran yang memiliki tugas ini; kosong = semua
  deadline_time time,                          -- null = tanpa batas jam
  must_today    boolean not null default false,
  live_source   text,                          -- key di registry live source (lihat Fase 3)
  sort_order    int not null default 0,
  is_active     boolean not null default true,
  created_at    timestamptz not null default now()
);

create table if not exists public.task_completions (
  id          uuid primary key default gen_random_uuid(),
  school_id   uuid not null,
  task_id     uuid not null references public.task_definitions(id) on delete cascade,
  user_id     uuid not null,                   -- samakan dengan referensi user di tabel lain
  task_date   date not null,                   -- tanggal lokal sekolah (Asia/Jakarta)
  done_at     timestamptz not null default now(),
  source      text not null default 'manual' check (source in ('manual','auto')),
  unique (task_id, user_id, task_date)
);

create index if not exists task_completions_user_date_idx
  on public.task_completions (user_id, task_date);
create index if not exists task_defs_school_active_idx
  on public.task_definitions (school_id, is_active, sort_order);
```

**RLS** (tiru pola/helper RLS yang sudah ada di repo, jangan membuat pola baru):
- `task_definitions`: SELECT untuk user di sekolah yang sama; INSERT/UPDATE/DELETE hanya admin/developer sekolah itu.
- `task_completions`: SELECT/INSERT/DELETE hanya baris milik `user_id = auth.uid()` di sekolah yang sama; admin/developer boleh SELECT semua baris sekolahnya (untuk rekap tim).

**Seed**: skrip SQL terpisah yang memasukkan 11 tugas dari v1 untuk sekolah yang ada (id grup, judul, deskripsi, link, jam batas 14:00 untuk presensi kelas, `must_today` untuk presensi ibadah, `live_source` `gate` dan `reports`). Link harus disesuaikan dengan route v2 yang nyata.

**Aplikasi**
- Ganti `TASK_GROUPS` hardcode dengan query `task_definitions` (aktif, sekolah aktif, difilter `role_keys` terhadap peran user; admin/developer melihat semua). Grup diturunkan dari `group_key`; metadata grup (nama, ikon, warna) tetap di `taskConfig.ts` sebagai peta statis `group_key → tampilan`.
- Implementasikan `useTaskCompletions` ke Supabase: query completions user hari ini (`task_date` = tanggal Asia/Jakarta), mutasi toggle (insert/delete), "selesaikan semua grup" (satu upsert batch), reset (delete baris hari ini milik user). Pakai optimistic update TanStack Query + rollback bila gagal.
- Hapus penggunaan `localStorage` untuk status. Tidak perlu migrasi data lama.
- Pertahankan `logAudit` pada toggle/selesaikan semua/reset.

**Acceptance**
- Mengganti perangkat/browser mempertahankan status selesai.
- Pergantian hari otomatis mengosongkan progres (karena `task_date` berubah), diuji dengan Vitest (mock tanggal) pada fungsi penentu tanggal lokal.
- RLS terbukti: user A tidak bisa membaca/menulis completion user B (uji manual atau SQL test, catat caranya di ringkasan).
- Tidak ada tugas hardcode tersisa kecuali metadata tampilan grup.

---

## FASE 3: Live source & auto-complete

Tujuan: tugas yang bisa dibuktikan dari data tidak bergantung pada centang manual.

**Registry di kode** (`features/tasks/model/liveSources.ts`): objek `key → { fetch(schoolId): Promise<LiveResult> }` dengan
`LiveResult = { count: number; overdue?: number; satisfied?: boolean; label?: string }`.

Implementasi awal (tiap key harus memakai tabel nyata hasil Fase 0; jika tabel tidak jelas, **lewati key itu dan catat**, jangan menebak):
- `gate`: pindahkan logika v1 (log keluar terbuka bukan tamu; overdue bila > 2 jam atau lewat `estimated_return`).
- `reports`: jumlah laporan poin hari ini.
- `attendance_class`: `satisfied = true` bila absensi kelas yang diampu user sudah terisi hari ini.
- `worship_attendance`: `satisfied = true` bila presensi ibadah hari ini sudah diinput.

**Perilaku**
- Semua live source untuk tugas yang tampil dijalankan paralel dalam **satu** query (`Promise.all`), dengan error per-source terisolasi (satu gagal tidak menjatuhkan lainnya; pertahankan data terakhir seperti v1).
- Bila `satisfied === true`, tugas ditampilkan selesai (centang hijau, label "Otomatis") tanpa menulis ke `task_completions`; user tidak bisa membatalkannya. Opsional: bila ingin riwayat, tulis baris `source = 'auto'` secara idempotent lewat upsert.
- Badge angka live tetap seperti v1 ("N di luar", "N laporan", "Bersih").

**Acceptance**: unit test untuk logika overdue gate dan penentuan `satisfied`; satu source yang error tidak menghilangkan badge source lain; tidak ada N+1 query.

---

## FASE 4: Widget Dashboard + integrasi notifikasi

**Widget `TodayTasksWidget`** di Dashboard v2:
- Isi: progress ring, "X dari Y selesai", jumlah mendesak, maksimal 5 tugas teratas (urutan sama dengan halaman: mendesak → belum), tiap baris punya tombol "Buka", plus link "Lihat semua" ke `/tasks`.
- Memakai **hook yang sama** (`useTaskCenter`) dan query key yang sama dengan halaman `/tasks` agar cache bersama (tanpa fetch ganda).
- State loading (Skeleton), kosong ("Tidak ada tugas hari ini"), dan error (pesan singkat + coba lagi).
- Letakkan di grid Dashboard sesuai pola kartu yang ada; jangan mengubah kartu lain. Jika ada kartu yang jelas tumpang tindih (mis. "Kehadiran Hari Ini" dengan tugas presensi), **jangan dihapus**; catat sebagai saran di ringkasan.

**Notifikasi lonceng (opsional, kerjakan hanya jika mekanisme notifikasi di Fase 0 sederhana)**:
- Tugas yang berubah menjadi mendesak (lewat batas / sisa ≤ 60 menit) memunculkan satu notifikasi per tugas per hari, tanpa duplikat.
- Jika mekanisme notifikasi memerlukan perubahan besar, **lewati** dan catat.

**Acceptance**: widget dan halaman menampilkan angka progres identik; menyelesaikan tugas di satu tempat langsung memperbarui yang lain tanpa reload.

---

## FASE 5 (opsional): Rekap tim & kelola tugas

Kerjakan hanya jika Fase 1–4 selesai dan stabil.

- **Rekap Tim** (untuk Waka/admin): tabel per peran/user dengan persentase selesai hari ini, memakai SELECT admin pada `task_completions`.
- **Kelola Tugas** (admin/developer): CRUD `task_definitions` dengan `Table` + `Modal`/`Drawer` Ant Design (judul, deskripsi, link, peran, jam batas, wajib hari ini, aktif, urutan). Validasi `link` harus route internal.
- Audit semua perubahan definisi lewat `logAudit`.

---

## Prompt siap pakai per fase

Tempel prompt ini ke harness, satu per sesi. Pastikan agent membaca file ini dulu.

**Fase 0**
> Baca `PLAN-pusat-tugas-v2.md` (bagian 0–3 dan FASE 0). Kerjakan hanya FASE 0: lakukan reconnaissance repo dan tulis `docs/tasks-recon.md`. Jangan ubah kode lain.

**Fase 1**
> Baca `PLAN-pusat-tugas-v2.md` dan `docs/tasks-recon.md`. File v1 referensi ada di `TasksPage.jsx`. Kerjakan hanya FASE 1: port halaman `/tasks` ke stack v2 (TypeScript, Ant Design, TanStack Query, FSD), tanpa Tailwind. Ikuti aturan agent di bagian 3. Jalankan typecheck, lint, vitest. Akhiri dengan ringkasan.

**Fase 2**
> Baca `PLAN-pusat-tugas-v2.md` dan `docs/tasks-recon.md`. Fase 1 sudah selesai. Kerjakan hanya FASE 2: migrasi SQL (`task_definitions`, `task_completions`, RLS, seed), lalu ganti sumber data tugas dan status selesai ke Supabase. Sesuaikan nama kolom tenant/user dengan konvensi repo. Jalankan typecheck, lint, vitest. Akhiri dengan ringkasan, termasuk cara menguji RLS.

**Fase 3**
> Baca `PLAN-pusat-tugas-v2.md` dan `docs/tasks-recon.md`. Fase 1–2 sudah selesai. Kerjakan hanya FASE 3: registry live source dan auto-complete. Jangan menebak nama tabel; lewati source yang tabelnya tidak jelas dan catat. Jalankan typecheck, lint, vitest.

**Fase 4**
> Baca `PLAN-pusat-tugas-v2.md` dan `docs/tasks-recon.md`. Fase 1–3 sudah selesai. Kerjakan hanya FASE 4: widget `TodayTasksWidget` di Dashboard (berbagi hook dan cache dengan halaman `/tasks`) dan, jika sederhana, integrasi notifikasi lonceng. Jangan ubah kartu Dashboard lain.

---

## Catatan untuk pemilik proyek

- **Urutan aman**: Fase 0 → 1 → 4 (widget) bisa dipakai lebih dulu dengan `localStorage`, lalu Fase 2 → 3. Jika ingin hasil cepat, jalankan Fase 1 dan widget Fase 4 dulu; ganti backend belakangan karena hook sudah dibungkus.
- **DeepSeek / model berkonteks pendek**: berikan hanya `PLAN`, `docs/tasks-recon.md`, dan file yang relevan per fase; jangan memasukkan seluruh repo.
- **Review manual penting** di Fase 2 (RLS) dan Fase 3 (query live source); dua area ini paling berisiko salah tanpa terlihat.
