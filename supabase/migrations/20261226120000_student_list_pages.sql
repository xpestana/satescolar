-- Centro de Consultas (Estudiantes) and Inscripciones: one page from the database, with grade
-- and section filters (docs/RENDIMIENTO.md, H3).
--
-- Before, both screens downloaded every student of the school (plus enrollments, families and
-- representatives) and filtered and paged in the browser. Now the database filters by school
-- year, grade, section and search, sorts, and returns the page with the total.
--
-- Both page functions are SECURITY INVOKER: rows are read with the caller's RLS, and they answer
-- only school staff or the platform admin. The helpers are pure lookups in `private`.
--
-- Scale: removing accents over a whole form costs ~0.17 ms per student, so doing it in every search
-- took ~1 s for 6,000 students. It is done once on write instead: students.search_text (normalized
-- document and form values, geographic ids as their names) and students.sort_name (surnames and
-- names), kept by a trigger like students_sync_demographics. A search only reads search_text, and
-- the exact per-field check runs just on the students whose search_text contains the text.

-- Normalized search text of a student: document and every form value, geographic UUIDs replaced by
-- the name of their state, municipality, city or parish.
CREATE OR REPLACE FUNCTION private.student_search_text(_form_data jsonb, _document_id text)
RETURNS text
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT public.search_normalize(concat_ws(' ', _document_id, string_agg(coalesce(g.name, kv.value), ' ')))
  FROM jsonb_each_text(CASE WHEN jsonb_typeof(_form_data) = 'object' THEN _form_data ELSE '{}'::jsonb END) kv
  CROSS JOIN LATERAL (
    SELECT CASE WHEN kv.value ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      THEN kv.value::uuid END AS id
  ) x
  LEFT JOIN LATERAL (
    SELECT n.name FROM (
      SELECT st.name FROM public.states st WHERE st.id = x.id
      UNION ALL SELECT m.name FROM public.municipalities m WHERE m.id = x.id
      UNION ALL SELECT c.name FROM public.cities c WHERE c.id = x.id
      UNION ALL SELECT p.name FROM public.parishes p WHERE p.id = x.id
    ) n
    LIMIT 1
  ) g ON true;
$$;

-- Sort key of the lists: surnames, then names, without accents.
CREATE OR REPLACE FUNCTION private.student_sort_name(_form_data jsonb)
RETURNS text
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
SET search_path = ''
AS $$
  SELECT public.search_normalize(concat_ws(' ',
    nullif(_form_data ->> 'primer_apellido', ''), nullif(_form_data ->> 'segundo_apellido', ''),
    nullif(_form_data ->> 'primer_nombre', ''), nullif(_form_data ->> 'segundo_nombre', '')));
$$;

