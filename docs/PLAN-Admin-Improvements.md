# PLAN: Perbaikan & Pengembangan Tab Admin (`/admin`)

> Katalog saran lengkap untuk semua tab di `src/features/admin/AdminPage.tsx` + saran khusus `src/features/admin/tabs/OverviewTab.tsx`.
> Status ditandai: `[ ]` belum, `[x]` selesai, `[~]` sedang. Prioritas: **P0** bug nyata, **P1** penting, **P2** penyempurnaan, **P3** nice-to-have.
>
> **Sweep status 2026-11-24**: item yang terverifikasi di kode (ronde 0062, portal/push, dsb) ditandai `[x]` meski katalog lama belum di-update. Ronde berjalan: lihat "Ronde 2026-11-24" di bawah.
>
> **Rebaseline 2026-12-01**: item yang sudah tercatat selesai di `docs/archive/PLAN-Next-Milestones.md` dan `docs/archive/PLAN-Fase5-Pusat.md` dianggap duplikat/beres (Ringkasan #3/#4/#7 dan N1–N3 sudah `[x]`). Katalog lama tidak dihapus, hanya ditandai.

## Bug nyata (P0, lintas tab)

| # | Bug | Lokasi | Fix |
|---|-----|--------|-----|
| 1 | QUICK_LINKS memakai URL legacy `/admin/database` dll (redirection hop) | `tabs/OverviewTab.tsx` | Ganti ke `onNavigateTab()` |
| 2 | `system.debug_mode` di-seed tapi tidak ada konsumen (flag mati) | DB seed 0023 | Buat panel dev yang membacanya |
| 3 | MaintenanceGate hanya menutup route di `MainLayout`; route publik & `/login` lolos | `MaintenanceGate.tsx`, `router.tsx` | Gate level router |
| 4 | Alert error menyebut "migration 0020", migrasi sebenarnya `0023_feature_flags.sql` | `tabs/FlagsTab.tsx` | Perbaiki teks |
| 5 | Sidebar/Topbar tidak membaca flag; kategori "Modul" hanya 1 flag | `navItems.tsx` | `NavItem.flag` + seed `module.*` |
| 6 | Maintenance hanya boolean; tanpa pesan kustom/estimasi selesai | flag saja | Tabel `app_settings` |

## Tab Ringkasan / `tabs/OverviewTab.tsx` (OverviewTab)

1. `[x]` **P0** Perbaiki QUICK_LINKS legacy → `onNavigateTab`.
2. `[x]` **P1** RPC Supabase untuk table stats (saat ini ±36 request per refresh di `fetchTableStats`; kini ±78 dengan 26 tabel — makin penting). — **Ronde 0062**: RPC `admin_table_stats()`, 1 request/refresh.
3. `[x]` **P1** Skeleton loading untuk StatChip (bukan nilai "–" saat loading). — `StatChip` `loading` prop (skeleton pulse).
4. `[x]` **P2** Pie chart distribusi baris: buang slice dominan (audit_logs), tampilkan persen + tooltip. — Ronde 0062: pie top-7 + "Lainnya".
5. `[x]` **P2** Konsistenkan navigasi chip (semua via `onNavigateTab`).
6. `[x]` **P1** Widget "Kesehatan Sistem": latency DB, status maintenance, storage terpakai, task terakhir. — `SystemHealth.tsx`.
7. `[x]` **P1** Toggle maintenance cepat di ringkasan (developer only, Popconfirm).
8. `[ ]` **P3** Grafik audit-activity: marker saat task dijalankan.
9. `[ ]` **P2** Range 7/14/30 hari persist ke URL (`?range=`).
10. `[ ]` **P2** Pembanding minggu ini vs minggu lalu (delta ±%) di StatChip.
11. `[ ]` **P1** Widget Temuan Integritas: 3 teratas + tombol "Perbaiki" inline (reuse `runDetachRefs`).
12. `[ ]` **P2** Audit terbaru: baris expandable forensik seperti AuditTab.
13. `[ ]` **P3** Realtime Supabase untuk aktivitas audit (live ticker).
14. `[ ]` **P2** Widget "Tabel Paling Aktif" (group by `table_name` dari audit_logs).
15. `[ ]` **P2** Widget "Pengguna Aktif per Hari" (distinct actor).
16. `[ ]` **P1** Quick actions dropdown: buang cache, jalankan sync_stats, muat ulang.
17. `[ ]` **P3** Ringkasan pengumuman sistem terbaru.
18. `[ ]` **P3** Checklist onboarding setup sekolah (profil, kelas, guru, flag) dengan progress.
19. `[ ]` **P2** Export ringkasan ke XLSX (reuse `downloadXlsx`).
20. `[ ]` **P3** Search global lintas tab (audit/users/tabel).
21. `[x]` **P1** Empty/error state + retry per widget (antislop R-27). — Alert global + retry per query.
22. `[ ]` **P1** Responsif mobile untuk grid chart (R-03).
23. `[ ]` **P3** Prefetch tab admin lain saat hover QUICK_LINKS.
24. `[x]` **P2** Indikator freshness data ("diperbarui x mnt lalu").
25. `[ ]` **P3** Persist state collapse kartu ke localStorage.

## Tab Pengaturan / `tabs/FlagsTab.tsx`

1. `[x]` **P0** Perbaiki teks "migration 0020" → 0023.
2. `[x]` **P1** CRUD flag penuh: modal buat/edit/hapus, bukan hanya toggle.
3. `[x]` **P0** Maintenance menutup route publik `/`, `/check`, `/verify` (gate level router). `/login` & `/suspension/:token` sengaja tetap terbuka (akses developer saat maintenance; surat resmi wali).
4. `[x]` **P1** Pesan maintenance kustom + estimasi selesai (tabel `app_settings` key/value JSON).
5. `[ ]` **P2** Konfigurasi role bypass maintenance (bukan hardcoded developer).
6. `[ ]` **P2** Penjadwalan maintenance otomatis (mulai/selesai datetime).
7. `[x]` **P0** Konsumen `system.debug_mode`: panel dev (query keys aktif, cache size).
8. `[x]` **P1** Seed flag `module.*` untuk semua modul (dorms, gate, tahfidz, halaqah, library, savings, inventory, ekskul, health, counseling, leave-permit, report-cards, grades, schedules, insights AI) — migrasi 0037.
9. `[x]` **P1** `navItems.tsx` konsumsi flag (`NavItem.flag`), menu tersembunyi saat modul off.
10. `[x]` **P1** Guard route level router untuk modul nonaktif (halaman "Modul dinonaktifkan").
11. `[ ]` **P2** Peta konsumsi flag per file (statis) ditampilkan di tiap baris flag.
12. `[ ]` **P2** Badge "fallback" pada flag belum di-seed (fail-open terlihat jelas).
13. `[ ]` **P2** Tampilkan `updated_by` + `updated_at` di tiap baris flag.
14. `[ ]` **P2** Riwayat perubahan flag (link ke audit tab terfilter `table_name=feature_flags`).
15. `[ ]` **P2** Ganti `qc.invalidateQueries()` blanket dengan invalidasi ter-target.
16. `[ ]` **P2** Popconfirm untuk mematikan flag system kritis (bukan hanya maintenance).
17. `[ ]` **P3** Batch toggle per kategori (aktifkan semua modul).
18. `[ ]` **P3** Export/import konfigurasi flag sebagai JSON (backup).
19. `[ ]` **P2** Info Sistem lanjutan: latency DB, versi supabase-js, session user, build time.
20. `[ ]` **P3** Daftar env `VITE_*` dengan masking nilai sensitif.
21. `[ ]` **P3** Realtime refresh flag via Supabase Realtime.
22. `[ ]` **P2** Cari flag berdasarkan key + label, sort by `updated_at`.
23. `[ ]` **P3** Preferensi admin (pageSize default, privacy mode default) di `app_settings`.
24. `[ ]` **P2** Error/empty state + retry, skeleton list flag.
25. `[ ]` **P3** Hapus `hideForRoles` yang tidak terpakai di `NavGroup` atau gunakan.

## Tab Pengguna / `tabs/UsersTab.tsx`

1. `[~]` **P1** Pagination + filter server-side untuk profiles (jumlah akun masih kecil; modal link guru kini 2 jalur: buat akun baru / existing).
2. `[x]` **P1** Edge Function invite user baru — frontend + `supabase/functions/create-user` SELESAI (modal buat-akun: email/nama/role, guru auto-link, hasilkan link set-password); **deployed v8** (CORS `APP_ORIGIN`).
3. `[ ]` **P2** Edge Function hapus/nonaktifkan user.
4. `[x]` **P1** Guard keras: role akun sendiri tidak bisa diubah (Select disabled + blokir di handler).
5. `[ ]` **P2** Bulk action: ganti role massal, link guru massal (reuse `BulkActionBar`).
6. `[ ]` **P2** Filter persist ke URL (`?q=`, `?role=`).
7. `[x]` **P2** Kolom login terakhir (dari audit LOGIN). — RPC `admin_last_logins`.
8. `[ ]` **P3** Force logout semua sesi (admin API via Edge Function).
9. `[x]` **P2** Ekspor daftar pengguna XLSX (reuse `ExportModal`).
10. `[ ]` **P2** Toggle status aktif/nonaktif per akun.
11. `[ ]` **P3** Kolom status verifikasi email.
12. `[ ]` **P3** Tooltip deskripsi per role (`ROLE_META`).
13. `[ ]` **P2** Alert akun pending: aksi "kirim ulang reset" per baris.
14. `[ ]` **P2** Drawer detail: link ke audit tab terfilter user tersebut.
15. `[ ]` **P2** Filter `user_id` diekspos di UI AuditTab.
16. `[x]` **P1** Link guru: modal dari sisi guru kini default "Buat akun baru" (email/nama/role) — alur lama pilih-akun-existing jadi opsi kedua.
17. `[ ]` **P3** Deteksi duplikat nama/email saat edit.
18. `[ ]` **P2** Sorting server-side + virtualisasi tabel.
19. `[ ]` **P3** Avatar awal + warna konsisten.
20. `[ ]` **P2** RBAC per aksi (manager lihat saja, admin edit, developer penuh).
21. `[x]` **P2** Skeleton loading baris tabel (panel guru) + loading state tabel.
22. `[x]` **P1** Empty/error state + retry (Alert error profiles/teachers + tombol coba lagi).
23. `[ ]` **P2** Pindahkan mutasi reset password onSuccess/onError ke hook.
24. `[ ]` **P3** Uji unit untuk logika linking + matriks peran.
25. `[ ]` **P3** Panduan keamanan akun (kartu tips kebijakan password).

> **Redesain layout 2026-11-14 (feedback user "layout jelek")**: kartu filter digabung ke toolbar tabel; kartu "Guru Belum Punya Akun" di-extract ke `components/UnlinkedTeachersCard.tsx` dan berdampingan dengan tabel (Col xl=16/8, stack di mobile); header privasi ikon+tooltip sesuai konvensi; kolom "Terdaftar" & "Guru Terhubung" dilipat ke sel Pengguna (densitas, kolom penentu maju); `scroll.x max-content` memperbaiki overflow horizontal mobile (554→382px, terverifikasi).

## Tab AI Insights / `tabs/InsightsTab.tsx`

1. `[x]` **P1** Hapus cap `students.limit(1000)`, `savings.limit(1000)`, `book_loans.limit(500)` (paginate loop atau RPC agregat). — `fetchAllPages` (ronde 0062).
2. `[ ]` **P1** RPC agregat server-side (poin per kelas/asrama) mengganti agregasi client.
3. `[x]` **P2** Riwayat insight persist (tabel `insight_logs`) + daftar hasil sebelumnya.
4. `[ ]` **P3** Streaming respons Gemini.
5. `[ ]` **P2** Deteksi error AI terstruktur (bukan sniffing prefix "Maaf").
6. `[ ]` **P3** Tampilkan usage token/cost + retry dengan backoff.
7. `[ ]` **P2** Input prompt kustom yang bisa diedit user dari preset.
8. `[ ]` **P2** Selector periode snapshot (7/14/30/90 hari).
9. `[ ]` **P2** Drill-down klik chart → navigasi ke halaman relevan (santri berisiko).
10. `[ ]` **P2** Export insight ke docx/PDF.
11. `[ ]` **P3** Insight mingguan terjadwal (Edge Function cron) diposting ke pengumuman.
12. `[x]` **P1** Flag `insights.ai_enabled` dihormati (modul off → halaman mati).
13. `[ ]` **P3** Pilihan model (flash/pro) di pengaturan.
14. `[ ]` **P2** Sertakan data behavior rules & counseling dalam snapshot.
15. `[ ]` **P1** Tabel top-N santri berisiko dengan alasan (bukan hanya donut).
16. `[~]` **P2** Loading skeleton chart, bukan Spin tunggal. — chips skeleton via `StatChip loading`; chart disembunyikan saat pending (belum skeleton chart).
17. `[ ]` **P3** Download chart sebagai PNG.
18. `[ ]` **P2** Perbandingan periode (delta minggu ke minggu).
19. `[ ]` **P2** Renderer markdown lebih baik (bold, tabel, heading lain).
20. `[ ]` **P2** Indikator freshness data snapshot.
21. `[ ]` **P3** Rate limit pemakaian AI per user/hari (`app_settings`).
22. `[ ]` **P1** Empty state jujur per chart saat data kosong.
23. `[ ]` **P3** Anchor nav per bagian insight panjang.
24. `[ ]` **P2** staleTime tuning + background refetch snapshot.
25. `[ ]` **P2** Simpan hasil saat ganti tab (persist).

## Tab Otomatisasi / `tabs/AutomationTab.tsx`

1. `[ ]` **P1** Progress bar nyata: proses per-chunk dengan progress proporsional.
2. `[x]` **P1** Riwayat eksekusi persist server-side (tabel `task_runs`), bukan localStorage. — ronde 0062.
3. `[ ]` **P1** Gunakan `chunk()` di `runDetachRefs` (saat ini hanya dipakai test).
4. `[ ]` **P2** `rotate_logs`: arsip/ekspor ke Storage sebelum delete.
5. `[x]` **P1** Mode dry-run untuk task destruktif (preview baris terdampak). — `ConfirmRunModal`.
6. `[x]` **P2** Konfirmasi ketik "JALANKAN" untuk task destruktif.
7. `[ ]` **P2** Task baru: pembersih file orphan Storage (reuse orphan scan).
8. `[ ]` **P3** Task baru: recompute rekap kelas/asrama.
9. `[ ]` **P3** Task baru: deteksi & anonimisasi guardian token kedaluwarsa.
10. `[ ]` **P3** Task baru: pengingat buku terlambat.
11. `[ ]` **P3** Scheduler harian via pg_cron/Edge Function.
12. `[ ]` **P3** Undo window untuk task destruktif (arsip dulu).
13. `[ ]` **P1** RBAC per task (destruktif = developer saja).
14. `[ ]` **P2** Drawer detail eksekusi (baris terdampak, durasi, error stack).
15. `[ ]` **P2** Retry run gagal.
16. `[ ]` **P2** Badge kesehatan task (status terakhir, durasi rata-rata).
17. `[ ]` **P3** Ekspor riwayat CSV.
18. `[ ]` **P2** Migrasi riwayat localStorage → server saat load pertama.
19. `[ ]` **P3** Status realtime via Supabase Realtime pada `task_runs`.
20. `[ ]` **P3** Notifikasi browser saat selesai.
21. `[ ]` **P2** Izinkan task aman paralel, destruktif tetap eksklusif.
22. `[ ]` **P2** Audit log menyertakan jumlah baris terdampak di `newData`.
23. `[ ]` **P3** Definisi task versioned dengan estimasi durasi.
24. `[ ]` **P3** Test unit untuk helper baru.
25. `[ ]` **P2** Empty/error state riwayat + retry.

## Tab Database / `tabs/DatabaseTab.tsx`

1. `[x]` **P1** Pindahkan 7 cek integritas ke Postgres RPC (tanpa download tabel penuh). — RPC `admin_integrity_checks` (0062).
2. `[ ]` **P2** Skor integritas berbobot per tingkat keparahan.
3. `[ ]` **P2** Cek integritas config-driven (tambah cek via migrasi, tanpa ubah kode).
4. `[x]` **P1** Ganti setInterval manual dengan `refetchInterval` react-query (hapus stale closure).
5. `[ ]` **P2** Alur remediasi untuk 5 temuan yang kini hanya informatif (isi NIS, merge duplikat, dll).
6. `[ ]` **P2** Bulk fix dengan modal dry-run (preview sebelum eksekusi).
7. `[ ]` **P2** Drawer detail tabel: kolom skema, policy RLS, index, estimasi baris.
8. `[ ]` **P3** Sparkline pertumbuhan baris (simpan riwayat stats).
9. `[x]` **P1** Tambah tabel modul 0022 ke `TABLE_CONFIG` (tahfidz, savings, books, inventory, dll — kini 26 tabel).
10. `[ ]` **P2** Ekspor stats tabel XLSX.
11. `[ ]` **P3** Viewer sampel 5 baris terbaru per tabel (PII dimasking).
12. `[ ]` **P2** Peringatan selisih aktif vs total per tabel.
13. `[ ]` **P3** Peta relasi foreign key (diagram statis).
14. `[ ]` **P3** Kartu retensi data per tabel + link task rotate.
15. `[ ]` **P2** Cek constraint unik (NIS duplikat).
16. `[ ]` **P3** Integrasi task cleanup soft-delete tua.
17. `[ ]` **P3** Indikator perubahan row count realtime.
18. `[x]` **P2** Skeleton loading per kartu. — `loading` props pada StatChip/integritas.
19. `[x]` **P1** Empty/error state + retry. — Alert "Gagal memuat data database" + Coba lagi.
20. `[ ]` **P2** Persist search & auto-refresh ke URL.
21. `[ ]` **P3** Sort kolom persist.
22. `[ ]` **P3** Masking PII konsisten dengan `auditLogger`.
23. `[ ]` **P2** Test unit untuk pure function integritas.
24. `[ ]` **P3** Navigasi keyboard tabel.
25. `[ ]` **P3** Responsif mobile untuk tabel.

## Tab Penyimpanan / `tabs/StorageTab.tsx`

1. `[x]` **P1** Listing rekursif folder untuk file terbesar & orphan scan (gap terbesar tab ini). — `walkBucketFiles` depth 3 (0062).
2. `[ ]` **P2** Progress scan chunked.
3. `[ ]` **P2** Total ukuran per bucket + estimasi kuota.
4. `[ ]` **P1** Orphan scan mencakup semua kolom URL (admissions, inventory, dll). — RPC `admin_storage_refs` baru 3 kolom (perlu 0071).
5. `[ ]` **P3** Opsi scan termasuk referensi soft-deleted.
6. `[ ]` **P1** Orphan dipindah ke folder `_trash` alih-alih hard remove.
7. `[ ]` **P3** Restore dari trash.
8. `[ ]` **P2** Preview thumbnail gambar (modal).
9. `[ ]` **P2** Filter file terbesar per bucket/folder.
10. `[ ]` **P3** Kolom tipe, dibuat, path; breadcrumb path.
11. `[ ]` **P3** Kartu policy bucket (public/private, limit).
12. `[ ]` **P2** Peringatan bucket publik berisi foto PII.
13. `[ ]` **P3** Delta scan (hanya file baru sejak scan terakhir).
14. `[ ]` **P3** CSV ekspor daftar orphan.
15. `[ ]` **P3** Integrasi auto-scan sebagai task Otomatisasi.
16. `[ ]` **P2** Konfirmasi ketik untuk hapus massal.
17. `[ ]` **P3** Jumlah file per bucket + ringkasan pohon folder.
18. `[x]` **P1** Skeleton/empty/error state per kartu bucket. — bucket error vs kosong terpisah.
19. `[ ]` **P2** Test `extractStorageRef` untuk varian URL.
20. `[ ]` **P3** Navigasi keyboard tabel.
21. `[ ]` **P3** Responsif mobile.
22. `[x]` **P2** Invalidate query ter-target setelah delete. — `storage-largest`/`storage-orphan`/`buckets`.
23. `[ ]` **P3** StatChip bucket klik → filter tabel.
24. `[ ]` **P2** Freshness indikator hasil scan.
25. `[ ]` **P3** Link dari widget Kesehatan Sistem Ringkasan.

## Tab Audit Log / `tabs/AuditTab.tsx`

1. `[x]` **P1** Filter persist ke URL (`?q=`, `?source=`, `?action=`, `?table=`, `?user=`, `?from=`, `?to=`, `?p=`).
2. `[x]` **P2** Ekspor CSV/JSON hasil filter (tercatat sebagai action EXPORT). — batch 1000 (ronde 0062).
3. `[x]` **P1** Filter pengguna (select actor) di UI (param `user_id` sudah ada di api).
4. `[ ]` **P2** Input deep-link `record_id`.
5. `[x]` **P2** Tampilkan `user_agent` di forensik (ada di tipe, tak pernah ditampilkan).
6. `[ ]` **P3** Mode live via Supabase Realtime (stream INSERT).
7. `[ ]` **P2** PageSize opsional 20/50/100.
8. `[x]` **P2** Preset tanggal cepat (hari ini/7/30 hari).
9. `[ ]` **P3** Preset filter tersimpan per user (localStorage).
10. `[ ]` **P3** Deteksi anomali sederhana (lonjakan DELETE massal).
11. `[ ]` **P3** Ringkasan chip group by tabel/aksi.
12. `[x]` **P2** Diff JSON terstruktur old vs new (bukan `<pre>` mentah).
13. `[ ]` **P3** Tombol copy JSON.
14. `[ ]` **P2** Masking nilai sensitif konsisten dengan `auditLogger`.
15. `[ ]` **P3** Filter berdasarkan role pelaku.
16. `[ ]` **P3** Lompat ke halaman pagination.
17. `[ ]` **P2** Info retensi + link ke task rotate_logs.
18. `[ ]` **P3** Sticky header tabel.
19. `[ ]` **P2** Forensik jadi Drawer di mobile (bukan expanded row).
20. `[ ]` **P2** Skeleton loading baris.
21. `[ ]` **P1** Error state + retry. — logsQuery.error kini hanya jadi tabel kosong.
22. `[ ]` **P2** Shortcut R untuk refetch (konsisten tab lain).

> **Redesain layout 2026-11-14 (batch tab lain)**: kartu filter & tabel audit digabung 1 kartu; Otomatisasi jadi 2 kolom (tugas kiri, riwayat kanan); Storage bedakan error vs kosong bucket + Alert retry file; Database & Ringkasan dapat Alert error + retry; semua tabel diberi `scroll.x max-content` — cek overflow mobile 390px lolos di 5 tab (382=382).
23. `[ ]` **P2** Kelengkapan `TABLE_LABELS` (validasi terhadap tabel nyata).
24. `[ ]` **P3** Test unit mapping filter → query.
25. `[ ]` **P3** Responsif mobile.

## Fase implementasi

- **Fase 1 (P0)**: QUICK_LINKS, teks 0020→0023, gate publik maintenance, konsumen debug_mode, seed `module.*`, `NavItem.flag`.
- **Fase 2 (P1 sistem flag)**: migrasi `app_settings` + `task_runs` + `insight_logs`, CRUD flag, guard router modul, maintenance kustom.
- **Fase 3 (per-tab P1→P2)**: urutan Pengaturan → Pengguna → Database → Penyimpanan → Audit → Otomatisasi → Insights → Ringkasan.
- **Fase 4 (P3 + performa)**: RPC stats/integrity/aggregate, pagination server, storage rekursif, realtime.

Setiap fase ditutup dengan update `MEMORY.md`.

---

## Re-plan 2026-11-18 — dampak Fase 5 (0051–0056)

Fase 5 menambah ±14 tabel baru + modul baru. Item di bawah TIDAK ada di katalog lama dan perlu dikerjakan setelah eksekusi berjalan (sesi lain) selesai:

| # | Item | Lokasi |
|---|------|--------|
| N1 | `TABLE_CONFIG` tambah tabel baru: instruments, instrument_responses, api_keys, api_request_log, entities, portal_sessions, portal_login_attempts, push_subscriptions, subject_attendance, worship_items/mastery/scores, curriculum_cps/tps, cocurricular_dims/scores, graduation_checks — **selesai ronde 2026-11-19** | `admin/api.ts` (kini 26 → ±40) |
| N2 | `TABLE_LABELS` audit untuk tabel-tabel di atas (saat ini audit menampilkan nama mentah) — **selesai ronde 2026-11-19** | `admin/tabs/AuditTab.tsx` |
| N3 | `TRASH_TABLES` tambah tabel soft-delete baru: worship_items, entities, instruments, curriculum_cps/tps, cocurricular_dims (softDelete tersedia di semua) — **selesai ronde 2026-11-19** | `admin/trash.ts` |
| N4 | QUICK_LINKS/pintasan dashboard menunjuk modul baru (Pusat Dokumen, Evaluasi, Ibadah) — opsional | `admin/tabs/OverviewTab.tsx` |
| N5 | Kesehatan Sistem: cek integritas baru (API key aktif tanpa pemakaian, push_subscriptions yatim, sesi portal kedaluwarsa) — opsional | RPC integritas (Fase berjalan) |

Status sweep katalog lama (stale vs relevan):
- Sudah usang/terlewati oleh batch lain: Fase 1 semua [x]; `NavItem.flag` [x]; guard router modul [x]; seed module.* [x]; audit URL persist + filter user [x]; flags CRUD [x]; maintenance kustom [x].
- Masih relevan penuh: seluruh item Insights (limit cap, RPC agregat, top-N berisiko), Otomatisasi (task_runs, dry-run, RBAC per task), Storage (listing rekursif, orphan _trash), Database (RPC integritas — sedang dikerjakan), sebagian Pengguna & Audit (ekspor, diff JSON, user_agent).

---

## Ronde 2026-11-19 — Eksekusi dashboard admin (migasi 0062)

Ronde eksekusi langsung atas gabungan: performa + katalog N1–N3 + fitur baru + polish. Migrasi **`0062_admin_system.sql`** dibuat (belum diterapkan — jalankan di dashboard SQL editor, BUKAN `supabase db push`).

### Selesai di ronde ini
- `[x]` **P1** RPC `admin_table_stats()` — ganti ±65 request/refresh jadi 1 call (`api.ts` merge label dari `TABLE_CONFIG`).
- `[x]` **P1** RPC `admin_integrity_checks()` — tanpa download tabel santri penuh.
- `[x]` **P1** RPC `admin_trash_items(p_tables)` — 13 query paralel → 1 call, judul relasional tetap jalan (injeksi FK name).
- `[x]` **P1** Storage listing rekursif (depth 3, queue) untuk file terbesar & orphan; orphan refs via RPC `admin_storage_refs()` (base64 tidak keluar dari DB).
- `[x]` **P1** Riwayat eksekusi task server-side (`task_runs`) + migrasi localStorage → server sekali di first load; tombol "Hapus Riwayat" dihapus (append-only).
- `[x]` **P1** Dry-run + konfirmasi ketik "JALANKAN" untuk task destruktif (`ConfirmRunModal`).
- `[x]` **P1** Hapus cap limit Insights (`fetchAllPages` range 1000) — students/savings/loans.
- `[x]` **P1** Widget "Kesehatan Sistem" di Ringkasan (latensi DB, maintenance, integritas, task terakhir).
- `[x]` **P2** N1 `TABLE_CONFIG` 26→42; N2 `TABLE_LABELS` satu sumber (ekspor dari `api.ts`); N3 `TRASH_TABLES` +6 tabel modul baru.
- `[x]` **P2** Audit: diff JSON per-key saat old+new ada, `user_agent` di forensik, ekspor CSV hasil filter (batch 1000), preset tanggal Hari ini/7/30, debounce search 300ms, columns `useMemo`.
- `[x]` **P2** Pengguna: kolom "Login Terakhir" (RPC `admin_last_logins`) + ekspor XLSX daftar akun.
- `[x]` **P2** Media: grid 60/halaman + cache signed-URL privat (TTL 55 mnt); Trash: batch restore/purge paralel chunk 8.
- `[x]` **P2** Ringkasan: pie top-7 + "Lainnya", freshness "diperbarui x mnt lalu", QUICK_LINKS key aktif + Evaluasi/Dokumen/Ibadah, checklist setup sekolah (5 langkah).
- `[x]` **P2** Integrasi: browser `api_request_log` 7 hari (server-paginated).
- `[x]` **P2** Insights: riwayat snapshot `insight_logs` (10 terakhir, klik buka ulang).
- `[x]` **P2** TrashPage: error state + retry (dulu diam-diam tampil "Sampah kosong").

### Sengaja di-skip (dengan alasan)
- Memoize columns UsersTab/TrashTab/IntegrationsTab: handler inline membuat identitas kolom tetap berubah tiap render (memo sia-sia), tabel hanya 15 baris client-paginated. Ekstraksi tabel ke komponen terpisah = refactor besar dengan gain kecil; ditunda.
- `fetchAuditActivity` tetap client bucketing (bound 2000 baris, dampak kecil).

### Deferred (kandidat ronde berikutnya)
- `[x]` **P1** Pusat push notification + auto-fire dari pengumuman/SPP — selesai ronde 2026-11-24 (`SendPushModal`, auto-fire SPP).
- `[x]` **P2** Monitor `portal_sessions` / `portal_login_attempts` — selesai ronde 2026-11-24 (`PortalAccessPage` + deteksi brute-force).
- `[x]` **P1** Insights limit cap (selesai ronde ini); `[ ]` **P2** RPC agregat poin per kelas/asrama + top-N santri berisiko + streaming.
- `[ ]` **P2** Delta mingguan StatChip (butuh query historis); force logout sesi; bulk role change; orphan → folder `_trash`; RBAC per task; role bypass maintenance.
- `[ ]` **P3** Onboarding checklist kaya aksi inline; sparkline pertumbuhan baris; realtime audit ticker.

---

## Ronde 2026-11-24 — Full batch (Fase 0–8)

Migrasi 0064–0070 **sudah diterapkan** user (konfirmasi sesi ini). Scope: sweep status katalog + sisa P1 lintas tab + P2 Pengguna/Flags/Audit + P1 Insights.

### Fase 1 — Ringkasan / `tabs/OverviewTab.tsx`
- `[ ]` Quick actions dropdown: segarkan, jalankan `sync_stats`, buang cache query admin.
- `[ ]` Widget Temuan Integritas: 3 teratas + tombol "Perbaiki" inline (ekstrak `useDetachRefs` ke `hooks.ts`).
- `[ ]` Verifikasi/perbaiki responsif grid chart 390px.

### Fase 2 — Otomatisasi / `tabs/AutomationTab.tsx`, `api.ts`
- `[ ]` RBAC per task: destruktif hanya developer/admin (guard di UI + handler).
- `[ ]` `chunk()` di `runDetachRefs` (`.in('id', ids)` per 500).

### Fase 3 — Penyimpanan / `tabs/StorageTab.tsx`, `api.ts`, migrasi `0071`
- `[ ]` Orphan → pindah ke folder `_trash` (copy + remove), tombol "Hapus permanen" terpisah.
- `[ ]` Migrasi `0071_storage_refs.sql`: UNION kolom URL modul baru ke `admin_storage_refs()`.
- `[ ]` Teks paragraf scan disesuaikan (kini menyebut root-only, padahal walk depth 3).

### Fase 4 — Pengguna / `tabs/UsersTab.tsx`
- `[ ]` Filter persist ke URL (`?q=`, `?role=`).
- `[ ]` Bulk ganti role (`rowSelection` + `ActionBar`), guard akun sendiri/developer, `logAudit` per baris.

### Fase 5 — Pengaturan / `tabs/FlagsTab.tsx`
- `[ ]` `updated_by` + `updated_at` per baris.
- `[ ]` Invalidasi ter-target (ganti `qc.invalidateQueries()` blanket).
- `[ ]` Popconfirm flag kritis `system.*`; sort `updated_at`; skeleton list.

### Fase 6 — Audit / `tabs/AuditTab.tsx`
- `[ ]` Input deep-link `record_id` (param URL + api).
- `[ ]` Error state + retry `logsQuery`.
- `[ ]` Shortcut R refetch.

### Fase 7 — Insights / `tabs/InsightsTab.tsx`
- `[ ]` Tabel top-N santri berisiko + alasan (client-side dari snapshot).

### Ditunda (butuh migrasi/Edge lanjutan)
- RPC agregat Insights poin per kelas/asrama (server-side).
- Delta mingguan StatChip (query historis audit/reports).
- Force logout sesi (Edge Function admin API).
- Penjadwalan maintenance otomatis + role bypass (tabel `app_settings` lanjutan).
