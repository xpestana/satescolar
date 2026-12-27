-- Centro de Consultas (Representantes and Docentes): one page from the database, like Estudiantes
-- (20261226120000_student_list_pages.sql; docs/RENDIMIENTO.md, H3).
--
-- Before, both tabs downloaded everybody in the school and searched and paged in the browser
-- (~2 s with 574 representatives). Both page functions are SECURITY INVOKER: rows are read with the
-- caller's RLS, and they answer only school staff or the platform admin.
--
-- representatives.search_text and sort_name are computed on write, with the helpers of students. A
-- school has few teachers (39 at most today), so theirs are computed in the query.

ALTER TABLE public.representatives ADD COLUMN IF NOT EXISTS search_text text;
ALTER TABLE public.representatives ADD COLUMN IF NOT EXISTS sort_name text;

CREATE OR REPLACE FUNCTION private.representatives_sync_search()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.search_text := private.student_search_text(NEW.form_data, NEW.document_id);
  NEW.sort_name := private.student_sort_name(NEW.form_data);
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.representatives_sync_search() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.representatives_sync_search() TO authenticated, service_role;

DROP TRIGGER IF EXISTS representatives_sync_search ON public.representatives;
CREATE TRIGGER representatives_sync_search
  BEFORE INSERT OR UPDATE OF form_data, document_id ON public.representatives
  FOR EACH ROW EXECUTE FUNCTION private.representatives_sync_search();

-- Existing representatives. The updated_at trigger is paused for this backfill only, inside the
-- migration's transaction, so nobody's updated_at changes.
ALTER TABLE public.representatives DISABLE TRIGGER update_representatives_updated_at;
UPDATE public.representatives r
SET search_text = private.student_search_text(r.form_data, r.document_id),
    sort_name = private.student_sort_name(r.form_data)
WHERE r.search_text IS DISTINCT FROM private.student_search_text(r.form_data, r.document_id)
   OR r.sort_name IS DISTINCT FROM private.student_sort_name(r.form_data);
ALTER TABLE public.representatives ENABLE TRIGGER update_representatives_updated_at;

-- Ids (as text) of the states, municipalities, cities and parishes whose name contains the
-- normalized text: geographic selects store a UUID and the screens show its name.
CREATE OR REPLACE FUNCTION private.geo_ids_by_name(_q text)
RETURNS text[]
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT coalesce(array_agg(g.id::text), '{}')
  FROM (
    SELECT st.id, st.name FROM public.states st
    UNION ALL SELECT m.id, m.name FROM public.municipalities m
    UNION ALL SELECT c.id, c.name FROM public.cities c
    UNION ALL SELECT p.id, p.name FROM public.parishes p
  ) g
  WHERE _q IS NOT NULL AND strpos(public.search_normalize(g.name), _q) > 0;
$$;

REVOKE ALL ON FUNCTION private.geo_ids_by_name(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.geo_ids_by_name(text) TO authenticated;

-- Does one of the given fields of the form contain the normalized text? _geo_ids comes from
-- private.geo_ids_by_name.
CREATE OR REPLACE FUNCTION private.form_data_matches(_form_data jsonb, _fields text[], _q text, _geo_ids text[])
RETURNS boolean
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM jsonb_each_text(CASE WHEN jsonb_typeof(_form_data) = 'object' THEN _form_data ELSE '{}'::jsonb END) kv
    WHERE kv.key = ANY (_fields)
      AND (strpos(public.search_normalize(kv.value), _q) > 0 OR lower(kv.value) = ANY (_geo_ids))
  );
$$;

