-- H2 (docs/RENDIMIENTO.md) and the S4 redesign (docs/PENDIENTES.md §0).
--
-- H2  Row-level security cost. Policies asked "is this user a teacher / a representative?" with
--     EXISTS (... FROM teachers / families / students ...). Those subqueries ran under their own
--     table's RLS, whose policies called helpers on every row, so one query on schools read
--     20,000+ blocks (the whole database is ~5,500). Helpers such as is_school_staff(school_id) or
--     is_admin() were also called once per row.
--     Now every such check is "x IN (SELECT private.<ids of the caller>())": each set is computed
--     once per statement, without nested RLS, and is_admin() / auth.uid() are wrapped in
--     (SELECT ...) so they run once.
-- S4  No policy passes auth.uid() to a helper that takes a user id any more, and authenticated
--     loses EXECUTE on those helpers (has_role, has_permission, is_school_owner, ...): a signed-in
--     user could ask them about any other user. service_role keeps EXECUTE
--     (send-withholding-voucher calls has_permission with the service key); definer functions
--     that call them (is_admin, has_permission, teaches_my_children) run as their owner.
--
-- Who sees or writes what does not change:
--   * Each private helper returns the same rows as the helper or subquery it replaces, for the
--     caller (bodies side by side below). The old nested subqueries read under RLS, but the rows
--     they matched (the caller's own teacher row, family, children, assignments) are always
--     visible to the caller, so reading them without RLS gives the same answer
--     (docs/RENDIMIENTO.md §8.2).
--   * Policies keep name, command, roles, PERMISSIVE and WITH CHECK. RESTRICTIVE policies
--     (module_gate_*) are untouched.
--   * Checked before applying: scripts/sql/20261213120000-equivalence.sql evaluates every old and
--     new expression row by row as 125 real users (all staff and admins, 25 teachers,
--     representatives with GCRP, classroom work or several schools plus 20 more, anon):
--     60,375 checks, 0 differences. The dry run (scripts/sql/20261213120000-dry-run.*) gave the
--     same result in 19 allowed/forbidden write probes. Then the access matrix before/after (§8.3).
--
-- The policy part is generated from the live policies by scripts/rls/h2-policy-rewrite.mjs; the
-- helpers are scripts/rls/h2-private-helpers.sql. Do not edit one without the other.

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

-- payroll_can: same answer, without passing auth.uid() to has_permission.
CREATE OR REPLACE FUNCTION public.payroll_can(_school_id uuid, _key text)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  SELECT public.is_admin()
    OR (public.is_school_staff(_school_id) AND private.has_permission(_key))
$function$;

-- ===== Policies (generated) =====
DROP POLICY "Admins can manage all attendance" ON public."attendance_records";
CREATE POLICY "Admins can manage all attendance" ON public."attendance_records" AS PERMISSIVE FOR ALL TO "authenticated"
  USING (( SELECT is_admin() AS is_admin))
  WITH CHECK (( SELECT is_admin() AS is_admin));

DROP POLICY "School users can view their attendance" ON public."attendance_records";
CREATE POLICY "School users can view their attendance" ON public."attendance_records" AS PERMISSIVE FOR SELECT TO "authenticated"
  USING ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "teachers_can_insert_manual_attendance" ON public."attendance_records";
CREATE POLICY "teachers_can_insert_manual_attendance" ON public."attendance_records" AS PERMISSIVE FOR INSERT TO "authenticated"
  WITH CHECK (((record_type = 'manual'::text) AND (school_id = ( SELECT x.school_id FROM private.my_teacher_school_ids() x(school_id) LIMIT 1))));

DROP POLICY "teachers_can_select_manual_attendance" ON public."attendance_records";
CREATE POLICY "teachers_can_select_manual_attendance" ON public."attendance_records" AS PERMISSIVE FOR SELECT TO "authenticated"
  USING (((school_id = ( SELECT x.school_id FROM private.my_teacher_school_ids() x(school_id) LIMIT 1)) AND (entity_type = 'student'::text) AND (record_type = 'manual'::text)));

DROP POLICY "teachers_can_update_manual_attendance" ON public."attendance_records";
CREATE POLICY "teachers_can_update_manual_attendance" ON public."attendance_records" AS PERMISSIVE FOR UPDATE TO "authenticated"
  USING (((record_type = 'manual'::text) AND (school_id = ( SELECT x.school_id FROM private.my_teacher_school_ids() x(school_id) LIMIT 1))));

DROP POLICY "Admins can manage all tokens" ON public."attendance_tokens";
CREATE POLICY "Admins can manage all tokens" ON public."attendance_tokens" AS PERMISSIVE FOR ALL TO "authenticated"
  USING (( SELECT is_admin() AS is_admin))
  WITH CHECK (( SELECT is_admin() AS is_admin));

DROP POLICY "Representatives can view their tokens" ON public."attendance_tokens";
CREATE POLICY "Representatives can view their tokens" ON public."attendance_tokens" AS PERMISSIVE FOR SELECT TO "authenticated"
  USING ((((entity_type = 'representative'::text) AND ((attendance_tokens.entity_id IN ( SELECT private.my_representative_ids())))) OR ((entity_type = 'student'::text) AND ((attendance_tokens.entity_id IN ( SELECT private.my_children_ids()))))));

DROP POLICY "School users can view their tokens" ON public."attendance_tokens";
CREATE POLICY "School users can view their tokens" ON public."attendance_tokens" AS PERMISSIVE FOR SELECT TO "authenticated"
  USING ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "Teachers can view their tokens" ON public."attendance_tokens";
CREATE POLICY "Teachers can view their tokens" ON public."attendance_tokens" AS PERMISSIVE FOR SELECT TO "authenticated"
  USING (((entity_type = 'teacher'::text) AND ((attendance_tokens.entity_id IN ( SELECT private.my_teacher_ids())))));

DROP POLICY "Teachers can view boleta templates" ON public."boleta_templates";
CREATE POLICY "Teachers can view boleta templates" ON public."boleta_templates" AS PERMISSIVE FOR SELECT TO "authenticated"
  USING ((school_id IN ( SELECT private.my_teacher_school_ids())));

DROP POLICY "school_boleta_templates_all" ON public."boleta_templates";
CREATE POLICY "school_boleta_templates_all" ON public."boleta_templates" AS PERMISSIVE FOR ALL TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())))
  WITH CHECK ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "Representatives can view carnet config" ON public."carnet_config";
CREATE POLICY "Representatives can view carnet config" ON public."carnet_config" AS PERMISSIVE FOR SELECT TO public
  USING (((carnet_config.school_id IN ( SELECT private.my_family_school_ids()))));

DROP POLICY "School users can insert their carnet config" ON public."carnet_config";
CREATE POLICY "School users can insert their carnet config" ON public."carnet_config" AS PERMISSIVE FOR INSERT TO public
  WITH CHECK ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "School users can update their carnet config" ON public."carnet_config";
CREATE POLICY "School users can update their carnet config" ON public."carnet_config" AS PERMISSIVE FOR UPDATE TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "School users can view their carnet config" ON public."carnet_config";
CREATE POLICY "School users can view their carnet config" ON public."carnet_config" AS PERMISSIVE FOR SELECT TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "Teachers can view their school carnet config" ON public."carnet_config";
CREATE POLICY "Teachers can view their school carnet config" ON public."carnet_config" AS PERMISSIVE FOR SELECT TO "authenticated"
  USING (((carnet_config.school_id IN ( SELECT private.my_teacher_school_ids()))));

DROP POLICY "Admins can manage all access codes" ON public."classroom_access_codes";
CREATE POLICY "Admins can manage all access codes" ON public."classroom_access_codes" AS PERMISSIVE FOR ALL TO public
  USING (( SELECT is_admin() AS is_admin))
  WITH CHECK (( SELECT is_admin() AS is_admin));

DROP POLICY "Representatives can view their children access codes" ON public."classroom_access_codes";
CREATE POLICY "Representatives can view their children access codes" ON public."classroom_access_codes" AS PERMISSIVE FOR SELECT TO "authenticated"
  USING (((classroom_access_codes.student_id IN ( SELECT private.my_children_ids()))));

DROP POLICY "Reps can view their children access codes" ON public."classroom_access_codes";
CREATE POLICY "Reps can view their children access codes" ON public."classroom_access_codes" AS PERMISSIVE FOR SELECT TO public
  USING (((classroom_access_codes.student_id IN ( SELECT private.my_children_ids()))));

DROP POLICY "School users can manage access codes" ON public."classroom_access_codes";
CREATE POLICY "School users can manage access codes" ON public."classroom_access_codes" AS PERMISSIVE FOR ALL TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())))
  WITH CHECK ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "Admins can manage all access logs" ON public."classroom_access_log";
CREATE POLICY "Admins can manage all access logs" ON public."classroom_access_log" AS PERMISSIVE FOR ALL TO public
  USING (( SELECT is_admin() AS is_admin))
  WITH CHECK (( SELECT is_admin() AS is_admin));

DROP POLICY "Authenticated users can insert access logs" ON public."classroom_access_log";
CREATE POLICY "Authenticated users can insert access logs" ON public."classroom_access_log" AS PERMISSIVE FOR INSERT TO public
  WITH CHECK ((( SELECT auth.uid() AS uid) = user_id));

DROP POLICY "School users can view access logs" ON public."classroom_access_log";
CREATE POLICY "School users can view access logs" ON public."classroom_access_log" AS PERMISSIVE FOR SELECT TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "Admins can manage all activities" ON public."classroom_activities";
CREATE POLICY "Admins can manage all activities" ON public."classroom_activities" AS PERMISSIVE FOR ALL TO public
  USING (( SELECT is_admin() AS is_admin))
  WITH CHECK (( SELECT is_admin() AS is_admin));

DROP POLICY "School users can manage activities" ON public."classroom_activities";
CREATE POLICY "School users can manage activities" ON public."classroom_activities" AS PERMISSIVE FOR ALL TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())))
  WITH CHECK ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "Students and reps can view published activities" ON public."classroom_activities";
CREATE POLICY "Students and reps can view published activities" ON public."classroom_activities" AS PERMISSIVE FOR SELECT TO public
  USING (((status = 'published'::text) AND (assignment_id IN ( SELECT private.my_children_assignment_ids()))));

DROP POLICY "Teachers can manage their activities" ON public."classroom_activities";
CREATE POLICY "Teachers can manage their activities" ON public."classroom_activities" AS PERMISSIVE FOR ALL TO public
  USING ((assignment_id IN ( SELECT private.my_teacher_assignment_ids())))
  WITH CHECK ((assignment_id IN ( SELECT private.my_teacher_assignment_ids())));

DROP POLICY "Admins can manage all activity attachments" ON public."classroom_activity_attachments";
CREATE POLICY "Admins can manage all activity attachments" ON public."classroom_activity_attachments" AS PERMISSIVE FOR ALL TO public
  USING (( SELECT is_admin() AS is_admin))
  WITH CHECK (( SELECT is_admin() AS is_admin));

DROP POLICY "School users can manage activity attachments" ON public."classroom_activity_attachments";
CREATE POLICY "School users can manage activity attachments" ON public."classroom_activity_attachments" AS PERMISSIVE FOR ALL TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())))
  WITH CHECK ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "Students and reps can view activity attachments" ON public."classroom_activity_attachments";
CREATE POLICY "Students and reps can view activity attachments" ON public."classroom_activity_attachments" AS PERMISSIVE FOR SELECT TO public
  USING ((EXISTS ( SELECT 1
   FROM classroom_activities a
  WHERE ((a.id = classroom_activity_attachments.activity_id) AND (a.status = 'published'::text) AND (a.assignment_id IN ( SELECT private.my_children_assignment_ids()))))));

DROP POLICY "Teachers can manage activity attachments" ON public."classroom_activity_attachments";
CREATE POLICY "Teachers can manage activity attachments" ON public."classroom_activity_attachments" AS PERMISSIVE FOR ALL TO public
  USING ((EXISTS ( SELECT 1
   FROM classroom_activities a
  WHERE ((a.id = classroom_activity_attachments.activity_id) AND (a.assignment_id IN ( SELECT private.my_teacher_assignment_ids()))))))
  WITH CHECK ((EXISTS ( SELECT 1
   FROM classroom_activities a
  WHERE ((a.id = classroom_activity_attachments.activity_id) AND (a.assignment_id IN ( SELECT private.my_teacher_assignment_ids()))))));

DROP POLICY "Admins can manage all comments" ON public."classroom_comments";
CREATE POLICY "Admins can manage all comments" ON public."classroom_comments" AS PERMISSIVE FOR ALL TO public
  USING (( SELECT is_admin() AS is_admin))
  WITH CHECK (( SELECT is_admin() AS is_admin));

DROP POLICY "School users can manage comments" ON public."classroom_comments";
CREATE POLICY "School users can manage comments" ON public."classroom_comments" AS PERMISSIVE FOR ALL TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())))
  WITH CHECK ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "Students can view private comments targeted to them" ON public."classroom_comments";
CREATE POLICY "Students can view private comments targeted to them" ON public."classroom_comments" AS PERMISSIVE FOR SELECT TO public
  USING ((is_private AND (target_student_id IS NOT NULL) AND ((classroom_comments.target_student_id IN ( SELECT private.my_children_ids())))));

DROP POLICY "Students can view public comments on their assignments" ON public."classroom_comments";
CREATE POLICY "Students can view public comments on their assignments" ON public."classroom_comments" AS PERMISSIVE FOR SELECT TO public
  USING (((NOT is_private) AND (((post_id IS NOT NULL) AND (EXISTS ( SELECT 1
   FROM classroom_posts p
  WHERE ((p.id = classroom_comments.post_id) AND (p.assignment_id IN ( SELECT private.my_children_assignment_ids())))))) OR ((activity_id IS NOT NULL) AND (EXISTS ( SELECT 1
   FROM classroom_activities a
  WHERE ((a.id = classroom_comments.activity_id) AND (a.assignment_id IN ( SELECT private.my_children_assignment_ids())))))))));

