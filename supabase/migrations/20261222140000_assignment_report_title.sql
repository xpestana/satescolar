-- Title an assignment's part of the primaria descriptive boleta, instead of the subject name.
-- Used by specialists who share a grade's subject (e.g. "1er Grado") with the class teacher: their
-- part of the boleta reads "Educación Física" rather than repeating "1er Grado".
-- NULL or blank = the subject name. Same RLS as the rest of the row.
ALTER TABLE public.subject_teacher_assignments
  ADD COLUMN IF NOT EXISTS report_title text;

ALTER TABLE public.subject_teacher_assignments
  DROP CONSTRAINT IF EXISTS subject_teacher_assignments_report_title_length;
ALTER TABLE public.subject_teacher_assignments
  ADD CONSTRAINT subject_teacher_assignments_report_title_length
  CHECK (report_title IS NULL OR char_length(report_title) <= 80);

COMMENT ON COLUMN public.subject_teacher_assignments.report_title IS
  'Título de esta parte en la boleta descriptiva de primaria; NULL = nombre del área.';
