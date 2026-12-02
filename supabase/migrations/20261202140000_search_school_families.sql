-- Server-side search and pagination of a school's families.
--
-- The Familias list (/registros/familias) used to read one page of 10 families and filter only
-- that page in the browser, so a family on another page was never found. Loading every family in
-- the browser fixes that but does not scale, and the account emails came from an Edge Function
-- that asks auth for each user one by one.
--
-- search_school_families filters, sorts and paginates in the database and reads the account email
-- straight from auth.users (SECURITY DEFINER). It also feeds the family picker of
-- Editar Estudiante / Editar Representante (_query matches email or names).
-- school_family_counts gives the three counters of the page.
--
-- Only school staff of _school_id get rows (is_school_staff). Only families whose account has the
-- 'representative' role are listed, as before.

-- Lowercase without Spanish accents, for accent-insensitive search.
CREATE OR REPLACE FUNCTION public.search_normalize(_value text)
RETURNS text
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
AS $$
  SELECT lower(translate(coalesce(_value, ''), 'ÁÉÍÓÚÜÑÀÈÌÒÙáéíóúüñàèìòù', 'AEIOUUNAEIOUaeiouunaeiou'));
$$;

CREATE OR REPLACE FUNCTION public.search_school_families(
  _school_id uuid,
  _name text DEFAULT NULL,
  _email text DEFAULT NULL,
  _query text DEFAULT NULL,
  _status text DEFAULT 'all',
  _limit integer DEFAULT 10,
  _offset integer DEFAULT 0,
  _family_id uuid DEFAULT NULL
)
RETURNS TABLE (
  id uuid,
  user_id uuid,
  father_last_name text,
  mother_last_name text,
  contact_phone text,
  address text,
  is_suspended boolean,
  created_at timestamptz,
  email text,
  surname text,
  representative_names jsonb,
  students jsonb,
  total_count bigint
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  WITH params AS (
    SELECT
      nullif(public.search_normalize(trim(_name)), '') AS name_q,
      nullif(public.search_normalize(trim(_email)), '') AS email_q,
      nullif(public.search_normalize(trim(_query)), '') AS any_q
  ),
  base AS (
    SELECT f.id, f.user_id, f.father_last_name, f.mother_last_name, f.contact_phone, f.address,
           f.is_suspended, f.created_at, u.email::text AS email
    FROM public.family_schools fs
    JOIN public.families f ON f.id = fs.family_id
    LEFT JOIN auth.users u ON u.id = f.user_id
    WHERE fs.school_id = _school_id
      AND public.is_school_staff(_school_id)
      AND (_family_id IS NULL OR f.id = _family_id)
      AND EXISTS (
        SELECT 1 FROM public.user_roles ur
        WHERE ur.user_id = f.user_id AND ur.role = 'representative'
      )
      AND (
        coalesce(_status, 'all') = 'all'
        OR (_status = 'active' AND NOT f.is_suspended)
        OR (_status = 'suspended' AND f.is_suspended)
      )
  ),
  enriched AS (
    SELECT
      b.*,
      coalesce(r.names, '[]'::jsonb) AS representative_names,
      coalesce(s.people, '[]'::jsonb) AS students,
      coalesce(
        nullif(trim(concat_ws(' ', b.father_last_name, b.mother_last_name)), ''),
        r.primary_surname,
        s.first_surname,
        ''
      ) AS surname,
      public.search_normalize(concat_ws(' ', b.father_last_name, b.mother_last_name, r.search_text, s.search_text))
        AS name_haystack
    FROM base b
    LEFT JOIN LATERAL (
      SELECT
        jsonb_agg(p.display_name ORDER BY rr.created_at, rr.id) AS names,
        string_agg(p.display_name || ' ' || p.surname, ' ') AS search_text,
        (array_agg(nullif(p.surname, '') ORDER BY rr.is_primary DESC, rr.created_at, rr.id)
          FILTER (WHERE nullif(p.surname, '') IS NOT NULL))[1] AS primary_surname
      FROM public.representatives rr
      CROSS JOIN LATERAL (
        SELECT
          coalesce(nullif(concat_ws(' ', nullif(trim(rr.form_data->>'primer_nombre'), ''),
                                         nullif(trim(rr.form_data->>'primer_apellido'), '')), ''),
                   'Sin nombre') AS display_name,
          trim(concat_ws(' ',
            coalesce(nullif(trim(rr.form_data->>'primer_apellido'), ''),
                     nullif(trim(rr.form_data->>'last_name'), ''),
                     nullif(trim(rr.form_data->>'apellido'), '')),
            nullif(trim(rr.form_data->>'segundo_apellido'), ''))) AS surname
      ) p
      WHERE rr.family_id = b.id
    ) r ON true
    LEFT JOIN LATERAL (
      SELECT
        jsonb_agg(jsonb_build_object('id', st.id, 'name', p.display_name) ORDER BY st.created_at, st.id) AS people,
        string_agg(p.display_name || ' ' || p.surname, ' ') AS search_text,
        (array_agg(nullif(p.surname, '') ORDER BY st.created_at, st.id)
          FILTER (WHERE nullif(p.surname, '') IS NOT NULL))[1] AS first_surname
      FROM public.students st
      CROSS JOIN LATERAL (
        SELECT
          coalesce(nullif(concat_ws(' ', nullif(trim(st.form_data->>'primer_nombre'), ''),
                                         nullif(trim(st.form_data->>'primer_apellido'), '')), ''),
                   'Sin nombre') AS display_name,
          trim(concat_ws(' ',
            coalesce(nullif(trim(st.form_data->>'primer_apellido'), ''),
                     nullif(trim(st.form_data->>'last_name'), ''),
                     nullif(trim(st.form_data->>'apellido'), '')),
            nullif(trim(st.form_data->>'segundo_apellido'), ''))) AS surname
      ) p
      WHERE st.family_id = b.id
    ) s ON true
  ),
  filtered AS (
    SELECT e.*
    FROM enriched e, params q
    -- position() instead of LIKE: emails often contain "_", a LIKE wildcard.
    WHERE (q.name_q IS NULL OR position(q.name_q IN e.name_haystack) > 0)
      AND (q.email_q IS NULL OR position(q.email_q IN public.search_normalize(e.email)) > 0)
      AND (q.any_q IS NULL
           OR position(q.any_q IN e.name_haystack) > 0
           OR position(q.any_q IN public.search_normalize(e.email)) > 0)
  )
  SELECT f.id, f.user_id, f.father_last_name, f.mother_last_name, f.contact_phone, f.address,
         f.is_suspended, f.created_at, f.email, f.surname, f.representative_names, f.students,
         count(*) OVER () AS total_count
  FROM filtered f
  ORDER BY f.created_at DESC, f.id
  LIMIT least(greatest(coalesce(_limit, 10), 1), 100)
  OFFSET greatest(coalesce(_offset, 0), 0);
$$;

CREATE OR REPLACE FUNCTION public.school_family_counts(_school_id uuid)
RETURNS TABLE (families bigint, representatives bigint, students bigint)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  WITH fam AS (
    SELECT f.id
    FROM public.family_schools fs
    JOIN public.families f ON f.id = fs.family_id
    WHERE fs.school_id = _school_id
      AND public.is_school_staff(_school_id)
      AND EXISTS (
        SELECT 1 FROM public.user_roles ur
        WHERE ur.user_id = f.user_id AND ur.role = 'representative'
      )
  )
  SELECT
    (SELECT count(*) FROM fam),
    (SELECT count(*) FROM public.representatives r WHERE r.family_id IN (SELECT id FROM fam)),
    (SELECT count(*) FROM public.students s WHERE s.family_id IN (SELECT id FROM fam));
$$;

-- Lookups by school and by family had no index (the unique key of family_schools starts with family_id).
CREATE INDEX IF NOT EXISTS family_schools_school_id_idx ON public.family_schools (school_id);
CREATE INDEX IF NOT EXISTS representatives_family_id_idx ON public.representatives (family_id);
CREATE INDEX IF NOT EXISTS students_family_id_idx ON public.students (family_id);

REVOKE EXECUTE ON FUNCTION
  public.search_school_families(uuid, text, text, text, text, integer, integer, uuid),
  public.school_family_counts(uuid)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION
  public.search_school_families(uuid, text, text, text, text, integer, integer, uuid),
  public.school_family_counts(uuid)
  TO authenticated, service_role;

COMMENT ON FUNCTION public.search_school_families(uuid, text, text, text, text, integer, integer, uuid) IS
  'Families of a school, filtered (name/members, account email, status), sorted newest first and paginated. School staff only. _family_id returns that family only. Used by /registros/familias and the family picker.';
COMMENT ON FUNCTION public.school_family_counts(uuid) IS
  'Counters of /registros/familias: families, representatives and students of the school. School staff only.';
