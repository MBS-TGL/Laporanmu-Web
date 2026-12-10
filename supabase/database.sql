-- ============================================================
-- SNAPSHOT BASI — JANGAN DIPAKAI SEBAGAI ACUAN MIGRASI
--
-- File ini dump lama untuk konteks, BUKAN skema terkini.
-- Sumber kebenaran skema: supabase/migrations/** (termasuk _archive/).
--
-- Kondisi terukur (2026-12-10):
--   - tabel di sini 94, tabel di migrasi 147 -> 54 tabel tidak ada di sini
--   - 0 policy, 0 function, 0 trigger -> seluruh RLS tidak terwakili
--
-- Konsekuensi nyata: migrasi 0124 ditulis berdasarkan file ini dan GAGAL pada
-- percobaan pertama (`column "deleted_at" does not exist`), karena kolom hasil
-- migrasi lanjutan memang tidak ada di sini.
--
-- Butuh kolom/tabel? Baca migrasinya, atau jalankan
-- `node scripts/audit-migrations.mjs` yang menyusun skema dari SELURUH migrasi.
--
-- Dijaga oleh `src/shared/databaseSnapshot.test.ts`: banner ini wajib ada
-- selama file masih tertinggal dari migrasi.
-- ============================================================
-- WARNING: This schema is for context only and is not meant to be run.
-- Table order and constraints may not be valid for execution.

CREATE TABLE public.profiles (
  id uuid NOT NULL,
  email text NOT NULL UNIQUE,
  name text,
  role USER-DEFINED NOT NULL DEFAULT 'pending'::app_role,
  phone text,
  avatar_url text,
  spmb_role text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT profiles_pkey PRIMARY KEY (id),
  CONSTRAINT profiles_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id)
);
CREATE TABLE public.academic_years (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  name text NOT NULL,
  semester USER-DEFINED,
  start_date date,
  end_date date,
  is_active boolean NOT NULL DEFAULT false,
  is_locked boolean NOT NULL DEFAULT false,
  curriculum text,
  description text,
  notes text,
  deleted_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  entity_id uuid,
  CONSTRAINT academic_years_pkey PRIMARY KEY (id),
  CONSTRAINT academic_years_entity_id_fkey FOREIGN KEY (entity_id) REFERENCES public.entities(id)
);
CREATE TABLE public.teachers (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  profile_id uuid,
  name text NOT NULL,
  gender USER-DEFINED,
  nik text,
  nip text,
  nuptk text,
  nbm text,
  phone text,
  email text,
  subject text,
  status USER-DEFINED NOT NULL DEFAULT 'active'::teacher_status,
  join_date date,
  address text,
  notes text,
  photo_url text,
  deleted_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  employment_status text DEFAULT 'GTY'::text,
  type text DEFAULT 'guru'::text,
  birth_place text,
  birth_date date,
  teaching_hours integer,
  last_education text,
  major text,
  graduation_year integer,
  work_days ARRAY DEFAULT ARRAY['Senin'::text, 'Selasa'::text, 'Rabu'::text, 'Kamis'::text, 'Jumat'::text, 'Sabtu'::text],
  fingerspot_name text,
  is_pinned boolean NOT NULL DEFAULT false,
  entity_id uuid,
  CONSTRAINT teachers_pkey PRIMARY KEY (id),
  CONSTRAINT teachers_profile_id_fkey FOREIGN KEY (profile_id) REFERENCES public.profiles(id),
  CONSTRAINT teachers_entity_id_fkey FOREIGN KEY (entity_id) REFERENCES public.entities(id)
);
CREATE TABLE public.classes (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  name text NOT NULL,
  grade text,
  major text,
  homeroom_teacher_id uuid,
  academic_year_id uuid,
  deleted_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  entity_id uuid,
  CONSTRAINT classes_pkey PRIMARY KEY (id),
  CONSTRAINT classes_homeroom_teacher_id_fkey FOREIGN KEY (homeroom_teacher_id) REFERENCES public.teachers(id),
  CONSTRAINT classes_academic_year_id_fkey FOREIGN KEY (academic_year_id) REFERENCES public.academic_years(id),
  CONSTRAINT classes_entity_id_fkey FOREIGN KEY (entity_id) REFERENCES public.entities(id)
);
CREATE TABLE public.dorms (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  name text NOT NULL,
  gender USER-DEFINED,
  capacity integer NOT NULL DEFAULT 0 CHECK (capacity >= 0),
  musyrif_id uuid,
  status USER-DEFINED NOT NULL DEFAULT 'active'::dorm_status,
  deleted_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT dorms_pkey PRIMARY KEY (id),
  CONSTRAINT dorms_musyrif_id_fkey FOREIGN KEY (musyrif_id) REFERENCES public.teachers(id)
);
CREATE TABLE public.students (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  registration_code text NOT NULL,
  nisn text,
  nis text,
  nik text,
  name text NOT NULL,
  gender USER-DEFINED,
  status USER-DEFINED NOT NULL DEFAULT 'active'::student_status,
  total_points integer NOT NULL DEFAULT 0,
  class_id uuid,
  dorm_id uuid,
  phone text,
  photo_url text,
  tags ARRAY DEFAULT '{}'::text[],
  is_pinned boolean NOT NULL DEFAULT false,
  guardian_name text,
  guardian_relation text,
  birth_place text,
  birth_date date,
  religion text,
  address text,
  deleted_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  graduated_at timestamp with time zone,
  graduation_year integer CHECK (graduation_year IS NULL OR graduation_year >= 1980 AND graduation_year <= 2200),
  last_class_id uuid,
  nickname text,
  kk_number text,
  child_status text,
  child_number integer CHECK (child_number IS NULL OR child_number >= 1 AND child_number <= 50),
  siblings_count integer CHECK (siblings_count IS NULL OR siblings_count >= 0 AND siblings_count <= 50),
  home_phone text,
  origin_school text,
  origin_graduation_year integer CHECK (origin_graduation_year IS NULL OR origin_graduation_year >= 1980 AND origin_graduation_year <= 2200),
  admitted_at date,
  uniform_size text,
  previous_class_id uuid,
  promoted_at timestamp with time zone,
  promotion_batch_id uuid,
  entity_id uuid,
  has_photo boolean DEFAULT (photo_url IS NOT NULL),
  has_pin boolean NOT NULL DEFAULT false,
  CONSTRAINT students_pkey PRIMARY KEY (id),
  CONSTRAINT students_class_id_fkey FOREIGN KEY (class_id) REFERENCES public.classes(id),
  CONSTRAINT students_dorm_id_fkey FOREIGN KEY (dorm_id) REFERENCES public.dorms(id),
  CONSTRAINT students_last_class_id_fkey FOREIGN KEY (last_class_id) REFERENCES public.classes(id),
  CONSTRAINT students_previous_class_id_fkey FOREIGN KEY (previous_class_id) REFERENCES public.classes(id),
  CONSTRAINT students_entity_id_fkey FOREIGN KEY (entity_id) REFERENCES public.entities(id)
);
CREATE TABLE public.point_rules (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  name text NOT NULL,
  points integer NOT NULL,
  category text,
  is_negative boolean DEFAULT (points < 0),
  deleted_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT point_rules_pkey PRIMARY KEY (id)
);
CREATE TABLE public.reports (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL,
  rule_id uuid NOT NULL,
  reporter_id uuid,
  points integer NOT NULL,
  notes text,
  reported_at timestamp with time zone NOT NULL DEFAULT now(),
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT reports_pkey PRIMARY KEY (id),
  CONSTRAINT reports_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id),
  CONSTRAINT reports_rule_id_fkey FOREIGN KEY (rule_id) REFERENCES public.point_rules(id),
  CONSTRAINT reports_reporter_id_fkey FOREIGN KEY (reporter_id) REFERENCES public.profiles(id)
);
CREATE TABLE public.gate_logs (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL,
  direction USER-DEFINED NOT NULL,
  occurred_at timestamp with time zone NOT NULL DEFAULT now(),
  recorded_by uuid,
  note text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT gate_logs_pkey PRIMARY KEY (id),
  CONSTRAINT gate_logs_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id),
  CONSTRAINT gate_logs_recorded_by_fkey FOREIGN KEY (recorded_by) REFERENCES public.profiles(id)
);
CREATE TABLE public.student_monthly_reports (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL,
  month smallint NOT NULL CHECK (month >= 1 AND month <= 12),
  year smallint NOT NULL,
  character_score smallint,
  worship_score smallint,
  cleanliness_score smallint,
  quran_score smallint,
  language_score smallint,
  weight_kg numeric,
  height_cm numeric,
  ziyadah text,
  murojaah text,
  total_hafalan text,
  sholat text,
  sick_days smallint NOT NULL DEFAULT 0,
  excused_days smallint NOT NULL DEFAULT 0,
  absent_days smallint NOT NULL DEFAULT 0,
  early_leave_days smallint NOT NULL DEFAULT 0,
  notes text,
  violations text,
  achievements text,
  musyrif_name text,
  created_by uuid,
  updated_by uuid,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT student_monthly_reports_pkey PRIMARY KEY (id),
  CONSTRAINT student_monthly_reports_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id),
  CONSTRAINT student_monthly_reports_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.profiles(id),
  CONSTRAINT student_monthly_reports_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES public.profiles(id)
);
CREATE TABLE public.student_semester_reports (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL,
  report_type text NOT NULL CHECK (report_type = ANY (ARRAY['pondok_oral'::text, 'pondok_subject'::text, 'general'::text])),
  semester smallint NOT NULL CHECK (semester = ANY (ARRAY[1, 2])),
  academic_year_id uuid NOT NULL,
  scores jsonb NOT NULL DEFAULT '{}'::jsonb,
  extras jsonb NOT NULL DEFAULT '{}'::jsonb,
  musyrif_name text,
  created_by uuid,
  updated_by uuid,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT student_semester_reports_pkey PRIMARY KEY (id),
  CONSTRAINT student_semester_reports_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id),
  CONSTRAINT student_semester_reports_academic_year_id_fkey FOREIGN KEY (academic_year_id) REFERENCES public.academic_years(id),
  CONSTRAINT student_semester_reports_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.profiles(id),
  CONSTRAINT student_semester_reports_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES public.profiles(id)
);
CREATE TABLE public.school_settings (
  id boolean NOT NULL DEFAULT true CHECK (id = true),
  school_name text NOT NULL DEFAULT 'Muhammadiyah Boarding School Tanggul'::text,
  school_address text,
  headmaster_name text,
  caretaker_name text,
  color_primary text NOT NULL DEFAULT '#1a5c35'::text,
  color_secondary text NOT NULL DEFAULT '#c8a400'::text,
  updated_by uuid,
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  entity_id uuid,
  school_name_ar text,
  school_subtitle_ar text,
  school_address_line1 text,
  school_address_line2 text,
  logo_url text,
  headmaster_name_id text,
  headmaster_name_ar text,
  headmaster_title_id text,
  headmaster_title_ar text,
  pengasuh_name_id text,
  pengasuh_name_ar text,
  report_color_primary text,
  report_color_secondary text,
  report_labels jsonb NOT NULL DEFAULT '{}'::jsonb,
  app_domain text,
  CONSTRAINT school_settings_pkey PRIMARY KEY (id),
  CONSTRAINT school_settings_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES public.profiles(id),
  CONSTRAINT school_settings_entity_id_fkey FOREIGN KEY (entity_id) REFERENCES public.entities(id)
);
CREATE TABLE public.student_attendance (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL,
  class_id uuid NOT NULL,
  year smallint NOT NULL,
  month smallint NOT NULL CHECK (month >= 1 AND month <= 12),
  days jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_by uuid,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT student_attendance_pkey PRIMARY KEY (id),
  CONSTRAINT student_attendance_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id),
  CONSTRAINT student_attendance_class_id_fkey FOREIGN KEY (class_id) REFERENCES public.classes(id),
  CONSTRAINT student_attendance_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES public.profiles(id)
);
CREATE TABLE public.health_medicines (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  name text NOT NULL,
  category text,
  stock integer NOT NULL DEFAULT 0 CHECK (stock >= 0),
  unit text NOT NULL DEFAULT 'tablet'::text,
  min_stock integer NOT NULL DEFAULT 10,
  description text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT health_medicines_pkey PRIMARY KEY (id)
);
CREATE TABLE public.health_logs (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  date date NOT NULL DEFAULT CURRENT_DATE,
  time text NOT NULL DEFAULT to_char(now(), 'HH24:MI'::text),
  student_id uuid,
  student_name text NOT NULL,
  class_name text,
  complaint text NOT NULL,
  diagnosis text,
  treatment text,
  medicine_id uuid,
  medicine_name text,
  medicine_qty integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'Returned'::text CHECK (status = ANY (ARRAY['UKS'::text, 'Dormitory'::text, 'Returned'::text])),
  created_by uuid,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT health_logs_pkey PRIMARY KEY (id),
  CONSTRAINT health_logs_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id),
  CONSTRAINT health_logs_medicine_id_fkey FOREIGN KEY (medicine_id) REFERENCES public.health_medicines(id),
  CONSTRAINT health_logs_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.profiles(id)
);
CREATE TABLE public.counseling_logs (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  date date NOT NULL DEFAULT CURRENT_DATE,
  time text NOT NULL DEFAULT to_char(now(), 'HH24:MI'::text),
  student_id uuid,
  student_name text NOT NULL,
  class_name text,
  counselor_name text NOT NULL,
  category USER-DEFINED NOT NULL DEFAULT 'personal'::counseling_category,
  complaint text NOT NULL,
  diagnosis text,
  action_plan text,
  urgency USER-DEFINED NOT NULL DEFAULT 'low'::counseling_urgency,
  status USER-DEFINED NOT NULL DEFAULT 'in_progress'::counseling_status,
  created_by uuid,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  next_session_date date,
  CONSTRAINT counseling_logs_pkey PRIMARY KEY (id),
  CONSTRAINT counseling_logs_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id),
  CONSTRAINT counseling_logs_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.profiles(id)
);
CREATE TABLE public.leave_permits (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL,
  phone text,
  destination text NOT NULL,
  purpose text NOT NULL,
  leave_date date NOT NULL DEFAULT CURRENT_DATE,
  return_deadline timestamp with time zone NOT NULL,
  status text NOT NULL DEFAULT 'issued'::text CHECK (status = ANY (ARRAY['issued'::text, 'departed'::text, 'returned'::text, 'overdue'::text, 'cancelled'::text])),
  issued_by uuid,
  gate_log_id uuid,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT leave_permits_pkey PRIMARY KEY (id),
  CONSTRAINT leave_permits_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id),
  CONSTRAINT leave_permits_issued_by_fkey FOREIGN KEY (issued_by) REFERENCES public.profiles(id)
);
CREATE TABLE public.audit_logs (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid,
  action text NOT NULL,
  source text NOT NULL DEFAULT 'SYSTEM'::text,
  table_name text,
  record_id uuid,
  old_data jsonb,
  new_data jsonb,
  actor_name text,
  actor_role text,
  ip_address text,
  user_agent text,
  url text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT audit_logs_pkey PRIMARY KEY (id),
  CONSTRAINT audit_logs_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.profiles(id)
);
CREATE TABLE public.suspension_log_templates (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  block_key text NOT NULL CHECK (block_key = ANY (ARRAY['dinihari'::text, 'pagi'::text, 'sore'::text, 'malam'::text])),
  item_key text NOT NULL,
  label_id text NOT NULL,
  input_type text NOT NULL DEFAULT 'check'::text CHECK (input_type = ANY (ARRAY['check'::text, 'choice'::text, 'text'::text, 'surah'::text, 'wafa'::text, 'tugas_ref'::text])),
  options jsonb NOT NULL DEFAULT '[]'::jsonb,
  day_type text NOT NULL DEFAULT 'both'::text CHECK (day_type = ANY (ARRAY['weekday'::text, 'weekend'::text, 'both'::text])),
  monday_thursday_only boolean NOT NULL DEFAULT false,
  level text NOT NULL DEFAULT 'both'::text CHECK (level = ANY (ARRAY['SMP'::text, 'SMA'::text, 'both'::text])),
  sort_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  CONSTRAINT suspension_log_templates_pkey PRIMARY KEY (id)
);
CREATE TABLE public.suspensions (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL,
  level text NOT NULL CHECK (level = ANY (ARRAY['SMP'::text, 'SMA'::text])),
  start_date date NOT NULL,
  end_date date NOT NULL,
  reason_summary text NOT NULL,
  violation_report_id uuid,
  status text NOT NULL DEFAULT 'active'::text CHECK (status = ANY (ARRAY['active'::text, 'completed'::text, 'cancelled'::text])),
  created_by uuid,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT suspensions_pkey PRIMARY KEY (id),
  CONSTRAINT suspensions_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.profiles(id),
  CONSTRAINT suspensions_violation_report_id_fkey FOREIGN KEY (violation_report_id) REFERENCES public.reports(id),
  CONSTRAINT suspensions_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id)
);
CREATE TABLE public.suspension_tokens (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  suspension_id uuid NOT NULL,
  token_hash text NOT NULL UNIQUE,
  token_prefix text NOT NULL,
  expires_at timestamp with time zone NOT NULL,
  revoked_at timestamp with time zone,
  revoked_by uuid,
  last_used_at timestamp with time zone,
  use_count integer NOT NULL DEFAULT 0,
  created_by uuid,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT suspension_tokens_pkey PRIMARY KEY (id),
  CONSTRAINT suspension_tokens_suspension_id_fkey FOREIGN KEY (suspension_id) REFERENCES public.suspensions(id),
  CONSTRAINT suspension_tokens_revoked_by_fkey FOREIGN KEY (revoked_by) REFERENCES public.profiles(id),
  CONSTRAINT suspension_tokens_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.profiles(id)
);
CREATE TABLE public.suspension_tasks (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  suspension_id uuid NOT NULL,
  subject text NOT NULL,
  title text NOT NULL,
  description text,
  due_date date,
  attachment_url text,
  target_tahfidz jsonb,
  target_wafa jsonb,
  created_by uuid NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT suspension_tasks_pkey PRIMARY KEY (id),
  CONSTRAINT suspension_tasks_suspension_id_fkey FOREIGN KEY (suspension_id) REFERENCES public.suspensions(id),
  CONSTRAINT suspension_tasks_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.profiles(id)
);
CREATE TABLE public.suspension_task_submissions (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  task_id uuid NOT NULL,
  suspension_id uuid NOT NULL,
  photo_urls ARRAY NOT NULL DEFAULT '{}'::text[],
  photo_data ARRAY NOT NULL DEFAULT '{}'::text[],
  note text,
  status text NOT NULL DEFAULT 'submitted'::text CHECK (status = ANY (ARRAY['pending'::text, 'submitted'::text, 'graded'::text])),
  score integer CHECK (score >= 0 AND score <= 100),
  teacher_comment text,
  graded_by uuid,
  graded_at timestamp with time zone,
  submitted_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT suspension_task_submissions_pkey PRIMARY KEY (id),
  CONSTRAINT suspension_task_submissions_task_id_fkey FOREIGN KEY (task_id) REFERENCES public.suspension_tasks(id),
  CONSTRAINT suspension_task_submissions_suspension_id_fkey FOREIGN KEY (suspension_id) REFERENCES public.suspensions(id),
  CONSTRAINT suspension_task_submissions_graded_by_fkey FOREIGN KEY (graded_by) REFERENCES public.profiles(id)
);
CREATE TABLE public.suspension_daily_logs (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  suspension_id uuid NOT NULL,
  log_date date NOT NULL,
  entries jsonb NOT NULL DEFAULT '{}'::jsonb,
  note_optional text,
  submitted_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT suspension_daily_logs_pkey PRIMARY KEY (id),
  CONSTRAINT suspension_daily_logs_suspension_id_fkey FOREIGN KEY (suspension_id) REFERENCES public.suspensions(id)
);
CREATE TABLE public.suspension_followups (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  suspension_id uuid NOT NULL,
  contacted_at timestamp with time zone NOT NULL DEFAULT now(),
  method text NOT NULL CHECK (method = ANY (ARRAY['call'::text, 'wa'::text, 'visit'::text])),
  notes text NOT NULL,
  created_by uuid,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT suspension_followups_pkey PRIMARY KEY (id),
  CONSTRAINT suspension_followups_suspension_id_fkey FOREIGN KEY (suspension_id) REFERENCES public.suspensions(id),
  CONSTRAINT suspension_followups_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.profiles(id)
);
CREATE TABLE public.suspension_token_attempts (
  token_prefix text NOT NULL,
  attempted_at timestamp with time zone NOT NULL DEFAULT now()
);
CREATE TABLE public.announcements (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  title text NOT NULL CHECK (char_length(title) <= 200),
  body text NOT NULL,
  category text NOT NULL DEFAULT 'Announcement'::text CHECK (category = ANY (ARRAY['Announcement'::text, 'Information'::text, 'Academic'::text, 'Kesantrian'::text, 'Emergency'::text])),
  is_pinned boolean NOT NULL DEFAULT false,
  is_published boolean NOT NULL DEFAULT false,
  is_public boolean NOT NULL DEFAULT false,
  published_at timestamp with time zone,
  created_by uuid,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT announcements_pkey PRIMARY KEY (id),
  CONSTRAINT announcements_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.profiles(id)
);
CREATE TABLE public.wa_settings (
  id boolean NOT NULL DEFAULT true CHECK (id = true),
  fonnte_token text,
  sender_name text,
  updated_by uuid,
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  auto_violation_wa boolean NOT NULL DEFAULT false,
  auto_bk_wa boolean NOT NULL DEFAULT false,
  auto_savings_wa boolean NOT NULL DEFAULT false,
  auto_spp_wa boolean NOT NULL DEFAULT false,
  auto_cbt_wa boolean NOT NULL DEFAULT false,
  auto_absen_mapel_wa boolean NOT NULL DEFAULT false,
  auto_rohani_wa boolean NOT NULL DEFAULT false,
  CONSTRAINT wa_settings_pkey PRIMARY KEY (id),
  CONSTRAINT wa_settings_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES public.profiles(id)
);
CREATE TABLE public.student_guardians (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL,
  relation text NOT NULL CHECK (relation = ANY (ARRAY['father'::text, 'mother'::text, 'guardian'::text])),
  name text,
  nik text,
  birth_year integer CHECK (birth_year IS NULL OR birth_year >= 1900 AND birth_year <= 2200),
  education text,
  occupation text,
  income_range text,
  phone text,
  address text,
  deleted_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT student_guardians_pkey PRIMARY KEY (id),
  CONSTRAINT student_guardians_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id)
);
CREATE TABLE public.subjects (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  name text NOT NULL,
  code text,
  weekly_hours integer NOT NULL DEFAULT 0 CHECK (weekly_hours >= 0),
  category text,
  description text,
  is_active boolean NOT NULL DEFAULT true,
  deleted_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  kkm smallint DEFAULT 50 CHECK (kkm IS NULL OR kkm >= 0 AND kkm <= 100),
  phase text CHECK (phase IS NULL OR (phase = ANY (ARRAY['A'::text, 'B'::text, 'C'::text, 'D'::text, 'E'::text, 'F'::text]))),
  curriculum_group text CHECK (curriculum_group IS NULL OR (curriculum_group = ANY (ARRAY['A'::text, 'B'::text]))),
  sort_order smallint NOT NULL DEFAULT 0,
  CONSTRAINT subjects_pkey PRIMARY KEY (id)
);
CREATE TABLE public.schedules (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  class_id uuid NOT NULL,
  subject_id uuid,
  teacher_id uuid,
  day_of_week smallint NOT NULL CHECK (day_of_week >= 1 AND day_of_week <= 7),
  start_time time without time zone NOT NULL,
  end_time time without time zone NOT NULL,
  room text,
  notes text,
  deleted_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  time_slot_id uuid,
  CONSTRAINT schedules_pkey PRIMARY KEY (id),
  CONSTRAINT schedules_class_id_fkey FOREIGN KEY (class_id) REFERENCES public.classes(id),
  CONSTRAINT schedules_subject_id_fkey FOREIGN KEY (subject_id) REFERENCES public.subjects(id),
  CONSTRAINT schedules_teacher_id_fkey FOREIGN KEY (teacher_id) REFERENCES public.teachers(id),
  CONSTRAINT schedules_time_slot_id_fkey FOREIGN KEY (time_slot_id) REFERENCES public.time_slots(id)
);
CREATE TABLE public.tahfidz_records (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL,
  teacher_id uuid,
  kind USER-DEFINED NOT NULL DEFAULT 'ziyadah'::tahfidz_kind,
  surah text NOT NULL,
  from_ayat integer,
  to_ayat integer,
  quality USER-DEFINED,
  note text,
  recorded_at date NOT NULL DEFAULT CURRENT_DATE,
  deleted_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT tahfidz_records_pkey PRIMARY KEY (id),
  CONSTRAINT tahfidz_records_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id),
  CONSTRAINT tahfidz_records_teacher_id_fkey FOREIGN KEY (teacher_id) REFERENCES public.teachers(id)
);
CREATE TABLE public.halaqah_groups (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  name text NOT NULL,
  musyrif_id uuid,
  gender USER-DEFINED,
  place text,
  schedule text,
  capacity integer NOT NULL DEFAULT 0 CHECK (capacity >= 0),
  notes text,
  deleted_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT halaqah_groups_pkey PRIMARY KEY (id),
  CONSTRAINT halaqah_groups_musyrif_id_fkey FOREIGN KEY (musyrif_id) REFERENCES public.teachers(id)
);
CREATE TABLE public.halaqah_members (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL,
  student_id uuid NOT NULL,
  joined_at date NOT NULL DEFAULT CURRENT_DATE,
  deleted_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT halaqah_members_pkey PRIMARY KEY (id),
  CONSTRAINT halaqah_members_group_id_fkey FOREIGN KEY (group_id) REFERENCES public.halaqah_groups(id),
  CONSTRAINT halaqah_members_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id)
);
CREATE TABLE public.extracurriculars (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  name text NOT NULL,
  coach_id uuid,
  schedule text,
  place text,
  description text,
  deleted_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT extracurriculars_pkey PRIMARY KEY (id),
  CONSTRAINT extracurriculars_coach_id_fkey FOREIGN KEY (coach_id) REFERENCES public.teachers(id)
);
CREATE TABLE public.extracurricular_members (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  ekskul_id uuid NOT NULL,
  student_id uuid NOT NULL,
  role text NOT NULL DEFAULT 'Anggota'::text,
  joined_at date NOT NULL DEFAULT CURRENT_DATE,
  deleted_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT extracurricular_members_pkey PRIMARY KEY (id),
  CONSTRAINT extracurricular_members_ekskul_id_fkey FOREIGN KEY (ekskul_id) REFERENCES public.extracurriculars(id),
  CONSTRAINT extracurricular_members_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id)
);
CREATE TABLE public.savings_accounts (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL,
  balance numeric NOT NULL DEFAULT 0 CHECK (balance >= 0::numeric),
  status USER-DEFINED NOT NULL DEFAULT 'active'::savings_status,
  opened_at date NOT NULL DEFAULT CURRENT_DATE,
  closed_at date,
  note text,
  deleted_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT savings_accounts_pkey PRIMARY KEY (id),
  CONSTRAINT savings_accounts_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id)
);
CREATE TABLE public.savings_transactions (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL,
  kind USER-DEFINED NOT NULL,
  amount numeric NOT NULL CHECK (amount > 0::numeric),
  balance_after numeric NOT NULL,
  note text,
  occurred_at date NOT NULL DEFAULT CURRENT_DATE,
  created_by uuid,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT savings_transactions_pkey PRIMARY KEY (id),
  CONSTRAINT savings_transactions_account_id_fkey FOREIGN KEY (account_id) REFERENCES public.savings_accounts(id),
  CONSTRAINT savings_transactions_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.profiles(id)
);
CREATE TABLE public.books (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  code text,
  title text NOT NULL,
  author text,
  publisher text,
  year integer,
  category text,
  copies integer NOT NULL DEFAULT 1 CHECK (copies > 0),
  shelf text,
  description text,
  deleted_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT books_pkey PRIMARY KEY (id)
);
CREATE TABLE public.book_loans (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  book_id uuid NOT NULL,
  student_id uuid NOT NULL,
  borrowed_at date NOT NULL DEFAULT CURRENT_DATE,
  due_date date,
  returned_at date,
  notes text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  fine_amount numeric NOT NULL DEFAULT 0,
  fine_paid boolean NOT NULL DEFAULT false,
  condition_on_return text CHECK (condition_on_return = ANY (ARRAY['good'::text, 'light_damaged'::text, 'heavy_damaged'::text, 'lost'::text])),
  CONSTRAINT book_loans_pkey PRIMARY KEY (id),
  CONSTRAINT book_loans_book_id_fkey FOREIGN KEY (book_id) REFERENCES public.books(id),
  CONSTRAINT book_loans_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id)
);
CREATE TABLE public.inventory_items (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  code text,
  name text NOT NULL,
  category text,
  quantity integer NOT NULL DEFAULT 0 CHECK (quantity >= 0),
  unit text,
  condition USER-DEFINED NOT NULL DEFAULT 'good'::item_condition,
  location text,
  min_quantity integer NOT NULL DEFAULT 0 CHECK (min_quantity >= 0),
  acquired_at date,
  price numeric,
  source text,
  notes text,
  deleted_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  entity_id uuid,
  CONSTRAINT inventory_items_pkey PRIMARY KEY (id),
  CONSTRAINT inventory_items_entity_id_fkey FOREIGN KEY (entity_id) REFERENCES public.entities(id)
);
CREATE TABLE public.admissions (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  registration_number text NOT NULL,
  full_name text NOT NULL,
  gender USER-DEFINED,
  birth_place text,
  birth_date date,
  origin_school text,
  target_grade text,
  parent_name text,
  parent_phone text,
  address text,
  stage USER-DEFINED NOT NULL DEFAULT 'registered'::admission_stage,
  notes text,
  deleted_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT admissions_pkey PRIMARY KEY (id)
);
CREATE TABLE public.students_name_backup_20261110 (
  id uuid,
  name text
);
CREATE TABLE public.feature_flags (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  key text NOT NULL UNIQUE,
  label text NOT NULL,
  category text NOT NULL DEFAULT 'system'::text,
  description text,
  enabled boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  updated_by uuid,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT feature_flags_pkey PRIMARY KEY (id),
  CONSTRAINT feature_flags_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES public.profiles(id)
);
CREATE TABLE public.class_subjects (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  class_id uuid NOT NULL,
  subject_id uuid NOT NULL,
  teacher_id uuid,
  academic_year_id uuid NOT NULL,
  kkm_override smallint CHECK (kkm_override IS NULL OR kkm_override >= 0 AND kkm_override <= 100),
  deleted_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT class_subjects_pkey PRIMARY KEY (id),
  CONSTRAINT class_subjects_class_id_fkey FOREIGN KEY (class_id) REFERENCES public.classes(id),
  CONSTRAINT class_subjects_subject_id_fkey FOREIGN KEY (subject_id) REFERENCES public.subjects(id),
  CONSTRAINT class_subjects_teacher_id_fkey FOREIGN KEY (teacher_id) REFERENCES public.teachers(id),
  CONSTRAINT class_subjects_academic_year_id_fkey FOREIGN KEY (academic_year_id) REFERENCES public.academic_years(id)
);
CREATE TABLE public.guardian_login_attempts (
  code_prefix text NOT NULL,
  attempted_at timestamp with time zone NOT NULL DEFAULT now()
);
CREATE TABLE public.attendance_machines (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  name text NOT NULL,
  serial_no text NOT NULL,
  location text,
  api_key text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  last_seen_at timestamp with time zone,
  deleted_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT attendance_machines_pkey PRIMARY KEY (id)
);
CREATE TABLE public.machine_attendance_logs (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  machine_id uuid,
  device_user_id text NOT NULL,
  scan_time timestamp with time zone NOT NULL,
  scan_type text NOT NULL DEFAULT 'check_in'::text CHECK (scan_type = ANY (ARRAY['check_in'::text, 'check_out'::text, 'auto'::text])),
  matched_student_id uuid,
  matched_status text NOT NULL DEFAULT 'unmatched'::text CHECK (matched_status = ANY (ARRAY['matched'::text, 'unmatched'::text, 'manual'::text])),
  synced_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT machine_attendance_logs_pkey PRIMARY KEY (id),
  CONSTRAINT machine_attendance_logs_matched_student_id_fkey FOREIGN KEY (matched_student_id) REFERENCES public.students(id),
  CONSTRAINT machine_attendance_logs_machine_id_fkey FOREIGN KEY (machine_id) REFERENCES public.attendance_machines(id)
);
CREATE TABLE public.grade_configs (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  academic_year_id uuid NOT NULL,
  bobot jsonb NOT NULL DEFAULT '{"pas": 30, "pts": 20, "sumatif": 20, "formatif": 30}'::jsonb,
  deleted_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT grade_configs_pkey PRIMARY KEY (id),
  CONSTRAINT grade_configs_academic_year_id_fkey FOREIGN KEY (academic_year_id) REFERENCES public.academic_years(id)
);
CREATE TABLE public.assessments (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  class_subject_id uuid NOT NULL,
  type text NOT NULL CHECK (type = ANY (ARRAY['formatif'::text, 'sumatif'::text, 'pts'::text, 'pas'::text])),
  title text NOT NULL,
  assessment_date date,
  max_score numeric NOT NULL DEFAULT 100 CHECK (max_score > 0::numeric),
  sort_order smallint NOT NULL DEFAULT 0,
  deleted_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT assessments_pkey PRIMARY KEY (id),
  CONSTRAINT assessments_class_subject_id_fkey FOREIGN KEY (class_subject_id) REFERENCES public.class_subjects(id)
);
CREATE TABLE public.assessment_scores (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  assessment_id uuid NOT NULL,
  student_id uuid NOT NULL,
  score numeric CHECK (score >= 0::numeric),
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT assessment_scores_pkey PRIMARY KEY (id),
  CONSTRAINT assessment_scores_assessment_id_fkey FOREIGN KEY (assessment_id) REFERENCES public.assessments(id),
  CONSTRAINT assessment_scores_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id)
);
CREATE TABLE public.time_slots (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  academic_year_id uuid NOT NULL,
  name text NOT NULL,
  start_time time without time zone NOT NULL,
  end_time time without time zone NOT NULL,
  sort_order smallint NOT NULL DEFAULT 0,
  is_break boolean NOT NULL DEFAULT false,
  deleted_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT time_slots_pkey PRIMARY KEY (id),
  CONSTRAINT time_slots_academic_year_id_fkey FOREIGN KEY (academic_year_id) REFERENCES public.academic_years(id)
);
CREATE TABLE public.teacher_attendance (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  teacher_id uuid NOT NULL,
  date date NOT NULL DEFAULT CURRENT_DATE,
  status text NOT NULL CHECK (status = ANY (ARRAY['hadir'::text, 'sakit'::text, 'izin'::text, 'tugas_luar'::text])),
  note text,
  created_by uuid,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT teacher_attendance_pkey PRIMARY KEY (id),
  CONSTRAINT teacher_attendance_teacher_id_fkey FOREIGN KEY (teacher_id) REFERENCES public.teachers(id),
  CONSTRAINT teacher_attendance_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.profiles(id)
);
CREATE TABLE public.official_letters (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL,
  type text NOT NULL CHECK (type = ANY (ARRAY['panggilan'::text, 'peringatan'::text, 'pujian'::text])),
  letter_no text NOT NULL UNIQUE,
  subject text NOT NULL,
  body_text text NOT NULL,
  verify_token text NOT NULL UNIQUE,
  issued_date date NOT NULL DEFAULT CURRENT_DATE,
  related_report_id uuid,
  created_by uuid,
  deleted_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT official_letters_pkey PRIMARY KEY (id),
  CONSTRAINT official_letters_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id),
  CONSTRAINT official_letters_related_report_id_fkey FOREIGN KEY (related_report_id) REFERENCES public.reports(id),
  CONSTRAINT official_letters_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.profiles(id)
);
CREATE TABLE public.profile_pins (
  profile_id uuid NOT NULL,
  pin_hash text NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT profile_pins_pkey PRIMARY KEY (profile_id),
  CONSTRAINT profile_pins_profile_id_fkey FOREIGN KEY (profile_id) REFERENCES public.profiles(id)
);
CREATE TABLE public.substitution_logs (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  schedule_id uuid NOT NULL,
  date date NOT NULL DEFAULT CURRENT_DATE,
  original_teacher_id uuid,
  substitute_teacher_id uuid NOT NULL,
  note text,
  created_by uuid,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT substitution_logs_pkey PRIMARY KEY (id),
  CONSTRAINT substitution_logs_schedule_id_fkey FOREIGN KEY (schedule_id) REFERENCES public.schedules(id),
  CONSTRAINT substitution_logs_original_teacher_id_fkey FOREIGN KEY (original_teacher_id) REFERENCES public.teachers(id),
  CONSTRAINT substitution_logs_substitute_teacher_id_fkey FOREIGN KEY (substitute_teacher_id) REFERENCES public.teachers(id),
  CONSTRAINT substitution_logs_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.profiles(id)
);
CREATE TABLE public.counseling_participants (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  counseling_id uuid NOT NULL,
  student_id uuid NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT counseling_participants_pkey PRIMARY KEY (id),
  CONSTRAINT counseling_participants_counseling_id_fkey FOREIGN KEY (counseling_id) REFERENCES public.counseling_logs(id),
  CONSTRAINT counseling_participants_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id)
);
CREATE TABLE public.halaqah_attendance (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL,
  student_id uuid NOT NULL,
  session text NOT NULL DEFAULT 'mengaji'::text CHECK (session = ANY (ARRAY['mengaji'::text, 'tahfidz'::text])),
  year smallint NOT NULL CHECK (year >= 2000 AND year <= 2100),
  month smallint NOT NULL CHECK (month >= 1 AND month <= 12),
  days jsonb NOT NULL DEFAULT '{}'::jsonb,
  notes text,
  updated_by uuid,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT halaqah_attendance_pkey PRIMARY KEY (id),
  CONSTRAINT halaqah_attendance_group_id_fkey FOREIGN KEY (group_id) REFERENCES public.halaqah_groups(id),
  CONSTRAINT halaqah_attendance_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id),
  CONSTRAINT halaqah_attendance_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES public.profiles(id)
);
CREATE TABLE public.rooms (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  name text NOT NULL,
  code text,
  capacity integer,
  notes text,
  is_active boolean NOT NULL DEFAULT true,
  deleted_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT rooms_pkey PRIMARY KEY (id)
);
CREATE TABLE public.app_settings (
  key text NOT NULL,
  value jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_by uuid,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT app_settings_pkey PRIMARY KEY (key),
  CONSTRAINT app_settings_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES public.profiles(id)
);
CREATE TABLE public.cbt_questions (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  class_subject_id uuid NOT NULL,
  question text NOT NULL,
  options jsonb NOT NULL DEFAULT '[]'::jsonb,
  answer_key text NOT NULL CHECK (answer_key = ANY (ARRAY['A'::text, 'B'::text, 'C'::text, 'D'::text, 'E'::text])),
  points numeric NOT NULL DEFAULT 1 CHECK (points > 0::numeric),
  explanation text,
  deleted_at timestamp with time zone,
  created_by uuid,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  type text NOT NULL DEFAULT 'pg'::text CHECK (type = ANY (ARRAY['pg'::text, 'pg_multi'::text, 'true_false'::text, 'matching'::text, 'essay'::text])),
  difficulty text NOT NULL DEFAULT 'sedang'::text CHECK (difficulty = ANY (ARRAY['mudah'::text, 'sedang'::text, 'sulit'::text])),
  answer jsonb,
  pairs jsonb,
  CONSTRAINT cbt_questions_pkey PRIMARY KEY (id),
  CONSTRAINT cbt_questions_class_subject_id_fkey FOREIGN KEY (class_subject_id) REFERENCES public.class_subjects(id),
  CONSTRAINT cbt_questions_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.profiles(id)
);
CREATE TABLE public.cbt_exams (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  title text NOT NULL,
  class_subject_id uuid NOT NULL,
  duration_minutes integer NOT NULL CHECK (duration_minutes >= 1 AND duration_minutes <= 600),
  exam_type text NOT NULL DEFAULT 'sumatif'::text CHECK (exam_type = ANY (ARRAY['formatif'::text, 'sumatif'::text, 'pts'::text, 'pas'::text])),
  question_count integer CHECK (question_count IS NULL OR question_count > 0),
  shuffle_questions boolean NOT NULL DEFAULT true,
  shuffle_options boolean NOT NULL DEFAULT true,
  assessment_id uuid,
  token_hash text UNIQUE,
  token_prefix text,
  token_expires_at timestamp with time zone,
  is_published boolean NOT NULL DEFAULT false,
  published_at timestamp with time zone,
  deleted_at timestamp with time zone,
  created_by uuid,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  difficulty_mix jsonb NOT NULL DEFAULT '{}'::jsonb,
  show_explanations boolean NOT NULL DEFAULT false,
  show_leaderboard boolean NOT NULL DEFAULT false,
  is_remedial_of uuid,
  CONSTRAINT cbt_exams_pkey PRIMARY KEY (id),
  CONSTRAINT cbt_exams_class_subject_id_fkey FOREIGN KEY (class_subject_id) REFERENCES public.class_subjects(id),
  CONSTRAINT cbt_exams_assessment_id_fkey FOREIGN KEY (assessment_id) REFERENCES public.assessments(id),
  CONSTRAINT cbt_exams_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.profiles(id),
  CONSTRAINT cbt_exams_is_remedial_of_fkey FOREIGN KEY (is_remedial_of) REFERENCES public.cbt_exams(id)
);
CREATE TABLE public.cbt_attempts (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  exam_id uuid NOT NULL,
  student_id uuid NOT NULL,
  status text NOT NULL DEFAULT 'in_progress'::text CHECK (status = ANY (ARRAY['in_progress'::text, 'submitted'::text, 'grading'::text])),
  started_at timestamp with time zone NOT NULL DEFAULT now(),
  deadline_at timestamp with time zone NOT NULL,
  submitted_at timestamp with time zone,
  score numeric CHECK (score IS NULL OR score >= 0::numeric AND score <= 100::numeric),
  correct_count integer,
  answers jsonb NOT NULL DEFAULT '{}'::jsonb,
  question_order jsonb NOT NULL DEFAULT '[]'::jsonb,
  option_order jsonb NOT NULL DEFAULT '{}'::jsonb,
  client_meta jsonb,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  essay_scores jsonb,
  CONSTRAINT cbt_attempts_pkey PRIMARY KEY (id),
  CONSTRAINT cbt_attempts_exam_id_fkey FOREIGN KEY (exam_id) REFERENCES public.cbt_exams(id),
  CONSTRAINT cbt_attempts_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id)
);
CREATE TABLE public.cbt_login_attempts (
  token_prefix text NOT NULL,
  student_code text,
  attempted_at timestamp with time zone NOT NULL DEFAULT now()
);
CREATE TABLE public.roles (
  key text NOT NULL CHECK (key ~ '^[a-z][a-z0-9_]*$'::text),
  label text NOT NULL,
  color text NOT NULL DEFAULT 'default'::text,
  description text,
  sort_order integer NOT NULL DEFAULT 100,
  is_locked boolean NOT NULL DEFAULT false,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT roles_pkey PRIMARY KEY (key)
);
CREATE TABLE public.role_permissions (
  role_key text NOT NULL,
  permission text NOT NULL,
  CONSTRAINT role_permissions_pkey PRIMARY KEY (role_key, permission),
  CONSTRAINT role_permissions_role_key_fkey FOREIGN KEY (role_key) REFERENCES public.roles(key)
);
CREATE TABLE public.ekskul_attendance (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  ekskul_id uuid NOT NULL,
  student_id uuid NOT NULL,
  year smallint NOT NULL CHECK (year >= 2000 AND year <= 2100),
  month smallint NOT NULL CHECK (month >= 1 AND month <= 12),
  days jsonb NOT NULL DEFAULT '{}'::jsonb,
  notes text,
  updated_by uuid,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT ekskul_attendance_pkey PRIMARY KEY (id),
  CONSTRAINT ekskul_attendance_ekskul_id_fkey FOREIGN KEY (ekskul_id) REFERENCES public.extracurriculars(id),
  CONSTRAINT ekskul_attendance_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id),
  CONSTRAINT ekskul_attendance_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES public.profiles(id)
);
CREATE TABLE public.spp_components (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  academic_year_id uuid NOT NULL,
  name text NOT NULL,
  amount numeric NOT NULL CHECK (amount >= 0::numeric),
  frequency text NOT NULL DEFAULT 'sekali'::text CHECK (frequency = ANY (ARRAY['sekali'::text, 'bulanan'::text, 'semester'::text])),
  grade text CHECK (grade = ANY (ARRAY['7'::text, '8'::text, '9'::text])),
  deleted_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  entity_id uuid,
  CONSTRAINT spp_components_pkey PRIMARY KEY (id),
  CONSTRAINT spp_components_academic_year_id_fkey FOREIGN KEY (academic_year_id) REFERENCES public.academic_years(id),
  CONSTRAINT spp_components_entity_id_fkey FOREIGN KEY (entity_id) REFERENCES public.entities(id)
);
CREATE TABLE public.spp_obligations (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL,
  component_id uuid NOT NULL,
  academic_year_id uuid NOT NULL,
  amount numeric NOT NULL CHECK (amount >= 0::numeric),
  period text NOT NULL DEFAULT ''::text,
  due_date date,
  deleted_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT spp_obligations_pkey PRIMARY KEY (id),
  CONSTRAINT spp_obligations_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id),
  CONSTRAINT spp_obligations_component_id_fkey FOREIGN KEY (component_id) REFERENCES public.spp_components(id),
  CONSTRAINT spp_obligations_academic_year_id_fkey FOREIGN KEY (academic_year_id) REFERENCES public.academic_years(id)
);
CREATE TABLE public.spp_payments (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  obligation_id uuid NOT NULL,
  amount numeric NOT NULL CHECK (amount > 0::numeric),
  method text NOT NULL DEFAULT 'tunai'::text CHECK (method = ANY (ARRAY['tunai'::text, 'transfer'::text, 'qris'::text])),
  paid_at date NOT NULL DEFAULT CURRENT_DATE,
  note text,
  created_by uuid,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT spp_payments_pkey PRIMARY KEY (id),
  CONSTRAINT spp_payments_obligation_id_fkey FOREIGN KEY (obligation_id) REFERENCES public.spp_obligations(id),
  CONSTRAINT spp_payments_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.profiles(id)
);
CREATE TABLE public.api_keys (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  name text NOT NULL,
  key_hash text NOT NULL UNIQUE,
  key_prefix text NOT NULL,
  created_by uuid,
  last_used_at timestamp with time zone,
  revoked_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT api_keys_pkey PRIMARY KEY (id),
  CONSTRAINT api_keys_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.profiles(id)
);
CREATE TABLE public.api_request_log (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  key_id uuid NOT NULL,
  path text,
  status smallint,
  source_ip text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT api_request_log_pkey PRIMARY KEY (id),
  CONSTRAINT api_request_log_key_id_fkey FOREIGN KEY (key_id) REFERENCES public.api_keys(id)
);
CREATE TABLE public.entities (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  name text NOT NULL,
  code text NOT NULL UNIQUE,
  type text NOT NULL DEFAULT 'sekolah'::text CHECK (type = ANY (ARRAY['sekolah'::text, 'cabang'::text, 'yayasan'::text])),
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  deleted_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT entities_pkey PRIMARY KEY (id)
);
CREATE TABLE public.portal_sessions (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL,
  token_hash text NOT NULL UNIQUE,
  token_prefix text NOT NULL,
  expires_at timestamp with time zone NOT NULL,
  last_seen_at timestamp with time zone NOT NULL DEFAULT now(),
  revoked_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT portal_sessions_pkey PRIMARY KEY (id),
  CONSTRAINT portal_sessions_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id)
);
CREATE TABLE public.portal_login_attempts (
  code_prefix text NOT NULL,
  attempted_at timestamp with time zone NOT NULL DEFAULT now()
);
CREATE TABLE public.push_subscriptions (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL,
  endpoint text NOT NULL UNIQUE,
  keys jsonb NOT NULL,
  user_agent text,
  last_used_at timestamp with time zone NOT NULL DEFAULT now(),
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT push_subscriptions_pkey PRIMARY KEY (id),
  CONSTRAINT push_subscriptions_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id)
);
CREATE TABLE public.subject_attendance (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL,
  schedule_id uuid NOT NULL,
  date date NOT NULL DEFAULT CURRENT_DATE,
  status text NOT NULL DEFAULT 'H'::text CHECK (status = ANY (ARRAY['H'::text, 'S'::text, 'I'::text, 'A'::text])),
  note text,
  recorded_by uuid,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT subject_attendance_pkey PRIMARY KEY (id),
  CONSTRAINT subject_attendance_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id),
  CONSTRAINT subject_attendance_schedule_id_fkey FOREIGN KEY (schedule_id) REFERENCES public.schedules(id),
  CONSTRAINT subject_attendance_recorded_by_fkey FOREIGN KEY (recorded_by) REFERENCES public.profiles(id)
);
CREATE TABLE public.worship_items (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  category text NOT NULL CHECK (category = ANY (ARRAY['wudhu'::text, 'sholat'::text, 'hafalan_hadist'::text, 'hafalan_doa'::text])),
  label text NOT NULL,
  sort_order integer NOT NULL DEFAULT 0,
  is_preset boolean NOT NULL DEFAULT false,
  deleted_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT worship_items_pkey PRIMARY KEY (id)
);
CREATE TABLE public.worship_mastery (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL,
  item_id uuid NOT NULL,
  mastered boolean NOT NULL DEFAULT false,
  mastered_at date,
  note text,
  recorded_by uuid,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  wa_notified_at timestamp with time zone,
  CONSTRAINT worship_mastery_pkey PRIMARY KEY (id),
  CONSTRAINT worship_mastery_recorded_by_fkey FOREIGN KEY (recorded_by) REFERENCES public.profiles(id),
  CONSTRAINT worship_mastery_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id),
  CONSTRAINT worship_mastery_item_id_fkey FOREIGN KEY (item_id) REFERENCES public.worship_items(id)
);
CREATE TABLE public.worship_scores (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL,
  item_id uuid NOT NULL,
  year smallint NOT NULL,
  month smallint NOT NULL CHECK (month >= 1 AND month <= 12),
  grade smallint NOT NULL CHECK (grade >= 0 AND grade <= 100),
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT worship_scores_pkey PRIMARY KEY (id),
  CONSTRAINT worship_scores_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id),
  CONSTRAINT worship_scores_item_id_fkey FOREIGN KEY (item_id) REFERENCES public.worship_items(id)
);
CREATE TABLE public.curriculum_cps (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  subject text NOT NULL,
  phase text NOT NULL DEFAULT 'D'::text,
  description text NOT NULL,
  sort_order integer NOT NULL DEFAULT 0,
  deleted_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT curriculum_cps_pkey PRIMARY KEY (id)
);
CREATE TABLE public.curriculum_tps (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  cp_id uuid NOT NULL,
  description text NOT NULL,
  sort_order integer NOT NULL DEFAULT 0,
  deleted_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT curriculum_tps_pkey PRIMARY KEY (id),
  CONSTRAINT curriculum_tps_cp_id_fkey FOREIGN KEY (cp_id) REFERENCES public.curriculum_cps(id)
);
CREATE TABLE public.cocurricular_dims (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  name text NOT NULL,
  sort_order integer NOT NULL DEFAULT 0,
  deleted_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT cocurricular_dims_pkey PRIMARY KEY (id)
);
CREATE TABLE public.cocurricular_scores (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL,
  dim_id uuid NOT NULL,
  academic_year_id uuid NOT NULL,
  semester USER-DEFINED NOT NULL,
  predicate text NOT NULL CHECK (predicate = ANY (ARRAY['Sangat Baik'::text, 'Baik'::text, 'Cukup'::text, 'Perlu Bimbingan'::text])),
  description text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT cocurricular_scores_pkey PRIMARY KEY (id),
  CONSTRAINT cocurricular_scores_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id),
  CONSTRAINT cocurricular_scores_dim_id_fkey FOREIGN KEY (dim_id) REFERENCES public.cocurricular_dims(id),
  CONSTRAINT cocurricular_scores_academic_year_id_fkey FOREIGN KEY (academic_year_id) REFERENCES public.academic_years(id)
);
CREATE TABLE public.graduation_checks (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL,
  academic_year_id uuid NOT NULL,
  requirements jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'pending'::text CHECK (status = ANY (ARRAY['pending'::text, 'lulus'::text, 'ditahan'::text])),
  notes text,
  approved_by uuid,
  approved_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT graduation_checks_pkey PRIMARY KEY (id),
  CONSTRAINT graduation_checks_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id),
  CONSTRAINT graduation_checks_academic_year_id_fkey FOREIGN KEY (academic_year_id) REFERENCES public.academic_years(id),
  CONSTRAINT graduation_checks_approved_by_fkey FOREIGN KEY (approved_by) REFERENCES public.profiles(id)
);
CREATE TABLE public.instruments (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  kind text NOT NULL CHECK (kind = ANY (ARRAY['akpd'::text, 'sosiometri'::text, 'mbti'::text, 'edom'::text, 'custom'::text])),
  title text NOT NULL,
  description text,
  target_class_id uuid NOT NULL,
  questions jsonb NOT NULL DEFAULT '[]'::jsonb,
  token_hash text UNIQUE,
  token_prefix text,
  token_expires_at timestamp with time zone,
  is_published boolean NOT NULL DEFAULT false,
  published_at timestamp with time zone,
  deleted_at timestamp with time zone,
  created_by uuid,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT instruments_pkey PRIMARY KEY (id),
  CONSTRAINT instruments_target_class_id_fkey FOREIGN KEY (target_class_id) REFERENCES public.classes(id),
  CONSTRAINT instruments_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.profiles(id)
);
CREATE TABLE public.instrument_responses (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  instrument_id uuid NOT NULL,
  student_id uuid NOT NULL,
  answers jsonb NOT NULL DEFAULT '{}'::jsonb,
  submitted_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT instrument_responses_pkey PRIMARY KEY (id),
  CONSTRAINT instrument_responses_instrument_id_fkey FOREIGN KEY (instrument_id) REFERENCES public.instruments(id),
  CONSTRAINT instrument_responses_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id)
);
CREATE TABLE public.task_runs (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  task_key text NOT NULL,
  status text NOT NULL DEFAULT 'success'::text CHECK (status = ANY (ARRAY['success'::text, 'error'::text])),
  duration_ms integer,
  affected_rows jsonb,
  detail text,
  created_by uuid,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT task_runs_pkey PRIMARY KEY (id),
  CONSTRAINT task_runs_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.profiles(id)
);
CREATE TABLE public.insight_logs (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  prompt text NOT NULL,
  result jsonb NOT NULL,
  model text,
  created_by uuid,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT insight_logs_pkey PRIMARY KEY (id),
  CONSTRAINT insight_logs_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.profiles(id)
);
CREATE TABLE public.student_pins (
  student_id uuid NOT NULL,
  pin text NOT NULL CHECK (pin ~ '^[0-9]{4,8}$'::text),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT student_pins_pkey PRIMARY KEY (student_id),
  CONSTRAINT student_pins_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id)
);
CREATE TABLE public.eval_login_attempts (
  token_prefix text NOT NULL,
  attempted_at timestamp with time zone NOT NULL DEFAULT now()
);
CREATE TABLE public.portal_notifications (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL,
  title text NOT NULL,
  body text NOT NULL DEFAULT ''::text,
  url text,
  kind text NOT NULL DEFAULT 'general'::text CHECK (kind = ANY (ARRAY['announcement'::text, 'spp'::text, 'report'::text, 'general'::text])),
  read_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT portal_notifications_pkey PRIMARY KEY (id),
  CONSTRAINT portal_notifications_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id)
);
CREATE TABLE public.inventory_movements (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  item_id uuid NOT NULL,
  kind text NOT NULL CHECK (kind = ANY (ARRAY['in'::text, 'out'::text, 'damage'::text, 'loss'::text, 'adjustment'::text])),
  quantity integer NOT NULL CHECK (quantity > 0),
  note text,
  actor_id uuid,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT inventory_movements_pkey PRIMARY KEY (id),
  CONSTRAINT inventory_movements_item_id_fkey FOREIGN KEY (item_id) REFERENCES public.inventory_items(id),
  CONSTRAINT inventory_movements_actor_id_fkey FOREIGN KEY (actor_id) REFERENCES public.profiles(id)
);
CREATE TABLE public.ai_usage (
  id bigint NOT NULL DEFAULT nextval('ai_usage_id_seq'::regclass),
  user_id uuid NOT NULL,
  used_at timestamp with time zone NOT NULL DEFAULT now(),
  tokens_est integer NOT NULL DEFAULT 0,
  CONSTRAINT ai_usage_pkey PRIMARY KEY (id),
  CONSTRAINT ai_usage_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id)
);
