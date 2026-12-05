# PLAN: Empat Halaman Baru (Akun, Pengaturan, Pusat Tugas, Laporan)

> Status: **Fase 1-4 code-done**, 2026-12-01. Migrasi `0081`, `0082`, dan `0083` sudah dijalankan user. **`0083` perlu dijalankan ulang** (versi 2, perbaikan tanggal absensi). Verifikasi UI yang butuh login (Pengaturan, Pusat Tugas, Laporan) menunggu akun uji.
> Keputusan scope (user, 2026-12-01):
> 1. Pusat Tugas = daftar tindakan live + sembunyikan per hari.
> 2. Pengaturan WhatsApp/push = perluas `/school` menjadi halaman bertab.
> 3. Laporan = dua tab: Rekap periodik dan Ekspor.
> 4. Akun Saya = keamanan akun + profil.
>
> Antislop mode: DURING. Dial mengikuti `DESIGN.md`: ENERGY 2 / RHYTHM 2 / MOTION 2.
> Semua copy UI bahasa Indonesia mengikuti `docs/GLOSSARY.md`. Nama file, route, type, dan permission tetap English.

---

## Ringkasan keputusan

| Halaman | Route | Permission | Migrasi | Alasan |
|---|---|---|---|---|
| Akun Saya | `/account?tab=profile\|security` | semua staf login | `0081_account_self_service.sql` | Tidak ada jalur ganti sandi/kelola profil sendiri; link pemulihan berakhir di `/login` tanpa form. |
| Reset kata sandi | `/reset-password` (publik) | tanpa login | tidak perlu | Menangani `PASSWORD_RECOVERY` dari Supabase dan permintaan reset dari halaman login. |
| Pengaturan | `/school?tab=profile\|notifications\|pin` | `school:read`; tab notifikasi `admin:settings` | tidak perlu | Route, nav, dan tabel `school_settings` sudah ada. `GatewayModal` salah tempat di halaman Santri. |
| Pusat Tugas | `/tasks` | `tasks:read` | `0082_task_center.sql` | Satu daftar tindakan harian lintas modul, bukan statistik kedua di Dashboard. |
| Laporan | `/reports?tab=summary\|export` | `reports:read` (+`reports:export`) | `0083_report_summary.sql` | Belum ada rekap periodik per kelas; ekspor masih tersebar per modul. |

Urutan eksekusi: **Fase 1 Akun → Fase 2 Pengaturan → Fase 3 Pusat Tugas → Fase 4 Laporan**.
Fase 1 didahulukan karena memperbaiki alur keamanan yang sekarang rusak.

---

## Aturan lintas fase

1. **Satu route + tabs** untuk domain yang sama (`useUrlTab`). Detail entity tetap Drawer, bukan route.
2. **Jangan menambah dependency.** Semua kebutuhan memakai AntD v6, TanStack Query, dayjs, `downloadXlsx`, `motion`.
3. **Semua angka nyata.** Tidak ada angka contoh, delta karangan, atau daftar aktivitas fiktif (R-17/R-18/R-38).
4. **State wajib lengkap:** loading (Skeleton), kosong (sebab + aksi), error (pesan + Coba lagi) untuk setiap query (R-27).
5. **Mobile mengikuti `antislop-layoutmobile`:** kartu satu kolom di bawah `md`, tap target minimal 44px, nol overflow horizontal, padding bawah untuk BottomNav.
6. **Jangan animasikan interior AntD.** Motion hanya pembungkus konten, durasi ≤0.25s, tanpa loop.
7. **Mutasi** wajib `invalidateQueries` pada key terkait dan `logAudit` untuk aksi tulis penting.
8. **Migrasi dijalankan manual** lewat Supabase SQL Editor, bukan `supabase db push`. Nomor migrasi 0073/0074/0078/0079 sudah bertabrakan; cek ulang `ls supabase/migrations` sebelum menulis nomor baru.
9. Setiap fase ditutup dengan update `MEMORY.md` dan, bila ada istilah baru, `docs/GLOSSARY.md`.

---

## Fase 1: Akun Saya + Reset Kata Sandi

### Masalah yang diselesaikan

- `profiles_update_admin` hanya mengizinkan `developer|admin` mengubah profil. Staf tidak bisa memperbarui nama, telepon, atau avatar sendiri.
- `sendPasswordResetEmail` memakai `redirectTo = /login`, tetapi `LoginPage` tidak punya form kata sandi baru. Link pemulihan membuat sesi lalu berakhir di dashboard.
- Belum ada jalan keluar dari semua sesi.