DROP POLICY "Teachers can manage comments on their content" ON public."classroom_comments";
CREATE POLICY "Teachers can manage comments on their content" ON public."classroom_comments" AS PERMISSIVE FOR ALL TO public
  USING ((((post_id IS NOT NULL) AND (EXISTS ( SELECT 1
   FROM classroom_posts p
  WHERE ((p.id = classroom_comments.post_id) AND (p.assignment_id IN ( SELECT private.my_teacher_assignment_ids())))))) OR ((activity_id IS NOT NULL) AND (EXISTS ( SELECT 1
   FROM classroom_activities a
  WHERE ((a.id = classroom_comments.activity_id) AND (a.assignment_id IN ( SELECT private.my_teacher_assignment_ids()))))))))
  WITH CHECK ((((post_id IS NOT NULL) AND (EXISTS ( SELECT 1
   FROM classroom_posts p
  WHERE ((p.id = classroom_comments.post_id) AND (p.assignment_id IN ( SELECT private.my_teacher_assignment_ids())))))) OR ((activity_id IS NOT NULL) AND (EXISTS ( SELECT 1
   FROM classroom_activities a
  WHERE ((a.id = classroom_comments.activity_id) AND (a.assignment_id IN ( SELECT private.my_teacher_assignment_ids()))))))));

DROP POLICY "Users can manage their own comments" ON public."classroom_comments";
CREATE POLICY "Users can manage their own comments" ON public."classroom_comments" AS PERMISSIVE FOR ALL TO public
  USING ((author_id = ( SELECT auth.uid() AS uid)))
  WITH CHECK ((author_id = ( SELECT auth.uid() AS uid)));

DROP POLICY "Admins can manage all classroom config" ON public."classroom_config";
CREATE POLICY "Admins can manage all classroom config" ON public."classroom_config" AS PERMISSIVE FOR ALL TO public
  USING (( SELECT is_admin() AS is_admin))
  WITH CHECK (( SELECT is_admin() AS is_admin));

DROP POLICY "School users can manage classroom config" ON public."classroom_config";
CREATE POLICY "School users can manage classroom config" ON public."classroom_config" AS PERMISSIVE FOR ALL TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())))
  WITH CHECK ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "Students can view their classroom config" ON public."classroom_config";
CREATE POLICY "Students can view their classroom config" ON public."classroom_config" AS PERMISSIVE FOR SELECT TO public
  USING (((assignment_id IN ( SELECT private.my_children_assignment_ids())) OR ((classroom_config.assignment_id IN ( SELECT private.my_children_assignment_ids())))));

DROP POLICY "Teachers can manage their classroom config" ON public."classroom_config";
CREATE POLICY "Teachers can manage their classroom config" ON public."classroom_config" AS PERMISSIVE FOR ALL TO public
  USING ((assignment_id IN ( SELECT private.my_teacher_assignment_ids())))
  WITH CHECK ((assignment_id IN ( SELECT private.my_teacher_assignment_ids())));

DROP POLICY "Admins can manage all events" ON public."classroom_events";
CREATE POLICY "Admins can manage all events" ON public."classroom_events" AS PERMISSIVE FOR ALL TO public
  USING (( SELECT is_admin() AS is_admin))
  WITH CHECK (( SELECT is_admin() AS is_admin));

DROP POLICY "School users can manage events" ON public."classroom_events";
CREATE POLICY "School users can manage events" ON public."classroom_events" AS PERMISSIVE FOR ALL TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())))
  WITH CHECK ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "Students and reps can view events" ON public."classroom_events";
CREATE POLICY "Students and reps can view events" ON public."classroom_events" AS PERMISSIVE FOR SELECT TO public
  USING ((assignment_id IN ( SELECT private.my_children_assignment_ids())));

DROP POLICY "Teachers can manage their events" ON public."classroom_events";
CREATE POLICY "Teachers can manage their events" ON public."classroom_events" AS PERMISSIVE FOR ALL TO public
  USING ((assignment_id IN ( SELECT private.my_teacher_assignment_ids())))
  WITH CHECK ((assignment_id IN ( SELECT private.my_teacher_assignment_ids())));

DROP POLICY "Admins can manage all notifications" ON public."classroom_notifications";
CREATE POLICY "Admins can manage all notifications" ON public."classroom_notifications" AS PERMISSIVE FOR ALL TO public
  USING (( SELECT is_admin() AS is_admin))
  WITH CHECK (( SELECT is_admin() AS is_admin));

DROP POLICY "School users can insert notifications" ON public."classroom_notifications";
CREATE POLICY "School users can insert notifications" ON public."classroom_notifications" AS PERMISSIVE FOR INSERT TO public
  WITH CHECK ((((school_id IN ( SELECT private.my_staff_school_ids())) OR (school_id IN ( SELECT private.my_teacher_school_ids()))) OR ( SELECT is_admin() AS is_admin)));

DROP POLICY "Users can update their own notifications" ON public."classroom_notifications";
CREATE POLICY "Users can update their own notifications" ON public."classroom_notifications" AS PERMISSIVE FOR UPDATE TO public
  USING ((recipient_id = ( SELECT auth.uid() AS uid)));

DROP POLICY "Users can view their own notifications" ON public."classroom_notifications";
CREATE POLICY "Users can view their own notifications" ON public."classroom_notifications" AS PERMISSIVE FOR SELECT TO public
  USING ((recipient_id = ( SELECT auth.uid() AS uid)));

DROP POLICY "Admins can manage all post attachments" ON public."classroom_post_attachments";
CREATE POLICY "Admins can manage all post attachments" ON public."classroom_post_attachments" AS PERMISSIVE FOR ALL TO public
  USING (( SELECT is_admin() AS is_admin))
  WITH CHECK (( SELECT is_admin() AS is_admin));

DROP POLICY "School users can manage post attachments" ON public."classroom_post_attachments";
CREATE POLICY "School users can manage post attachments" ON public."classroom_post_attachments" AS PERMISSIVE FOR ALL TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())))
  WITH CHECK ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "Students and reps can view post attachments" ON public."classroom_post_attachments";
CREATE POLICY "Students and reps can view post attachments" ON public."classroom_post_attachments" AS PERMISSIVE FOR SELECT TO public
  USING ((EXISTS ( SELECT 1
   FROM classroom_posts p
  WHERE ((p.id = classroom_post_attachments.post_id) AND (p.status = 'published'::text) AND (p.assignment_id IN ( SELECT private.my_children_assignment_ids()))))));

DROP POLICY "Teachers can manage post attachments" ON public."classroom_post_attachments";
CREATE POLICY "Teachers can manage post attachments" ON public."classroom_post_attachments" AS PERMISSIVE FOR ALL TO public
  USING ((EXISTS ( SELECT 1
   FROM classroom_posts p
  WHERE ((p.id = classroom_post_attachments.post_id) AND (p.assignment_id IN ( SELECT private.my_teacher_assignment_ids()))))))
  WITH CHECK ((EXISTS ( SELECT 1
   FROM classroom_posts p
  WHERE ((p.id = classroom_post_attachments.post_id) AND (p.assignment_id IN ( SELECT private.my_teacher_assignment_ids()))))));

DROP POLICY "Admins can manage all posts" ON public."classroom_posts";
CREATE POLICY "Admins can manage all posts" ON public."classroom_posts" AS PERMISSIVE FOR ALL TO public
  USING (( SELECT is_admin() AS is_admin))
  WITH CHECK (( SELECT is_admin() AS is_admin));

DROP POLICY "School users can manage posts" ON public."classroom_posts";
CREATE POLICY "School users can manage posts" ON public."classroom_posts" AS PERMISSIVE FOR ALL TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())))
  WITH CHECK ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "Students and reps can view published posts" ON public."classroom_posts";
CREATE POLICY "Students and reps can view published posts" ON public."classroom_posts" AS PERMISSIVE FOR SELECT TO public
  USING (((status = 'published'::text) AND (assignment_id IN ( SELECT private.my_children_assignment_ids()))));

DROP POLICY "Teachers can manage their posts" ON public."classroom_posts";
CREATE POLICY "Teachers can manage their posts" ON public."classroom_posts" AS PERMISSIVE FOR ALL TO public
  USING ((assignment_id IN ( SELECT private.my_teacher_assignment_ids())))
  WITH CHECK ((assignment_id IN ( SELECT private.my_teacher_assignment_ids())));

DROP POLICY "Admins can manage all reactions" ON public."classroom_reactions";
CREATE POLICY "Admins can manage all reactions" ON public."classroom_reactions" AS PERMISSIVE FOR ALL TO public
  USING (( SELECT is_admin() AS is_admin))
  WITH CHECK (( SELECT is_admin() AS is_admin));

DROP POLICY "Representatives can view reactions on child assignments" ON public."classroom_reactions";
CREATE POLICY "Representatives can view reactions on child assignments" ON public."classroom_reactions" AS PERMISSIVE FOR SELECT TO public
  USING ((((post_id IS NOT NULL) AND (EXISTS ( SELECT 1
   FROM classroom_posts p
  WHERE ((p.id = classroom_reactions.post_id) AND (p.assignment_id IN ( SELECT private.my_children_assignment_ids())))))) OR ((activity_id IS NOT NULL) AND (EXISTS ( SELECT 1
   FROM classroom_activities a
  WHERE ((a.id = classroom_reactions.activity_id) AND (a.assignment_id IN ( SELECT private.my_children_assignment_ids()))))))));

DROP POLICY "School users can manage reactions" ON public."classroom_reactions";
CREATE POLICY "School users can manage reactions" ON public."classroom_reactions" AS PERMISSIVE FOR ALL TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())))
  WITH CHECK ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "Teachers can manage reactions on their content" ON public."classroom_reactions";
CREATE POLICY "Teachers can manage reactions on their content" ON public."classroom_reactions" AS PERMISSIVE FOR ALL TO public
  USING ((((post_id IS NOT NULL) AND (EXISTS ( SELECT 1
   FROM classroom_posts p
  WHERE ((p.id = classroom_reactions.post_id) AND (p.assignment_id IN ( SELECT private.my_teacher_assignment_ids())))))) OR ((activity_id IS NOT NULL) AND (EXISTS ( SELECT 1
   FROM classroom_activities a
  WHERE ((a.id = classroom_reactions.activity_id) AND (a.assignment_id IN ( SELECT private.my_teacher_assignment_ids()))))))))
  WITH CHECK ((((post_id IS NOT NULL) AND (EXISTS ( SELECT 1
   FROM classroom_posts p
  WHERE ((p.id = classroom_reactions.post_id) AND (p.assignment_id IN ( SELECT private.my_teacher_assignment_ids())))))) OR ((activity_id IS NOT NULL) AND (EXISTS ( SELECT 1
   FROM classroom_activities a
  WHERE ((a.id = classroom_reactions.activity_id) AND (a.assignment_id IN ( SELECT private.my_teacher_assignment_ids()))))))));

DROP POLICY "Users can manage their own reactions" ON public."classroom_reactions";
CREATE POLICY "Users can manage their own reactions" ON public."classroom_reactions" AS PERMISSIVE FOR ALL TO public
  USING ((author_id = ( SELECT auth.uid() AS uid)))
  WITH CHECK ((author_id = ( SELECT auth.uid() AS uid)));

DROP POLICY "Admins can manage all rubric criteria" ON public."classroom_rubric_criteria";
CREATE POLICY "Admins can manage all rubric criteria" ON public."classroom_rubric_criteria" AS PERMISSIVE FOR ALL TO public
  USING (( SELECT is_admin() AS is_admin))
  WITH CHECK (( SELECT is_admin() AS is_admin));

DROP POLICY "School users can manage rubric criteria" ON public."classroom_rubric_criteria";
CREATE POLICY "School users can manage rubric criteria" ON public."classroom_rubric_criteria" AS PERMISSIVE FOR ALL TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())))
  WITH CHECK ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "Students and reps can view rubric criteria" ON public."classroom_rubric_criteria";
CREATE POLICY "Students and reps can view rubric criteria" ON public."classroom_rubric_criteria" AS PERMISSIVE FOR SELECT TO public
  USING ((EXISTS ( SELECT 1
   FROM (classroom_rubrics r
     JOIN classroom_activities a ON ((a.id = r.activity_id)))
  WHERE ((r.id = classroom_rubric_criteria.rubric_id) AND (a.status = 'published'::text) AND (a.assignment_id IN ( SELECT private.my_children_assignment_ids()))))));

DROP POLICY "Teachers can manage rubric criteria" ON public."classroom_rubric_criteria";
CREATE POLICY "Teachers can manage rubric criteria" ON public."classroom_rubric_criteria" AS PERMISSIVE FOR ALL TO public
  USING ((EXISTS ( SELECT 1
   FROM (classroom_rubrics r
     JOIN classroom_activities a ON ((a.id = r.activity_id)))
  WHERE ((r.id = classroom_rubric_criteria.rubric_id) AND (a.assignment_id IN ( SELECT private.my_teacher_assignment_ids()))))))
  WITH CHECK ((EXISTS ( SELECT 1
   FROM (classroom_rubrics r
     JOIN classroom_activities a ON ((a.id = r.activity_id)))
  WHERE ((r.id = classroom_rubric_criteria.rubric_id) AND (a.assignment_id IN ( SELECT private.my_teacher_assignment_ids()))))));

DROP POLICY "Admins can manage all rubrics" ON public."classroom_rubrics";
CREATE POLICY "Admins can manage all rubrics" ON public."classroom_rubrics" AS PERMISSIVE FOR ALL TO public
  USING (( SELECT is_admin() AS is_admin))
  WITH CHECK (( SELECT is_admin() AS is_admin));

