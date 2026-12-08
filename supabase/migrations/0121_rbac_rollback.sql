-- ============================================================
-- 0121: Rollback penegakan RBAC (bila rollout 0120 bermasalah)
--
-- Menghapus SEMUA policy restrictive buatan 0120 dan mematikan flag
-- `rbac.enforce_db`. Tidak menyentuh data, `profiles.role` (sudah text),
-- `role_overrides`, maupun isi `role_permissions`. Setelah file ini:
--   - policy kembali persis seperti sebelum 0120;
--   - `has_permission()` tetap ada tetapi selalu true (flag mati);
--   - aplikasi memakai matriks izin untuk tampilan, database tidak menolak.
-- ============================================================

do $$
declare
  v_rec record;
begin
  for v_rec in
    select schemaname, tablename, policyname
    from pg_policies
    where schemaname = 'public'
      and policyname like 'rbac\_%'
  loop
    execute format('drop policy if exists %I on %I.%I', v_rec.policyname, v_rec.schemaname, v_rec.tablename);
  end loop;
end $$;

update public.feature_flags set enabled = false where key = 'rbac.enforce_db';

-- Ringkasan: harus 0 baris.
select tablename, policyname from pg_policies
where schemaname = 'public' and policyname like 'rbac\_%';