REVOKE ALL ON FUNCTION private.form_data_matches(jsonb, text[], text, text[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.form_data_matches(jsonb, text[], text, text[]) TO authenticated;

-- Centro de Consultas › Búsqueda avanzada › Representantes: the representatives of the school's
-- families. Filters:
--   _is_primary  true or false; NULL for all.
--   _search      document, email, phone, family surnames, names of the family's students or any
--                visible field of the representative form, without accents.
-- Sorted by surnames and names. _limit NULL returns every match (export).
-- Returns {total, rows}; each row has the columns the screen shows, its family and its students.
CREATE OR REPLACE FUNCTION public.get_representative_search_page(
  _school_id uuid,
  _search text DEFAULT NULL,
  _is_primary boolean DEFAULT NULL,
  _limit integer DEFAULT 10,
  _offset integer DEFAULT 0
)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  WITH q AS MATERIALIZED (
    SELECT n.q, private.geo_ids_by_name(n.q) AS geo_ids,
      (SELECT coalesce(array_agg(ff.field_name), '{}') FROM public.form_fields ff
       WHERE ff.school_id = _school_id AND ff.form_type::text = 'representative' AND ff.is_visible) AS fields
    FROM (SELECT nullif(public.search_normalize(btrim(_search)), '') AS q) n
  ),
  -- Only light columns leave this step: the form is read again for the page alone.
  matched AS (
    SELECT r.id, coalesce(r.sort_name, '') AS sort_key
    FROM public.family_schools fs
    JOIN public.families f ON f.id = fs.family_id
    JOIN public.representatives r ON r.family_id = f.id
    CROSS JOIN q
    WHERE fs.school_id = _school_id
      AND (SELECT public.is_school_staff(_school_id) OR public.is_admin())
      AND (_is_primary IS NULL OR r.is_primary = _is_primary)
      AND (
        q.q IS NULL
        OR strpos(public.search_normalize(r.document_id), q.q) > 0
        OR strpos(public.search_normalize(r.email), q.q) > 0
        OR strpos(public.search_normalize(r.phone), q.q) > 0
        OR strpos(public.search_normalize(concat_ws(' ', f.father_last_name, f.mother_last_name)), q.q) > 0
        -- search_text (normalized on write) discards almost everyone with one strpos; the check on
        -- visible fields only runs on the candidates.
        OR ((r.search_text IS NULL OR strpos(r.search_text, q.q) > 0)
          AND private.form_data_matches(r.form_data, q.fields, q.q, q.geo_ids))
        OR EXISTS (
          SELECT 1 FROM public.students s
          WHERE s.family_id = f.id
            AND strpos(public.search_normalize(concat_ws(' ',
              nullif(s.form_data ->> 'primer_nombre', ''), nullif(s.form_data ->> 'primer_apellido', ''))), q.q) > 0)
      )
  ),
  page AS (
    SELECT m.id, m.sort_key FROM matched m
    ORDER BY m.sort_key, m.id
    LIMIT _limit OFFSET greatest(coalesce(_offset, 0), 0)
  )
  SELECT jsonb_build_object(
    'total', (SELECT count(*) FROM matched),
    'rows', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'id', r.id,
        'family_id', r.family_id,
        'document_id', r.document_id,
        'photo_url', r.photo_url,
        'email', r.email,
        'phone', r.phone,
        'is_primary', r.is_primary,
        'form_data', r.form_data,
        'families', jsonb_build_object(
          'father_last_name', f.father_last_name, 'mother_last_name', f.mother_last_name),
        'students', (
          SELECT coalesce(jsonb_agg(coalesce(nullif(concat_ws(' ',
              nullif(s.form_data ->> 'primer_nombre', ''), nullif(s.form_data ->> 'primer_apellido', '')), ''),
              'Sin nombre') ORDER BY s.sort_name, s.id), '[]'::jsonb)
          FROM public.students s WHERE s.family_id = r.family_id)
      ) ORDER BY pg.sort_key, pg.id)
      FROM page pg
      JOIN public.representatives r ON r.id = pg.id
      JOIN public.families f ON f.id = r.family_id
    ), '[]'::jsonb)
  );
$$;

REVOKE ALL ON FUNCTION public.get_representative_search_page(uuid, text, boolean, integer, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_representative_search_page(uuid, text, boolean, integer, integer) TO authenticated;

-- Centro de Consultas › Búsqueda avanzada › Docentes: the teachers of the school. _search looks at
-- document, email, phone and the visible fields of the teacher form, without accents. Sorted by
-- surnames and names. _limit NULL returns every match (export). Returns {total, rows}.
CREATE OR REPLACE FUNCTION public.get_teacher_search_page(
  _school_id uuid,
  _search text DEFAULT NULL,
  _limit integer DEFAULT 10,
  _offset integer DEFAULT 0
)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  WITH q AS MATERIALIZED (
    SELECT n.q, private.geo_ids_by_name(n.q) AS geo_ids,
      (SELECT coalesce(array_agg(ff.field_name), '{}') FROM public.form_fields ff
       WHERE ff.school_id = _school_id AND ff.form_type::text = 'teacher' AND ff.is_visible) AS fields
    FROM (SELECT nullif(public.search_normalize(btrim(_search)), '') AS q) n
  ),
  matched AS (
    SELECT t.id, private.student_sort_name(t.form_data) AS sort_key
    FROM public.teachers t
    CROSS JOIN q
    WHERE t.school_id = _school_id
      AND (SELECT public.is_school_staff(_school_id) OR public.is_admin())
      AND (
        q.q IS NULL
        OR strpos(public.search_normalize(t.document_id), q.q) > 0
        OR strpos(public.search_normalize(t.email), q.q) > 0
        OR strpos(public.search_normalize(t.phone), q.q) > 0
        OR private.form_data_matches(t.form_data, q.fields, q.q, q.geo_ids)
      )
  ),
  page AS (
    SELECT m.id, m.sort_key FROM matched m
    ORDER BY m.sort_key, m.id
    LIMIT _limit OFFSET greatest(coalesce(_offset, 0), 0)
  )
  SELECT jsonb_build_object(
    'total', (SELECT count(*) FROM matched),
    'rows', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'id', t.id,
        'document_id', t.document_id,
        'photo_url', t.photo_url,
        'email', t.email,
        'phone', t.phone,
        'form_data', t.form_data
      ) ORDER BY pg.sort_key, pg.id)
      FROM page pg
      JOIN public.teachers t ON t.id = pg.id
    ), '[]'::jsonb)
  );
$$;

REVOKE ALL ON FUNCTION public.get_teacher_search_page(uuid, text, integer, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_teacher_search_page(uuid, text, integer, integer) TO authenticated;
