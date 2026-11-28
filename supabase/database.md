## Table `profiles`

Profil staff; kolom role menentukan akses via RLS

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `email` | `text` |  Unique |
| `name` | `text` |  Nullable |
| `role` | `app_role` |  |
| `phone` | `text` |  Nullable |
| `avatar_url` | `text` |  Nullable |
| `spmb_role` | `text` |  Nullable |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |

## Table `academic_years`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `name` | `text` |  |
| `semester` | `semester_type` |  Nullable |
| `start_date` | `date` |  Nullable |
| `end_date` | `date` |  Nullable |
| `is_active` | `bool` |  |
| `is_locked` | `bool` |  |
| `curriculum` | `text` |  Nullable |
| `description` | `text` |  Nullable |
| `notes` | `text` |  Nullable |
| `deleted_at` | `timestamptz` |  Nullable |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |
| `entity_id` | `uuid` |  Nullable |

## Table `teachers`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `profile_id` | `uuid` |  Nullable |
| `name` | `text` |  |
| `gender` | `person_gender` |  Nullable |
| `nik` | `text` |  Nullable |
| `nip` | `text` |  Nullable |
| `nuptk` | `text` |  Nullable |
| `nbm` | `text` |  Nullable |
| `phone` | `text` |  Nullable |
| `email` | `text` |  Nullable |
| `subject` | `text` |  Nullable |
| `status` | `teacher_status` |  |
| `join_date` | `date` |  Nullable |
| `address` | `text` |  Nullable |
| `notes` | `text` |  Nullable |
| `photo_url` | `text` |  Nullable |
| `deleted_at` | `timestamptz` |  Nullable |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |
| `employment_status` | `text` |  Nullable |
| `type` | `text` |  Nullable |
| `birth_place` | `text` |  Nullable |
| `birth_date` | `date` |  Nullable |
| `teaching_hours` | `int4` |  Nullable |
| `last_education` | `text` |  Nullable |
| `major` | `text` |  Nullable |
| `graduation_year` | `int4` |  Nullable |
| `work_days` | `_text` |  Nullable |
| `fingerspot_name` | `text` |  Nullable |
| `is_pinned` | `bool` |  |
| `entity_id` | `uuid` |  Nullable |

## Table `classes`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `name` | `text` |  |
| `grade` | `text` |  Nullable |
| `major` | `text` |  Nullable |
| `homeroom_teacher_id` | `uuid` |  Nullable |
| `academic_year_id` | `uuid` |  Nullable |
| `deleted_at` | `timestamptz` |  Nullable |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |
| `entity_id` | `uuid` |  Nullable |

## Table `dorms`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `name` | `text` |  |
| `gender` | `dorm_gender` |  Nullable |
| `capacity` | `int4` |  |
| `musyrif_id` | `uuid` |  Nullable |
| `status` | `dorm_status` |  |
| `deleted_at` | `timestamptz` |  Nullable |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |

## Table `students`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `registration_code` | `text` |  |
| `nisn` | `text` |  Nullable |
| `nis` | `text` |  Nullable |
| `nik` | `text` |  Nullable |
| `name` | `text` |  |
| `gender` | `person_gender` |  Nullable |
| `status` | `student_status` |  |
| `total_points` | `int4` |  |
| `class_id` | `uuid` |  Nullable |
| `dorm_id` | `uuid` |  Nullable |
| `phone` | `text` |  Nullable |
| `photo_url` | `text` |  Nullable |
| `tags` | `_text` |  Nullable |
| `is_pinned` | `bool` |  |
| `guardian_name` | `text` |  Nullable |
| `guardian_relation` | `text` |  Nullable |
| `birth_place` | `text` |  Nullable |
| `birth_date` | `date` |  Nullable |
| `religion` | `text` |  Nullable |
| `address` | `text` |  Nullable |
| `deleted_at` | `timestamptz` |  Nullable |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |
| `graduated_at` | `timestamptz` |  Nullable |
| `graduation_year` | `int4` |  Nullable |
| `last_class_id` | `uuid` |  Nullable |
| `nickname` | `text` |  Nullable |
| `kk_number` | `text` |  Nullable |
| `child_status` | `text` |  Nullable |
| `child_number` | `int4` |  Nullable |
| `siblings_count` | `int4` |  Nullable |
| `home_phone` | `text` |  Nullable |
| `origin_school` | `text` |  Nullable |
| `origin_graduation_year` | `int4` |  Nullable |
| `admitted_at` | `date` |  Nullable |
| `uniform_size` | `text` |  Nullable |
| `previous_class_id` | `uuid` |  Nullable |
| `promoted_at` | `timestamptz` |  Nullable |
| `promotion_batch_id` | `uuid` |  Nullable |
| `entity_id` | `uuid` |  Nullable |
| `has_photo` | `bool` |  Nullable |
| `has_pin` | `bool` |  |

## Table `point_rules`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `name` | `text` |  |
| `points` | `int4` |  |
| `category` | `text` |  Nullable |
| `is_negative` | `bool` |  Nullable |
| `deleted_at` | `timestamptz` |  Nullable |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |

## Table `reports`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `student_id` | `uuid` |  |
| `rule_id` | `uuid` |  |
| `reporter_id` | `uuid` |  Nullable |
| `points` | `int4` |  |
| `notes` | `text` |  Nullable |
| `reported_at` | `timestamptz` |  |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |

## Table `gate_logs`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `student_id` | `uuid` |  |
| `direction` | `gate_direction` |  |
| `occurred_at` | `timestamptz` |  |
| `recorded_by` | `uuid` |  Nullable |
| `note` | `text` |  Nullable |
| `created_at` | `timestamptz` |  |

## Table `student_monthly_reports`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `student_id` | `uuid` |  |
| `month` | `int2` |  |
| `year` | `int2` |  |
| `character_score` | `int2` |  Nullable |
| `worship_score` | `int2` |  Nullable |
| `cleanliness_score` | `int2` |  Nullable |
| `quran_score` | `int2` |  Nullable |
| `language_score` | `int2` |  Nullable |
| `weight_kg` | `numeric` |  Nullable |
| `height_cm` | `numeric` |  Nullable |
| `ziyadah` | `text` |  Nullable |
| `murojaah` | `text` |  Nullable |
| `total_hafalan` | `text` |  Nullable |
| `sholat` | `text` |  Nullable |
| `sick_days` | `int2` |  |
| `excused_days` | `int2` |  |
| `absent_days` | `int2` |  |
| `early_leave_days` | `int2` |  |
| `notes` | `text` |  Nullable |
| `violations` | `text` |  Nullable |
| `achievements` | `text` |  Nullable |
| `musyrif_name` | `text` |  Nullable |
| `created_by` | `uuid` |  Nullable |
| `updated_by` | `uuid` |  Nullable |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |

## Table `student_semester_reports`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `student_id` | `uuid` |  |
| `report_type` | `text` |  |
| `semester` | `int2` |  |
| `academic_year_id` | `uuid` |  |
| `scores` | `jsonb` |  |
| `extras` | `jsonb` |  |
| `musyrif_name` | `text` |  Nullable |
| `created_by` | `uuid` |  Nullable |
| `updated_by` | `uuid` |  Nullable |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |

## Table `school_settings`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `bool` | Primary |
| `school_name` | `text` |  |
| `school_address` | `text` |  Nullable |
| `headmaster_name` | `text` |  Nullable |
| `caretaker_name` | `text` |  Nullable |
| `color_primary` | `text` |  |
| `color_secondary` | `text` |  |
| `updated_by` | `uuid` |  Nullable |
| `updated_at` | `timestamptz` |  |
| `entity_id` | `uuid` |  Nullable |
| `school_name_ar` | `text` |  Nullable |
| `school_subtitle_ar` | `text` |  Nullable |
| `school_address_line1` | `text` |  Nullable |
| `school_address_line2` | `text` |  Nullable |
| `logo_url` | `text` |  Nullable |
| `headmaster_name_id` | `text` |  Nullable |
| `headmaster_name_ar` | `text` |  Nullable |
| `headmaster_title_id` | `text` |  Nullable |
| `headmaster_title_ar` | `text` |  Nullable |
| `pengasuh_name_id` | `text` |  Nullable |
| `pengasuh_name_ar` | `text` |  Nullable |
| `report_color_primary` | `text` |  Nullable |
| `report_color_secondary` | `text` |  Nullable |
| `report_labels` | `jsonb` |  |
| `app_domain` | `text` |  Nullable |

## Table `student_attendance`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `student_id` | `uuid` |  |
| `class_id` | `uuid` |  |
| `year` | `int2` |  |
| `month` | `int2` |  |
| `days` | `jsonb` |  |
| `updated_by` | `uuid` |  Nullable |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |

## Table `health_medicines`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `name` | `text` |  |
| `category` | `text` |  Nullable |
| `stock` | `int4` |  |
| `unit` | `text` |  |
| `min_stock` | `int4` |  |
| `description` | `text` |  Nullable |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |

## Table `health_logs`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `date` | `date` |  |
| `time` | `text` |  |
| `student_id` | `uuid` |  Nullable |
| `student_name` | `text` |  |
| `class_name` | `text` |  Nullable |
| `complaint` | `text` |  |
| `diagnosis` | `text` |  Nullable |
| `treatment` | `text` |  Nullable |
| `medicine_id` | `uuid` |  Nullable |
| `medicine_name` | `text` |  Nullable |
| `medicine_qty` | `int4` |  |
| `status` | `text` |  |
| `created_by` | `uuid` |  Nullable |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |

## Table `counseling_logs`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `date` | `date` |  |
| `time` | `text` |  |
| `student_id` | `uuid` |  Nullable |
| `student_name` | `text` |  |
| `class_name` | `text` |  Nullable |
| `counselor_name` | `text` |  |
| `category` | `counseling_category` |  |
| `complaint` | `text` |  |
| `diagnosis` | `text` |  Nullable |
| `action_plan` | `text` |  Nullable |
| `urgency` | `counseling_urgency` |  |
| `status` | `counseling_status` |  |
| `created_by` | `uuid` |  Nullable |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |
| `next_session_date` | `date` |  Nullable |

## Table `leave_permits`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `student_id` | `uuid` |  |
| `phone` | `text` |  Nullable |
| `destination` | `text` |  |
| `purpose` | `text` |  |
| `leave_date` | `date` |  |
| `return_deadline` | `timestamptz` |  |
| `status` | `text` |  |
| `issued_by` | `uuid` |  Nullable |
| `gate_log_id` | `uuid` |  Nullable |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |

## Table `audit_logs`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `user_id` | `uuid` |  Nullable |
| `action` | `text` |  |
| `source` | `text` |  |
| `table_name` | `text` |  Nullable |
| `record_id` | `uuid` |  Nullable |
| `old_data` | `jsonb` |  Nullable |
| `new_data` | `jsonb` |  Nullable |
| `actor_name` | `text` |  Nullable |
| `actor_role` | `text` |  Nullable |
| `ip_address` | `text` |  Nullable |
| `user_agent` | `text` |  Nullable |
| `url` | `text` |  Nullable |
| `created_at` | `timestamptz` |  |

## Table `suspension_log_templates`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `block_key` | `text` |  |
| `item_key` | `text` |  |
| `label_id` | `text` |  |
| `input_type` | `text` |  |
| `options` | `jsonb` |  |
| `day_type` | `text` |  |
| `monday_thursday_only` | `bool` |  |
| `level` | `text` |  |
| `sort_order` | `int4` |  |
| `is_active` | `bool` |  |

## Table `suspensions`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `student_id` | `uuid` |  |
| `level` | `text` |  |
| `start_date` | `date` |  |
| `end_date` | `date` |  |
| `reason_summary` | `text` |  |
| `violation_report_id` | `uuid` |  Nullable |
| `status` | `text` |  |
| `created_by` | `uuid` |  Nullable |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |

## Table `suspension_tokens`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `suspension_id` | `uuid` |  |
| `token_hash` | `text` |  Unique |
| `token_prefix` | `text` |  |
| `expires_at` | `timestamptz` |  |
| `revoked_at` | `timestamptz` |  Nullable |
| `revoked_by` | `uuid` |  Nullable |
| `last_used_at` | `timestamptz` |  Nullable |
| `use_count` | `int4` |  |
| `created_by` | `uuid` |  Nullable |
| `created_at` | `timestamptz` |  |

## Table `suspension_tasks`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `suspension_id` | `uuid` |  |
| `subject` | `text` |  |
| `title` | `text` |  |
| `description` | `text` |  Nullable |
| `due_date` | `date` |  Nullable |
| `attachment_url` | `text` |  Nullable |
| `target_tahfidz` | `jsonb` |  Nullable |
| `target_wafa` | `jsonb` |  Nullable |
| `created_by` | `uuid` |  |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |

## Table `suspension_task_submissions`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `task_id` | `uuid` |  |
| `suspension_id` | `uuid` |  |
| `photo_urls` | `_text` |  |
| `photo_data` | `_text` |  |
| `note` | `text` |  Nullable |
| `status` | `text` |  |
| `score` | `int4` |  Nullable |
| `teacher_comment` | `text` |  Nullable |
| `graded_by` | `uuid` |  Nullable |
| `graded_at` | `timestamptz` |  Nullable |
| `submitted_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |

## Table `suspension_daily_logs`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `suspension_id` | `uuid` |  |
| `log_date` | `date` |  |
| `entries` | `jsonb` |  |
| `note_optional` | `text` |  Nullable |
| `submitted_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |

## Table `suspension_followups`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `suspension_id` | `uuid` |  |
| `contacted_at` | `timestamptz` |  |
| `method` | `text` |  |
| `notes` | `text` |  |
| `created_by` | `uuid` |  Nullable |
| `created_at` | `timestamptz` |  |

## Table `suspension_token_attempts`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `token_prefix` | `text` |  |
| `attempted_at` | `timestamptz` |  |

## Table `announcements`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `title` | `text` |  |
| `body` | `text` |  |
| `category` | `text` |  |
| `is_pinned` | `bool` |  |
| `is_published` | `bool` |  |
| `is_public` | `bool` |  |
| `published_at` | `timestamptz` |  Nullable |
| `created_by` | `uuid` |  Nullable |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |

## Table `wa_settings`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `bool` | Primary |
| `fonnte_token` | `text` |  Nullable |
| `sender_name` | `text` |  Nullable |
| `updated_by` | `uuid` |  Nullable |
| `updated_at` | `timestamptz` |  |
| `auto_violation_wa` | `bool` |  |
| `auto_bk_wa` | `bool` |  |
| `auto_savings_wa` | `bool` |  |
| `auto_spp_wa` | `bool` |  |
| `auto_cbt_wa` | `bool` |  |
| `auto_absen_mapel_wa` | `bool` |  |
| `auto_rohani_wa` | `bool` |  |

## Table `student_guardians`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `student_id` | `uuid` |  |
| `relation` | `text` |  |
| `name` | `text` |  Nullable |
| `nik` | `text` |  Nullable |
| `birth_year` | `int4` |  Nullable |
| `education` | `text` |  Nullable |
| `occupation` | `text` |  Nullable |
| `income_range` | `text` |  Nullable |
| `phone` | `text` |  Nullable |
| `address` | `text` |  Nullable |
| `deleted_at` | `timestamptz` |  Nullable |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |

## Table `subjects`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `name` | `text` |  |
| `code` | `text` |  Nullable |
| `weekly_hours` | `int4` |  |
| `category` | `text` |  Nullable |
| `description` | `text` |  Nullable |
| `is_active` | `bool` |  |
| `deleted_at` | `timestamptz` |  Nullable |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |
| `kkm` | `int2` |  Nullable |
| `phase` | `text` |  Nullable |
| `curriculum_group` | `text` |  Nullable |
| `sort_order` | `int2` |  |

## Table `schedules`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `class_id` | `uuid` |  |
| `subject_id` | `uuid` |  Nullable |
| `teacher_id` | `uuid` |  Nullable |
| `day_of_week` | `int2` |  |
| `start_time` | `time` |  |
| `end_time` | `time` |  |
| `room` | `text` |  Nullable |
| `notes` | `text` |  Nullable |
| `deleted_at` | `timestamptz` |  Nullable |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |
| `time_slot_id` | `uuid` |  Nullable |

## Table `tahfidz_records`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `student_id` | `uuid` |  |
| `teacher_id` | `uuid` |  Nullable |
| `kind` | `tahfidz_kind` |  |
| `surah` | `text` |  |
| `from_ayat` | `int4` |  Nullable |
| `to_ayat` | `int4` |  Nullable |
| `quality` | `tahfidz_quality` |  Nullable |
| `note` | `text` |  Nullable |
| `recorded_at` | `date` |  |
| `deleted_at` | `timestamptz` |  Nullable |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |

## Table `halaqah_groups`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `name` | `text` |  |
| `musyrif_id` | `uuid` |  Nullable |
| `gender` | `person_gender` |  Nullable |
| `place` | `text` |  Nullable |
| `schedule` | `text` |  Nullable |
| `capacity` | `int4` |  |
| `notes` | `text` |  Nullable |
| `deleted_at` | `timestamptz` |  Nullable |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |

## Table `halaqah_members`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `group_id` | `uuid` |  |
| `student_id` | `uuid` |  |
| `joined_at` | `date` |  |
| `deleted_at` | `timestamptz` |  Nullable |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |

## Table `extracurriculars`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `name` | `text` |  |
| `coach_id` | `uuid` |  Nullable |
| `schedule` | `text` |  Nullable |
| `place` | `text` |  Nullable |
| `description` | `text` |  Nullable |
| `deleted_at` | `timestamptz` |  Nullable |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |

## Table `extracurricular_members`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `ekskul_id` | `uuid` |  |
| `student_id` | `uuid` |  |
| `role` | `text` |  |
| `joined_at` | `date` |  |
| `deleted_at` | `timestamptz` |  Nullable |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |

## Table `savings_accounts`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `student_id` | `uuid` |  |
| `balance` | `numeric` |  |
| `status` | `savings_status` |  |
| `opened_at` | `date` |  |
| `closed_at` | `date` |  Nullable |
| `note` | `text` |  Nullable |
| `deleted_at` | `timestamptz` |  Nullable |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |

## Table `savings_transactions`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `account_id` | `uuid` |  |
| `kind` | `savings_txn_kind` |  |
| `amount` | `numeric` |  |
| `balance_after` | `numeric` |  |
| `note` | `text` |  Nullable |
| `occurred_at` | `date` |  |
| `created_by` | `uuid` |  Nullable |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |

## Table `books`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `code` | `text` |  Nullable |
| `title` | `text` |  |
| `author` | `text` |  Nullable |
| `publisher` | `text` |  Nullable |
| `year` | `int4` |  Nullable |
| `category` | `text` |  Nullable |
| `copies` | `int4` |  |
| `shelf` | `text` |  Nullable |
| `description` | `text` |  Nullable |
| `deleted_at` | `timestamptz` |  Nullable |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |

## Table `book_loans`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `book_id` | `uuid` |  |
| `student_id` | `uuid` |  |
| `borrowed_at` | `date` |  |
| `due_date` | `date` |  Nullable |
| `returned_at` | `date` |  Nullable |
| `notes` | `text` |  Nullable |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |
| `fine_amount` | `numeric` |  |
| `fine_paid` | `bool` |  |
| `condition_on_return` | `text` |  Nullable |