### Route dan navigasi

- `/account` di dalam `MainLayout`, tanpa `RoleRoute` permission (cukup `ProtectedRoute`).
- `/reset-password` publik, ditempatkan seperti `/login` dan **tidak** dibungkus maintenance gate.
- Topbar: dropdown profil menambah item **Akun Saya** di atas **Keluar**.
- Tidak menambah item sidebar.

### File

```
src/features/account/
  AccountPage.tsx              shell PageHeader + Tabs (?tab=profile|security)
  api.ts                       updateMyProfile, changePassword, signOutEverywhere
  hooks.ts                     useUpdateMyProfile, useChangePassword, useSignOutEverywhere
  tabs/ProfileTab.tsx          nama, telepon, avatar
  tabs/SecurityTab.tsx         ganti sandi + keluar semua sesi
src/features/auth/
  ResetPasswordPage.tsx        publik: minta tautan / set sandi baru
  api.ts                       tambah requestPasswordReset, updatePassword
src/layouts/Topbar.tsx         menu profil: Akun Saya
src/core/router.tsx            route /account dan /reset-password
```

### Perilaku

**ProfileTab**
- Tampilkan email sebagai read-only.
- Form nama (wajib, 2..80 karakter), telepon (opsional, angka/`+`, 8..20), avatar.
- Avatar: unggah ke bucket `avatars`, path `{user_id}/avatar.webp`, kompres lewat `shared/utils/imageCompress` sebelum unggah. Simpan URL publik ke `profiles.avatar_url`.
- Simpan lewat RPC `update_my_profile`, bukan update tabel langsung.

**SecurityTab**
- Ganti sandi: email read-only, sandi saat ini, sandi baru, ulangi sandi baru.
- Verifikasi sandi saat ini dengan `supabase.auth.signInWithPassword`, lalu `supabase.auth.updateUser({ password })`. Jika verifikasi gagal, tampilkan pesan tanpa membocorkan detail.
- Aturan sandi minimal 8 karakter, harus sama dengan konfirmasi.
- "Keluar dari semua sesi" memakai `supabase.auth.signOut({ scope: 'global' })` dengan Popconfirm, lalu navigate `/login`.
- Setelah ganti sandi sukses: audit `UPDATE profiles` dengan `newData: { password_changed: true }` (jangan pernah kirim sandi).

**ResetPasswordPage**
- Jika tidak ada sesi recovery dan tidak ada email di query: tampilkan form "Masukkan email" untuk mengirim tautan.
- Jika ada sesi (Supabase `detectSessionInUrl: true` sudah aktif): tampilkan form sandi baru + konfirmasi, lalu `updateUser`.
- Tautan kedaluwarsa atau token tidak valid: status error dengan tombol "Kirim tautan baru" dan "Kembali ke Masuk".
- Halaman login menambah tautan "Lupa kata sandi?" menuju `/reset-password`.

### Migrasi `0081_account_self_service.sql`

```sql
create or replace function public.update_my_profile(
  p_name text,
  p_phone text default null,
  p_avatar_url text default null
) returns void
language plpgsql security definer set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'Tidak terautentikasi'; end if;
  if p_name is null or length(trim(p_name)) < 2 then raise exception 'Nama minimal 2 karakter'; end if;
  if p_phone is not null and p_phone !~ '^[0-9+ -]{8,20}$' then raise exception 'Nomor telepon tidak valid'; end if;

  update public.profiles
     set name = trim(p_name),
         phone = nullif(trim(coalesce(p_phone, '')), ''),
         avatar_url = nullif(trim(coalesce(p_avatar_url, '')), '')
   where id = auth.uid();
end;
$$;
revoke execute on function public.update_my_profile(text, text, text) from public, anon;
grant execute on function public.update_my_profile(text, text, text) to authenticated;
```

- Trigger `trg_guard_profile_role` (0066) tetap menjadi pengaman: RPC ini tidak menyentuh `role`/`email`.
- Bucket `avatars` publik (pola `teacher-photo` 0059): insert/update/delete hanya folder milik sendiri (`(storage.foldername(name))[1] = auth.uid()::text`), select publik.
- `sendPasswordResetEmail` di `features/admin/api.ts` diubah `redirectTo` ke `${window.location.origin}/reset-password`.
- Edge Function `create-user`: terima `redirectTo` opsional dari body, pakai `APP_ORIGIN` sebagai fallback, lalu kirim ke `generateLink('recovery', { redirectTo })`. Dokumentasikan bahwa Supabase Site URL harus memuat `/reset-password`.

