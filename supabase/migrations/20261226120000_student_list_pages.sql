-- Centro de Consultas (Estudiantes) and Inscripciones: one page from the database, with grade
-- and section filters (docs/RENDIMIENTO.md, H3).
--
-- Before, both screens downloaded every student of the school (plus enrollments, families and
-- representatives) and filtered and paged in the browser. Now the database filters by school
-- year, grade, section and search, sorts, and returns the page with the total.
--
-- Both page functions are SECURITY INVOKER: rows are read with the caller's RLS, and they answer
-- only school staff or the platform admin. The helpers are pure lookups in `private`.

-- Label that students.form_data.nivel_grado stores for each grade_level (GRADE_LABELS in
-- src/lib/gradeLevels.ts). Used when no school year is chosen and the grade comes from the form.
CREATE OR REPLACE FUNCTION private.grade_level_label(_grade_level text)
RETURNS text
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
SET search_path = ''
AS $$
  SELECT CASE _grade_level
    WHEN 'pre_maternal' THEN 'Pre-Maternal'
    WHEN 'maternal' THEN 'Maternal'
    WHEN 'inicial' THEN 'Inicial'
    WHEN 'i_nivel' THEN 'I Nivel'
    WHEN 'ii_nivel' THEN 'II Nivel'
    WHEN 'iii_nivel' THEN 'III Nivel'
    WHEN 'primaria' THEN 'Primaria'
    WHEN '1_grado' THEN '1er Grado'
    WHEN '2_grado' THEN '2do Grado'
    WHEN '3_grado' THEN '3er Grado'
    WHEN '4_grado' THEN '4to Grado'
    WHEN '5_grado' THEN '5to Grado'
    WHEN '6_grado' THEN '6to Grado'
    WHEN 'media_general' THEN 'Media General'
    WHEN '1_ano' THEN '1er Año'
    WHEN '2_ano' THEN '2do Año'
    WHEN '3_ano' THEN '3er Año'
    WHEN '4_ano' THEN '4to Año'
    WHEN '5_ano' THEN '5to Año'
    WHEN '6_ano' THEN '6to Año'
    WHEN 'media_tecnica' THEN 'Media Técnica'
  END;
$$;