## Table `inventory_items`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `code` | `text` |  Nullable |
| `name` | `text` |  |
| `category` | `text` |  Nullable |
| `quantity` | `int4` |  |
| `unit` | `text` |  Nullable |
| `condition` | `item_condition` |  |
| `location` | `text` |  Nullable |
| `min_quantity` | `int4` |  |
| `acquired_at` | `date` |  Nullable |
| `price` | `numeric` |  Nullable |
| `source` | `text` |  Nullable |
| `notes` | `text` |  Nullable |
| `deleted_at` | `timestamptz` |  Nullable |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |
| `entity_id` | `uuid` |  Nullable |

## Table `admissions`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `registration_number` | `text` |  |
| `full_name` | `text` |  |
| `gender` | `person_gender` |  Nullable |
| `birth_place` | `text` |  Nullable |
| `birth_date` | `date` |  Nullable |
| `origin_school` | `text` |  Nullable |
| `target_grade` | `text` |  Nullable |
| `parent_name` | `text` |  Nullable |
| `parent_phone` | `text` |  Nullable |
| `address` | `text` |  Nullable |
| `stage` | `admission_stage` |  |
| `notes` | `text` |  Nullable |
| `deleted_at` | `timestamptz` |  Nullable |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |

## Table `students_name_backup_20261110`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` |  Nullable |
| `name` | `text` |  Nullable |

## Table `feature_flags`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `key` | `text` |  Unique |
| `label` | `text` |  |
| `category` | `text` |  |
| `description` | `text` |  Nullable |
| `enabled` | `bool` |  |
| `sort_order` | `int4` |  |
| `updated_by` | `uuid` |  Nullable |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |

## Table `class_subjects`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `class_id` | `uuid` |  |
| `subject_id` | `uuid` |  |
| `teacher_id` | `uuid` |  Nullable |
| `academic_year_id` | `uuid` |  |
| `kkm_override` | `int2` |  Nullable |
| `deleted_at` | `timestamptz` |  Nullable |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |

## Table `guardian_login_attempts`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `code_prefix` | `text` |  |
| `attempted_at` | `timestamptz` |  |

## Table `attendance_machines`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `name` | `text` |  |
| `serial_no` | `text` |  |
| `location` | `text` |  Nullable |
| `api_key` | `text` |  |
| `is_active` | `bool` |  |
| `last_seen_at` | `timestamptz` |  Nullable |
| `deleted_at` | `timestamptz` |  Nullable |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |

## Table `machine_attendance_logs`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `machine_id` | `uuid` |  Nullable |
| `device_user_id` | `text` |  |
| `scan_time` | `timestamptz` |  |
| `scan_type` | `text` |  |
| `matched_student_id` | `uuid` |  Nullable |
| `matched_status` | `text` |  |
| `synced_at` | `timestamptz` |  Nullable |
| `created_at` | `timestamptz` |  |

## Table `grade_configs`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `academic_year_id` | `uuid` |  |
| `bobot` | `jsonb` |  |
| `deleted_at` | `timestamptz` |  Nullable |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |

## Table `assessments`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `class_subject_id` | `uuid` |  |
| `type` | `text` |  |
| `title` | `text` |  |
| `assessment_date` | `date` |  Nullable |
| `max_score` | `numeric` |  |
| `sort_order` | `int2` |  |
| `deleted_at` | `timestamptz` |  Nullable |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |

## Table `assessment_scores`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `assessment_id` | `uuid` |  |
| `student_id` | `uuid` |  |
| `score` | `numeric` |  Nullable |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |

## Table `time_slots`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `academic_year_id` | `uuid` |  |
| `name` | `text` |  |
| `start_time` | `time` |  |
| `end_time` | `time` |  |
| `sort_order` | `int2` |  |
| `is_break` | `bool` |  |
| `deleted_at` | `timestamptz` |  Nullable |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |

## Table `teacher_attendance`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `teacher_id` | `uuid` |  |
| `date` | `date` |  |
| `status` | `text` |  |
| `note` | `text` |  Nullable |
| `created_by` | `uuid` |  Nullable |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |

## Table `official_letters`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `student_id` | `uuid` |  |
| `type` | `text` |  |
| `letter_no` | `text` |  Unique |
| `subject` | `text` |  |
| `body_text` | `text` |  |
| `verify_token` | `text` |  Unique |
| `issued_date` | `date` |  |
| `related_report_id` | `uuid` |  Nullable |
| `created_by` | `uuid` |  Nullable |
| `deleted_at` | `timestamptz` |  Nullable |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |

## Table `profile_pins`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `profile_id` | `uuid` | Primary |
| `pin_hash` | `text` |  |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |

## Table `substitution_logs`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `schedule_id` | `uuid` |  |
| `date` | `date` |  |
| `original_teacher_id` | `uuid` |  Nullable |
| `substitute_teacher_id` | `uuid` |  |
| `note` | `text` |  Nullable |
| `created_by` | `uuid` |  Nullable |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |

## Table `counseling_participants`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `counseling_id` | `uuid` |  |
| `student_id` | `uuid` |  |
| `created_at` | `timestamptz` |  |

## Table `halaqah_attendance`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `group_id` | `uuid` |  |
| `student_id` | `uuid` |  |
| `session` | `text` |  |
| `year` | `int2` |  |
| `month` | `int2` |  |
| `days` | `jsonb` |  |
| `notes` | `text` |  Nullable |
| `updated_by` | `uuid` |  Nullable |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |

## Table `rooms`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `name` | `text` |  |
| `code` | `text` |  Nullable |
| `capacity` | `int4` |  Nullable |
| `notes` | `text` |  Nullable |
| `is_active` | `bool` |  |
| `deleted_at` | `timestamptz` |  Nullable |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |

## Table `app_settings`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `key` | `text` | Primary |
| `value` | `jsonb` |  |
| `updated_by` | `uuid` |  Nullable |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |

## Table `cbt_questions`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `class_subject_id` | `uuid` |  |
| `question` | `text` |  |
| `options` | `jsonb` |  |
| `answer_key` | `text` |  |
| `points` | `numeric` |  |
| `explanation` | `text` |  Nullable |
| `deleted_at` | `timestamptz` |  Nullable |
| `created_by` | `uuid` |  Nullable |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |
| `type` | `text` |  |
| `difficulty` | `text` |  |
| `answer` | `jsonb` |  Nullable |
| `pairs` | `jsonb` |  Nullable |

## Table `cbt_exams`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `title` | `text` |  |
| `class_subject_id` | `uuid` |  |
| `duration_minutes` | `int4` |  |
| `exam_type` | `text` |  |
| `question_count` | `int4` |  Nullable |
| `shuffle_questions` | `bool` |  |
| `shuffle_options` | `bool` |  |
| `assessment_id` | `uuid` |  Nullable |
| `token_hash` | `text` |  Nullable Unique |
| `token_prefix` | `text` |  Nullable |
| `token_expires_at` | `timestamptz` |  Nullable |
| `is_published` | `bool` |  |
| `published_at` | `timestamptz` |  Nullable |
| `deleted_at` | `timestamptz` |  Nullable |
| `created_by` | `uuid` |  Nullable |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |
| `difficulty_mix` | `jsonb` |  |
| `show_explanations` | `bool` |  |
| `show_leaderboard` | `bool` |  |
| `is_remedial_of` | `uuid` |  Nullable |

## Table `cbt_attempts`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `exam_id` | `uuid` |  |
| `student_id` | `uuid` |  |
| `status` | `text` |  |
| `started_at` | `timestamptz` |  |
| `deadline_at` | `timestamptz` |  |
| `submitted_at` | `timestamptz` |  Nullable |
| `score` | `numeric` |  Nullable |
| `correct_count` | `int4` |  Nullable |
| `answers` | `jsonb` |  |
| `question_order` | `jsonb` |  |
| `option_order` | `jsonb` |  |
| `client_meta` | `jsonb` |  Nullable |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |
| `essay_scores` | `jsonb` |  Nullable |

## Table `cbt_login_attempts`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `token_prefix` | `text` |  |
| `student_code` | `text` |  Nullable |
| `attempted_at` | `timestamptz` |  |

## Table `roles`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `key` | `text` | Primary |
| `label` | `text` |  |
| `color` | `text` |  |
| `description` | `text` |  Nullable |
| `sort_order` | `int4` |  |
| `is_locked` | `bool` |  |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |

## Table `role_permissions`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `role_key` | `text` | Primary |
| `permission` | `text` | Primary |

## Table `ekskul_attendance`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `ekskul_id` | `uuid` |  |
| `student_id` | `uuid` |  |
| `year` | `int2` |  |
| `month` | `int2` |  |
| `days` | `jsonb` |  |
| `notes` | `text` |  Nullable |
| `updated_by` | `uuid` |  Nullable |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |

## Table `spp_components`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `academic_year_id` | `uuid` |  |
| `name` | `text` |  |
| `amount` | `numeric` |  |
| `frequency` | `text` |  |
| `grade` | `text` |  Nullable |
| `deleted_at` | `timestamptz` |  Nullable |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |
| `entity_id` | `uuid` |  Nullable |

## Table `spp_obligations`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `student_id` | `uuid` |  |
| `component_id` | `uuid` |  |
| `academic_year_id` | `uuid` |  |
| `amount` | `numeric` |  |
| `period` | `text` |  |
| `due_date` | `date` |  Nullable |
| `deleted_at` | `timestamptz` |  Nullable |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |

## Table `spp_payments`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `obligation_id` | `uuid` |  |
| `amount` | `numeric` |  |
| `method` | `text` |  |
| `paid_at` | `date` |  |
| `note` | `text` |  Nullable |
| `created_by` | `uuid` |  Nullable |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |

## Table `api_keys`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `name` | `text` |  |
| `key_hash` | `text` |  Unique |
| `key_prefix` | `text` |  |
| `created_by` | `uuid` |  Nullable |
| `last_used_at` | `timestamptz` |  Nullable |
| `revoked_at` | `timestamptz` |  Nullable |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |

## Table `api_request_log`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `key_id` | `uuid` |  |
| `path` | `text` |  Nullable |
| `status` | `int2` |  Nullable |
| `source_ip` | `text` |  Nullable |
| `created_at` | `timestamptz` |  |

## Table `entities`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `name` | `text` |  |
| `code` | `text` |  Unique |
| `type` | `text` |  |
| `is_active` | `bool` |  |
| `sort_order` | `int4` |  |
| `deleted_at` | `timestamptz` |  Nullable |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |

## Table `portal_sessions`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `student_id` | `uuid` |  |
| `token_hash` | `text` |  Unique |
| `token_prefix` | `text` |  |
| `expires_at` | `timestamptz` |  |
| `last_seen_at` | `timestamptz` |  |
| `revoked_at` | `timestamptz` |  Nullable |
| `created_at` | `timestamptz` |  |

## Table `portal_login_attempts`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `code_prefix` | `text` |  |
| `attempted_at` | `timestamptz` |  |

## Table `push_subscriptions`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `student_id` | `uuid` |  |
| `endpoint` | `text` |  Unique |
| `keys` | `jsonb` |  |
| `user_agent` | `text` |  Nullable |
| `last_used_at` | `timestamptz` |  |
| `created_at` | `timestamptz` |  |

## Table `subject_attendance`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `student_id` | `uuid` |  |
| `schedule_id` | `uuid` |  |
| `date` | `date` |  |
| `status` | `text` |  |
| `note` | `text` |  Nullable |
| `recorded_by` | `uuid` |  Nullable |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |

## Table `worship_items`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `category` | `text` |  |
| `label` | `text` |  |
| `sort_order` | `int4` |  |
| `is_preset` | `bool` |  |
| `deleted_at` | `timestamptz` |  Nullable |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |

## Table `worship_mastery`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `student_id` | `uuid` |  |
| `item_id` | `uuid` |  |
| `mastered` | `bool` |  |
| `mastered_at` | `date` |  Nullable |
| `note` | `text` |  Nullable |
| `recorded_by` | `uuid` |  Nullable |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |
| `wa_notified_at` | `timestamptz` |  Nullable |

## Table `worship_scores`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `student_id` | `uuid` |  |
| `item_id` | `uuid` |  |
| `year` | `int2` |  |
| `month` | `int2` |  |
| `grade` | `int2` |  |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |

## Table `curriculum_cps`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `subject` | `text` |  |
| `phase` | `text` |  |
| `description` | `text` |  |
| `sort_order` | `int4` |  |
| `deleted_at` | `timestamptz` |  Nullable |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |

## Table `curriculum_tps`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `cp_id` | `uuid` |  |
| `description` | `text` |  |
| `sort_order` | `int4` |  |
| `deleted_at` | `timestamptz` |  Nullable |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |

## Table `cocurricular_dims`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `name` | `text` |  |
| `sort_order` | `int4` |  |
| `deleted_at` | `timestamptz` |  Nullable |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |

## Table `cocurricular_scores`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `student_id` | `uuid` |  |
| `dim_id` | `uuid` |  |
| `academic_year_id` | `uuid` |  |
| `semester` | `semester_type` |  |
| `predicate` | `text` |  |
| `description` | `text` |  Nullable |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |

## Table `graduation_checks`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `student_id` | `uuid` |  |
| `academic_year_id` | `uuid` |  |
| `requirements` | `jsonb` |  |
| `status` | `text` |  |
| `notes` | `text` |  Nullable |
| `approved_by` | `uuid` |  Nullable |
| `approved_at` | `timestamptz` |  Nullable |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |

## Table `instruments`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `kind` | `text` |  |
| `title` | `text` |  |
| `description` | `text` |  Nullable |
| `target_class_id` | `uuid` |  |
| `questions` | `jsonb` |  |
| `token_hash` | `text` |  Nullable Unique |
| `token_prefix` | `text` |  Nullable |
| `token_expires_at` | `timestamptz` |  Nullable |
| `is_published` | `bool` |  |
| `published_at` | `timestamptz` |  Nullable |
| `deleted_at` | `timestamptz` |  Nullable |
| `created_by` | `uuid` |  Nullable |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |

## Table `instrument_responses`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `instrument_id` | `uuid` |  |
| `student_id` | `uuid` |  |
| `answers` | `jsonb` |  |
| `submitted_at` | `timestamptz` |  Nullable |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |

## Table `task_runs`

Riwayat eksekusi task pemeliharaan admin (tab Otomasi) - pengganti localStorage

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `task_key` | `text` |  |
| `status` | `text` |  |
| `duration_ms` | `int4` |  Nullable |
| `affected_rows` | `jsonb` |  Nullable |
| `detail` | `text` |  Nullable |
| `created_by` | `uuid` |  Nullable |
| `created_at` | `timestamptz` |  |

## Table `insight_logs`

Riwayat snapshot analisis AI Insights agar persist lintas perangkat

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `prompt` | `text` |  |
| `result` | `jsonb` |  |
| `model` | `text` |  Nullable |
| `created_by` | `uuid` |  Nullable |
| `created_at` | `timestamptz` |  |

## Table `student_pins`

PIN portal wali/santri. Dipisah dari students agar guru tidak bisa membaca PIN semua santri.

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `student_id` | `uuid` | Primary |
| `pin` | `text` |  |
| `updated_at` | `timestamptz` |  |

## Table `eval_login_attempts`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `token_prefix` | `text` |  |
| `attempted_at` | `timestamptz` |  |

## Table `portal_notifications`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `student_id` | `uuid` |  |
| `title` | `text` |  |
| `body` | `text` |  |
| `url` | `text` |  Nullable |
| `kind` | `text` |  |
| `read_at` | `timestamptz` |  Nullable |
| `created_at` | `timestamptz` |  |

## Table `inventory_movements`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `item_id` | `uuid` |  |
| `kind` | `text` |  |
| `quantity` | `int4` |  |
| `note` | `text` |  Nullable |
| `actor_id` | `uuid` |  Nullable |
| `created_at` | `timestamptz` |  |

## Table `ai_usage`

Log ringkas pemakaian AI untuk kuota per user. Tanpa isi percakapan.

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `int8` | Primary |
| `user_id` | `uuid` |  |
| `used_at` | `timestamptz` |  |
| `tokens_est` | `int4` |  |

## Custom Types / Enums

### `app_role`

`developer` | `admin` | `manager` | `teacher` | `pending` | `pengurus` | `guru`

### `person_gender`

`L` | `P`

### `semester_type`

`Odd` | `Even`

### `student_status`

`active` | `graduated` | `transferred` | `left`

### `teacher_status`

`active` | `inactive` | `on_leave`

### `dorm_gender`

`male` | `female` | `mixed`

### `dorm_status`

`active` | `full` | `inactive`

### `gate_direction`

`exit` | `entry`

### `counseling_category`

`personal` | `social` | `academic` | `career`

### `counseling_urgency`

`low` | `medium` | `high`

### `counseling_status`

`in_progress` | `completed`

### `tahfidz_kind`

`ziyadah` | `murojaah`

### `tahfidz_quality`

`excellent` | `good` | `needs_work`

### `savings_txn_kind`

`deposit` | `withdrawal`

### `savings_status`

`active` | `closed`

### `item_condition`

`good` | `light_damaged` | `heavy_damaged` | `lost`

### `admission_stage`

`registered` | `selection` | `accepted` | `rejected` | `enrolled`

## RLS Policies

### `suspension_log_templates`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `tpl_admin_all` | ALL | authenticated | PERMISSIVE | `has_any_role(ARRAY['developer'::app_role, 'admin'::app_role])` | `has_any_role(ARRAY['developer'::app_role, 'admin'::app_role])` |
| `tpl_select` | SELECT | authenticated | PERMISSIVE | `is_staff()` | — |

### `tahfidz_records`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `tahfidz_delete` | DELETE | authenticated | PERMISSIVE | `(is_staff_deleter() OR is_halaqah_musyrif_of_student(student_id))` | — |
| `tahfidz_insert` | INSERT | authenticated | PERMISSIVE | — | `(is_staff_writer() OR is_halaqah_musyrif_of_student(student_id))` |
| `tahfidz_select` | SELECT | authenticated | PERMISSIVE | `(is_staff_writer() OR is_halaqah_musyrif_of_student(student_id))` | — |
| `tahfidz_update` | UPDATE | authenticated | PERMISSIVE | `(is_staff_writer() OR is_halaqah_musyrif_of_student(student_id))` | `(is_staff_writer() OR is_halaqah_musyrif_of_student(student_id))` |

### `schedules`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `schedules_delete` | DELETE | authenticated | PERMISSIVE | `is_staff_deleter()` | — |
| `schedules_insert` | INSERT | authenticated | PERMISSIVE | — | `is_staff_writer()` |
| `schedules_select` | SELECT | authenticated | PERMISSIVE | `is_staff()` | — |
| `schedules_update` | UPDATE | authenticated | PERMISSIVE | `is_staff_writer()` | `is_staff_writer()` |

### `profiles`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `profiles_select_self_or_staff` | SELECT | authenticated | PERMISSIVE | `((id = auth.uid()) OR is_staff())` | — |
| `profiles_update_admin` | UPDATE | authenticated | PERMISSIVE | `has_any_role(ARRAY['developer'::app_role, 'admin'::app_role])` | `has_any_role(ARRAY['developer'::app_role, 'admin'::app_role])` |

