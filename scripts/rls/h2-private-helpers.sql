-- Private helpers for the H2 policy rewrite (part of migration 20261213120000).
-- Each returns the ids that belong to the CALLER (auth.uid()); none takes a user id.
-- SECURITY DEFINER so they read without RLS (that nested RLS was the H2 cost); STABLE so the
-- planner runs each once per statement inside "x IN (SELECT private.f())".
-- The private schema is not exposed by PostgREST (db_schema = public, graphql_public).

CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC;
GRANT USAGE ON SCHEMA private TO authenticated, service_role;

-- School staff (role 'school'): same rows as public.is_school_staff / user_shares_school.
CREATE OR REPLACE FUNCTION private.my_staff_school_ids()
 RETURNS SETOF uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' ROWS 5
AS $$
  SELECT ur.school_id FROM public.user_roles ur
  WHERE ur.user_id = auth.uid() AND ur.role = 'school' AND ur.school_id IS NOT NULL
$$;

-- Owners: same rows as public.is_school_owner(auth.uid(), _).
CREATE OR REPLACE FUNCTION private.my_owned_school_ids()
 RETURNS SETOF uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' ROWS 5
AS $$
  SELECT ur.school_id FROM public.user_roles ur
  WHERE ur.user_id = auth.uid() AND ur.role = 'school' AND ur.is_owner = true AND ur.school_id IS NOT NULL
$$;

-- Schools where a permission profile of the caller grants _key: public.user_has_permission.
CREATE OR REPLACE FUNCTION private.my_permission_school_ids(_key text)
 RETURNS SETOF uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' ROWS 5
AS $$
  SELECT sup.school_id
  FROM public.school_user_profiles sup
  JOIN public.permission_profile_items ppi ON ppi.profile_id = sup.profile_id
  WHERE sup.user_id = auth.uid() AND ppi.permission_key = _key
$$;

-- Same answer as public.has_permission(auth.uid(), _key): admin, owner of any school, or a
-- profile with the key in any school. payroll_can pairs it with is_school_staff(_school_id).
CREATE OR REPLACE FUNCTION private.has_permission(_key text)
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin')
    OR EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'school' AND is_owner = true)
    OR EXISTS (
      SELECT 1 FROM public.school_user_profiles sup
      JOIN public.permission_profile_items pi ON pi.profile_id = sup.profile_id
      WHERE sup.user_id = auth.uid() AND pi.permission_key = _key
    )
$$;

-- Families and students of the caller's schools (staff): user_has_school_access_to_family/_student.
CREATE OR REPLACE FUNCTION private.staff_family_ids()
 RETURNS SETOF uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' ROWS 500
AS $$
  SELECT fs.family_id
  FROM public.family_schools fs
  JOIN public.user_roles ur ON ur.school_id = fs.school_id
  WHERE ur.user_id = auth.uid() AND ur.role = 'school'
$$;

CREATE OR REPLACE FUNCTION private.staff_student_ids()
 RETURNS SETOF uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' ROWS 1000
AS $$
  SELECT ss.student_id
  FROM public.student_schools ss
  JOIN public.user_roles ur ON ur.school_id = ss.school_id
  WHERE ur.user_id = auth.uid() AND ur.role = 'school'
$$;

-- Teachers: the caller's own teacher rows. Those rows are always visible to their owner, so
-- reading them without RLS returns what the old EXISTS (... FROM teachers ...) saw.
CREATE OR REPLACE FUNCTION private.my_teacher_ids()
 RETURNS SETOF uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' ROWS 2
AS $$
  SELECT t.id FROM public.teachers t WHERE t.user_id = auth.uid()
$$;

-- Same rows as public.is_school_teacher.
CREATE OR REPLACE FUNCTION private.my_teacher_school_ids()
 RETURNS SETOF uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' ROWS 2
AS $$
  SELECT t.school_id FROM public.teachers t WHERE t.user_id = auth.uid()
$$;

-- Same rows as public.teacher_owns_assignment(auth.uid(), _).
CREATE OR REPLACE FUNCTION private.my_teacher_assignment_ids()
 RETURNS SETOF uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' ROWS 50
