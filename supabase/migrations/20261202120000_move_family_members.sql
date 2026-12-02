-- Move a student or a representative to another family of the same school.
--
-- The school sometimes registers a student or a representative under the wrong family. The edit
-- screens ("Editar Estudiante" / "Editar Representante") now offer a family picker; on save they
-- call these functions.
--
-- Rules
-- * The caller must be school staff (role 'school') of a school that both the current family
--   (or the student) and the target family belong to. Nothing crosses schools.
-- * Student: only students.family_id changes. Enrollments, balances, payment plans, individual
--   payments (payments.student_id) and grades hang from the student, so they follow it. Family
--   payments (payments.family_id, student_id NULL) and family credits stay with the old family.
-- * Representative: each family with representatives must keep exactly one primary
--   (enrollment, the planilla and the family name read representatives.is_primary).
--   - It arrives as primary only if the target family has no primary yet.
--   - If it was the primary of the old family, the oldest remaining representative there
--     becomes primary.

CREATE OR REPLACE FUNCTION public.move_student_to_family(_student_id uuid, _target_family_id uuid)
RETURNS void
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  _current_family_id uuid;
BEGIN
  SELECT s.family_id INTO _current_family_id
  FROM public.students s
  WHERE s.id = _student_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Estudiante no encontrado' USING ERRCODE = 'P0002';
  END IF;

  IF _current_family_id = _target_family_id THEN
    RETURN;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.student_schools ss
    JOIN public.family_schools fs ON fs.school_id = ss.school_id
    WHERE ss.student_id = _student_id
      AND fs.family_id = _target_family_id
      AND public.is_school_staff(ss.school_id)
  ) THEN
    RAISE EXCEPTION 'No autorizado para mover este estudiante a esa familia' USING ERRCODE = '42501';
  END IF;

  UPDATE public.students
  SET family_id = _target_family_id
  WHERE id = _student_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.move_representative_to_family(_representative_id uuid, _target_family_id uuid)
RETURNS void
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  _current_family_id uuid;
  _was_primary boolean;
  _target_has_primary boolean;
BEGIN
  SELECT r.family_id, COALESCE(r.is_primary, false) INTO _current_family_id, _was_primary
  FROM public.representatives r
  WHERE r.id = _representative_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Representante no encontrado' USING ERRCODE = 'P0002';
  END IF;

  IF _current_family_id = _target_family_id THEN
    RETURN;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.family_schools src
    JOIN public.family_schools dst ON dst.school_id = src.school_id
    WHERE src.family_id = _current_family_id
      AND dst.family_id = _target_family_id
      AND public.is_school_staff(src.school_id)
  ) THEN
    RAISE EXCEPTION 'No autorizado para mover este representante a esa familia' USING ERRCODE = '42501';
  END IF;

  -- Lock both families' representatives so two moves cannot leave two primaries.
  PERFORM 1 FROM public.representatives
  WHERE family_id IN (_current_family_id, _target_family_id)
  FOR UPDATE;

  SELECT EXISTS (
    SELECT 1 FROM public.representatives
    WHERE family_id = _target_family_id AND is_primary = true
  ) INTO _target_has_primary;

  UPDATE public.representatives
  SET family_id = _target_family_id,
      is_primary = NOT _target_has_primary
  WHERE id = _representative_id;

  IF _was_primary THEN
    UPDATE public.representatives
    SET is_primary = true
    WHERE id = (
      SELECT r.id FROM public.representatives r
      WHERE r.family_id = _current_family_id
      ORDER BY r.created_at, r.id
      LIMIT 1
    );
  END IF;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.move_student_to_family(uuid, uuid),
  public.move_representative_to_family(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.move_student_to_family(uuid, uuid),
  public.move_representative_to_family(uuid, uuid) TO authenticated, service_role;

COMMENT ON FUNCTION public.move_student_to_family(uuid, uuid) IS
  'Moves a student to another family of the same school (school staff only). Used by Editar Estudiante.';
COMMENT ON FUNCTION public.move_representative_to_family(uuid, uuid) IS
  'Moves a representative to another family of the same school, keeping one primary per family. Used by Editar Representante.';