### `dorms`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `dorms_delete` | DELETE | authenticated | PERMISSIVE | `has_any_role(ARRAY['developer'::app_role, 'admin'::app_role])` | — |
| `dorms_insert` | INSERT | authenticated | PERMISSIVE | — | `is_staff_writer()` |
| `dorms_select` | SELECT | authenticated | PERMISSIVE | `is_staff()` | — |
| `dorms_update` | UPDATE | authenticated | PERMISSIVE | `is_staff_writer()` | `is_staff_writer()` |

### `point_rules`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `point_rules_delete` | DELETE | authenticated | PERMISSIVE | `has_any_role(ARRAY['developer'::app_role, 'admin'::app_role])` | — |
| `point_rules_insert` | INSERT | authenticated | PERMISSIVE | — | `is_staff_writer()` |
| `point_rules_select` | SELECT | authenticated | PERMISSIVE | `is_staff()` | — |
| `point_rules_update` | UPDATE | authenticated | PERMISSIVE | `is_staff_writer()` | `is_staff_writer()` |

### `reports`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `reports_delete` | DELETE | authenticated | PERMISSIVE | `has_any_role(ARRAY['developer'::app_role, 'admin'::app_role])` | — |
| `reports_insert` | INSERT | authenticated | PERMISSIVE | — | `(is_staff() AND (reporter_id = auth.uid()))` |
| `reports_select` | SELECT | authenticated | PERMISSIVE | `is_staff()` | — |
| `reports_update` | UPDATE | authenticated | PERMISSIVE | `is_staff_writer()` | `is_staff_writer()` |

### `gate_logs`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `gate_logs_insert` | INSERT | authenticated | PERMISSIVE | — | `is_staff()` |
| `gate_logs_select` | SELECT | authenticated | PERMISSIVE | `is_staff()` | — |

### `classes`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `classes_delete` | DELETE | authenticated | PERMISSIVE | `has_any_role(ARRAY['developer'::app_role, 'admin'::app_role])` | — |
| `classes_insert` | INSERT | authenticated | PERMISSIVE | — | `is_staff_writer()` |
| `classes_select` | SELECT | authenticated | PERMISSIVE | `(is_staff() AND ((entity_id IS NULL) OR (entity_id = current_entity_id())))` | — |
| `classes_update` | UPDATE | authenticated | PERMISSIVE | `is_staff_writer()` | `is_staff_writer()` |

### `academic_years`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `academic_years_delete` | DELETE | authenticated | PERMISSIVE | `has_any_role(ARRAY['developer'::app_role, 'admin'::app_role])` | — |
| `academic_years_insert` | INSERT | authenticated | PERMISSIVE | — | `is_staff_writer()` |
| `academic_years_select` | SELECT | authenticated | PERMISSIVE | `(is_staff() AND ((entity_id IS NULL) OR (entity_id = current_entity_id())))` | — |
| `academic_years_update` | UPDATE | authenticated | PERMISSIVE | `is_staff_writer()` | `is_staff_writer()` |

### `student_monthly_reports`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `monthly_raport_delete` | DELETE | authenticated | PERMISSIVE | `is_staff_writer()` | — |
| `monthly_raport_insert` | INSERT | authenticated | PERMISSIVE | — | `is_staff()` |
| `monthly_raport_select` | SELECT | authenticated | PERMISSIVE | `is_staff()` | — |
| `monthly_raport_update` | UPDATE | authenticated | PERMISSIVE | `is_staff()` | `is_staff()` |

### `student_semester_reports`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `semester_raport_delete` | DELETE | authenticated | PERMISSIVE | `is_staff_writer()` | — |
| `semester_raport_insert` | INSERT | authenticated | PERMISSIVE | — | `is_staff()` |
| `semester_raport_select` | SELECT | authenticated | PERMISSIVE | `is_staff()` | — |
| `semester_raport_update` | UPDATE | authenticated | PERMISSIVE | `is_staff()` | `is_staff()` |

### `student_attendance`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `attendance_delete` | DELETE | authenticated | PERMISSIVE | `has_any_role(ARRAY['developer'::app_role, 'admin'::app_role])` | — |
| `attendance_insert` | INSERT | authenticated | PERMISSIVE | — | `is_staff()` |
| `attendance_select` | SELECT | authenticated | PERMISSIVE | `is_staff()` | — |
| `attendance_update` | UPDATE | authenticated | PERMISSIVE | `is_staff()` | `is_staff()` |

### `health_medicines`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `health_medicines_delete` | DELETE | authenticated | PERMISSIVE | `has_any_role(ARRAY['developer'::app_role, 'admin'::app_role])` | — |
| `health_medicines_insert` | INSERT | authenticated | PERMISSIVE | — | `is_staff()` |
| `health_medicines_select` | SELECT | authenticated | PERMISSIVE | `is_staff()` | — |
| `health_medicines_update` | UPDATE | authenticated | PERMISSIVE | `is_staff()` | `is_staff()` |

### `leave_permits`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `leave_permits_delete` | DELETE | authenticated | PERMISSIVE | `has_any_role(ARRAY['developer'::app_role, 'admin'::app_role])` | — |
| `leave_permits_insert` | INSERT | authenticated | PERMISSIVE | — | `is_staff_writer()` |
| `leave_permits_select` | SELECT | authenticated | PERMISSIVE | `is_staff()` | — |
| `leave_permits_update` | UPDATE | authenticated | PERMISSIVE | `is_staff()` | `is_staff()` |

### `health_logs`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `health_logs_delete` | DELETE | authenticated | PERMISSIVE | `has_any_role(ARRAY['developer'::app_role, 'admin'::app_role])` | — |
| `health_logs_insert` | INSERT | authenticated | PERMISSIVE | — | `is_staff()` |
| `health_logs_select` | SELECT | authenticated | PERMISSIVE | `is_staff()` | — |
| `health_logs_update` | UPDATE | authenticated | PERMISSIVE | `is_staff()` | `is_staff()` |

### `audit_logs`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `audit_logs_insert` | INSERT | authenticated | PERMISSIVE | — | `(user_id = auth.uid())` |
| `audit_logs_select` | SELECT | authenticated | PERMISSIVE | `has_any_role(ARRAY['developer'::app_role, 'admin'::app_role])` | — |

### `counseling_logs`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `counseling_delete` | DELETE | authenticated | PERMISSIVE | `has_any_role(ARRAY['developer'::app_role, 'admin'::app_role])` | — |
| `counseling_insert` | INSERT | authenticated | PERMISSIVE | — | `is_staff()` |
| `counseling_select` | SELECT | authenticated | PERMISSIVE | `is_staff()` | — |
| `counseling_update` | UPDATE | authenticated | PERMISSIVE | `is_staff()` | `is_staff()` |

### `suspension_tokens`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `tok_admin_all` | ALL | authenticated | PERMISSIVE | `has_any_role(ARRAY['developer'::app_role, 'admin'::app_role])` | `has_any_role(ARRAY['developer'::app_role, 'admin'::app_role])` |
| `tok_select` | SELECT | authenticated | PERMISSIVE | `is_staff()` | — |

### `suspension_tasks`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `task_insert` | INSERT | authenticated | PERMISSIVE | — | `is_staff()` |
| `task_owner_delete` | DELETE | authenticated | PERMISSIVE | `((created_by = auth.uid()) OR has_any_role(ARRAY['developer'::app_role, 'admin'::app_role]))` | — |
| `task_owner_update` | UPDATE | authenticated | PERMISSIVE | `((created_by = auth.uid()) OR has_any_role(ARRAY['developer'::app_role, 'admin'::app_role]))` | `((created_by = auth.uid()) OR has_any_role(ARRAY['developer'::app_role, 'admin'::app_role]))` |
| `task_select` | SELECT | authenticated | PERMISSIVE | `is_staff()` | — |

### `suspension_daily_logs`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `log_admin_all` | ALL | authenticated | PERMISSIVE | `has_any_role(ARRAY['developer'::app_role, 'admin'::app_role])` | `has_any_role(ARRAY['developer'::app_role, 'admin'::app_role])` |
| `log_select` | SELECT | authenticated | PERMISSIVE | `is_staff()` | — |

### `suspension_followups`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `fol_delete` | DELETE | authenticated | PERMISSIVE | `has_any_role(ARRAY['developer'::app_role, 'admin'::app_role])` | — |
| `fol_insert` | INSERT | authenticated | PERMISSIVE | — | `is_staff()` |
| `fol_manage` | UPDATE | authenticated | PERMISSIVE | `has_any_role(ARRAY['developer'::app_role, 'admin'::app_role])` | `has_any_role(ARRAY['developer'::app_role, 'admin'::app_role])` |
| `fol_select` | SELECT | authenticated | PERMISSIVE | `is_staff()` | — |

### `suspension_token_attempts`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `att_admin_all` | ALL | authenticated | PERMISSIVE | `has_any_role(ARRAY['developer'::app_role, 'admin'::app_role])` | `has_any_role(ARRAY['developer'::app_role, 'admin'::app_role])` |

### `suspensions`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `sus_admin_all` | ALL | authenticated | PERMISSIVE | `has_any_role(ARRAY['developer'::app_role, 'admin'::app_role])` | `has_any_role(ARRAY['developer'::app_role, 'admin'::app_role])` |
| `sus_select` | SELECT | authenticated | PERMISSIVE | `is_staff()` | — |

### `suspension_task_submissions`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `sub_delete` | DELETE | authenticated | PERMISSIVE | `has_any_role(ARRAY['developer'::app_role, 'admin'::app_role])` | — |
| `sub_grade_update` | UPDATE | authenticated | PERMISSIVE | `(has_any_role(ARRAY['developer'::app_role, 'admin'::app_role]) OR is_suspension_task_owner(task_id))` | `(has_any_role(ARRAY['developer'::app_role, 'admin'::app_role]) OR is_suspension_task_owner(task_id))` |
| `sub_insert_staff` | INSERT | authenticated | PERMISSIVE | — | `is_staff()` |
| `sub_select` | SELECT | authenticated | PERMISSIVE | `is_staff()` | — |