REVOKE ALL ON FUNCTION private.student_search_text(jsonb, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.student_search_text(jsonb, text) TO authenticated, service_role;
REVOKE ALL ON FUNCTION private.student_sort_name(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.student_sort_name(jsonb) TO authenticated, service_role;

ALTER TABLE public.students ADD COLUMN IF NOT EXISTS search_text text;
ALTER TABLE public.students ADD COLUMN IF NOT EXISTS sort_name text;

CREATE OR REPLACE FUNCTION private.students_sync_search()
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

REVOKE ALL ON FUNCTION private.students_sync_search() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.students_sync_search() TO authenticated, service_role;

DROP TRIGGER IF EXISTS students_sync_search ON public.students;
CREATE TRIGGER students_sync_search
  BEFORE INSERT OR UPDATE OF form_data, document_id ON public.students
  FOR EACH ROW EXECUTE FUNCTION private.students_sync_search();

-- Existing students (1,850 in production on 2026-12-26). update_students_updated_at is paused for
-- this backfill only, inside the migration's transaction, so no student's updated_at changes.
ALTER TABLE public.students DISABLE TRIGGER update_students_updated_at;
UPDATE public.students s
SET search_text = private.student_search_text(s.form_data, s.document_id),
    sort_name = private.student_sort_name(s.form_data)
WHERE s.search_text IS DISTINCT FROM private.student_search_text(s.form_data, s.document_id)
   OR s.sort_name IS DISTINCT FROM private.student_sort_name(s.form_data);
ALTER TABLE public.students ENABLE TRIGGER update_students_updated_at;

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
    SELECT s.id, s.document_id, s.form_data, s.search_text,
      f.father_last_name, f.mother_last_name,
      e.section_id, sec.grade_level::text AS grade_level,
      coalesce(s.sort_name, '') AS sort_key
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
  -- Only light columns leave this step: the form of a student is read again for the page alone.
  matched AS (
    SELECT b.id, b.sort_key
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
        -- Form fields: search_text (normalized on write) holds every value, so it discards almost
        -- everyone at the cost of one strpos; the exact check, on visible fields only and with
        -- geographic ids by their name, runs just on the remaining candidates.
        OR (
          (b.search_text IS NULL OR strpos(b.search_text, q.q) > 0)
          AND EXISTS (
            SELECT 1
            FROM jsonb_each_text(CASE WHEN jsonb_typeof(b.form_data) = 'object' THEN b.form_data ELSE '{}'::jsonb END) kv
            JOIN visible_fields vf ON vf.field_name = kv.key
            WHERE CASE WHEN kv.value ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
              THEN lower(kv.value) IN (SELECT gh.id FROM geo_hits gh)
              ELSE strpos(public.search_normalize(kv.value), q.q) > 0 END)
        )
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
        'id', s.id,
        'document_id', s.document_id,
        'photo_url', s.photo_url,
        'form_data', s.form_data,
        'family_id', s.family_id,
        'families', CASE WHEN f.id IS NOT NULL THEN jsonb_build_object(
          'father_last_name', f.father_last_name, 'mother_last_name', f.mother_last_name,
          'is_suspended', f.is_suspended, 'contact_phone', f.contact_phone, 'address', f.address) END
      ) ORDER BY pg.sort_key, pg.id)
      FROM page pg
      JOIN public.students s ON s.id = pg.id
      LEFT JOIN public.families f ON f.id = s.family_id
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
    SELECT s.id, s.family_id, s.document_id, s.search_text, s.form_data,
      CASE WHEN f.id IS NULL THEN ''
        ELSE coalesce(nullif(btrim(concat_ws(' ', nullif(f.father_last_name, ''), nullif(f.mother_last_name, ''))), ''),
          'Sin apellido') END AS family_name,
      e.id AS enrollment_id, e.enrollment_type, e.section_id,
      sec.name AS section_name, sec.grade_level::text AS grade_level, sec.is_technical,
      coalesce(s.sort_name, '') AS sort_key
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
  -- Only light columns leave this step: the form of a student is read again for the page alone.
  matched AS (
    SELECT b.id, b.family_id, b.family_name, b.enrollment_id, b.enrollment_type, b.section_id,
      b.section_name, b.grade_level, b.is_technical, b.sort_key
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
        OR strpos(public.search_normalize(b.family_name), q.q) > 0
        -- Name and document are in search_text (normalized on write): one strpos discards almost
        -- everyone, and the exact check runs on the candidates.
        OR ((b.search_text IS NULL OR strpos(b.search_text, q.q) > 0)
          AND (strpos(public.search_normalize(b.document_id), q.q) > 0
            OR strpos(public.search_normalize(concat_ws(' ',
              nullif(b.form_data ->> 'primer_nombre', ''), nullif(b.form_data ->> 'segundo_nombre', ''),
              nullif(b.form_data ->> 'primer_apellido', ''), nullif(b.form_data ->> 'segundo_apellido', ''))), q.q) > 0)))
  ),
  counts AS (
    SELECT count(*) AS total, count(*) FILTER (WHERE m.enrollment_id IS NOT NULL) AS enrolled
    FROM matched m
  ),
  page AS (
    SELECT m.* FROM matched m
    ORDER BY m.sort_key, m.id
    LIMIT _limit OFFSET greatest(coalesce(_offset, 0), 0)
  )
  SELECT jsonb_build_object(
    'total', (SELECT c.total FROM counts c),
    'enrolled', (SELECT c.enrolled FROM counts c),
    'rows', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'id', pg.id,
        'document_id', s.document_id,
        'photo_url', s.photo_url,
        'form_data', s.form_data,
        'family_id', pg.family_id,
        'family_name', pg.family_name,
        'enrollment', CASE WHEN pg.enrollment_id IS NOT NULL THEN jsonb_build_object(
          'id', pg.enrollment_id, 'enrollment_type', pg.enrollment_type, 'section_id', pg.section_id,
          'section_name', pg.section_name, 'grade_level', pg.grade_level, 'is_technical', pg.is_technical) END
      ) ORDER BY pg.sort_key, pg.id)
      FROM page pg
      JOIN public.students s ON s.id = pg.id
    ), '[]'::jsonb)
  );
$$;

REVOKE ALL ON FUNCTION public.get_enrollment_list_page(uuid, uuid, text, text, text, uuid, integer, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_enrollment_list_page(uuid, uuid, text, text, text, uuid, integer, integer) TO authenticated;