AS $$
  SELECT sta.id
  FROM public.subject_teacher_assignments sta
  JOIN public.teachers t ON t.id = sta.teacher_id
  WHERE t.user_id = auth.uid()
$$;

CREATE OR REPLACE FUNCTION private.my_teacher_assignments()
 RETURNS TABLE (id uuid, school_id uuid) LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' ROWS 50
AS $$
  SELECT sta.id, sta.school_id
  FROM public.subject_teacher_assignments sta
  JOIN public.teachers t ON t.id = sta.teacher_id
  WHERE t.user_id = auth.uid()
$$;

-- Same rows as public.teacher_can_view_student.
CREATE OR REPLACE FUNCTION private.my_teacher_student_ids()
 RETURNS SETOF uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' ROWS 1000
AS $$
  SELECT ss.student_id
  FROM public.student_schools ss
  JOIN public.teachers t ON t.school_id = ss.school_id
  WHERE t.user_id = auth.uid()
$$;

-- Representatives: the caller's own families, their schools, children and members. Always
-- visible to the caller ("Representatives can view their family / students / ..."), so this
-- matches the old nested EXISTS under RLS.
CREATE OR REPLACE FUNCTION private.my_family_ids()
 RETURNS SETOF uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' ROWS 2
AS $$
  SELECT f.id FROM public.families f WHERE f.user_id = auth.uid()
$$;

-- Same rows as public.is_school_family.
CREATE OR REPLACE FUNCTION private.my_family_school_ids()
 RETURNS SETOF uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' ROWS 2
AS $$
  SELECT fs.school_id
  FROM public.family_schools fs
  JOIN public.families f ON f.id = fs.family_id
  WHERE f.user_id = auth.uid()
$$;

-- Same rows as public.representative_owns_student(auth.uid(), _).
CREATE OR REPLACE FUNCTION private.my_children_ids()
 RETURNS SETOF uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' ROWS 5
AS $$
  SELECT s.id
  FROM public.students s
  JOIN public.families f ON f.id = s.family_id
  WHERE f.user_id = auth.uid()
$$;

CREATE OR REPLACE FUNCTION private.my_representative_ids()
 RETURNS SETOF uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' ROWS 5
AS $$
  SELECT r.id
  FROM public.representatives r
  JOIN public.families f ON f.id = r.family_id
  WHERE f.user_id = auth.uid()
$$;

-- Same rows as public.representative_child_in_assignment(auth.uid(), _).
CREATE OR REPLACE FUNCTION private.my_children_assignment_ids()
 RETURNS SETOF uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' ROWS 50
AS $$
  SELECT sta.id
  FROM public.subject_teacher_assignments sta
  JOIN public.enrollments e ON e.section_id = sta.section_id AND e.school_year_id = sta.school_year_id
  JOIN public.students s ON s.id = e.student_id
  JOIN public.families f ON f.id = s.family_id
  WHERE f.user_id = auth.uid()
$$;

-- Same rows as public.representative_child_in_gcrp_assignment(auth.uid(), _).
CREATE OR REPLACE FUNCTION private.my_children_gcrp_assignment_ids()
 RETURNS SETOF uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' ROWS 5
AS $$
  SELECT g.assignment_id
  FROM public.gcrp_assignment_students g
  JOIN public.students s ON s.id = g.student_id
  JOIN public.families f ON f.id = s.family_id
  WHERE f.user_id = auth.uid()
$$;

-- Same rows as public.teaches_my_children.
CREATE OR REPLACE FUNCTION private.my_children_teacher_ids()
 RETURNS SETOF uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' ROWS 20
AS $$
  SELECT sta.teacher_id
  FROM public.subject_teacher_assignments sta
  WHERE sta.id IN (SELECT private.my_children_assignment_ids())
$$;

DO $$
DECLARE fn regprocedure;
BEGIN
  FOR fn IN
    SELECT p.oid::regprocedure FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'private'
  LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon', fn);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated, service_role', fn);
  END LOOP;
END $$;