### `announcements`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `announcements_delete` | DELETE | authenticated | PERMISSIVE | `has_any_role(ARRAY['developer'::app_role, 'admin'::app_role])` | — |
| `announcements_insert` | INSERT | authenticated | PERMISSIVE | — | `is_staff_writer()` |
| `announcements_select_public` | SELECT | anon | PERMISSIVE | `((is_published = true) AND (is_public = true))` | — |
| `announcements_select_staff` | SELECT | authenticated | PERMISSIVE | `is_staff()` | — |
| `announcements_update` | UPDATE | authenticated | PERMISSIVE | `is_staff_writer()` | `is_staff_writer()` |

### `student_guardians`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `student_guardians_delete` | DELETE | authenticated | PERMISSIVE | `has_any_role(ARRAY['developer'::app_role, 'admin'::app_role])` | — |
| `student_guardians_insert` | INSERT | authenticated | PERMISSIVE | — | `is_staff_writer()` |
| `student_guardians_select` | SELECT | authenticated | PERMISSIVE | `is_staff_writer()` | — |
| `student_guardians_update` | UPDATE | authenticated | PERMISSIVE | `is_staff_writer()` | `is_staff_writer()` |

### `wa_settings`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `wa_settings_select` | SELECT | authenticated | PERMISSIVE | `has_any_role(ARRAY['developer'::app_role, 'admin'::app_role])` | — |
| `wa_settings_update` | UPDATE | authenticated | PERMISSIVE | `has_any_role(ARRAY['developer'::app_role, 'admin'::app_role])` | `has_any_role(ARRAY['developer'::app_role, 'admin'::app_role])` |

### `students`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `students_delete` | DELETE | authenticated | PERMISSIVE | `has_any_role(ARRAY['developer'::app_role, 'admin'::app_role])` | — |
| `students_insert` | INSERT | authenticated | PERMISSIVE | — | `is_staff_writer()` |
| `students_select` | SELECT | authenticated | PERMISSIVE | `(is_staff() AND ((entity_id IS NULL) OR (entity_id = current_entity_id())))` | — |
| `students_update` | UPDATE | authenticated | PERMISSIVE | `is_staff_writer()` | `is_staff_writer()` |

### `halaqah_groups`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `halaqah_groups_delete` | DELETE | authenticated | PERMISSIVE | `is_staff_deleter()` | — |
| `halaqah_groups_insert` | INSERT | authenticated | PERMISSIVE | — | `is_staff_writer()` |
| `halaqah_groups_select` | SELECT | authenticated | PERMISSIVE | `(is_staff_writer() OR is_halaqah_musyrif(id))` | — |
| `halaqah_groups_update` | UPDATE | authenticated | PERMISSIVE | `is_staff_writer()` | `is_staff_writer()` |

### `halaqah_members`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `halaqah_members_delete` | DELETE | authenticated | PERMISSIVE | `(is_staff_deleter() OR is_halaqah_musyrif(group_id))` | — |
| `halaqah_members_insert` | INSERT | authenticated | PERMISSIVE | — | `(is_staff_writer() OR is_halaqah_musyrif(group_id))` |
| `halaqah_members_select` | SELECT | authenticated | PERMISSIVE | `(is_staff_writer() OR is_halaqah_musyrif(group_id))` | — |
| `halaqah_members_update` | UPDATE | authenticated | PERMISSIVE | `(is_staff_writer() OR is_halaqah_musyrif(group_id))` | `(is_staff_writer() OR is_halaqah_musyrif(group_id))` |

### `extracurriculars`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `ekskul_delete` | DELETE | authenticated | PERMISSIVE | `is_staff_deleter()` | — |
| `ekskul_insert` | INSERT | authenticated | PERMISSIVE | — | `is_staff_writer()` |
| `ekskul_select` | SELECT | authenticated | PERMISSIVE | `is_staff()` | — |
| `ekskul_update` | UPDATE | authenticated | PERMISSIVE | `is_staff_writer()` | `is_staff_writer()` |

### `extracurricular_members`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `ekskul_members_delete` | DELETE | authenticated | PERMISSIVE | `is_staff_deleter()` | — |
| `ekskul_members_insert` | INSERT | authenticated | PERMISSIVE | — | `is_staff_writer()` |
| `ekskul_members_select` | SELECT | authenticated | PERMISSIVE | `is_staff()` | — |
| `ekskul_members_update` | UPDATE | authenticated | PERMISSIVE | `is_staff_writer()` | `is_staff_writer()` |

### `savings_accounts`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `savings_accounts_delete` | DELETE | authenticated | PERMISSIVE | `is_staff_deleter()` | — |
| `savings_accounts_insert` | INSERT | authenticated | PERMISSIVE | — | `is_staff_writer()` |
| `savings_accounts_select` | SELECT | authenticated | PERMISSIVE | `is_staff()` | — |
| `savings_accounts_update` | UPDATE | authenticated | PERMISSIVE | `is_staff_writer()` | `is_staff_writer()` |

### `savings_transactions`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `savings_transactions_select` | SELECT | authenticated | PERMISSIVE | `is_staff()` | — |

### `books`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `books_delete` | DELETE | authenticated | PERMISSIVE | `is_staff_deleter()` | — |
| `books_insert` | INSERT | authenticated | PERMISSIVE | — | `is_staff_writer()` |
| `books_select` | SELECT | authenticated | PERMISSIVE | `is_staff()` | — |
| `books_update` | UPDATE | authenticated | PERMISSIVE | `is_staff_writer()` | `is_staff_writer()` |

### `admissions`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `admissions_delete` | DELETE | authenticated | PERMISSIVE | `is_staff_deleter()` | — |
| `admissions_insert` | INSERT | authenticated | PERMISSIVE | — | `is_staff_writer()` |
| `admissions_select` | SELECT | authenticated | PERMISSIVE | `is_staff()` | — |
| `admissions_update` | UPDATE | authenticated | PERMISSIVE | `is_staff_writer()` | `is_staff_writer()` |

### `inventory_items`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `inventory_items_delete` | DELETE | authenticated | PERMISSIVE | `is_staff_deleter()` | — |
| `inventory_items_insert` | INSERT | authenticated | PERMISSIVE | — | `is_staff_writer()` |
| `inventory_items_select` | SELECT | authenticated | PERMISSIVE | `(is_staff() AND ((entity_id IS NULL) OR (entity_id = current_entity_id())))` | — |
| `inventory_items_update` | UPDATE | authenticated | PERMISSIVE | `is_staff_writer()` | `is_staff_writer()` |

### `feature_flags`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `feature_flags_delete` | DELETE | authenticated | PERMISSIVE | `has_any_role(ARRAY['developer'::app_role, 'admin'::app_role])` | — |
| `feature_flags_insert` | INSERT | authenticated | PERMISSIVE | — | `has_any_role(ARRAY['developer'::app_role, 'admin'::app_role])` |
| `feature_flags_select` | SELECT | authenticated | PERMISSIVE | `is_staff()` | — |
| `feature_flags_update` | UPDATE | authenticated | PERMISSIVE | `has_any_role(ARRAY['developer'::app_role, 'admin'::app_role])` | `has_any_role(ARRAY['developer'::app_role, 'admin'::app_role])` |

### `book_loans`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `book_loans_delete` | DELETE | authenticated | PERMISSIVE | `is_staff_deleter()` | — |
| `book_loans_insert` | INSERT | authenticated | PERMISSIVE | — | `is_staff_writer()` |
| `book_loans_select` | SELECT | authenticated | PERMISSIVE | `is_staff()` | — |
| `book_loans_update` | UPDATE | authenticated | PERMISSIVE | `is_staff_writer()` | `is_staff_writer()` |

### `subjects`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `subjects_delete` | DELETE | authenticated | PERMISSIVE | `is_staff_deleter()` | — |
| `subjects_insert` | INSERT | authenticated | PERMISSIVE | — | `is_staff_writer()` |
| `subjects_select` | SELECT | authenticated | PERMISSIVE | `is_staff()` | — |
| `subjects_update` | UPDATE | authenticated | PERMISSIVE | `is_staff_writer()` | `is_staff_writer()` |

### `class_subjects`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `class_subjects_delete` | DELETE | authenticated | PERMISSIVE | `is_staff_deleter()` | — |
| `class_subjects_insert` | INSERT | authenticated | PERMISSIVE | — | `is_staff_writer()` |
| `class_subjects_select` | SELECT | authenticated | PERMISSIVE | `is_staff()` | — |
| `class_subjects_update` | UPDATE | authenticated | PERMISSIVE | `is_staff_writer()` | `is_staff_writer()` |

### `grade_configs`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `grade_configs_delete` | DELETE | authenticated | PERMISSIVE | `is_staff_deleter()` | — |
| `grade_configs_insert` | INSERT | authenticated | PERMISSIVE | — | `is_staff_writer()` |
| `grade_configs_select` | SELECT | authenticated | PERMISSIVE | `is_staff()` | — |
| `grade_configs_update` | UPDATE | authenticated | PERMISSIVE | `is_staff_writer()` | `is_staff_writer()` |

### `guardian_login_attempts`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `guardian_attempts_admin` | ALL | authenticated | PERMISSIVE | `has_any_role(ARRAY['developer'::app_role, 'admin'::app_role])` | `has_any_role(ARRAY['developer'::app_role, 'admin'::app_role])` |

### `attendance_machines`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `attendance_machines_delete` | DELETE | authenticated | PERMISSIVE | `is_staff_deleter()` | — |
| `attendance_machines_insert` | INSERT | authenticated | PERMISSIVE | — | `is_staff_writer()` |
| `attendance_machines_select` | SELECT | authenticated | PERMISSIVE | `is_staff()` | — |
| `attendance_machines_update` | UPDATE | authenticated | PERMISSIVE | `is_staff_writer()` | `is_staff_writer()` |

