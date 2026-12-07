-- Template rapor berbasis blok: struktur urutan/visibilitas/jarak bagian cetak
-- disimpan per sekolah supaya bisa diedit di /report-cards?tab=settings tanpa
-- menyentuh kode (keputusan user 2026-11-29: model blok + drag urutan, bukan
-- geser bebas ala Canva karena kertas A4/F4, RTL Arab, dan page-break cetak).
--
-- '{}' (kosong) = memakai urutan & tampilan default, sehingga hasil cetak tidak
-- berubah sama sekali sebelum ada yang mengedit. Idempoten: if not exists.

alter table public.school_settings
  add column if not exists report_template jsonb not null default '{}'::jsonb;