DROP POLICY "School users can manage rubrics" ON public."classroom_rubrics";
CREATE POLICY "School users can manage rubrics" ON public."classroom_rubrics" AS PERMISSIVE FOR ALL TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())))
  WITH CHECK ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "Students and reps can view rubrics" ON public."classroom_rubrics";
CREATE POLICY "Students and reps can view rubrics" ON public."classroom_rubrics" AS PERMISSIVE FOR SELECT TO public
  USING ((EXISTS ( SELECT 1
   FROM classroom_activities a
  WHERE ((a.id = classroom_rubrics.activity_id) AND (a.status = 'published'::text) AND (a.assignment_id IN ( SELECT private.my_children_assignment_ids()))))));

DROP POLICY "Teachers can manage their rubrics" ON public."classroom_rubrics";
CREATE POLICY "Teachers can manage their rubrics" ON public."classroom_rubrics" AS PERMISSIVE FOR ALL TO public
  USING ((EXISTS ( SELECT 1
   FROM classroom_activities a
  WHERE ((a.id = classroom_rubrics.activity_id) AND (a.assignment_id IN ( SELECT private.my_teacher_assignment_ids()))))))
  WITH CHECK ((EXISTS ( SELECT 1
   FROM classroom_activities a
  WHERE ((a.id = classroom_rubrics.activity_id) AND (a.assignment_id IN ( SELECT private.my_teacher_assignment_ids()))))));

DROP POLICY "Admins can manage all submission attachments" ON public."classroom_submission_attachments";
CREATE POLICY "Admins can manage all submission attachments" ON public."classroom_submission_attachments" AS PERMISSIVE FOR ALL TO public
  USING (( SELECT is_admin() AS is_admin))
  WITH CHECK (( SELECT is_admin() AS is_admin));

DROP POLICY "School users can view submission attachments" ON public."classroom_submission_attachments";
CREATE POLICY "School users can view submission attachments" ON public."classroom_submission_attachments" AS PERMISSIVE FOR ALL TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())))
  WITH CHECK ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "Submission owners can manage their attachments" ON public."classroom_submission_attachments";
CREATE POLICY "Submission owners can manage their attachments" ON public."classroom_submission_attachments" AS PERMISSIVE FOR ALL TO public
  USING ((EXISTS ( SELECT 1 FROM classroom_submissions sub WHERE ((sub.id = classroom_submission_attachments.submission_id) AND (sub.student_id IN ( SELECT private.my_children_ids()))))))
  WITH CHECK ((EXISTS ( SELECT 1 FROM classroom_submissions sub WHERE ((sub.id = classroom_submission_attachments.submission_id) AND (sub.student_id IN ( SELECT private.my_children_ids()))))));

DROP POLICY "Teachers can view submission attachments" ON public."classroom_submission_attachments";
CREATE POLICY "Teachers can view submission attachments" ON public."classroom_submission_attachments" AS PERMISSIVE FOR SELECT TO public
  USING ((EXISTS ( SELECT 1
   FROM (classroom_submissions sub
     JOIN classroom_activities a ON ((a.id = sub.activity_id)))
  WHERE ((sub.id = classroom_submission_attachments.submission_id) AND (a.assignment_id IN ( SELECT private.my_teacher_assignment_ids()))))));

DROP POLICY "Admins can manage all submissions" ON public."classroom_submissions";
CREATE POLICY "Admins can manage all submissions" ON public."classroom_submissions" AS PERMISSIVE FOR ALL TO public
  USING (( SELECT is_admin() AS is_admin))
  WITH CHECK (( SELECT is_admin() AS is_admin));

DROP POLICY "Reps can view their children submissions" ON public."classroom_submissions";
CREATE POLICY "Reps can view their children submissions" ON public."classroom_submissions" AS PERMISSIVE FOR SELECT TO public
  USING (((classroom_submissions.student_id IN ( SELECT private.my_children_ids()))));

DROP POLICY "School users can manage submissions" ON public."classroom_submissions";
CREATE POLICY "School users can manage submissions" ON public."classroom_submissions" AS PERMISSIVE FOR ALL TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())))
  WITH CHECK ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "Students can manage their own submissions" ON public."classroom_submissions";
CREATE POLICY "Students can manage their own submissions" ON public."classroom_submissions" AS PERMISSIVE FOR ALL TO public
  USING (((classroom_submissions.student_id IN ( SELECT private.my_children_ids()))))
  WITH CHECK (((classroom_submissions.student_id IN ( SELECT private.my_children_ids()))));

DROP POLICY "Teachers can manage submissions for their activities" ON public."classroom_submissions";
CREATE POLICY "Teachers can manage submissions for their activities" ON public."classroom_submissions" AS PERMISSIVE FOR ALL TO public
  USING ((EXISTS ( SELECT 1
   FROM classroom_activities a
  WHERE ((a.id = classroom_submissions.activity_id) AND (a.assignment_id IN ( SELECT private.my_teacher_assignment_ids()))))))
  WITH CHECK ((EXISTS ( SELECT 1
   FROM classroom_activities a
  WHERE ((a.id = classroom_submissions.activity_id) AND (a.assignment_id IN ( SELECT private.my_teacher_assignment_ids()))))));

DROP POLICY "Admins can manage all topics" ON public."classroom_topics";
CREATE POLICY "Admins can manage all topics" ON public."classroom_topics" AS PERMISSIVE FOR ALL TO public
  USING (( SELECT is_admin() AS is_admin))
  WITH CHECK (( SELECT is_admin() AS is_admin));

DROP POLICY "School users can manage topics" ON public."classroom_topics";
CREATE POLICY "School users can manage topics" ON public."classroom_topics" AS PERMISSIVE FOR ALL TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())))
  WITH CHECK ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "Students and reps can view visible topics" ON public."classroom_topics";
CREATE POLICY "Students and reps can view visible topics" ON public."classroom_topics" AS PERMISSIVE FOR SELECT TO public
  USING ((is_visible AND (assignment_id IN ( SELECT private.my_children_assignment_ids()))));

DROP POLICY "Teachers can manage their topics" ON public."classroom_topics";
CREATE POLICY "Teachers can manage their topics" ON public."classroom_topics" AS PERMISSIVE FOR ALL TO public
  USING ((assignment_id IN ( SELECT private.my_teacher_assignment_ids())))
  WITH CHECK ((assignment_id IN ( SELECT private.my_teacher_assignment_ids())));

DROP POLICY "Admins manage client_accounts" ON public."client_accounts";
CREATE POLICY "Admins manage client_accounts" ON public."client_accounts" AS PERMISSIVE FOR ALL TO "authenticated"
  USING (( SELECT is_admin() AS is_admin))
  WITH CHECK (( SELECT is_admin() AS is_admin));

DROP POLICY "Admins manage client_billing_contacts" ON public."client_billing_contacts";
CREATE POLICY "Admins manage client_billing_contacts" ON public."client_billing_contacts" AS PERMISSIVE FOR ALL TO "authenticated"
  USING (( SELECT is_admin() AS is_admin))
  WITH CHECK (( SELECT is_admin() AS is_admin));

DROP POLICY "Admins read client_billing_emails" ON public."client_billing_emails";
CREATE POLICY "Admins read client_billing_emails" ON public."client_billing_emails" AS PERMISSIVE FOR SELECT TO "authenticated"
  USING (( SELECT is_admin() AS is_admin));

DROP POLICY "Admins manage client_billing_payments" ON public."client_billing_payments";
CREATE POLICY "Admins manage client_billing_payments" ON public."client_billing_payments" AS PERMISSIVE FOR ALL TO "authenticated"
  USING (( SELECT is_admin() AS is_admin))
  WITH CHECK (( SELECT is_admin() AS is_admin));

DROP POLICY "Admins manage client_billing_settings" ON public."client_billing_settings";
CREATE POLICY "Admins manage client_billing_settings" ON public."client_billing_settings" AS PERMISSIVE FOR ALL TO "authenticated"
  USING (( SELECT is_admin() AS is_admin))
  WITH CHECK (( SELECT is_admin() AS is_admin));

DROP POLICY "Families view their concept_exonerations" ON public."concept_exonerations";
CREATE POLICY "Families view their concept_exonerations" ON public."concept_exonerations" AS PERMISSIVE FOR SELECT TO public
  USING (((concept_exonerations.student_id IN ( SELECT private.my_children_ids()))));

DROP POLICY "School users manage their concept_exonerations" ON public."concept_exonerations";
CREATE POLICY "School users manage their concept_exonerations" ON public."concept_exonerations" AS PERMISSIVE FOR ALL TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())))
  WITH CHECK ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "School users manage their delinquency config" ON public."delinquency_config";
CREATE POLICY "School users manage their delinquency config" ON public."delinquency_config" AS PERMISSIVE FOR ALL TO "authenticated"
  USING ((school_id IN ( SELECT private.my_staff_school_ids())))
  WITH CHECK ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "School users read their delinquency notifications" ON public."delinquency_notifications";
CREATE POLICY "School users read their delinquency notifications" ON public."delinquency_notifications" AS PERMISSIVE FOR SELECT TO "authenticated"
  USING ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "Service role inserts delinquency notifications" ON public."delinquency_notifications";
CREATE POLICY "Service role inserts delinquency notifications" ON public."delinquency_notifications" AS PERMISSIVE FOR INSERT TO "authenticated"
  WITH CHECK ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "Admins can manage all templates" ON public."document_templates";
CREATE POLICY "Admins can manage all templates" ON public."document_templates" AS PERMISSIVE FOR ALL TO public
  USING (( SELECT is_admin() AS is_admin));

DROP POLICY "School users can delete their templates" ON public."document_templates";
CREATE POLICY "School users can delete their templates" ON public."document_templates" AS PERMISSIVE FOR DELETE TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "School users can insert their templates" ON public."document_templates";
CREATE POLICY "School users can insert their templates" ON public."document_templates" AS PERMISSIVE FOR INSERT TO public
  WITH CHECK ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "School users can update their templates" ON public."document_templates";
CREATE POLICY "School users can update their templates" ON public."document_templates" AS PERMISSIVE FOR UPDATE TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "School users can view their templates" ON public."document_templates";
CREATE POLICY "School users can view their templates" ON public."document_templates" AS PERMISSIVE FOR SELECT TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "Admins can manage all email history" ON public."email_history";
CREATE POLICY "Admins can manage all email history" ON public."email_history" AS PERMISSIVE FOR ALL TO public
  USING (( SELECT is_admin() AS is_admin));

DROP POLICY "School users can insert their email history" ON public."email_history";
CREATE POLICY "School users can insert their email history" ON public."email_history" AS PERMISSIVE FOR INSERT TO public
  WITH CHECK ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "School users can view their email history" ON public."email_history";
CREATE POLICY "School users can view their email history" ON public."email_history" AS PERMISSIVE FOR SELECT TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "admin_read_email_templates" ON public."email_templates";
CREATE POLICY "admin_read_email_templates" ON public."email_templates" AS PERMISSIVE FOR SELECT TO public
  USING ((EXISTS ( SELECT 1
   FROM user_roles
  WHERE ((user_roles.user_id = ( SELECT auth.uid() AS uid)) AND (user_roles.role = 'admin'::app_role)))));

DROP POLICY "school_manage_email_templates" ON public."email_templates";
CREATE POLICY "school_manage_email_templates" ON public."email_templates" AS PERMISSIVE FOR ALL TO public
  USING ((school_id IN ( SELECT user_roles.school_id
   FROM user_roles
  WHERE ((user_roles.user_id = ( SELECT auth.uid() AS uid)) AND (user_roles.role = 'school'::app_role)))))
  WITH CHECK ((school_id IN ( SELECT user_roles.school_id
   FROM user_roles
  WHERE ((user_roles.user_id = ( SELECT auth.uid() AS uid)) AND (user_roles.role = 'school'::app_role)))));

DROP POLICY "Admins can manage enrollment display config" ON public."enrollment_display_config";
CREATE POLICY "Admins can manage enrollment display config" ON public."enrollment_display_config" AS PERMISSIVE FOR ALL TO public
  USING (( SELECT is_admin() AS is_admin));

DROP POLICY "School users can delete their enrollment display config" ON public."enrollment_display_config";
CREATE POLICY "School users can delete their enrollment display config" ON public."enrollment_display_config" AS PERMISSIVE FOR DELETE TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "School users can insert their enrollment display config" ON public."enrollment_display_config";
CREATE POLICY "School users can insert their enrollment display config" ON public."enrollment_display_config" AS PERMISSIVE FOR INSERT TO public
  WITH CHECK ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "School users can update their enrollment display config" ON public."enrollment_display_config";
CREATE POLICY "School users can update their enrollment display config" ON public."enrollment_display_config" AS PERMISSIVE FOR UPDATE TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "School users can view their enrollment display config" ON public."enrollment_display_config";
CREATE POLICY "School users can view their enrollment display config" ON public."enrollment_display_config" AS PERMISSIVE FOR SELECT TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "Admins can manage enrollment planilla sections" ON public."enrollment_planilla_sections";
CREATE POLICY "Admins can manage enrollment planilla sections" ON public."enrollment_planilla_sections" AS PERMISSIVE FOR ALL TO "authenticated"
  USING (( SELECT is_admin() AS is_admin));

DROP POLICY "Representatives can view planilla sections" ON public."enrollment_planilla_sections";
CREATE POLICY "Representatives can view planilla sections" ON public."enrollment_planilla_sections" AS PERMISSIVE FOR SELECT TO public
  USING (((enrollment_planilla_sections.school_id IN ( SELECT private.my_family_school_ids()))));

DROP POLICY "School users can delete their planilla sections" ON public."enrollment_planilla_sections";
CREATE POLICY "School users can delete their planilla sections" ON public."enrollment_planilla_sections" AS PERMISSIVE FOR DELETE TO "authenticated"
  USING ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "School users can insert their planilla sections" ON public."enrollment_planilla_sections";