REVOKE ALL ON FUNCTION private.grade_level_label(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.grade_level_label(text) TO authenticated;

-- Centro de Consultas › Búsqueda avanzada › Estudiantes. Every student of the school, or with
-- _school_year_id only those enrolled that year. Filters:
--   _grade_level  with a year, the grade of the enrollment's section; without a year, the
--                 nivel_grado of the form.
--   _section_id   with a year, the section of that year's enrollment; without a year, any
--                 enrollment of the student in that section.
--   _search       document, family surnames or any visible field of the student form (geographic
--                 fields by their name), without accents.
-- Sorted by surnames and names. _limit NULL returns every match (export).
-- Returns {total, rows}; each row has the student columns the screen shows and its family.
CREATE OR REPLACE FUNCTION public.get_student_search_page(
  _school_id uuid,
  _school_year_id uuid DEFAULT NULL,
  _search text DEFAULT NULL,
  _grade_level text DEFAULT NULL,
  _section_id uuid DEFAULT NULL,
  _limit integer DEFAULT 10,
  _offset integer DEFAULT 0
)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  WITH q AS (
    SELECT nullif(public.search_normalize(btrim(_search)), '') AS q
  ),
  visible_fields AS (
    SELECT ff.field_name
    FROM public.form_fields ff
    WHERE ff.school_id = _school_id AND ff.form_type::text = 'student' AND ff.is_visible
  ),
  -- Geographic selects store a UUID and the screen shows its name: ids whose name matches, found
  -- once per search instead of looking up every value.
  geo_hits AS MATERIALIZED (
    SELECT st.id::text AS id FROM public.states st, q WHERE strpos(public.search_normalize(st.name), q.q) > 0
    UNION SELECT m.id::text FROM public.municipalities m, q WHERE strpos(public.search_normalize(m.name), q.q) > 0
    UNION SELECT c.id::text FROM public.cities c, q WHERE strpos(public.search_normalize(c.name), q.q) > 0
    UNION SELECT p.id::text FROM public.parishes p, q WHERE strpos(public.search_normalize(p.name), q.q) > 0
  ),
  base AS (
    SELECT s.id, s.document_id, s.photo_url, s.form_data, s.family_id,
      f.id AS f_id, f.father_last_name, f.mother_last_name, f.is_suspended, f.contact_phone, f.address,
      e.section_id, sec.grade_level::text AS grade_level,
      public.search_normalize(concat_ws(' ',
        nullif(s.form_data ->> 'primer_apellido', ''), nullif(s.form_data ->> 'segundo_apellido', ''),
        nullif(s.form_data ->> 'primer_nombre', ''), nullif(s.form_data ->> 'segundo_nombre', ''))) AS sort_key
    FROM public.student_schools ss
    JOIN public.students s ON s.id = ss.student_id
    LEFT JOIN public.families f ON f.id = s.family_id
    LEFT JOIN public.enrollments e
      ON _school_year_id IS NOT NULL
      AND e.student_id = s.id AND e.school_id = _school_id AND e.school_year_id = _school_year_id
    LEFT JOIN public.sections sec ON sec.id = e.section_id
    WHERE ss.school_id = _school_id
      AND (SELECT public.is_school_staff(_school_id) OR public.is_admin())
      AND (_school_year_id IS NULL OR e.id IS NOT NULL)
  ),
  matched AS (
    SELECT b.*
    FROM base b, q
    WHERE (
        _section_id IS NOT NULL
        OR _grade_level IS NULL
        OR (_school_year_id IS NOT NULL AND b.grade_level = _grade_level)
        OR (_school_year_id IS NULL AND b.form_data ->> 'nivel_grado' = private.grade_level_label(_grade_level))
      )
      AND (
        _section_id IS NULL
        OR (_school_year_id IS NOT NULL AND b.section_id = _section_id)
        OR (_school_year_id IS NULL AND EXISTS (
          SELECT 1 FROM public.enrollments ae
          WHERE ae.student_id = b.id AND ae.school_id = _school_id AND ae.section_id = _section_id))
      )
      AND (
        q.q IS NULL
        OR strpos(public.search_normalize(b.document_id), q.q) > 0
        OR strpos(public.search_normalize(concat_ws(' ', b.father_last_name, b.mother_last_name)), q.q) > 0
        OR EXISTS (
          SELECT 1
          FROM jsonb_each_text(CASE WHEN jsonb_typeof(b.form_data) = 'object' THEN b.form_data ELSE '{}'::jsonb END) kv
          JOIN visible_fields vf ON vf.field_name = kv.key
          WHERE CASE WHEN kv.value ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
            THEN lower(kv.value) IN (SELECT gh.id FROM geo_hits gh)
            ELSE strpos(public.search_normalize(kv.value), q.q) > 0 END)
      )
  ),
  page AS (
    SELECT m.* FROM matched m
    ORDER BY m.sort_key, m.id
    LIMIT _limit OFFSET greatest(coalesce(_offset, 0), 0)
  )
  SELECT jsonb_build_object(
    'total', (SELECT count(*) FROM matched),
    'rows', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'id', pg.id,
        'document_id', pg.document_id,
        'photo_url', pg.photo_url,
        'form_data', pg.form_data,
        'family_id', pg.family_id,
        'families', CASE WHEN pg.f_id IS NOT NULL THEN jsonb_build_object(
          'father_last_name', pg.father_last_name, 'mother_last_name', pg.mother_last_name,
          'is_suspended', pg.is_suspended, 'contact_phone', pg.contact_phone, 'address', pg.address) END
      ) ORDER BY pg.sort_key, pg.id)
      FROM page pg
    ), '[]'::jsonb)
  );
$$;

