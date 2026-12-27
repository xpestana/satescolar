-- Missing indexes (docs/RENDIMIENTO.md, H8). These tables were read whole, over and over, by the
-- app's filters and by RLS (production, 2026-12-27: enrollments 948 million rows read in 2.7 million
-- full scans, subject_teacher_assignments 543 million, families 392 million, teachers 334 million).
-- Only columns the app, the policies or a cascade filter by. Tables are small (6,000 rows at most),
-- so each index is built in milliseconds.

-- Who the user is: every representative and teacher policy starts here
CREATE INDEX IF NOT EXISTS families_user_id_idx ON public.families (user_id);
CREATE INDEX IF NOT EXISTS teachers_user_id_idx ON public.teachers (user_id);
CREATE INDEX IF NOT EXISTS teachers_school_id_idx ON public.teachers (school_id);
CREATE INDEX IF NOT EXISTS user_roles_school_id_idx ON public.user_roles (school_id, role);

-- Enrollments and teaching assignments
CREATE INDEX IF NOT EXISTS enrollments_section_id_idx ON public.enrollments (section_id, school_year_id);
CREATE INDEX IF NOT EXISTS enrollments_school_id_idx ON public.enrollments (school_id, student_id);
CREATE INDEX IF NOT EXISTS subject_teacher_assignments_school_year_idx
  ON public.subject_teacher_assignments (school_id, school_year_id);
CREATE INDEX IF NOT EXISTS subject_teacher_assignments_teacher_idx
  ON public.subject_teacher_assignments (teacher_id, school_year_id);
CREATE INDEX IF NOT EXISTS subject_teacher_assignments_section_idx
  ON public.subject_teacher_assignments (section_id, school_year_id);
CREATE INDEX IF NOT EXISTS subject_teacher_assignments_subject_idx
  ON public.subject_teacher_assignments (subject_id);

-- Grades: always read by assignment
CREATE INDEX IF NOT EXISTS student_grades_assignment_idx ON public.student_grades (assignment_id);
CREATE INDEX IF NOT EXISTS student_grades_plan_item_idx ON public.student_grades (evaluation_plan_item_id);
CREATE INDEX IF NOT EXISTS final_grades_assignment_idx ON public.final_grades (assignment_id, momento);
CREATE INDEX IF NOT EXISTS evaluation_plan_items_assignment_idx
  ON public.evaluation_plan_items (assignment_id, momento);
CREATE INDEX IF NOT EXISTS primary_grade_indicators_school_idx ON public.primary_grade_indicators (school_id);
CREATE INDEX IF NOT EXISTS primary_grade_indicators_area_idx ON public.primary_grade_indicators (area_id);
CREATE INDEX IF NOT EXISTS preschool_final_indicator_grades_assignment_idx
  ON public.preschool_final_indicator_grades (assignment_id);
CREATE INDEX IF NOT EXISTS primary_final_reports_assignment_idx ON public.primary_final_reports (assignment_id);

-- Payments of a student or a family (representative's view, cascades)
CREATE INDEX IF NOT EXISTS payments_student_id_idx ON public.payments (student_id);
CREATE INDEX IF NOT EXISTS payments_family_id_idx ON public.payments (family_id);
CREATE INDEX IF NOT EXISTS student_payment_plans_plan_idx ON public.student_payment_plans (plan_id);

CREATE INDEX IF NOT EXISTS attendance_tokens_school_id_idx ON public.attendance_tokens (school_id);
CREATE INDEX IF NOT EXISTS classroom_access_codes_school_year_idx
  ON public.classroom_access_codes (school_id, school_year_id);
