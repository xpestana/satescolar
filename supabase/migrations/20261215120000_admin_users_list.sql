-- Admin › Usuarios: one call returns every account of a role with all it needs to be listed.
--
-- Before, the screen built the list from 6 sources: user_roles, profiles, teachers, families,
-- representatives, family_schools, plus the get-user-emails Edge Function (one auth lookup per
-- account). For representatives that was 30 requests and ~8 s (docs/PENDIENTES.md §5).
--
-- The function only gathers raw data; the screen keeps resolving the display name (profiles →
-- teacher / primary representative form_data → family surname → name given at sign-up) with
-- the same helpers as before. From form_data it returns only the name keys.
--
-- Empty fields are left out of each entry. Returns a single jsonb array (not SETOF) so PostgREST's 1,000-row limit does not cut it.
-- Admin only: it reads auth.users (emails, suspensions).

CREATE OR REPLACE FUNCTION public.admin_users_list(_role public.app_role)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  result jsonb;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Solo el administrador puede ver la lista de usuarios' USING ERRCODE = '42501';
  END IF;
  IF _role NOT IN ('school', 'teacher', 'representative') THEN
    RAISE EXCEPTION 'Rol no permitido: %', _role USING ERRCODE = '22023';
  END IF;

  WITH roles AS (
    -- One row per account; with repeated rows the newest wins, as the screen did before.
    SELECT DISTINCT ON (ur.user_id) ur.id, ur.user_id, ur.role, ur.school_id
    FROM public.user_roles ur
    WHERE ur.role = _role
    ORDER BY ur.user_id, ur.id DESC
  )
  SELECT coalesce(jsonb_agg(
    jsonb_strip_nulls(jsonb_build_object(
      'id', r.id,
      'user_id', r.user_id,
      'role', r.role,
      'school_id', r.school_id,
      'school_name', s.name,
      'full_name', p.full_name,
      'login_count', p.login_count,
      'last_login_at', p.last_login_at,
      'email', u.email,
      'banned_until', u.banned_until,
      'meta_full_name', u.raw_user_meta_data ->> 'full_name',
      'teachers', CASE WHEN _role = 'teacher' THEN (
        SELECT coalesce(jsonb_agg(jsonb_build_object(
          'school_id', t.school_id,
          'school_name', ts.name,
          'form_data', jsonb_strip_nulls(jsonb_build_object(
            'primer_nombre', t.form_data -> 'primer_nombre',
            'nombre', t.form_data -> 'nombre',
            'segundo_nombre', t.form_data -> 'segundo_nombre',
            'primer_apellido', t.form_data -> 'primer_apellido',
            'apellido', t.form_data -> 'apellido',
            'segundo_apellido', t.form_data -> 'segundo_apellido'))
        ) ORDER BY t.id), '[]'::jsonb)
        FROM public.teachers t
        LEFT JOIN public.schools ts ON ts.id = t.school_id
        WHERE t.user_id = r.user_id
      ) END,
      'families', CASE WHEN _role = 'representative' THEN (
        SELECT coalesce(jsonb_agg(jsonb_build_object(
          'father_last_name', f.father_last_name,
          'mother_last_name', f.mother_last_name,
          'primary_rep', (
            -- The primary representative, or the first one registered
            SELECT jsonb_strip_nulls(jsonb_build_object(
              'primer_nombre', rp.form_data -> 'primer_nombre',
              'nombre', rp.form_data -> 'nombre',
              'segundo_nombre', rp.form_data -> 'segundo_nombre',
              'primer_apellido', rp.form_data -> 'primer_apellido',
              'apellido', rp.form_data -> 'apellido',
              'last_name', rp.form_data -> 'last_name',
              'segundo_apellido', rp.form_data -> 'segundo_apellido'))
            FROM public.representatives rp
            WHERE rp.family_id = f.id
            ORDER BY rp.is_primary IS TRUE DESC, rp.id
            LIMIT 1
          ),
          'schools', (
            SELECT coalesce(jsonb_agg(jsonb_build_object('school_id', fs.school_id, 'name', fss.name)
              ORDER BY fs.id), '[]'::jsonb)
            FROM public.family_schools fs
            LEFT JOIN public.schools fss ON fss.id = fs.school_id
            WHERE fs.family_id = f.id
          )
        ) ORDER BY f.id), '[]'::jsonb)
        FROM public.families f
        WHERE f.user_id = r.user_id
      ) END
    )) ORDER BY r.id), '[]'::jsonb)
  INTO result
  FROM roles r
  LEFT JOIN public.schools s ON s.id = r.school_id
  LEFT JOIN public.profiles p ON p.user_id = r.user_id
  LEFT JOIN auth.users u ON u.id = r.user_id;

  RETURN result;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_users_list(public.app_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_users_list(public.app_role) TO authenticated;

-- The role selector's numbers: accounts per role in one call (admin only, like the list).
CREATE OR REPLACE FUNCTION public.admin_user_role_counts()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Solo el administrador puede ver la lista de usuarios' USING ERRCODE = '42501';
  END IF;
  RETURN (
    SELECT coalesce(jsonb_object_agg(role, n), '{}'::jsonb)
    FROM (
      SELECT ur.role, count(DISTINCT ur.user_id) AS n
      FROM public.user_roles ur
      WHERE ur.role IN ('school', 'teacher', 'representative')
      GROUP BY ur.role
    ) c
  );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_user_role_counts() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_user_role_counts() TO authenticated;