### Acceptance

- Staf non-admin bisa mengubah nama/telepon/avatar sendiri; role dan email tidak berubah.
- Link reset mengarah ke `/reset-password` dan benar-benar bisa menyimpan sandi baru.
- "Keluar dari semua sesi" mengakhiri sesi di perangkat lain.
- Tidak ada token/sandi yang masuk audit log.

---

## Fase 2: `/school` menjadi Pengaturan bertab

### Struktur

`/school` tetap route dan nav (label diubah menjadi **Pengaturan**), dengan tabs:

| Tab | Isi | Akses |
|---|---|---|
| `profile` | Identitas sekolah untuk kop: nama ID/AR, subtitle AR, alamat 2 baris, kepala sekolah, pengasuh, warna, domain | `school:read`; simpan `school:update` |
| `notifications` | Pengaturan WA (token, sender, 7 toggle) + konfigurasi push (VAPID publik, statistik langganan) | `admin:settings` |
| `pin` | PIN Otorisasi Kas (pindahan dari `ProfilePage.tsx` sekarang) | semua yang bisa membuka `/school` |

- Default tab `profile`. `useUrlTab('profile', { keys })`.
- Tab `notifications` disembunyikan untuk role tanpa `admin:settings`. Ini juga menutup celah sekarang: manager melihat switch WA tetapi RPC menolak menyimpan.
- Tab `pin` tidak dihapus, hanya dipindah.

### Sumber data

- Identitas: `useSchoolSettings` + `useSaveSchoolSettings` yang sudah ada (`features/report-cards/api.ts:242`, `hooks.ts:216`). Jangan buat tabel baru.
- WA: RPC `wa_settings_status` / `update_wa_settings` (0055). Token tetap tidak pernah dikirim balik ke browser.
- Push: `app_settings` key `push.vapid_public` via `useAppSetting`/`useUpdateAppSetting`; statistik dari `push_subscriptions` lewat fungsi admin yang sudah ada (`admin/portal.ts`).

### File

```
src/features/settings/
  SettingsPage.tsx             shell + tabs (ganti nama ProfilePage)
  tabs/SchoolProfileTab.tsx    form identitas sekolah
  tabs/NotificationsTab.tsx    WA + push
  tabs/KasPinTab.tsx           PIN (pindah dari ProfilePage)
src/shared/api/wa.ts           pindah WaSettingsStatus, fetchWaSettingsStatus,
                               updateWaSettings, sendWaBroadcast
src/shared/hooks/useWaSettings.ts  pindah hook, queryKey tetap ['wa-settings','status']
src/shared/components/AutoWaRow.tsx
```

Perubahan referensi:

- `features/students/api.ts` dan `hooks.ts` **re-export** dari shared agar 8 `waAuto.ts` dan `BroadcastModal` tidak perlu diubah path-nya.
- Hapus `features/students/components/GatewayModal.tsx`.
- `HeaderMenu.tsx`, `StudentShortcuts.tsx`, `useStudentPageState.ts`, `StudentsPage.tsx`, `StudentModals.tsx`: item "Pengaturan WA" sekarang `navigate('/school?tab=notifications')`, state modal dihapus.
- `StudentsPage.test.tsx`: mock state `waSettingsOpen`/`setWaSettingsOpen` (baris 92) ikut dihapus agar tes tidak menguji modal yang sudah tidak ada.
- `BroadcastModal.tsx`: teks arahan "atur di menu Lainnya → Pengaturan WA" diganti "atur di Pengaturan, tab Notifikasi".
- `features/report-cards/components/TemplateTab.tsx`: tambah tautan "Edit identitas cepat" ke `/school?tab=profile`; kanvas tetap menjadi editor tata letak cetak.
- `navItems.tsx`: label `/school` menjadi "Pengaturan", deskripsi "Identitas sekolah, notifikasi, dan PIN kas".

### Catatan desain

