-- Admin › Administradores: one call returns the platform admins with name, phone, email and
-- suspension.
--
-- Before, the screen made three requests one after another: user_roles, profiles, and the
-- get-user-emails Edge Function (one auth lookup per account), ~2.6 s in total. This function
-- answers in one request (docs/RENDIMIENTO.md, H3).
--
-- Admin only: it reads auth.users (emails, suspensions), like get-user-emails does for an admin.
-- Returns a single jsonb array (not SETOF), so PostgREST's 1,000-row limit does not apply.

CREATE OR REPLACE FUNCTION public.get_system_admins()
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
    RAISE EXCEPTION 'Solo el administrador puede ver los administradores' USING ERRCODE = '42501';
  END IF;

  WITH roles AS (
    -- One row per account; with repeated rows the newest wins.
    SELECT DISTINCT ON (ur.user_id) ur.id, ur.user_id
    FROM public.user_roles ur
    WHERE ur.role = 'admin'
    ORDER BY ur.user_id, ur.id DESC
  )
  SELECT coalesce(jsonb_agg(jsonb_build_object(
      'id', r.id,
      'user_id', r.user_id,
      'full_name', p.full_name,
      'phone', p.phone,
      'email', u.email,
      'banned_until', u.banned_until
    ) ORDER BY p.full_name NULLS LAST, r.id), '[]'::jsonb)
  INTO result
  FROM roles r
  LEFT JOIN public.profiles p ON p.user_id = r.user_id
  LEFT JOIN auth.users u ON u.id = r.user_id;

  RETURN result;
END;
$$;

REVOKE ALL ON FUNCTION public.get_system_admins() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_system_admins() TO authenticated;