### `machine_attendance_logs`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `machine_logs_delete` | DELETE | authenticated | PERMISSIVE | `is_staff_deleter()` | — |
| `machine_logs_insert` | INSERT | authenticated | PERMISSIVE | — | `is_staff_writer()` |
| `machine_logs_select` | SELECT | authenticated | PERMISSIVE | `is_staff()` | — |
| `machine_logs_update` | UPDATE | authenticated | PERMISSIVE | `is_staff_writer()` | `is_staff_writer()` |

### `assessments`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `assessments_delete` | DELETE | authenticated | PERMISSIVE | `(is_staff_deleter() OR is_class_subject_owner(class_subject_id))` | — |
| `assessments_insert` | INSERT | authenticated | PERMISSIVE | — | `(is_staff_writer() OR is_class_subject_owner(class_subject_id))` |
| `assessments_select` | SELECT | authenticated | PERMISSIVE | `is_staff()` | — |
| `assessments_update` | UPDATE | authenticated | PERMISSIVE | `(is_staff_writer() OR is_class_subject_owner(class_subject_id))` | `(is_staff_writer() OR is_class_subject_owner(class_subject_id))` |

### `assessment_scores`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `assessment_scores_delete` | DELETE | authenticated | PERMISSIVE | `(is_staff_deleter() OR is_assessment_owner(assessment_id))` | — |
| `assessment_scores_insert` | INSERT | authenticated | PERMISSIVE | — | `(is_staff_writer() OR is_assessment_owner(assessment_id))` |
| `assessment_scores_select` | SELECT | authenticated | PERMISSIVE | `is_staff()` | — |
| `assessment_scores_update` | UPDATE | authenticated | PERMISSIVE | `(is_staff_writer() OR is_assessment_owner(assessment_id))` | `(is_staff_writer() OR is_assessment_owner(assessment_id))` |

### `time_slots`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `time_slots_delete` | DELETE | authenticated | PERMISSIVE | `is_staff_deleter()` | — |
| `time_slots_insert` | INSERT | authenticated | PERMISSIVE | — | `is_staff_writer()` |
| `time_slots_select` | SELECT | authenticated | PERMISSIVE | `is_staff()` | — |
| `time_slots_update` | UPDATE | authenticated | PERMISSIVE | `is_staff_writer()` | `is_staff_writer()` |

### `teacher_attendance`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `teacher_attendance_delete` | DELETE | authenticated | PERMISSIVE | `is_staff_deleter()` | — |
| `teacher_attendance_insert` | INSERT | authenticated | PERMISSIVE | — | `is_staff_writer()` |
| `teacher_attendance_select` | SELECT | authenticated | PERMISSIVE | `is_staff()` | — |
| `teacher_attendance_update` | UPDATE | authenticated | PERMISSIVE | `is_staff_writer()` | `is_staff_writer()` |

### `official_letters`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `official_letters_delete` | DELETE | authenticated | PERMISSIVE | `is_staff_deleter()` | — |
| `official_letters_insert` | INSERT | authenticated | PERMISSIVE | — | `is_staff_writer()` |
| `official_letters_select` | SELECT | authenticated | PERMISSIVE | `is_staff()` | — |
| `official_letters_update` | UPDATE | authenticated | PERMISSIVE | `is_staff_writer()` | `is_staff_writer()` |

### `profile_pins`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `profile_pins_self` | ALL | authenticated | PERMISSIVE | `(profile_id = auth.uid())` | `(profile_id = auth.uid())` |

### `substitution_logs`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `substitution_logs_delete` | DELETE | authenticated | PERMISSIVE | `is_staff_deleter()` | — |
| `substitution_logs_insert` | INSERT | authenticated | PERMISSIVE | — | `is_staff_writer()` |
| `substitution_logs_select` | SELECT | authenticated | PERMISSIVE | `is_staff()` | — |
| `substitution_logs_update` | UPDATE | authenticated | PERMISSIVE | `is_staff_writer()` | `is_staff_writer()` |

### `counseling_participants`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `counseling_participants_delete` | DELETE | authenticated | PERMISSIVE | `is_staff_deleter()` | — |
| `counseling_participants_insert` | INSERT | authenticated | PERMISSIVE | — | `is_staff_writer()` |
| `counseling_participants_select` | SELECT | authenticated | PERMISSIVE | `is_staff()` | — |
| `counseling_participants_update` | UPDATE | authenticated | PERMISSIVE | `is_staff_writer()` | `is_staff_writer()` |

### `halaqah_attendance`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `halaqah_attendance_delete` | DELETE | authenticated | PERMISSIVE | `(is_staff_deleter() OR is_halaqah_musyrif(group_id))` | — |
| `halaqah_attendance_insert` | INSERT | authenticated | PERMISSIVE | — | `(is_staff_writer() OR is_halaqah_musyrif(group_id))` |
| `halaqah_attendance_select` | SELECT | authenticated | PERMISSIVE | `(is_staff_writer() OR is_halaqah_musyrif(group_id))` | — |
| `halaqah_attendance_update` | UPDATE | authenticated | PERMISSIVE | `(is_staff_writer() OR is_halaqah_musyrif(group_id))` | `(is_staff_writer() OR is_halaqah_musyrif(group_id))` |

### `app_settings`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `app_settings_delete` | DELETE | authenticated | PERMISSIVE | `has_any_role(ARRAY['developer'::app_role, 'admin'::app_role])` | — |
| `app_settings_insert` | INSERT | authenticated | PERMISSIVE | — | `has_any_role(ARRAY['developer'::app_role, 'admin'::app_role])` |
| `app_settings_select_anon_maintenance` | SELECT | anon | PERMISSIVE | `(key ~~ 'maintenance.%'::text)` | — |
| `app_settings_select_staff` | SELECT | authenticated | PERMISSIVE | `true` | — |
| `app_settings_update` | UPDATE | authenticated | PERMISSIVE | `has_any_role(ARRAY['developer'::app_role, 'admin'::app_role])` | `has_any_role(ARRAY['developer'::app_role, 'admin'::app_role])` |

### `rooms`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `rooms_delete` | DELETE | authenticated | PERMISSIVE | `is_staff_deleter()` | — |
| `rooms_insert` | INSERT | authenticated | PERMISSIVE | — | `is_staff_writer()` |
| `rooms_select` | SELECT | authenticated | PERMISSIVE | `is_staff()` | — |
| `rooms_update` | UPDATE | authenticated | PERMISSIVE | `is_staff_writer()` | `is_staff_writer()` |

### `cbt_attempts`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `cbt_attempts_select` | SELECT | authenticated | PERMISSIVE | `is_staff()` | — |

### `cbt_exams`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `cbt_exams_delete` | DELETE | authenticated | PERMISSIVE | `(is_staff_deleter() OR is_class_subject_owner(class_subject_id))` | — |
| `cbt_exams_insert` | INSERT | authenticated | PERMISSIVE | — | `(is_staff_writer() OR is_class_subject_owner(class_subject_id))` |
| `cbt_exams_select` | SELECT | authenticated | PERMISSIVE | `is_staff()` | — |
| `cbt_exams_update` | UPDATE | authenticated | PERMISSIVE | `(is_staff_writer() OR is_class_subject_owner(class_subject_id))` | `(is_staff_writer() OR is_class_subject_owner(class_subject_id))` |

### `roles`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `roles_delete_admin` | DELETE | authenticated | PERMISSIVE | `(is_rbac_admin() AND (NOT is_locked))` | — |
| `roles_insert_admin` | INSERT | authenticated | PERMISSIVE | — | `is_rbac_admin()` |
| `roles_select_staff` | SELECT | authenticated | PERMISSIVE | `true` | — |
| `roles_update_admin` | UPDATE | authenticated | PERMISSIVE | `is_rbac_admin()` | `is_rbac_admin()` |

### `role_permissions`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `role_permissions_delete_admin` | DELETE | authenticated | PERMISSIVE | `is_rbac_admin()` | — |
| `role_permissions_insert_admin` | INSERT | authenticated | PERMISSIVE | — | `is_rbac_admin()` |
| `role_permissions_select_staff` | SELECT | authenticated | PERMISSIVE | `true` | — |

### `teachers`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `teachers_delete` | DELETE | authenticated | PERMISSIVE | `has_any_role(ARRAY['developer'::app_role, 'admin'::app_role])` | — |
| `teachers_insert` | INSERT | authenticated | PERMISSIVE | — | `is_staff_writer()` |
| `teachers_select` | SELECT | authenticated | PERMISSIVE | `(is_staff() AND ((entity_id IS NULL) OR (entity_id = current_entity_id())))` | — |
| `teachers_update` | UPDATE | authenticated | PERMISSIVE | `is_staff_writer()` | `is_staff_writer()` |

### `ekskul_attendance`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `ekskul_attendance_delete` | DELETE | authenticated | PERMISSIVE | `is_staff_deleter()` | — |
| `ekskul_attendance_insert` | INSERT | authenticated | PERMISSIVE | — | `is_staff_writer()` |
| `ekskul_attendance_select` | SELECT | authenticated | PERMISSIVE | `is_staff()` | — |
| `ekskul_attendance_update` | UPDATE | authenticated | PERMISSIVE | `is_staff_writer()` | `is_staff_writer()` |

### `spp_components`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `spp_components_delete` | DELETE | authenticated | PERMISSIVE | `is_staff_deleter()` | — |
| `spp_components_insert` | INSERT | authenticated | PERMISSIVE | — | `is_staff_writer()` |
| `spp_components_select` | SELECT | authenticated | PERMISSIVE | `(is_staff() AND ((entity_id IS NULL) OR (entity_id = current_entity_id())))` | — |
| `spp_components_update` | UPDATE | authenticated | PERMISSIVE | `is_staff_writer()` | `is_staff_writer()` |