- Jangan menduplikasi seluruh kanvas label/identitas di `/school`. Tab `profile` adalah editor cepat field identitas; kanvas di `/report-cards?tab=settings` tetap untuk urutan blok dan label cetak. Keduanya menulis `school_settings` yang sama.
- Notifikasi dikelompokkan per modul (Kedisiplinan, BK, Keuangan, Tabungan, CBT, Absensi Mapel, Ibadah) dengan badge status flag modul. Toggle untuk modul yang flag-nya mati ditampilkan `disabled` dengan alasan "Modul nonaktif".
- Push tab: status kunci publik (terisi/kosong), instruksi secret VAPID di Supabase, jumlah langganan aktif, dan tautan ke Admin > Akses Portal untuk kirim uji. Jangan menampilkan kunci privat.

### Acceptance

- Semua toggle WA bisa diubah developer/admin dari satu tempat; manager tidak melihat kontrol yang tidak bisa dipakai.
- Token Fonnte tetap tidak pernah muncul di network response.
- `/school?tab=pin` berfungsi sama seperti halaman lama.
- Tidak ada menu/shortcut yang menunjuk modal yang sudah dihapus.

---

## Fase 3: Pusat Tugas (`/tasks`)

### Keputusan produk

Halaman ini menjawab satu pertanyaan: **"Apa yang perlu saya bereskan hari ini?"** Bukan dashboard statistik. Setiap item diturunkan dari data nyata; item hilang sendiri saat sumbernya beres; user bisa menyembunyikan item yang sudah ditangani hari itu.

### Sumber data

Satu RPC `task_center()` mengembalikan snapshot. Field keuangan/PPDB/BK hanya dihitung untuk `developer|admin|manager`; guru mendapat field operasional mengajar.

```json
{
  "spp": { "outstanding": 0, "arrears_count": 0 },
  "ppdb": { "registered": 0, "selection": 0, "accepted": 0 },
  "reports": { "classes_missing": 0, "classes_partial": 0, "month_label": "November 2026" },
  "attendance": { "classes_missing_today": 0, "students_absent_today": 0 },
  "library": { "overdue": 0, "active": 0 },
  "counseling": { "urgent": 0 },
  "students": { "no_class": 0, "no_phone": 0 },
  "classes": { "no_homeroom": 0 },
  "academic_years": { "active_count": 0 }
}
```

Logika SQL meniru `dashboard_ops()` (0069), ditambah:
- `student_attendance.days` untuk kelas yang belum terisi hari ini (kunci hari tidak di-pad, "1".."31").
- `student_monthly_reports` vs santri aktif per kelas untuk rapor bulan lalu.
- `book_loans` `returned_at is null and due_date < current_date`.
- `counseling_logs urgency='high' and status='in_progress'`.
- `classes.homeroom_teacher_id is null`, `students.class_id is null`, `academic_years is_active`.

### Tabel dismissal

```sql
create table if not exists public.task_dismissals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  task_key text not null,
  task_date date not null default current_date,
  created_at timestamptz not null default now(),
  unique (user_id, task_key, task_date)
);
alter table public.task_dismissals enable row level security;
create policy task_dismissals_select on public.task_dismissals
  for select to authenticated using (user_id = auth.uid());
create policy task_dismissals_insert on public.task_dismissals
  for insert to authenticated with check (user_id = auth.uid());
create policy task_dismissals_delete on public.task_dismissals
  for delete to authenticated using (user_id = auth.uid());
-- Tanpa policy update. Hapus baris > 30 hari di dalam task_center() atau saat insert.
```

### File

```
src/features/tasks/
  TasksPage.tsx                shell + PageHeader + StatChip + FilterChips + daftar
  api.ts                       fetchTaskCenter, fetchDismissals, dismissTask, restoreTask
  hooks.ts                     useTaskCenter, useDismissTask, useRestoreTask
  taskRegistry.ts              buildTasks(snapshot, ctx) → TaskItem[]
  taskRegistry.test.ts         filter role/flag, severity, kosong
  components/TaskItem.tsx      ikon, judul, jumlah, aksi, tombol sembunyikan
```

### Perilaku UI

- StatChip: **Perlu tindakan** (total), **Kritis** (error), **Modul** (jumlah modul dengan item). Klik chip = filter.
- FilterChips: Semua, Keuangan, Kesiswaan, Akademik, Perpustakaan, BK.
- Item: ikon modul, judul spesifik ("12 santri menunggak SPP"), satu kalimat konteks, tombol aksi menuju route sumber, tombol "Sembunyikan" dengan Popconfirm.
- Urutan: severity error → warning → info; lalu jumlah menurun.
- Item yang disembunyikan tidak dihitung di StatChip; sediakan toggle "Tampilkan yang disembunyikan" untuk memulihkan.
- Empty state: "Tidak ada tindakan untuk hari ini" + tautan ke Dashboard, bukan ilustrasi.
- Data `staleTime` 60 detik, `refetchInterval` 5 menit hanya saat tab terlihat.
- Module flag memfilter item: `module.finance_spp`, `module.ppdb`, `module.counseling`, `module.library`, `module.report_cards`, `module.health`, dan seterusnya.
- Permission per item: guru tanpa `finance:read` tidak menerima item SPP.

