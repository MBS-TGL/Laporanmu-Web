-- ============================================================
-- 0093: Cakupan entity kelas 2 dan 3
--
-- Kelas 2 (master milik lembaga):
--   dorms, books, point_rules, worship_items, health_medicines, rooms
-- Kelas 3 (operasional per lembaga):
--   admissions, announcements, academic_calendar_events,
--   official_letters, teacher_attendance, attendance_machines,
--   machine_attendance_logs, cbt_questions, cbt_exams, cbt_attempts,
--   instruments, instrument_responses, worship_mastery, worship_scores,
--   suspensions dan tabel anaknya
--
-- Tabel yang belum ada di DB (modul belum dimigrasikan) DILEWATI, bukan
-- menggagalkan seluruh migrasi. Jalankan ulang file ini setelah modul
-- tersebut diterapkan agar tabelnya ikut tercakup (idempoten).
--
-- Catatan:
--   * Data lama di-backfill ke entity default karena sebelum migrasi ini
--     hanya ada satu lembaga.
--   * school_settings sengaja belum diubah: PK-nya masih satu baris
--     (id boolean) dan klien memakai id=true. Perlu task terpisah.
--   * subjects, roles, feature_flags, app_settings tetap master platform.
--
-- Prasyarat: 0092 sudah diterapkan.
-- ============================================================

-- ------------------------------------------------------------
-- 1. Hierarki lembaga (yayasan -> cabang -> sekolah)
-- ------------------------------------------------------------
alter table public.entities
  add column if not exists parent_id uuid references public.entities (id) on delete set null;
create index if not exists entities_parent_idx on public.entities (parent_id) where deleted_at is null;

-- ------------------------------------------------------------
-- 2. Tambah entity_id hanya untuk tabel yang ada
-- ------------------------------------------------------------
do $$
declare
  t text;
  tables text[] := array[
    'dorms', 'books', 'point_rules', 'worship_items', 'health_medicines', 'rooms',
    'admissions', 'announcements', 'academic_calendar_events',
    'official_letters', 'teacher_attendance', 'attendance_machines',
    'machine_attendance_logs', 'cbt_questions', 'cbt_exams', 'cbt_attempts',
    'instruments', 'instrument_responses', 'worship_mastery', 'worship_scores',
    'suspensions', 'suspension_log_templates', 'suspension_tokens',
    'suspension_tasks', 'suspension_task_submissions',
    'suspension_daily_logs', 'suspension_followups', 'suspension_token_attempts'
  ];
begin
  foreach t in array tables loop
    if to_regclass(format('public.%I', t)) is not null then
      execute format(
        'alter table public.%I add column if not exists entity_id uuid references public.entities (id)',
        t
      );
    end if;
  end loop;
end $$;

-- ------------------------------------------------------------
-- 3. Backfill ke entity default
-- ------------------------------------------------------------
do $$
declare
  t text;
  v_default uuid;
  tables text[] := array[
    'dorms', 'books', 'point_rules', 'worship_items', 'health_medicines', 'rooms',
    'admissions', 'announcements', 'academic_calendar_events',
    'official_letters', 'teacher_attendance', 'attendance_machines',
    'machine_attendance_logs', 'cbt_questions', 'cbt_exams', 'cbt_attempts',
    'instruments', 'instrument_responses', 'worship_mastery', 'worship_scores',
    'suspensions', 'suspension_log_templates', 'suspension_tokens',
    'suspension_tasks', 'suspension_task_submissions',
    'suspension_daily_logs', 'suspension_followups', 'suspension_token_attempts'
  ];
begin
  select id into v_default
    from public.entities
   where deleted_at is null and is_active
   order by sort_order, created_at
   limit 1;

  foreach t in array tables loop
    if to_regclass(format('public.%I', t)) is not null then
      execute format(
        'update public.%I set entity_id = $1 where entity_id is null',
        t
      ) using v_default;
    end if;
  end loop;
end $$;

-- ------------------------------------------------------------
-- 4. Trigger default + index + RLS restrictive
-- ------------------------------------------------------------
do $$
declare
  t text;
  tables text[] := array[
    'dorms', 'books', 'point_rules', 'worship_items', 'health_medicines', 'rooms',
    'admissions', 'announcements', 'academic_calendar_events',
    'official_letters', 'teacher_attendance', 'attendance_machines',
    'machine_attendance_logs', 'cbt_questions', 'cbt_exams', 'cbt_attempts',
    'instruments', 'instrument_responses', 'worship_mastery', 'worship_scores',
    'suspensions', 'suspension_log_templates', 'suspension_tokens',
    'suspension_tasks', 'suspension_task_submissions',
    'suspension_daily_logs', 'suspension_followups', 'suspension_token_attempts'
  ];
begin
  foreach t in array tables loop
    if to_regclass(format('public.%I', t)) is not null then
      execute format(
        'create index if not exists %I on public.%I (entity_id)',
        t || '_entity_idx', t
      );
      execute format(
        'drop trigger if exists trg_entity_default on public.%I', t
      );
      execute format(
        'create trigger trg_entity_default before insert on public.%I for each row execute function public.set_entity_default()',
        t
      );
      execute format(
        'drop policy if exists entity_scope on public.%I', t
      );
      execute format(
        'create policy entity_scope on public.%I as restrictive for all to authenticated using (entity_id = public.current_entity_id()) with check (entity_id = public.current_entity_id())',
        t
      );
    end if;
  end loop;
end $$;
