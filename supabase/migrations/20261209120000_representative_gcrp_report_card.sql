-- GCRP on the representative's report card (boleta de secundaria).
--
-- A GCRP assignment has no section: its students are listed in gcrp_assignment_students.
-- representative_child_in_assignment() only matches by section, so a representative could not
-- read their child's GCRP assignment, its link row, nor (through the final_grades policy, which
-- looks up the assignment's school year under the caller's RLS) its grades.
--
-- These policies are read-only and scoped to the representative's own children. Grade
-- visibility is still decided by representative_can_view_grades() on final_grades.

CREATE OR REPLACE FUNCTION public.representative_owns_student(_user_id uuid, _student_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM students s
    JOIN families f ON f.id = s.family_id
    WHERE s.id = _student_id AND f.user_id = _user_id
  );
$$;

CREATE OR REPLACE FUNCTION public.representative_child_in_gcrp_assignment(_user_id uuid, _assignment_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM gcrp_assignment_students g
    JOIN students s ON s.id = g.student_id
    JOIN families f ON f.id = s.family_id
    WHERE g.assignment_id = _assignment_id AND f.user_id = _user_id
  );
$$;

REVOKE ALL ON FUNCTION public.representative_owns_student(uuid, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.representative_child_in_gcrp_assignment(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.representative_owns_student(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.representative_child_in_gcrp_assignment(uuid, uuid) TO authenticated;

-- Only the child's own link rows: classmates in the group stay hidden.
DROP POLICY IF EXISTS "Representatives view their children gcrp links" ON public.gcrp_assignment_students;
CREATE POLICY "Representatives view their children gcrp links"
  ON public.gcrp_assignment_students FOR SELECT TO authenticated
  USING (public.representative_owns_student((SELECT auth.uid()), student_id));

DROP POLICY IF EXISTS "Representatives view their children gcrp assignments" ON public.subject_teacher_assignments;
CREATE POLICY "Representatives view their children gcrp assignments"
  ON public.subject_teacher_assignments FOR SELECT TO authenticated
  USING (
    section_id IS NULL
    AND public.representative_child_in_gcrp_assignment((SELECT auth.uid()), id)
  );