### Navigasi

- Grup baru **Ringkasan** (`key: 'overview'`, ikon `ProfileOutlined`) berisi `/tasks` dan `/reports`, diletakkan paling atas sebelum Kesantrian.
- `MODULE_REGISTRY`: tambah `{ key: 'tasks', label: 'Pusat Tugas', actions: [read, dismiss] }`; `tasks` masuk `READ_ONLY_MODULES` untuk guru (hanya read).
- `ModuleGuard` tidak diperlukan; halaman menyaring sendiri berdasarkan role/flag.

### Acceptance

- Item hanya muncul jika datanya memang ada, dan hilang setelah sumbernya dibereskan.
- Dismiss hanya berlaku hari itu dan untuk user itu; besok item kembali bila masih ada.
- Guru tidak melihat item SPP/BK yang bukan haknya.
- Satu request per refresh (RPC), bukan 8 query terpisah.

---

## Fase 4: Laporan (`/reports`)

### Tab 1: Rekap periodik (`?tab=summary`)

Filter:
- Rentang: bulan ini, bulan lalu, semester, atau rentang tanggal kustom.
- Kelas: semua atau multi-select.
- Tombol "Muat ulang" dan indikator freshness.

Tabel per kelas:

| Kolom | Sumber |
|---|---|
| Santri aktif | `students` |
| Hadir / Sakit / Izin / Alpa / Pulang | `student_attendance.days` (jsonb) dalam rentang bulan |
| Poin bersih | `reports.points` dalam rentang tanggal |
| SPP tertagih / terbayar / tunggakan | `spp_obligations` + `spp_payments` |
| Setoran tahfidz | `tahfidz_records.recorded_at` |
| Rapor bulanan terisi | `student_monthly_reports` vs jumlah santri |

Kolom keuangan disembunyikan bila `module.finance_spp` mati atau user tidak punya `finance:read`.

RPC `class_report_summary(p_from date, p_to date, p_class_ids uuid[] default null)`:
- `security definer`, guard `has_any_role(developer, admin, manager)`.
- Mengembalikan satu baris per kelas dengan kolom agregat di atas.
- Index yang dipakai: `students(class_id)`, `student_attendance(year, month)`, `reports(reported_at)`, `spp_obligations(academic_year_id)`, `tahfidz_records(recorded_at)`, `student_monthly_reports(year, month)`.
- Tidak ada perhitungan per santri di client.

### Tab 2: Ekspor (`?tab=export`)

Bukan direktori tautan. Tab ini menghasilkan **paket laporan periodik** memakai filter yang sama:

- `rekap-kelas.xlsx`: tabel Rekap.
- `absensi-santri.xlsx`: H/S/I/A/P per santri per bulan dalam rentang.
- `spp-santri.xlsx`: kewajiban, terbayar, tunggakan per santri.
- `poin-santri.xlsx`: poin bersih + jumlah catatan per santri.
- `tahfidz-santri.xlsx`: jumlah setoran per jenis per santri.

Semua memakai `downloadXlsx(filename, sheet, headers, rows)` dan query ber-`.range()` agar tidak terpotong `db-max-rows`. Tombol ekspor menampilkan loading per tombol, bukan spinner halaman.

### File

```
src/features/reports/
  ReportsPage.tsx              shell + tabs
  api.ts                       fetchClassReportSummary, fetchExportRows
  hooks.ts                     useClassReportSummary, useReportExport
  types.ts                     ReportFilters, ClassSummaryRow, ExportDataset
  reportExport.ts              pemetaan baris → headers/rows (murni, dites)
  reportExport.test.ts
  tabs/SummaryTab.tsx
  tabs/ExportTab.tsx
  components/ReportFilters.tsx
  components/SummaryTable.tsx
```

### Navigasi dan permission

- Masuk grup **Ringkasan** yang sama dengan Pusat Tugas.
- `MODULE_REGISTRY`: `{ key: 'reports', label: 'Laporan', actions: [read, export] }`.
- Manager mendapat read+export lewat `operationalPermissions`; guru **tidak** dimasukkan ke `READ_ONLY_MODULES` untuk laporan karena memuat data keuangan.
- `reports:read` menggerbangi route; `reports:export` menggerbangi tombol ekspor.