CREATE POLICY "School users can insert their planilla sections" ON public."enrollment_planilla_sections" AS PERMISSIVE FOR INSERT TO "authenticated"
  WITH CHECK ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "School users can update their planilla sections" ON public."enrollment_planilla_sections";
CREATE POLICY "School users can update their planilla sections" ON public."enrollment_planilla_sections" AS PERMISSIVE FOR UPDATE TO "authenticated"
  USING ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "School users can view their planilla sections" ON public."enrollment_planilla_sections";
CREATE POLICY "School users can view their planilla sections" ON public."enrollment_planilla_sections" AS PERMISSIVE FOR SELECT TO "authenticated"
  USING ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "Admins can manage all enrollments" ON public."enrollments";
CREATE POLICY "Admins can manage all enrollments" ON public."enrollments" AS PERMISSIVE FOR ALL TO public
  USING (( SELECT is_admin() AS is_admin));

DROP POLICY "Representatives can view their student enrollments" ON public."enrollments";
CREATE POLICY "Representatives can view their student enrollments" ON public."enrollments" AS PERMISSIVE FOR SELECT TO public
  USING (((enrollments.student_id IN ( SELECT private.my_children_ids()))));

DROP POLICY "School users can delete their enrollments" ON public."enrollments";
CREATE POLICY "School users can delete their enrollments" ON public."enrollments" AS PERMISSIVE FOR DELETE TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "School users can insert their enrollments" ON public."enrollments";
CREATE POLICY "School users can insert their enrollments" ON public."enrollments" AS PERMISSIVE FOR INSERT TO public
  WITH CHECK ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "School users can update their enrollments" ON public."enrollments";
CREATE POLICY "School users can update their enrollments" ON public."enrollments" AS PERMISSIVE FOR UPDATE TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "School users can view their enrollments" ON public."enrollments";
CREATE POLICY "School users can view their enrollments" ON public."enrollments" AS PERMISSIVE FOR SELECT TO public
  USING (((school_id IN ( SELECT private.my_staff_school_ids())) OR (school_id IN ( SELECT private.my_teacher_school_ids()))));

DROP POLICY "Admins can manage all evaluation plans" ON public."evaluation_plan_items";
CREATE POLICY "Admins can manage all evaluation plans" ON public."evaluation_plan_items" AS PERMISSIVE FOR ALL TO public
  USING (( SELECT is_admin() AS is_admin));

DROP POLICY "School users can view evaluation plans" ON public."evaluation_plan_items";
CREATE POLICY "School users can view evaluation plans" ON public."evaluation_plan_items" AS PERMISSIVE FOR SELECT TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "Teachers can manage their evaluation plans" ON public."evaluation_plan_items";
CREATE POLICY "Teachers can manage their evaluation plans" ON public."evaluation_plan_items" AS PERMISSIVE FOR ALL TO public
  USING (((evaluation_plan_items.assignment_id IN ( SELECT private.my_teacher_assignment_ids()))));

DROP POLICY "Admins can manage all exchange_rates" ON public."exchange_rates";
CREATE POLICY "Admins can manage all exchange_rates" ON public."exchange_rates" AS PERMISSIVE FOR ALL TO public
  USING (( SELECT is_admin() AS is_admin))
  WITH CHECK (( SELECT is_admin() AS is_admin));

DROP POLICY "Families can view their school exchange_rates" ON public."exchange_rates";
CREATE POLICY "Families can view their school exchange_rates" ON public."exchange_rates" AS PERMISSIVE FOR SELECT TO "authenticated"
  USING ((school_id IN ( SELECT private.my_family_school_ids())));

DROP POLICY "School users can manage their exchange_rates" ON public."exchange_rates";
CREATE POLICY "School users can manage their exchange_rates" ON public."exchange_rates" AS PERMISSIVE FOR ALL TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())))
  WITH CHECK ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "Admins can manage all families" ON public."families";
CREATE POLICY "Admins can manage all families" ON public."families" AS PERMISSIVE FOR ALL TO public
  USING (( SELECT is_admin() AS is_admin));

DROP POLICY "Representatives can update their family" ON public."families";
CREATE POLICY "Representatives can update their family" ON public."families" AS PERMISSIVE FOR UPDATE TO public
  USING ((( SELECT auth.uid() AS uid) = user_id));

DROP POLICY "Representatives can view their family" ON public."families";
CREATE POLICY "Representatives can view their family" ON public."families" AS PERMISSIVE FOR SELECT TO public
  USING ((( SELECT auth.uid() AS uid) = user_id));

DROP POLICY "School users can delete their families" ON public."families";
CREATE POLICY "School users can delete their families" ON public."families" AS PERMISSIVE FOR DELETE TO public
  USING ((id IN ( SELECT private.staff_family_ids())));

DROP POLICY "School users can insert families" ON public."families";
CREATE POLICY "School users can insert families" ON public."families" AS PERMISSIVE FOR INSERT TO public
  WITH CHECK ((EXISTS ( SELECT 1
   FROM user_roles
  WHERE ((user_roles.user_id = ( SELECT auth.uid() AS uid)) AND (user_roles.role = ANY (ARRAY['school'::app_role, 'admin'::app_role]))))));

DROP POLICY "School users can update their families" ON public."families";
CREATE POLICY "School users can update their families" ON public."families" AS PERMISSIVE FOR UPDATE TO public
  USING ((id IN ( SELECT private.staff_family_ids())));

DROP POLICY "School users can view their families" ON public."families";
CREATE POLICY "School users can view their families" ON public."families" AS PERMISSIVE FOR SELECT TO public
  USING ((id IN ( SELECT private.staff_family_ids())));

DROP POLICY "Families view their family_credits" ON public."family_credits";
CREATE POLICY "Families view their family_credits" ON public."family_credits" AS PERMISSIVE FOR SELECT TO public
  USING (((family_credits.family_id IN ( SELECT private.my_family_ids()))));

DROP POLICY "School users manage their family_credits" ON public."family_credits";
CREATE POLICY "School users manage their family_credits" ON public."family_credits" AS PERMISSIVE FOR ALL TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())))
  WITH CHECK ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "Admins can manage all family_schools" ON public."family_schools";
CREATE POLICY "Admins can manage all family_schools" ON public."family_schools" AS PERMISSIVE FOR ALL TO public
  USING (( SELECT is_admin() AS is_admin));

DROP POLICY "Representatives can view their family_schools" ON public."family_schools";
CREATE POLICY "Representatives can view their family_schools" ON public."family_schools" AS PERMISSIVE FOR SELECT TO public
  USING (((family_schools.family_id IN ( SELECT private.my_family_ids()))));

DROP POLICY "School users can delete family_schools" ON public."family_schools";
CREATE POLICY "School users can delete family_schools" ON public."family_schools" AS PERMISSIVE FOR DELETE TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "School users can insert family_schools" ON public."family_schools";
CREATE POLICY "School users can insert family_schools" ON public."family_schools" AS PERMISSIVE FOR INSERT TO public
  WITH CHECK ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "School users can view their family_schools" ON public."family_schools";
CREATE POLICY "School users can view their family_schools" ON public."family_schools" AS PERMISSIVE FOR SELECT TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "Admins can manage all final grades" ON public."final_grades";
CREATE POLICY "Admins can manage all final grades" ON public."final_grades" AS PERMISSIVE FOR ALL TO public
  USING (( SELECT is_admin() AS is_admin))
  WITH CHECK (( SELECT is_admin() AS is_admin));

DROP POLICY "School users can manage final grades" ON public."final_grades";
CREATE POLICY "School users can manage final grades" ON public."final_grades" AS PERMISSIVE FOR ALL TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())))
  WITH CHECK ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "Teachers can view final grades" ON public."final_grades";
CREATE POLICY "Teachers can view final grades" ON public."final_grades" AS PERMISSIVE FOR SELECT TO "authenticated"
  USING (((final_grades.assignment_id IN ( SELECT private.my_teacher_assignment_ids()))));

DROP POLICY "Admins can manage all form field groups" ON public."form_field_groups";
CREATE POLICY "Admins can manage all form field groups" ON public."form_field_groups" AS PERMISSIVE FOR ALL TO public
  USING (( SELECT is_admin() AS is_admin));

DROP POLICY "Families can view their school form field groups" ON public."form_field_groups";
CREATE POLICY "Families can view their school form field groups" ON public."form_field_groups" AS PERMISSIVE FOR SELECT TO "authenticated"
  USING ((school_id IN ( SELECT private.my_family_school_ids())));

DROP POLICY "School users can delete their form field groups" ON public."form_field_groups";
CREATE POLICY "School users can delete their form field groups" ON public."form_field_groups" AS PERMISSIVE FOR DELETE TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "School users can insert their form field groups" ON public."form_field_groups";
CREATE POLICY "School users can insert their form field groups" ON public."form_field_groups" AS PERMISSIVE FOR INSERT TO public
  WITH CHECK ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "School users can update their form field groups" ON public."form_field_groups";
CREATE POLICY "School users can update their form field groups" ON public."form_field_groups" AS PERMISSIVE FOR UPDATE TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "School users can view their form field groups" ON public."form_field_groups";
CREATE POLICY "School users can view their form field groups" ON public."form_field_groups" AS PERMISSIVE FOR SELECT TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "Admins can manage all form fields" ON public."form_fields";
CREATE POLICY "Admins can manage all form fields" ON public."form_fields" AS PERMISSIVE FOR ALL TO public
  USING (( SELECT is_admin() AS is_admin));

DROP POLICY "Representatives can view form fields" ON public."form_fields";
CREATE POLICY "Representatives can view form fields" ON public."form_fields" AS PERMISSIVE FOR SELECT TO public
  USING (((form_fields.school_id IN ( SELECT private.my_family_school_ids()))));

DROP POLICY "School users can delete their form fields" ON public."form_fields";
CREATE POLICY "School users can delete their form fields" ON public."form_fields" AS PERMISSIVE FOR DELETE TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "School users can insert their form fields" ON public."form_fields";
CREATE POLICY "School users can insert their form fields" ON public."form_fields" AS PERMISSIVE FOR INSERT TO public
  WITH CHECK ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "School users can update their form fields" ON public."form_fields";
CREATE POLICY "School users can update their form fields" ON public."form_fields" AS PERMISSIVE FOR UPDATE TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "School users can view their form fields" ON public."form_fields";
CREATE POLICY "School users can view their form fields" ON public."form_fields" AS PERMISSIVE FOR SELECT TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "Admins can manage all gcrp students" ON public."gcrp_assignment_students";
CREATE POLICY "Admins can manage all gcrp students" ON public."gcrp_assignment_students" AS PERMISSIVE FOR ALL TO public
  USING (( SELECT is_admin() AS is_admin))
  WITH CHECK (( SELECT is_admin() AS is_admin));

DROP POLICY "Representatives view their children gcrp links" ON public."gcrp_assignment_students";
CREATE POLICY "Representatives view their children gcrp links" ON public."gcrp_assignment_students" AS PERMISSIVE FOR SELECT TO "authenticated"
  USING ((student_id IN ( SELECT private.my_children_ids())));

DROP POLICY "School users can manage gcrp students" ON public."gcrp_assignment_students";
CREATE POLICY "School users can manage gcrp students" ON public."gcrp_assignment_students" AS PERMISSIVE FOR ALL TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())))
  WITH CHECK ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "Teachers can view their gcrp students" ON public."gcrp_assignment_students";
CREATE POLICY "Teachers can view their gcrp students" ON public."gcrp_assignment_students" AS PERMISSIVE FOR SELECT TO public
  USING (((gcrp_assignment_students.assignment_id IN ( SELECT private.my_teacher_assignment_ids()))));

DROP POLICY "school_staff_grade_certificates" ON public."grade_certificates";
CREATE POLICY "school_staff_grade_certificates" ON public."grade_certificates" AS PERMISSIVE FOR ALL TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())))
  WITH CHECK ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "Admins manage grade visibility" ON public."grade_visibility_settings";
CREATE POLICY "Admins manage grade visibility" ON public."grade_visibility_settings" AS PERMISSIVE FOR ALL TO "authenticated"
  USING (( SELECT is_admin() AS is_admin))
  WITH CHECK (( SELECT is_admin() AS is_admin));

DROP POLICY "Representatives view grade visibility" ON public."grade_visibility_settings";
CREATE POLICY "Representatives view grade visibility" ON public."grade_visibility_settings" AS PERMISSIVE FOR SELECT TO "authenticated"
  USING (((grade_visibility_settings.school_id IN ( SELECT private.my_family_school_ids()))));

DROP POLICY "School users manage grade visibility" ON public."grade_visibility_settings";
CREATE POLICY "School users manage grade visibility" ON public."grade_visibility_settings" AS PERMISSIVE FOR ALL TO "authenticated"
  USING ((school_id IN ( SELECT private.my_staff_school_ids())))
  WITH CHECK ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "Admins can manage all grades config" ON public."grades_config";
CREATE POLICY "Admins can manage all grades config" ON public."grades_config" AS PERMISSIVE FOR ALL TO public
  USING (( SELECT is_admin() AS is_admin));

DROP POLICY "School users can insert their grades config" ON public."grades_config";
CREATE POLICY "School users can insert their grades config" ON public."grades_config" AS PERMISSIVE FOR INSERT TO public
  WITH CHECK ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "School users can update their grades config" ON public."grades_config";
CREATE POLICY "School users can update their grades config" ON public."grades_config" AS PERMISSIVE FOR UPDATE TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "School users can view their grades config" ON public."grades_config";
CREATE POLICY "School users can view their grades config" ON public."grades_config" AS PERMISSIVE FOR SELECT TO public
  USING (((school_id IN ( SELECT private.my_staff_school_ids())) OR (school_id IN ( SELECT private.my_teacher_school_ids()))));

DROP POLICY "school_users_manage_invoice_templates" ON public."invoice_templates";
CREATE POLICY "school_users_manage_invoice_templates" ON public."invoice_templates" AS PERMISSIVE FOR ALL TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())))
  WITH CHECK ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "School users can manage their payment_concepts" ON public."payment_concepts";