### `spp_obligations`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `spp_obligations_delete` | DELETE | authenticated | PERMISSIVE | `is_staff_deleter()` | — |
| `spp_obligations_insert` | INSERT | authenticated | PERMISSIVE | — | `is_staff_writer()` |
| `spp_obligations_select` | SELECT | authenticated | PERMISSIVE | `is_staff()` | — |
| `spp_obligations_update` | UPDATE | authenticated | PERMISSIVE | `is_staff_writer()` | `is_staff_writer()` |

### `spp_payments`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `spp_payments_delete` | DELETE | authenticated | PERMISSIVE | `is_staff_deleter()` | — |
| `spp_payments_insert` | INSERT | authenticated | PERMISSIVE | — | `is_staff_writer()` |
| `spp_payments_select` | SELECT | authenticated | PERMISSIVE | `is_staff()` | — |
| `spp_payments_update` | UPDATE | authenticated | PERMISSIVE | `is_staff_writer()` | `is_staff_writer()` |

### `cbt_questions`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `cbt_questions_delete` | DELETE | authenticated | PERMISSIVE | `(is_staff_deleter() OR is_class_subject_owner(class_subject_id))` | — |
| `cbt_questions_insert` | INSERT | authenticated | PERMISSIVE | — | `(is_staff_writer() OR is_class_subject_owner(class_subject_id))` |
| `cbt_questions_select` | SELECT | authenticated | PERMISSIVE | `is_staff()` | — |
| `cbt_questions_update` | UPDATE | authenticated | PERMISSIVE | `(is_staff_writer() OR is_class_subject_owner(class_subject_id))` | `(is_staff_writer() OR is_class_subject_owner(class_subject_id))` |

### `api_keys`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `api_keys_insert` | INSERT | authenticated | PERMISSIVE | — | `has_any_role(ARRAY['developer'::app_role, 'admin'::app_role])` |
| `api_keys_select` | SELECT | authenticated | PERMISSIVE | `has_any_role(ARRAY['developer'::app_role, 'admin'::app_role])` | — |
| `api_keys_update` | UPDATE | authenticated | PERMISSIVE | `has_any_role(ARRAY['developer'::app_role, 'admin'::app_role])` | `has_any_role(ARRAY['developer'::app_role, 'admin'::app_role])` |

### `api_request_log`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `api_request_log_select` | SELECT | authenticated | PERMISSIVE | `has_any_role(ARRAY['developer'::app_role, 'admin'::app_role])` | — |

### `entities`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `entities_delete` | DELETE | authenticated | PERMISSIVE | `has_any_role(ARRAY['developer'::app_role, 'admin'::app_role])` | — |
| `entities_insert` | INSERT | authenticated | PERMISSIVE | — | `has_any_role(ARRAY['developer'::app_role, 'admin'::app_role])` |
| `entities_select` | SELECT | authenticated | PERMISSIVE | `is_staff()` | — |
| `entities_update` | UPDATE | authenticated | PERMISSIVE | `has_any_role(ARRAY['developer'::app_role, 'admin'::app_role])` | `has_any_role(ARRAY['developer'::app_role, 'admin'::app_role])` |

### `subject_attendance`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `subject_attendance_delete` | DELETE | authenticated | PERMISSIVE | `is_staff_deleter()` | — |
| `subject_attendance_insert` | INSERT | authenticated | PERMISSIVE | — | `is_staff_writer()` |
| `subject_attendance_select` | SELECT | authenticated | PERMISSIVE | `is_staff()` | — |
| `subject_attendance_update` | UPDATE | authenticated | PERMISSIVE | `is_staff_writer()` | `is_staff_writer()` |

### `worship_items`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `worship_items_delete` | DELETE | authenticated | PERMISSIVE | `is_staff_deleter()` | — |
| `worship_items_insert` | INSERT | authenticated | PERMISSIVE | — | `is_staff_writer()` |
| `worship_items_select` | SELECT | authenticated | PERMISSIVE | `is_staff()` | — |
| `worship_items_update` | UPDATE | authenticated | PERMISSIVE | `is_staff_writer()` | `is_staff_writer()` |

### `worship_scores`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `worship_scores_delete` | DELETE | authenticated | PERMISSIVE | `is_staff_deleter()` | — |
| `worship_scores_insert` | INSERT | authenticated | PERMISSIVE | — | `is_staff_writer()` |
| `worship_scores_select` | SELECT | authenticated | PERMISSIVE | `is_staff()` | — |
| `worship_scores_update` | UPDATE | authenticated | PERMISSIVE | `is_staff_writer()` | `is_staff_writer()` |

### `worship_mastery`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `worship_mastery_delete` | DELETE | authenticated | PERMISSIVE | `is_staff_deleter()` | — |
| `worship_mastery_insert` | INSERT | authenticated | PERMISSIVE | — | `is_staff_writer()` |
| `worship_mastery_select` | SELECT | authenticated | PERMISSIVE | `is_staff()` | — |
| `worship_mastery_update` | UPDATE | authenticated | PERMISSIVE | `is_staff_writer()` | `is_staff_writer()` |

### `instrument_responses`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `instrument_responses_select` | SELECT | authenticated | PERMISSIVE | `is_staff()` | — |

### `curriculum_cps`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `curriculum_cps_delete` | DELETE | authenticated | PERMISSIVE | `is_staff_deleter()` | — |
| `curriculum_cps_insert` | INSERT | authenticated | PERMISSIVE | — | `is_staff_writer()` |
| `curriculum_cps_select` | SELECT | authenticated | PERMISSIVE | `is_staff()` | — |
| `curriculum_cps_update` | UPDATE | authenticated | PERMISSIVE | `is_staff_writer()` | `is_staff_writer()` |

### `curriculum_tps`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `curriculum_tps_delete` | DELETE | authenticated | PERMISSIVE | `is_staff_deleter()` | — |
| `curriculum_tps_insert` | INSERT | authenticated | PERMISSIVE | — | `is_staff_writer()` |
| `curriculum_tps_select` | SELECT | authenticated | PERMISSIVE | `is_staff()` | — |
| `curriculum_tps_update` | UPDATE | authenticated | PERMISSIVE | `is_staff_writer()` | `is_staff_writer()` |

### `cocurricular_dims`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `cocurricular_dims_delete` | DELETE | authenticated | PERMISSIVE | `is_staff_deleter()` | — |
| `cocurricular_dims_insert` | INSERT | authenticated | PERMISSIVE | — | `is_staff_writer()` |
| `cocurricular_dims_select` | SELECT | authenticated | PERMISSIVE | `is_staff()` | — |
| `cocurricular_dims_update` | UPDATE | authenticated | PERMISSIVE | `is_staff_writer()` | `is_staff_writer()` |

### `cocurricular_scores`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `cocurricular_scores_delete` | DELETE | authenticated | PERMISSIVE | `is_staff_deleter()` | — |
| `cocurricular_scores_insert` | INSERT | authenticated | PERMISSIVE | — | `is_staff_writer()` |
| `cocurricular_scores_select` | SELECT | authenticated | PERMISSIVE | `is_staff()` | — |
| `cocurricular_scores_update` | UPDATE | authenticated | PERMISSIVE | `is_staff_writer()` | `is_staff_writer()` |

### `graduation_checks`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `graduation_checks_delete` | DELETE | authenticated | PERMISSIVE | `is_staff_deleter()` | — |
| `graduation_checks_insert` | INSERT | authenticated | PERMISSIVE | — | `is_staff_writer()` |
| `graduation_checks_select` | SELECT | authenticated | PERMISSIVE | `is_staff()` | — |
| `graduation_checks_update` | UPDATE | authenticated | PERMISSIVE | `is_staff_writer()` | `is_staff_writer()` |

### `instruments`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `instruments_delete` | DELETE | authenticated | PERMISSIVE | `is_staff_deleter()` | — |
| `instruments_insert` | INSERT | authenticated | PERMISSIVE | — | `is_staff_writer()` |
| `instruments_select` | SELECT | authenticated | PERMISSIVE | `is_staff()` | — |
| `instruments_update` | UPDATE | authenticated | PERMISSIVE | `is_staff_writer()` | `is_staff_writer()` |

### `task_runs`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `task_runs_insert` | INSERT | authenticated | PERMISSIVE | — | `is_staff_deleter()` |
| `task_runs_select` | SELECT | authenticated | PERMISSIVE | `is_staff_deleter()` | — |

### `insight_logs`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `insight_logs_insert` | INSERT | authenticated | PERMISSIVE | — | `is_staff_deleter()` |
| `insight_logs_select` | SELECT | authenticated | PERMISSIVE | `is_staff_deleter()` | — |

### `school_settings`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `school_settings_select` | SELECT | authenticated | PERMISSIVE | `((entity_id IS NULL) OR (entity_id = current_entity_id()))` | — |
| `school_settings_update` | UPDATE | authenticated | PERMISSIVE | `has_any_role(ARRAY['developer'::app_role, 'admin'::app_role])` | `has_any_role(ARRAY['developer'::app_role, 'admin'::app_role])` |

### `student_pins`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `student_pins_select` | SELECT | authenticated | PERMISSIVE | `has_any_role(ARRAY['developer'::app_role, 'admin'::app_role, 'manager'::app_role])` | — |

### `inventory_movements`

| Policy | Command | Roles | Action | USING | WITH CHECK |
|--------|---------|-------|--------|-------|------------|
| `inventory_movements_insert` | INSERT | authenticated | PERMISSIVE | — | `is_staff_writer()` |
| `inventory_movements_select` | SELECT | authenticated | PERMISSIVE | `is_staff()` | — |