REVOKE ALL ON FUNCTION public.get_student_search_page(uuid, uuid, text, text, uuid, integer, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_student_search_page(uuid, uuid, text, text, uuid, integer, integer) TO authenticated;

-- Inscripciones: the school's active students with their enrollment of _school_year_id (none when
-- it is NULL). Filters:
--   _status       'enrolled', 'pending' or NULL (all).
--   _grade_level  enrolled: the grade of the section; pending: the nivel_grado of the form, and
--                 pending students without nivel_grado stay in the list (as the screen did).
--   _section_id   only students enrolled in that section.
--   _search       full name, document or family surnames, without accents.
-- Sorted by surnames and names. _limit NULL returns every match (export).
-- Returns {total, enrolled, rows}: the counters cover every match, not only the page.
CREATE OR REPLACE FUNCTION public.get_enrollment_list_page(
  _school_id uuid,
  _school_year_id uuid DEFAULT NULL,
  _search text DEFAULT NULL,
  _status text DEFAULT NULL,
  _grade_level text DEFAULT NULL,
  _section_id uuid DEFAULT NULL,
  _limit integer DEFAULT 20,
  _offset integer DEFAULT 0
)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  WITH q AS (
    SELECT nullif(public.search_normalize(btrim(_search)), '') AS q
  ),
  base AS (
    SELECT s.id, s.document_id, s.photo_url, s.form_data, s.family_id,
      CASE WHEN f.id IS NULL THEN ''
        ELSE coalesce(nullif(btrim(concat_ws(' ', nullif(f.father_last_name, ''), nullif(f.mother_last_name, ''))), ''),
          'Sin apellido') END AS family_name,
      e.id AS enrollment_id, e.enrollment_type, e.section_id,
      sec.name AS section_name, sec.grade_level::text AS grade_level, sec.is_technical,
      concat_ws(' ', nullif(s.form_data ->> 'primer_nombre', ''), nullif(s.form_data ->> 'segundo_nombre', ''),
        nullif(s.form_data ->> 'primer_apellido', ''), nullif(s.form_data ->> 'segundo_apellido', '')) AS full_name,
      public.search_normalize(concat_ws(' ',
        nullif(s.form_data ->> 'primer_apellido', ''), nullif(s.form_data ->> 'segundo_apellido', ''),
        nullif(s.form_data ->> 'primer_nombre', ''), nullif(s.form_data ->> 'segundo_nombre', ''))) AS sort_key
    FROM public.student_schools ss
    JOIN public.students s ON s.id = ss.student_id
    LEFT JOIN public.families f ON f.id = s.family_id
    LEFT JOIN public.enrollments e
      ON e.student_id = s.id AND e.school_id = _school_id AND e.school_year_id = _school_year_id
    LEFT JOIN public.sections sec ON sec.id = e.section_id
    WHERE ss.school_id = _school_id
      AND s.status::text = 'active'
      AND (SELECT public.is_school_staff(_school_id) OR public.is_admin())
  ),
  matched AS (
    SELECT b.*
    FROM base b, q
    WHERE (_status IS NULL
        OR (_status = 'enrolled' AND b.enrollment_id IS NOT NULL)
        OR (_status = 'pending' AND b.enrollment_id IS NULL))
      AND (_grade_level IS NULL
        OR (b.enrollment_id IS NOT NULL AND b.grade_level = _grade_level)
        OR (b.enrollment_id IS NULL AND (
          coalesce(b.form_data ->> 'nivel_grado', '') = ''
          OR b.form_data ->> 'nivel_grado' = private.grade_level_label(_grade_level))))
      AND (_section_id IS NULL OR b.section_id = _section_id)
      AND (q.q IS NULL
        OR strpos(public.search_normalize(b.full_name), q.q) > 0
        OR strpos(public.search_normalize(b.document_id), q.q) > 0
        OR strpos(public.search_normalize(b.family_name), q.q) > 0)
  ),
  page AS (
    SELECT m.* FROM matched m
    ORDER BY m.sort_key, m.id
    LIMIT _limit OFFSET greatest(coalesce(_offset, 0), 0)
  )
  SELECT jsonb_build_object(
    'total', (SELECT count(*) FROM matched),
    'enrolled', (SELECT count(*) FROM matched WHERE enrollment_id IS NOT NULL),
    'rows', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'id', pg.id,
        'document_id', pg.document_id,
        'photo_url', pg.photo_url,
        'form_data', pg.form_data,
        'family_id', pg.family_id,
        'family_name', pg.family_name,
        'enrollment', CASE WHEN pg.enrollment_id IS NOT NULL THEN jsonb_build_object(
          'id', pg.enrollment_id, 'enrollment_type', pg.enrollment_type, 'section_id', pg.section_id,
          'section_name', pg.section_name, 'grade_level', pg.grade_level, 'is_technical', pg.is_technical) END
      ) ORDER BY pg.sort_key, pg.id)
      FROM page pg
    ), '[]'::jsonb)
  );
$$;

REVOKE ALL ON FUNCTION public.get_enrollment_list_page(uuid, uuid, text, text, text, uuid, integer, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_enrollment_list_page(uuid, uuid, text, text, text, uuid, integer, integer) TO authenticated;