CREATE POLICY "School users can manage their payment_concepts" ON public."payment_concepts" AS PERMISSIVE FOR ALL TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())))
  WITH CHECK ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "School users manage their payment_edit_log" ON public."payment_edit_log";
CREATE POLICY "School users manage their payment_edit_log" ON public."payment_edit_log" AS PERMISSIVE FOR ALL TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())))
  WITH CHECK ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "School users can manage their payment_items" ON public."payment_items";
CREATE POLICY "School users can manage their payment_items" ON public."payment_items" AS PERMISSIVE FOR ALL TO public
  USING ((EXISTS ( SELECT 1
   FROM payments p
  WHERE ((p.id = payment_items.payment_id) AND (p.school_id IN ( SELECT private.my_staff_school_ids()))))))
  WITH CHECK ((EXISTS ( SELECT 1
   FROM payments p
  WHERE ((p.id = payment_items.payment_id) AND (p.school_id IN ( SELECT private.my_staff_school_ids()))))));

DROP POLICY "School users can manage their payment_method_entries" ON public."payment_method_entries";
CREATE POLICY "School users can manage their payment_method_entries" ON public."payment_method_entries" AS PERMISSIVE FOR ALL TO public
  USING ((EXISTS ( SELECT 1
   FROM payments p
  WHERE ((p.id = payment_method_entries.payment_id) AND (p.school_id IN ( SELECT private.my_staff_school_ids()))))))
  WITH CHECK ((EXISTS ( SELECT 1
   FROM payments p
  WHERE ((p.id = payment_method_entries.payment_id) AND (p.school_id IN ( SELECT private.my_staff_school_ids()))))));

DROP POLICY "school_users_manage_payment_others" ON public."payment_others";
CREATE POLICY "school_users_manage_payment_others" ON public."payment_others" AS PERMISSIVE FOR ALL TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())))
  WITH CHECK ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "School users can manage their payment_plan_concepts" ON public."payment_plan_concepts";
CREATE POLICY "School users can manage their payment_plan_concepts" ON public."payment_plan_concepts" AS PERMISSIVE FOR ALL TO public
  USING ((EXISTS ( SELECT 1
   FROM payment_plans pp
  WHERE ((pp.id = payment_plan_concepts.plan_id) AND (pp.school_id IN ( SELECT private.my_staff_school_ids()))))))
  WITH CHECK ((EXISTS ( SELECT 1
   FROM payment_plans pp
  WHERE ((pp.id = payment_plan_concepts.plan_id) AND (pp.school_id IN ( SELECT private.my_staff_school_ids()))))));

DROP POLICY "School users can manage their payment_plans" ON public."payment_plans";
CREATE POLICY "School users can manage their payment_plans" ON public."payment_plans" AS PERMISSIVE FOR ALL TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())))
  WITH CHECK ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "Admins manage all payment_reports" ON public."payment_reports";
CREATE POLICY "Admins manage all payment_reports" ON public."payment_reports" AS PERMISSIVE FOR ALL TO public
  USING (( SELECT is_admin() AS is_admin))
  WITH CHECK (( SELECT is_admin() AS is_admin));

DROP POLICY "Families can insert their payment_reports" ON public."payment_reports";
CREATE POLICY "Families can insert their payment_reports" ON public."payment_reports" AS PERMISSIVE FOR INSERT TO public
  WITH CHECK (((payment_reports.family_id IN ( SELECT private.my_family_ids()))));

DROP POLICY "Families can view their payment_reports" ON public."payment_reports";
CREATE POLICY "Families can view their payment_reports" ON public."payment_reports" AS PERMISSIVE FOR SELECT TO public
  USING (((payment_reports.family_id IN ( SELECT private.my_family_ids()))));

DROP POLICY "School users update their payment_reports" ON public."payment_reports";
CREATE POLICY "School users update their payment_reports" ON public."payment_reports" AS PERMISSIVE FOR UPDATE TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())))
  WITH CHECK ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "School users view their payment_reports" ON public."payment_reports";
CREATE POLICY "School users view their payment_reports" ON public."payment_reports" AS PERMISSIVE FOR SELECT TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "School users can delete their payments" ON public."payments";
CREATE POLICY "School users can delete their payments" ON public."payments" AS PERMISSIVE FOR DELETE TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "School users can manage their payments" ON public."payments";
CREATE POLICY "School users can manage their payments" ON public."payments" AS PERMISSIVE FOR ALL TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())))
  WITH CHECK ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "Admins manage all payroll_audit_log" ON public."payroll_audit_log";
CREATE POLICY "Admins manage all payroll_audit_log" ON public."payroll_audit_log" AS PERMISSIVE FOR ALL TO public
  USING (( SELECT is_admin() AS is_admin))
  WITH CHECK (( SELECT is_admin() AS is_admin));

DROP POLICY "School users manage their payroll_audit_log" ON public."payroll_audit_log";
CREATE POLICY "School users manage their payroll_audit_log" ON public."payroll_audit_log" AS PERMISSIVE FOR ALL TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())))
  WITH CHECK ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "Admins manage all payroll_beneficiaries" ON public."payroll_beneficiaries";
CREATE POLICY "Admins manage all payroll_beneficiaries" ON public."payroll_beneficiaries" AS PERMISSIVE FOR ALL TO public
  USING (( SELECT is_admin() AS is_admin))
  WITH CHECK (( SELECT is_admin() AS is_admin));

DROP POLICY "School users manage their payroll_beneficiaries" ON public."payroll_beneficiaries";
CREATE POLICY "School users manage their payroll_beneficiaries" ON public."payroll_beneficiaries" AS PERMISSIVE FOR ALL TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())))
  WITH CHECK ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "School staff read payroll_beneficiary_ari_rates" ON public."payroll_beneficiary_ari_rates";
CREATE POLICY "School staff read payroll_beneficiary_ari_rates" ON public."payroll_beneficiary_ari_rates" AS PERMISSIVE FOR SELECT TO public
  USING (( SELECT (payroll_beneficiary_ari_rates.school_id IN ( SELECT private.my_staff_school_ids())) AS is_school_staff));

DROP POLICY "School staff read payroll_beneficiary_concepts" ON public."payroll_beneficiary_concepts";
CREATE POLICY "School staff read payroll_beneficiary_concepts" ON public."payroll_beneficiary_concepts" AS PERMISSIVE FOR SELECT TO public
  USING (( SELECT (payroll_beneficiary_concepts.school_id IN ( SELECT private.my_staff_school_ids())) AS is_school_staff));

DROP POLICY "Admins manage all payroll_concepts" ON public."payroll_concepts";
CREATE POLICY "Admins manage all payroll_concepts" ON public."payroll_concepts" AS PERMISSIVE FOR ALL TO public
  USING (( SELECT is_admin() AS is_admin))
  WITH CHECK (( SELECT is_admin() AS is_admin));

DROP POLICY "School users manage their payroll_concepts" ON public."payroll_concepts";
CREATE POLICY "School users manage their payroll_concepts" ON public."payroll_concepts" AS PERMISSIVE FOR ALL TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())))
  WITH CHECK ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "School staff read payroll_contribution_parameters" ON public."payroll_contribution_parameters";
CREATE POLICY "School staff read payroll_contribution_parameters" ON public."payroll_contribution_parameters" AS PERMISSIVE FOR SELECT TO public
  USING (( SELECT (payroll_contribution_parameters.school_id IN ( SELECT private.my_staff_school_ids())) AS is_school_staff));

DROP POLICY "School staff read payroll_contribution_settings" ON public."payroll_contribution_settings";
CREATE POLICY "School staff read payroll_contribution_settings" ON public."payroll_contribution_settings" AS PERMISSIVE FOR SELECT TO public
  USING (( SELECT (payroll_contribution_settings.school_id IN ( SELECT private.my_staff_school_ids())) AS is_school_staff));

DROP POLICY "School staff read payroll_contributions" ON public."payroll_contributions";
CREATE POLICY "School staff read payroll_contributions" ON public."payroll_contributions" AS PERMISSIVE FOR SELECT TO public
  USING (( SELECT (payroll_contributions.school_id IN ( SELECT private.my_staff_school_ids())) AS is_school_staff));

DROP POLICY "School staff read payroll_islr_concepts" ON public."payroll_islr_concepts";
CREATE POLICY "School staff read payroll_islr_concepts" ON public."payroll_islr_concepts" AS PERMISSIVE FOR SELECT TO public
  USING (( SELECT (payroll_islr_concepts.school_id IN ( SELECT private.my_staff_school_ids())) AS is_school_staff));

DROP POLICY "School staff read payroll_islr_rate_versions" ON public."payroll_islr_rate_versions";
CREATE POLICY "School staff read payroll_islr_rate_versions" ON public."payroll_islr_rate_versions" AS PERMISSIVE FOR SELECT TO public
  USING (( SELECT (payroll_islr_rate_versions.school_id IN ( SELECT private.my_staff_school_ids())) AS is_school_staff));

DROP POLICY "Admins manage all payroll_payment_items" ON public."payroll_payment_items";
CREATE POLICY "Admins manage all payroll_payment_items" ON public."payroll_payment_items" AS PERMISSIVE FOR ALL TO public
  USING (( SELECT is_admin() AS is_admin))
  WITH CHECK (( SELECT is_admin() AS is_admin));

DROP POLICY "School users manage their payroll_payment_items" ON public."payroll_payment_items";
CREATE POLICY "School users manage their payroll_payment_items" ON public."payroll_payment_items" AS PERMISSIVE FOR ALL TO public
  USING ((EXISTS ( SELECT 1
   FROM payroll_payments p
  WHERE ((p.id = payroll_payment_items.payment_id) AND (p.school_id IN ( SELECT private.my_staff_school_ids()))))))
  WITH CHECK ((EXISTS ( SELECT 1
   FROM payroll_payments p
  WHERE ((p.id = payroll_payment_items.payment_id) AND (p.school_id IN ( SELECT private.my_staff_school_ids()))))));

DROP POLICY "Admins manage all payroll_payment_methods" ON public."payroll_payment_methods";
CREATE POLICY "Admins manage all payroll_payment_methods" ON public."payroll_payment_methods" AS PERMISSIVE FOR ALL TO public
  USING (( SELECT is_admin() AS is_admin))
  WITH CHECK (( SELECT is_admin() AS is_admin));

DROP POLICY "School users manage their payroll_payment_methods" ON public."payroll_payment_methods";
CREATE POLICY "School users manage their payroll_payment_methods" ON public."payroll_payment_methods" AS PERMISSIVE FOR ALL TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())))
  WITH CHECK ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "Admins manage all payroll_payments" ON public."payroll_payments";
CREATE POLICY "Admins manage all payroll_payments" ON public."payroll_payments" AS PERMISSIVE FOR ALL TO public
  USING (( SELECT is_admin() AS is_admin))
  WITH CHECK (( SELECT is_admin() AS is_admin));

DROP POLICY "School users manage their payroll_payments" ON public."payroll_payments";
CREATE POLICY "School users manage their payroll_payments" ON public."payroll_payments" AS PERMISSIVE FOR ALL TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())))
  WITH CHECK ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "Admins manage all payroll_periods" ON public."payroll_periods";
CREATE POLICY "Admins manage all payroll_periods" ON public."payroll_periods" AS PERMISSIVE FOR ALL TO public
  USING (( SELECT is_admin() AS is_admin))
  WITH CHECK (( SELECT is_admin() AS is_admin));

DROP POLICY "School users manage their payroll_periods" ON public."payroll_periods";
CREATE POLICY "School users manage their payroll_periods" ON public."payroll_periods" AS PERMISSIVE FOR ALL TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())))
  WITH CHECK ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "School staff read payroll_purchase_documents" ON public."payroll_purchase_documents";
CREATE POLICY "School staff read payroll_purchase_documents" ON public."payroll_purchase_documents" AS PERMISSIVE FOR SELECT TO public
  USING (( SELECT (payroll_purchase_documents.school_id IN ( SELECT private.my_staff_school_ids())) AS is_school_staff));

DROP POLICY "School staff read payroll_tax_parameters" ON public."payroll_tax_parameters";
CREATE POLICY "School staff read payroll_tax_parameters" ON public."payroll_tax_parameters" AS PERMISSIVE FOR SELECT TO public
  USING (( SELECT (payroll_tax_parameters.school_id IN ( SELECT private.my_staff_school_ids())) AS is_school_staff));

DROP POLICY "School staff read payroll_tax_settings" ON public."payroll_tax_settings";
CREATE POLICY "School staff read payroll_tax_settings" ON public."payroll_tax_settings" AS PERMISSIVE FOR SELECT TO public
  USING (( SELECT (payroll_tax_settings.school_id IN ( SELECT private.my_staff_school_ids())) AS is_school_staff));

DROP POLICY "School staff read payroll_withholdings" ON public."payroll_withholdings";
CREATE POLICY "School staff read payroll_withholdings" ON public."payroll_withholdings" AS PERMISSIVE FOR SELECT TO public
  USING (( SELECT (payroll_withholdings.school_id IN ( SELECT private.my_staff_school_ids())) AS is_school_staff));

DROP POLICY "Owners manage profile items" ON public."permission_profile_items";
CREATE POLICY "Owners manage profile items" ON public."permission_profile_items" AS PERMISSIVE FOR ALL TO "authenticated"
  USING ((EXISTS ( SELECT 1
   FROM permission_profiles p
  WHERE ((p.id = permission_profile_items.profile_id) AND ((p.school_id IN ( SELECT private.my_owned_school_ids())) OR ( SELECT is_admin() AS is_admin))))))
  WITH CHECK ((EXISTS ( SELECT 1
   FROM permission_profiles p
  WHERE ((p.id = permission_profile_items.profile_id) AND ((p.school_id IN ( SELECT private.my_owned_school_ids())) OR ( SELECT is_admin() AS is_admin))))));