### Acceptance

- Angka rekap cocok dengan data sumber untuk satu kelas uji.
- Rentang tanggal dan kelas tersimpan di URL (`?from=&to=&class=`), bisa dibagikan.
- Ekspor mengikuti filter yang aktif, bukan seluruh database.
- Mobile: filter menumpuk satu kolom, tabel memakai `scroll.x` atau kartu ringkas.

---

## Perubahan lintas file

| File | Perubahan |
|---|---|
| `src/core/router.tsx` | route `/account`, `/reset-password`, `/tasks`, `/reports`; alias `/settings` → `/school`; alias lama tetap |
| `src/shared/constants/navItems.tsx` | grup Ringkasan; label `/school` menjadi Pengaturan |
| `src/shared/rbac/permissions.ts` | modul `tasks`, `reports`; `tasks` di `READ_ONLY_MODULES` |
| `src/layouts/Topbar.tsx` | menu profil: Akun Saya |
| `src/features/admin/api.ts` | `redirectTo` reset password |
| `supabase/functions/create-user/index.ts` | `redirectTo` untuk `generateLink('recovery')` |
| `docs/GLOSSARY.md` | istilah: Akun Saya, Pengaturan, Notifikasi, Pusat Tugas, Laporan |
| `MEMORY.md` | catatan keputusan + gotcha per fase |

Tidak diubah: RPC `wa_settings`/`dashboard_ops` yang sudah ada (kecuali fungsi baru terpisah), signature migrasi lama, dan seluruh `waAuto.ts` selain path import re-export.

---

## Verifikasi per fase

1. `npx tsc --noEmit -p tsconfig.app.json` bersih.
2. `npx eslint <file tersentuh> --max-warnings 0`.
3. `npx vitest run` hijau (tambah tes murni: filter task, pemetaan ekspor, rentang tanggal).
4. `npm run build` sukses.
5. Smoke `http://localhost:5174` di 390px, 768px, desktop: nol overflow, tap target 44px, tidak tertutup BottomNav.
6. Klik-through setiap kontrol: navigasi, tab, simpan, ekspor, dismiss, reset password. Catat hasilnya per elemen (R-35).
7. Uji khusus:
   - Reset password end-to-end dengan email nyata.
   - Non-admin tidak bisa mengubah role/email sendiri.
   - Manager tidak melihat switch WA yang tidak bisa disimpan.
   - Dismiss tugas hilang besok (mock tanggal di unit test).
   - Rekap satu kelas dibandingkan manual dengan tabel sumber.

---

## Risiko dan mitigasi

| Risiko | Mitigasi |
|---|---|
| Nomor migrasi bertabrakan dengan sesi lain | Cek `ls supabase/migrations` tepat sebelum menulis; pakai 0081+ hanya bila kosong. |
| Site URL Supabase belum memuat `/reset-password` | Catat di MEMORY dan `docs`; uji tautan nyata sebelum rilis. |
| RPC profil self-service membuka kolom sensitif | Update kolom eksplisit (name/phone/avatar), trigger role tetap aktif, audit tanpa nilai sensitif. |
| Token Fonnte bocor saat halaman baru memakai `select('*')` | Tetap lewat RPC; jangan pernah select tabel `wa_settings` dari client. |
| Query laporan berat | Satu RPC agregat, index yang disebut di atas, batasi rentang maksimal 1 tahun ajaran. |
| Pusat Tugas jadi duplikat Dashboard | Hanya item yang punya aksi; tidak menampilkan grafik atau kartu statistik umum. |
| Tab admin/notifikasi makin panjang | Notifikasi tetap di `/school`; `/admin` tidak ditambah tab baru. |
| Dismissals menumpuk | Hapus baris > 30 hari di RPC `task_center()`; tanpa cron. |

---

## Checklist selesai per fase

- [ ] Route + nav + permission terdaftar dan teruji untuk role developer, admin, manager, teacher.
- [ ] Empty/loading/error state ada di setiap query.
- [ ] Copy Indonesia, istilah sesuai GLOSSARY, tanpa em dash di teks UI.
- [ ] Mobile 390/768 lolos, tanpa overflow, tap target 44px.
- [ ] Audit log untuk aksi tulis.
- [ ] `MEMORY.md` diperbarui.