DROP POLICY "School users can read profile items of their school" ON public."permission_profile_items";
CREATE POLICY "School users can read profile items of their school" ON public."permission_profile_items" AS PERMISSIVE FOR SELECT TO "authenticated"
  USING ((EXISTS ( SELECT 1
   FROM permission_profiles p
  WHERE ((p.id = permission_profile_items.profile_id) AND (p.school_id IN ( SELECT private.my_staff_school_ids()))))));

DROP POLICY "Owners manage profiles in their school" ON public."permission_profiles";
CREATE POLICY "Owners manage profiles in their school" ON public."permission_profiles" AS PERMISSIVE FOR ALL TO "authenticated"
  USING (((school_id IN ( SELECT private.my_owned_school_ids())) OR ( SELECT is_admin() AS is_admin)))
  WITH CHECK (((school_id IN ( SELECT private.my_owned_school_ids())) OR ( SELECT is_admin() AS is_admin)));

DROP POLICY "School users can read profiles of their school" ON public."permission_profiles";
CREATE POLICY "School users can read profiles of their school" ON public."permission_profiles" AS PERMISSIVE FOR SELECT TO "authenticated"
  USING ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "Admins can manage planilla config" ON public."planilla_general_config";
CREATE POLICY "Admins can manage planilla config" ON public."planilla_general_config" AS PERMISSIVE FOR ALL TO public
  USING (( SELECT is_admin() AS is_admin));

DROP POLICY "Representatives can view planilla config" ON public."planilla_general_config";
CREATE POLICY "Representatives can view planilla config" ON public."planilla_general_config" AS PERMISSIVE FOR SELECT TO public
  USING (((planilla_general_config.school_id IN ( SELECT private.my_family_school_ids()))));

DROP POLICY "School users can delete their planilla config" ON public."planilla_general_config";
CREATE POLICY "School users can delete their planilla config" ON public."planilla_general_config" AS PERMISSIVE FOR DELETE TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "School users can insert their planilla config" ON public."planilla_general_config";
CREATE POLICY "School users can insert their planilla config" ON public."planilla_general_config" AS PERMISSIVE FOR INSERT TO public
  WITH CHECK ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "School users can update their planilla config" ON public."planilla_general_config";
CREATE POLICY "School users can update their planilla config" ON public."planilla_general_config" AS PERMISSIVE FOR UPDATE TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "School users can view their planilla config" ON public."planilla_general_config";
CREATE POLICY "School users can view their planilla config" ON public."planilla_general_config" AS PERMISSIVE FOR SELECT TO public
  USING (((school_id IN ( SELECT private.my_staff_school_ids())) OR (school_id IN ( SELECT private.my_teacher_school_ids()))));

DROP POLICY "Admins can manage signature blocks" ON public."planilla_signature_blocks";
CREATE POLICY "Admins can manage signature blocks" ON public."planilla_signature_blocks" AS PERMISSIVE FOR ALL TO public
  USING (( SELECT is_admin() AS is_admin));

DROP POLICY "Representatives can view signature blocks" ON public."planilla_signature_blocks";
CREATE POLICY "Representatives can view signature blocks" ON public."planilla_signature_blocks" AS PERMISSIVE FOR SELECT TO public
  USING (((planilla_signature_blocks.school_id IN ( SELECT private.my_family_school_ids()))));

DROP POLICY "School users can delete their signature blocks" ON public."planilla_signature_blocks";
CREATE POLICY "School users can delete their signature blocks" ON public."planilla_signature_blocks" AS PERMISSIVE FOR DELETE TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "School users can insert their signature blocks" ON public."planilla_signature_blocks";
CREATE POLICY "School users can insert their signature blocks" ON public."planilla_signature_blocks" AS PERMISSIVE FOR INSERT TO public
  WITH CHECK ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "School users can update their signature blocks" ON public."planilla_signature_blocks";
CREATE POLICY "School users can update their signature blocks" ON public."planilla_signature_blocks" AS PERMISSIVE FOR UPDATE TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "School users can view their signature blocks" ON public."planilla_signature_blocks";
CREATE POLICY "School users can view their signature blocks" ON public."planilla_signature_blocks" AS PERMISSIVE FOR SELECT TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "Admins can manage all preschool indicators" ON public."preschool_component_indicators";
CREATE POLICY "Admins can manage all preschool indicators" ON public."preschool_component_indicators" AS PERMISSIVE FOR ALL TO public
  USING (( SELECT is_admin() AS is_admin));

DROP POLICY "School users can delete their preschool indicators" ON public."preschool_component_indicators";
CREATE POLICY "School users can delete their preschool indicators" ON public."preschool_component_indicators" AS PERMISSIVE FOR DELETE TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "School users can insert their preschool indicators" ON public."preschool_component_indicators";
CREATE POLICY "School users can insert their preschool indicators" ON public."preschool_component_indicators" AS PERMISSIVE FOR INSERT TO public
  WITH CHECK ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "School users can update their preschool indicators" ON public."preschool_component_indicators";
CREATE POLICY "School users can update their preschool indicators" ON public."preschool_component_indicators" AS PERMISSIVE FOR UPDATE TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "School users can view their preschool indicators" ON public."preschool_component_indicators";
CREATE POLICY "School users can view their preschool indicators" ON public."preschool_component_indicators" AS PERMISSIVE FOR SELECT TO public
  USING (((school_id IN ( SELECT private.my_staff_school_ids())) OR (school_id IN ( SELECT private.my_teacher_school_ids()))));

DROP POLICY "Admins can manage all preschool indicator grades" ON public."preschool_final_indicator_grades";
CREATE POLICY "Admins can manage all preschool indicator grades" ON public."preschool_final_indicator_grades" AS PERMISSIVE FOR ALL TO public
  USING (( SELECT is_admin() AS is_admin))
  WITH CHECK (( SELECT is_admin() AS is_admin));

DROP POLICY "School users can manage preschool indicator grades" ON public."preschool_final_indicator_grades";
CREATE POLICY "School users can manage preschool indicator grades" ON public."preschool_final_indicator_grades" AS PERMISSIVE FOR ALL TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())))
  WITH CHECK ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "Teachers can manage their preschool indicator grades" ON public."preschool_final_indicator_grades";
CREATE POLICY "Teachers can manage their preschool indicator grades" ON public."preschool_final_indicator_grades" AS PERMISSIVE FOR ALL TO public
  USING (((preschool_final_indicator_grades.assignment_id IN ( SELECT private.my_teacher_assignment_ids()))))
  WITH CHECK (((preschool_final_indicator_grades.assignment_id IN ( SELECT private.my_teacher_assignment_ids()))));

DROP POLICY "Admins can manage all preschool final reports" ON public."preschool_final_reports";
CREATE POLICY "Admins can manage all preschool final reports" ON public."preschool_final_reports" AS PERMISSIVE FOR ALL TO public
  USING (( SELECT is_admin() AS is_admin))
  WITH CHECK (( SELECT is_admin() AS is_admin));

DROP POLICY "School users can manage preschool final reports" ON public."preschool_final_reports";
CREATE POLICY "School users can manage preschool final reports" ON public."preschool_final_reports" AS PERMISSIVE FOR ALL TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())))
  WITH CHECK ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "Teachers can manage their preschool final reports" ON public."preschool_final_reports";
CREATE POLICY "Teachers can manage their preschool final reports" ON public."preschool_final_reports" AS PERMISSIVE FOR ALL TO public
  USING (((preschool_final_reports.assignment_id IN ( SELECT private.my_teacher_assignment_ids()))))
  WITH CHECK (((preschool_final_reports.assignment_id IN ( SELECT private.my_teacher_assignment_ids()))));

DROP POLICY "Admins can manage all preschool scales" ON public."preschool_grading_scales";
CREATE POLICY "Admins can manage all preschool scales" ON public."preschool_grading_scales" AS PERMISSIVE FOR ALL TO public
  USING (( SELECT is_admin() AS is_admin));

DROP POLICY "School users can delete their preschool scales" ON public."preschool_grading_scales";
CREATE POLICY "School users can delete their preschool scales" ON public."preschool_grading_scales" AS PERMISSIVE FOR DELETE TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "School users can insert their preschool scales" ON public."preschool_grading_scales";
CREATE POLICY "School users can insert their preschool scales" ON public."preschool_grading_scales" AS PERMISSIVE FOR INSERT TO public
  WITH CHECK ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "School users can update their preschool scales" ON public."preschool_grading_scales";
CREATE POLICY "School users can update their preschool scales" ON public."preschool_grading_scales" AS PERMISSIVE FOR UPDATE TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "School users can view their preschool scales" ON public."preschool_grading_scales";
CREATE POLICY "School users can view their preschool scales" ON public."preschool_grading_scales" AS PERMISSIVE FOR SELECT TO public
  USING (((school_id IN ( SELECT private.my_staff_school_ids())) OR (school_id IN ( SELECT private.my_teacher_school_ids()))));

DROP POLICY "Admins can manage all preschool components" ON public."preschool_indicator_components";
CREATE POLICY "Admins can manage all preschool components" ON public."preschool_indicator_components" AS PERMISSIVE FOR ALL TO public
  USING (( SELECT is_admin() AS is_admin));

DROP POLICY "School users can delete their preschool components" ON public."preschool_indicator_components";
CREATE POLICY "School users can delete their preschool components" ON public."preschool_indicator_components" AS PERMISSIVE FOR DELETE TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "School users can insert their preschool components" ON public."preschool_indicator_components";
CREATE POLICY "School users can insert their preschool components" ON public."preschool_indicator_components" AS PERMISSIVE FOR INSERT TO public
  WITH CHECK ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "School users can update their preschool components" ON public."preschool_indicator_components";
CREATE POLICY "School users can update their preschool components" ON public."preschool_indicator_components" AS PERMISSIVE FOR UPDATE TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "School users can view their preschool components" ON public."preschool_indicator_components";
CREATE POLICY "School users can view their preschool components" ON public."preschool_indicator_components" AS PERMISSIVE FOR SELECT TO public
  USING (((school_id IN ( SELECT private.my_staff_school_ids())) OR (school_id IN ( SELECT private.my_teacher_school_ids()))));

DROP POLICY "Admins can manage all primary indicator grades" ON public."primary_final_indicator_grades";
CREATE POLICY "Admins can manage all primary indicator grades" ON public."primary_final_indicator_grades" AS PERMISSIVE FOR ALL TO public
  USING (( SELECT is_admin() AS is_admin))
  WITH CHECK (( SELECT is_admin() AS is_admin));

DROP POLICY "School users can manage primary indicator grades" ON public."primary_final_indicator_grades";
CREATE POLICY "School users can manage primary indicator grades" ON public."primary_final_indicator_grades" AS PERMISSIVE FOR ALL TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())))
  WITH CHECK ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "Teachers can manage their primary indicator grades" ON public."primary_final_indicator_grades";
CREATE POLICY "Teachers can manage their primary indicator grades" ON public."primary_final_indicator_grades" AS PERMISSIVE FOR ALL TO public
  USING (((primary_final_indicator_grades.assignment_id IN ( SELECT private.my_teacher_assignment_ids()))))
  WITH CHECK (((primary_final_indicator_grades.assignment_id IN ( SELECT private.my_teacher_assignment_ids()))));

DROP POLICY "Admins can manage all primary final reports" ON public."primary_final_reports";
CREATE POLICY "Admins can manage all primary final reports" ON public."primary_final_reports" AS PERMISSIVE FOR ALL TO public
  USING (( SELECT is_admin() AS is_admin))
  WITH CHECK (( SELECT is_admin() AS is_admin));

DROP POLICY "School users can manage primary final reports" ON public."primary_final_reports";
CREATE POLICY "School users can manage primary final reports" ON public."primary_final_reports" AS PERMISSIVE FOR ALL TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())))
  WITH CHECK ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "School users can view primary final reports" ON public."primary_final_reports";
CREATE POLICY "School users can view primary final reports" ON public."primary_final_reports" AS PERMISSIVE FOR SELECT TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "Teachers can manage their primary final reports" ON public."primary_final_reports";
CREATE POLICY "Teachers can manage their primary final reports" ON public."primary_final_reports" AS PERMISSIVE FOR ALL TO public
  USING (((primary_final_reports.assignment_id IN ( SELECT private.my_teacher_assignment_ids()))))
  WITH CHECK (((primary_final_reports.assignment_id IN ( SELECT private.my_teacher_assignment_ids()))));

DROP POLICY "Admins can manage all primary indicators" ON public."primary_grade_indicators";
CREATE POLICY "Admins can manage all primary indicators" ON public."primary_grade_indicators" AS PERMISSIVE FOR ALL TO public
  USING (( SELECT is_admin() AS is_admin));

DROP POLICY "School users can delete their primary indicators" ON public."primary_grade_indicators";
CREATE POLICY "School users can delete their primary indicators" ON public."primary_grade_indicators" AS PERMISSIVE FOR DELETE TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "School users can insert their primary indicators" ON public."primary_grade_indicators";
CREATE POLICY "School users can insert their primary indicators" ON public."primary_grade_indicators" AS PERMISSIVE FOR INSERT TO public
  WITH CHECK ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "School users can update their primary indicators" ON public."primary_grade_indicators";
CREATE POLICY "School users can update their primary indicators" ON public."primary_grade_indicators" AS PERMISSIVE FOR UPDATE TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "School users can view their primary indicators" ON public."primary_grade_indicators";
CREATE POLICY "School users can view their primary indicators" ON public."primary_grade_indicators" AS PERMISSIVE FOR SELECT TO public
  USING (((school_id IN ( SELECT private.my_staff_school_ids())) OR (school_id IN ( SELECT private.my_teacher_school_ids()))));

DROP POLICY "Admins can manage all primary scales" ON public."primary_grading_scales";
CREATE POLICY "Admins can manage all primary scales" ON public."primary_grading_scales" AS PERMISSIVE FOR ALL TO public
  USING (( SELECT is_admin() AS is_admin));

DROP POLICY "School users can delete their primary scales" ON public."primary_grading_scales";
CREATE POLICY "School users can delete their primary scales" ON public."primary_grading_scales" AS PERMISSIVE FOR DELETE TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "School users can insert their primary scales" ON public."primary_grading_scales";
CREATE POLICY "School users can insert their primary scales" ON public."primary_grading_scales" AS PERMISSIVE FOR INSERT TO public
  WITH CHECK ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "School users can update their primary scales" ON public."primary_grading_scales";
CREATE POLICY "School users can update their primary scales" ON public."primary_grading_scales" AS PERMISSIVE FOR UPDATE TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "School users can view their primary scales" ON public."primary_grading_scales";
CREATE POLICY "School users can view their primary scales" ON public."primary_grading_scales" AS PERMISSIVE FOR SELECT TO public
  USING (((school_id IN ( SELECT private.my_staff_school_ids())) OR (school_id IN ( SELECT private.my_teacher_school_ids()))));

DROP POLICY "Admins can manage all indicator areas" ON public."primary_indicator_areas";
CREATE POLICY "Admins can manage all indicator areas" ON public."primary_indicator_areas" AS PERMISSIVE FOR ALL TO public
  USING (( SELECT is_admin() AS is_admin));

DROP POLICY "School users can delete their indicator areas" ON public."primary_indicator_areas";
CREATE POLICY "School users can delete their indicator areas" ON public."primary_indicator_areas" AS PERMISSIVE FOR DELETE TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "School users can insert their indicator areas" ON public."primary_indicator_areas";
CREATE POLICY "School users can insert their indicator areas" ON public."primary_indicator_areas" AS PERMISSIVE FOR INSERT TO public
  WITH CHECK ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "School users can update their indicator areas" ON public."primary_indicator_areas";
CREATE POLICY "School users can update their indicator areas" ON public."primary_indicator_areas" AS PERMISSIVE FOR UPDATE TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "School users can view their indicator areas" ON public."primary_indicator_areas";
CREATE POLICY "School users can view their indicator areas" ON public."primary_indicator_areas" AS PERMISSIVE FOR SELECT TO public
  USING (((school_id IN ( SELECT private.my_staff_school_ids())) OR (school_id IN ( SELECT private.my_teacher_school_ids()))));

DROP POLICY "Teachers can view indicator areas" ON public."primary_indicator_areas";
CREATE POLICY "Teachers can view indicator areas" ON public."primary_indicator_areas" AS PERMISSIVE FOR SELECT TO public
  USING (((primary_indicator_areas.school_id IN ( SELECT private.my_teacher_school_ids()))));

DROP POLICY "Admins can view all profiles" ON public."profiles";
CREATE POLICY "Admins can view all profiles" ON public."profiles" AS PERMISSIVE FOR SELECT TO "authenticated"
  USING (( SELECT is_admin() AS is_admin));

DROP POLICY "Users can insert their own profile" ON public."profiles";
CREATE POLICY "Users can insert their own profile" ON public."profiles" AS PERMISSIVE FOR INSERT TO "authenticated"
  WITH CHECK ((( SELECT auth.uid() AS uid) = user_id));

DROP POLICY "Users can update their own profile" ON public."profiles";
CREATE POLICY "Users can update their own profile" ON public."profiles" AS PERMISSIVE FOR UPDATE TO "authenticated"
  USING ((( SELECT auth.uid() AS uid) = user_id));

DROP POLICY "Users can view their own profile" ON public."profiles";
CREATE POLICY "Users can view their own profile" ON public."profiles" AS PERMISSIVE FOR SELECT TO "authenticated"
  USING ((( SELECT auth.uid() AS uid) = user_id));

DROP POLICY "Admins can manage all representatives" ON public."representatives";
CREATE POLICY "Admins can manage all representatives" ON public."representatives" AS PERMISSIVE FOR ALL TO public
  USING (( SELECT is_admin() AS is_admin));

DROP POLICY "Family representatives can manage their reps" ON public."representatives";
CREATE POLICY "Family representatives can manage their reps" ON public."representatives" AS PERMISSIVE FOR ALL TO public
  USING (((representatives.family_id IN ( SELECT private.my_family_ids()))));

DROP POLICY "Family representatives can view their reps" ON public."representatives";
CREATE POLICY "Family representatives can view their reps" ON public."representatives" AS PERMISSIVE FOR SELECT TO public
  USING (((representatives.family_id IN ( SELECT private.my_family_ids()))));

DROP POLICY "School users can manage their representatives" ON public."representatives";
CREATE POLICY "School users can manage their representatives" ON public."representatives" AS PERMISSIVE FOR ALL TO public
  USING ((EXISTS ( SELECT 1
   FROM family_schools fs
  WHERE ((fs.family_id = representatives.family_id) AND (fs.school_id IN ( SELECT private.my_staff_school_ids()))))));

DROP POLICY "school_users_resumen_final" ON public."resumen_final_config";
CREATE POLICY "school_users_resumen_final" ON public."resumen_final_config" AS PERMISSIVE FOR ALL TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "school_users_resumen_final_subject_overrides" ON public."resumen_final_subject_overrides";
CREATE POLICY "school_users_resumen_final_subject_overrides" ON public."resumen_final_subject_overrides" AS PERMISSIVE FOR ALL TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "Admins can manage all school_modules" ON public."school_modules";
CREATE POLICY "Admins can manage all school_modules" ON public."school_modules" AS PERMISSIVE FOR ALL TO public
  USING (( SELECT is_admin() AS is_admin))
  WITH CHECK (( SELECT is_admin() AS is_admin));

DROP POLICY "Representatives can view their school_modules" ON public."school_modules";
CREATE POLICY "Representatives can view their school_modules" ON public."school_modules" AS PERMISSIVE FOR SELECT TO public
  USING (((school_modules.school_id IN ( SELECT private.my_family_school_ids()))));

DROP POLICY "School users can view their school_modules" ON public."school_modules";
CREATE POLICY "School users can view their school_modules" ON public."school_modules" AS PERMISSIVE FOR SELECT TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "Teachers can view their school_modules" ON public."school_modules";
CREATE POLICY "Teachers can view their school_modules" ON public."school_modules" AS PERMISSIVE FOR SELECT TO public
  USING (((school_modules.school_id IN ( SELECT private.my_teacher_school_ids()))));

DROP POLICY "Admins can manage all school_payment_methods" ON public."school_payment_methods";
CREATE POLICY "Admins can manage all school_payment_methods" ON public."school_payment_methods" AS PERMISSIVE FOR ALL TO public
  USING (( SELECT is_admin() AS is_admin))
  WITH CHECK (( SELECT is_admin() AS is_admin));

DROP POLICY "Families can view their school payment methods" ON public."school_payment_methods";
CREATE POLICY "Families can view their school payment methods" ON public."school_payment_methods" AS PERMISSIVE FOR SELECT TO "authenticated"
  USING ((is_active AND (school_id IN ( SELECT private.my_family_school_ids()))));

DROP POLICY "School users can delete their school_payment_methods" ON public."school_payment_methods";
CREATE POLICY "School users can delete their school_payment_methods" ON public."school_payment_methods" AS PERMISSIVE FOR DELETE TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "School users can insert their school_payment_methods" ON public."school_payment_methods";
CREATE POLICY "School users can insert their school_payment_methods" ON public."school_payment_methods" AS PERMISSIVE FOR INSERT TO public
  WITH CHECK ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "School users can update their school_payment_methods" ON public."school_payment_methods";
CREATE POLICY "School users can update their school_payment_methods" ON public."school_payment_methods" AS PERMISSIVE FOR UPDATE TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "School users can view their school_payment_methods" ON public."school_payment_methods";
CREATE POLICY "School users can view their school_payment_methods" ON public."school_payment_methods" AS PERMISSIVE FOR SELECT TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "Admins can manage all school_payment_settings" ON public."school_payment_settings";
CREATE POLICY "Admins can manage all school_payment_settings" ON public."school_payment_settings" AS PERMISSIVE FOR ALL TO public
  USING (( SELECT is_admin() AS is_admin))
  WITH CHECK (( SELECT is_admin() AS is_admin));

DROP POLICY "School users can manage their school_payment_settings" ON public."school_payment_settings";
CREATE POLICY "School users can manage their school_payment_settings" ON public."school_payment_settings" AS PERMISSIVE FOR ALL TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())))
  WITH CHECK ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "Admins can manage all subjects" ON public."school_subjects";
CREATE POLICY "Admins can manage all subjects" ON public."school_subjects" AS PERMISSIVE FOR ALL TO public
  USING (( SELECT is_admin() AS is_admin));

DROP POLICY "Families can view their school subjects" ON public."school_subjects";
CREATE POLICY "Families can view their school subjects" ON public."school_subjects" AS PERMISSIVE FOR SELECT TO "authenticated"
  USING ((school_id IN ( SELECT private.my_family_school_ids())));

DROP POLICY "School users can insert their subjects" ON public."school_subjects";
CREATE POLICY "School users can insert their subjects" ON public."school_subjects" AS PERMISSIVE FOR INSERT TO public
  WITH CHECK ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "School users can update their subjects" ON public."school_subjects";
CREATE POLICY "School users can update their subjects" ON public."school_subjects" AS PERMISSIVE FOR UPDATE TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "School users can view their subjects" ON public."school_subjects";
CREATE POLICY "School users can view their subjects" ON public."school_subjects" AS PERMISSIVE FOR SELECT TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "Teachers can view school subjects" ON public."school_subjects";
CREATE POLICY "Teachers can view school subjects" ON public."school_subjects" AS PERMISSIVE FOR SELECT TO "authenticated"
  USING (((school_subjects.school_id IN ( SELECT private.my_teacher_school_ids()))));

DROP POLICY "Owners manage user-profile assignments" ON public."school_user_profiles";
CREATE POLICY "Owners manage user-profile assignments" ON public."school_user_profiles" AS PERMISSIVE FOR ALL TO "authenticated"
  USING (((school_id IN ( SELECT private.my_owned_school_ids())) OR ( SELECT is_admin() AS is_admin)))
  WITH CHECK (((school_id IN ( SELECT private.my_owned_school_ids())) OR ( SELECT is_admin() AS is_admin)));

DROP POLICY "Users can read own assignments" ON public."school_user_profiles";
CREATE POLICY "Users can read own assignments" ON public."school_user_profiles" AS PERMISSIVE FOR SELECT TO "authenticated"
  USING ((user_id = ( SELECT auth.uid() AS uid)));

DROP POLICY "users_settings_read_assignments" ON public."school_user_profiles";
CREATE POLICY "users_settings_read_assignments" ON public."school_user_profiles" AS PERMISSIVE FOR SELECT TO public
  USING ((school_id IN ( SELECT private.my_permission_school_ids('settings.users'::text))));

DROP POLICY "Admins can manage all school years" ON public."school_years";
CREATE POLICY "Admins can manage all school years" ON public."school_years" AS PERMISSIVE FOR ALL TO public
  USING (( SELECT is_admin() AS is_admin));

DROP POLICY "Representatives can view school years" ON public."school_years";
CREATE POLICY "Representatives can view school years" ON public."school_years" AS PERMISSIVE FOR SELECT TO public
  USING (((school_years.school_id IN ( SELECT private.my_family_school_ids()))));

DROP POLICY "School users can delete their school years" ON public."school_years";
CREATE POLICY "School users can delete their school years" ON public."school_years" AS PERMISSIVE FOR DELETE TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "School users can insert their school years" ON public."school_years";
CREATE POLICY "School users can insert their school years" ON public."school_years" AS PERMISSIVE FOR INSERT TO public
  WITH CHECK ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "School users can update their school years" ON public."school_years";
CREATE POLICY "School users can update their school years" ON public."school_years" AS PERMISSIVE FOR UPDATE TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "School users can view their school years" ON public."school_years";
CREATE POLICY "School users can view their school years" ON public."school_years" AS PERMISSIVE FOR SELECT TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "Teachers can view school years" ON public."school_years";
CREATE POLICY "Teachers can view school years" ON public."school_years" AS PERMISSIVE FOR SELECT TO "authenticated"
  USING (((school_years.school_id IN ( SELECT private.my_teacher_school_ids()))));

DROP POLICY "Admins can manage all schools" ON public."schools";
CREATE POLICY "Admins can manage all schools" ON public."schools" AS PERMISSIVE FOR ALL TO "authenticated"
  USING (( SELECT is_admin() AS is_admin));

DROP POLICY "Representatives can view their school" ON public."schools";
CREATE POLICY "Representatives can view their school" ON public."schools" AS PERMISSIVE FOR SELECT TO public
  USING (((schools.id IN ( SELECT private.my_family_school_ids()))));

DROP POLICY "School users can view their assigned school" ON public."schools";
CREATE POLICY "School users can view their assigned school" ON public."schools" AS PERMISSIVE FOR SELECT TO "authenticated"
  USING ((id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "Teachers can view their school" ON public."schools";
CREATE POLICY "Teachers can view their school" ON public."schools" AS PERMISSIVE FOR SELECT TO "authenticated"
  USING (((schools.id IN ( SELECT private.my_teacher_school_ids()))));

DROP POLICY "Admins can manage all sections" ON public."sections";
CREATE POLICY "Admins can manage all sections" ON public."sections" AS PERMISSIVE FOR ALL TO public
  USING (( SELECT is_admin() AS is_admin));

DROP POLICY "Representatives can view sections" ON public."sections";
CREATE POLICY "Representatives can view sections" ON public."sections" AS PERMISSIVE FOR SELECT TO public
  USING (((sections.school_id IN ( SELECT private.my_family_school_ids()))));

DROP POLICY "School users can delete their sections" ON public."sections";
CREATE POLICY "School users can delete their sections" ON public."sections" AS PERMISSIVE FOR DELETE TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "School users can insert their sections" ON public."sections";
CREATE POLICY "School users can insert their sections" ON public."sections" AS PERMISSIVE FOR INSERT TO public
  WITH CHECK ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "School users can update their sections" ON public."sections";
CREATE POLICY "School users can update their sections" ON public."sections" AS PERMISSIVE FOR UPDATE TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "School users can view their sections" ON public."sections";
CREATE POLICY "School users can view their sections" ON public."sections" AS PERMISSIVE FOR SELECT TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "Teachers can view school sections" ON public."sections";
CREATE POLICY "Teachers can view school sections" ON public."sections" AS PERMISSIVE FOR SELECT TO public
  USING (((sections.school_id IN ( SELECT private.my_teacher_school_ids()))));

DROP POLICY "School users can manage their student_concept_balances" ON public."student_concept_balances";
CREATE POLICY "School users can manage their student_concept_balances" ON public."student_concept_balances" AS PERMISSIVE FOR ALL TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())))
  WITH CHECK ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "Admins can manage all student diagnoses" ON public."student_diagnoses";
CREATE POLICY "Admins can manage all student diagnoses" ON public."student_diagnoses" AS PERMISSIVE FOR ALL TO public
  USING (( SELECT is_admin() AS is_admin))
  WITH CHECK (( SELECT is_admin() AS is_admin));

DROP POLICY "School users can manage student diagnoses" ON public."student_diagnoses";
CREATE POLICY "School users can manage student diagnoses" ON public."student_diagnoses" AS PERMISSIVE FOR ALL TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())))
  WITH CHECK ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "Teachers can manage their student diagnoses" ON public."student_diagnoses";
CREATE POLICY "Teachers can manage their student diagnoses" ON public."student_diagnoses" AS PERMISSIVE FOR ALL TO public
  USING (((student_diagnoses.assignment_id IN ( SELECT private.my_teacher_assignment_ids()))))
  WITH CHECK ((((student_diagnoses.assignment_id, student_diagnoses.school_id) IN ( SELECT a.id, a.school_id FROM private.my_teacher_assignments() a))));

DROP POLICY "Admins manage student grade access" ON public."student_grade_access";
CREATE POLICY "Admins manage student grade access" ON public."student_grade_access" AS PERMISSIVE FOR ALL TO "authenticated"
  USING (( SELECT is_admin() AS is_admin))
  WITH CHECK (( SELECT is_admin() AS is_admin));

DROP POLICY "Representatives view their student grade access" ON public."student_grade_access";
CREATE POLICY "Representatives view their student grade access" ON public."student_grade_access" AS PERMISSIVE FOR SELECT TO "authenticated"
  USING (((student_grade_access.student_id IN ( SELECT private.my_children_ids()))));

DROP POLICY "School users manage student grade access" ON public."student_grade_access";
CREATE POLICY "School users manage student grade access" ON public."student_grade_access" AS PERMISSIVE FOR ALL TO "authenticated"
  USING ((school_id IN ( SELECT private.my_staff_school_ids())))
  WITH CHECK ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "Admins can manage all grades" ON public."student_grades";
CREATE POLICY "Admins can manage all grades" ON public."student_grades" AS PERMISSIVE FOR ALL TO public
  USING (( SELECT is_admin() AS is_admin))
  WITH CHECK (( SELECT is_admin() AS is_admin));

DROP POLICY "School users can view grades" ON public."student_grades";
CREATE POLICY "School users can view grades" ON public."student_grades" AS PERMISSIVE FOR SELECT TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "Teachers can manage their grades" ON public."student_grades";
CREATE POLICY "Teachers can manage their grades" ON public."student_grades" AS PERMISSIVE FOR ALL TO public
  USING (((student_grades.assignment_id IN ( SELECT private.my_teacher_assignment_ids()))))
  WITH CHECK (((student_grades.assignment_id IN ( SELECT private.my_teacher_assignment_ids()))));

DROP POLICY "Admins can manage all student_payment_plans" ON public."student_payment_plans";
CREATE POLICY "Admins can manage all student_payment_plans" ON public."student_payment_plans" AS PERMISSIVE FOR ALL TO public
  USING (( SELECT is_admin() AS is_admin))
  WITH CHECK (( SELECT is_admin() AS is_admin));

DROP POLICY "School users can manage their student_payment_plans" ON public."student_payment_plans";
CREATE POLICY "School users can manage their student_payment_plans" ON public."student_payment_plans" AS PERMISSIVE FOR ALL TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())))
  WITH CHECK ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "Admins can manage all student_schools" ON public."student_schools";
CREATE POLICY "Admins can manage all student_schools" ON public."student_schools" AS PERMISSIVE FOR ALL TO public
  USING (( SELECT is_admin() AS is_admin));

DROP POLICY "Representatives can view their student_schools" ON public."student_schools";
CREATE POLICY "Representatives can view their student_schools" ON public."student_schools" AS PERMISSIVE FOR SELECT TO public
  USING (((student_schools.student_id IN ( SELECT private.my_children_ids()))));

DROP POLICY "School users can manage their student_schools" ON public."student_schools";
CREATE POLICY "School users can manage their student_schools" ON public."student_schools" AS PERMISSIVE FOR ALL TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "Admins can manage all students" ON public."students";
CREATE POLICY "Admins can manage all students" ON public."students" AS PERMISSIVE FOR ALL TO "authenticated"
  USING (( SELECT is_admin() AS is_admin))
  WITH CHECK (( SELECT is_admin() AS is_admin));

DROP POLICY "Representatives can update their students" ON public."students";
CREATE POLICY "Representatives can update their students" ON public."students" AS PERMISSIVE FOR UPDATE TO "authenticated"
  USING (((students.family_id IN ( SELECT private.my_family_ids()))));

DROP POLICY "Representatives can view their students" ON public."students";
CREATE POLICY "Representatives can view their students" ON public."students" AS PERMISSIVE FOR SELECT TO "authenticated"
  USING (((students.family_id IN ( SELECT private.my_family_ids()))));

DROP POLICY "School users can delete their students" ON public."students";
CREATE POLICY "School users can delete their students" ON public."students" AS PERMISSIVE FOR DELETE TO "authenticated"
  USING ((id IN ( SELECT private.staff_student_ids())));

DROP POLICY "School users can insert students" ON public."students";
CREATE POLICY "School users can insert students" ON public."students" AS PERMISSIVE FOR INSERT TO "authenticated"
  WITH CHECK ((EXISTS ( SELECT 1
   FROM user_roles
  WHERE ((user_roles.user_id = ( SELECT auth.uid() AS uid)) AND (user_roles.role = ANY (ARRAY['school'::app_role, 'admin'::app_role]))))));

DROP POLICY "School users can update their students" ON public."students";
CREATE POLICY "School users can update their students" ON public."students" AS PERMISSIVE FOR UPDATE TO "authenticated"
  USING ((id IN ( SELECT private.staff_student_ids())));

DROP POLICY "School users can view their students" ON public."students";
CREATE POLICY "School users can view their students" ON public."students" AS PERMISSIVE FOR SELECT TO "authenticated"
  USING ((id IN ( SELECT private.staff_student_ids())));

DROP POLICY "Teachers can view their school students" ON public."students";
CREATE POLICY "Teachers can view their school students" ON public."students" AS PERMISSIVE FOR SELECT TO "authenticated"
  USING ((id IN ( SELECT private.my_teacher_student_ids())));

DROP POLICY "Admins can manage all assignments" ON public."subject_teacher_assignments";
CREATE POLICY "Admins can manage all assignments" ON public."subject_teacher_assignments" AS PERMISSIVE FOR ALL TO public
  USING (( SELECT is_admin() AS is_admin));

DROP POLICY "Representatives view their children assignments" ON public."subject_teacher_assignments";
CREATE POLICY "Representatives view their children assignments" ON public."subject_teacher_assignments" AS PERMISSIVE FOR SELECT TO "authenticated"
  USING ((id IN ( SELECT private.my_children_assignment_ids())));

DROP POLICY "Representatives view their children gcrp assignments" ON public."subject_teacher_assignments";
CREATE POLICY "Representatives view their children gcrp assignments" ON public."subject_teacher_assignments" AS PERMISSIVE FOR SELECT TO "authenticated"
  USING (((section_id IS NULL) AND (id IN ( SELECT private.my_children_gcrp_assignment_ids()))));

DROP POLICY "School users can delete their assignments" ON public."subject_teacher_assignments";
CREATE POLICY "School users can delete their assignments" ON public."subject_teacher_assignments" AS PERMISSIVE FOR DELETE TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "School users can insert their assignments" ON public."subject_teacher_assignments";
CREATE POLICY "School users can insert their assignments" ON public."subject_teacher_assignments" AS PERMISSIVE FOR INSERT TO public
  WITH CHECK ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "School users can update their assignments" ON public."subject_teacher_assignments";
CREATE POLICY "School users can update their assignments" ON public."subject_teacher_assignments" AS PERMISSIVE FOR UPDATE TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "School users can view their assignments" ON public."subject_teacher_assignments";
CREATE POLICY "School users can view their assignments" ON public."subject_teacher_assignments" AS PERMISSIVE FOR SELECT TO public
  USING (((school_id IN ( SELECT private.my_staff_school_ids())) OR (school_id IN ( SELECT private.my_teacher_school_ids()))));

DROP POLICY "Teachers can view own assignments" ON public."subject_teacher_assignments";
CREATE POLICY "Teachers can view own assignments" ON public."subject_teacher_assignments" AS PERMISSIVE FOR SELECT TO "authenticated"
  USING (((subject_teacher_assignments.teacher_id IN ( SELECT private.my_teacher_ids()))));

DROP POLICY "Admins can manage all teacher signatures" ON public."teacher_signatures";
CREATE POLICY "Admins can manage all teacher signatures" ON public."teacher_signatures" AS PERMISSIVE FOR ALL TO public
  USING (( SELECT is_admin() AS is_admin))
  WITH CHECK (( SELECT is_admin() AS is_admin));

DROP POLICY "School users can manage their teacher signatures" ON public."teacher_signatures";
CREATE POLICY "School users can manage their teacher signatures" ON public."teacher_signatures" AS PERMISSIVE FOR ALL TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())))
  WITH CHECK ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "Teachers can manage their own signature" ON public."teacher_signatures";
CREATE POLICY "Teachers can manage their own signature" ON public."teacher_signatures" AS PERMISSIVE FOR ALL TO public
  USING (((teacher_signatures.teacher_id IN ( SELECT private.my_teacher_ids()))))
  WITH CHECK (((teacher_signatures.teacher_id IN ( SELECT private.my_teacher_ids()))));

DROP POLICY "Teachers can view school teacher signatures" ON public."teacher_signatures";
CREATE POLICY "Teachers can view school teacher signatures" ON public."teacher_signatures" AS PERMISSIVE FOR SELECT TO "authenticated"
  USING ((school_id IN ( SELECT private.my_teacher_school_ids())));

DROP POLICY "Admins can manage all teachers" ON public."teachers";
CREATE POLICY "Admins can manage all teachers" ON public."teachers" AS PERMISSIVE FOR ALL TO public
  USING (( SELECT is_admin() AS is_admin));

DROP POLICY "Families can view their children teachers" ON public."teachers";
CREATE POLICY "Families can view their children teachers" ON public."teachers" AS PERMISSIVE FOR SELECT TO "authenticated"
  USING ((id IN ( SELECT private.my_children_teacher_ids())));

DROP POLICY "School users can delete their teachers" ON public."teachers";
CREATE POLICY "School users can delete their teachers" ON public."teachers" AS PERMISSIVE FOR DELETE TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "School users can insert their teachers" ON public."teachers";
CREATE POLICY "School users can insert their teachers" ON public."teachers" AS PERMISSIVE FOR INSERT TO public
  WITH CHECK ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "School users can update their teachers" ON public."teachers";
CREATE POLICY "School users can update their teachers" ON public."teachers" AS PERMISSIVE FOR UPDATE TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "School users can view their teachers" ON public."teachers";
CREATE POLICY "School users can view their teachers" ON public."teachers" AS PERMISSIVE FOR SELECT TO public
  USING ((school_id IN ( SELECT private.my_staff_school_ids())));

DROP POLICY "Teachers can view their school teachers" ON public."teachers";
CREATE POLICY "Teachers can view their school teachers" ON public."teachers" AS PERMISSIVE FOR SELECT TO "authenticated"
  USING ((school_id IN ( SELECT private.my_teacher_school_ids())));

DROP POLICY "School users can view roles in their school" ON public."user_roles";
CREATE POLICY "School users can view roles in their school" ON public."user_roles" AS PERMISSIVE FOR SELECT TO public
  USING (((school_id IS NOT NULL) AND (school_id IN ( SELECT private.my_staff_school_ids()))));

-- ===== S4: helpers that take a user id are no longer callable by signed-in users =====
DO $$
DECLARE fn text;
BEGIN
  FOREACH fn IN ARRAY ARRAY[
    'public.has_role(uuid, public.app_role)',
    'public.has_permission(uuid, text)',
    'public.user_has_permission(uuid, uuid, text)',
    'public.is_school_owner(uuid, uuid)',
    'public.user_school_id(uuid)',
    'public.user_shares_school(uuid, uuid)',
    'public.user_is_student(uuid)',
    'public.teacher_owns_assignment(uuid, uuid)',
    'public.representative_child_in_assignment(uuid, uuid)',
    'public.representative_child_in_gcrp_assignment(uuid, uuid)',
    'public.representative_owns_student(uuid, uuid)',
    'public.student_in_assignment(uuid, uuid)',
    'public.user_has_school_access_to_family(uuid, uuid)',
    'public.user_has_school_access_to_student(uuid, uuid)'
  ] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated', fn);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role', fn);
  END LOOP;
END $$;
