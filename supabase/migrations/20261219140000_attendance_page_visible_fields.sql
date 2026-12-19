-- Attendance list: the page answers in one request.
--
-- 20261219120000 let the screen name the form fields it shows (_form_keys). The screen only
-- knows them after reading form_fields, so it asked for the page twice: once without them and
-- once with them (~1.3 s). Now the function itself returns, from the person's form, the name,
-- document and phone keys plus the fields the school shows for that form (form_fields with
-- is_visible), so the screen asks once, while form_fields loads (docs/RENDIMIENTO.md, H3).
--
-- SECURITY INVOKER as before: attendance, people and form_fields are read with the caller's RLS.

DROP FUNCTION IF EXISTS public.get_attendance_records_page(uuid, text, date, text, integer, integer, text[]);

CREATE OR REPLACE FUNCTION public.get_attendance_records_page(
  _school_id uuid,
  _entity_type text,
  _date_from date,
  _search text DEFAULT NULL,
  _limit integer DEFAULT 50,
  _offset integer DEFAULT 0
)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  WITH terms AS (
    SELECT coalesce(array_agg(t), '{}') AS t
    FROM regexp_split_to_table(
      translate(lower(coalesce(_search, '')), 'ÁÀÄÂÃÉÈËÊÍÌÏÎÓÒÖÔÕÚÙÜÛÑÇáàäâãéèëêíìïîóòöôõúùüûñç', 'aaaaaeeeeiiiiooooouuuuncaaaaaeeeeiiiiooooouuuunc'), '\s+'
    ) t
    WHERE t <> ''
  ),
  base AS (
    SELECT ar.id, ar.attendance_date, ar.attendance_time, ar.attendance_timestamp, ar.record_type,
      ar.status, ar.notification_sent, ar.notification_email, ar.momento, ar.subject_id, ar.entity_id,
      p.form_data, p.document_id, p.email, p.phone
    FROM public.attendance_records ar
    LEFT JOIN LATERAL (
      SELECT s.form_data, s.document_id, NULL::text AS email, NULL::text AS phone
      FROM public.students s WHERE _entity_type = 'student' AND s.id = ar.entity_id
      UNION ALL
      SELECT t.form_data, t.document_id, t.email, t.phone
      FROM public.teachers t WHERE _entity_type = 'teacher' AND t.id = ar.entity_id
      UNION ALL
      SELECT rp.form_data, rp.document_id, rp.email, rp.phone
      FROM public.representatives rp WHERE _entity_type = 'representative' AND rp.id = ar.entity_id
    ) p ON true
    WHERE ar.school_id = _school_id AND ar.entity_type = _entity_type AND ar.attendance_date >= _date_from
  ),
  matched AS (
    SELECT b.*
    FROM base b, terms
    WHERE cardinality(terms.t) = 0 OR (
      SELECT bool_and(strpos(hay.h, term) > 0)
      FROM (SELECT translate(lower(concat_ws(' ',
          b.form_data ->> 'primer_nombre', b.form_data ->> 'segundo_nombre',
          b.form_data ->> 'primer_apellido', b.form_data ->> 'segundo_apellido',
          coalesce(nullif(b.document_id, ''), b.form_data ->> 'documento'),
          b.email)), 'ÁÀÄÂÃÉÈËÊÍÌÏÎÓÒÖÔÕÚÙÜÛÑÇáàäâãéèëêíìïîóòöôõúùüûñç', 'aaaaaeeeeiiiiooooouuuuncaaaaaeeeeiiiiooooouuuunc') AS h) hay,
        unnest(terms.t) term
    )
  ),
  form_keys AS (
    -- Name, document and phone, plus the form fields the school shows for this kind of person.
    SELECT ARRAY['primer_nombre', 'segundo_nombre', 'primer_apellido', 'segundo_apellido',
      'documento', 'telefono'] || coalesce(array_agg(ff.field_name), '{}') AS k
    FROM public.form_fields ff
    WHERE ff.school_id = _school_id AND ff.form_type::text = _entity_type AND ff.is_visible
  ),
  page AS (
    SELECT m.* FROM matched m
    ORDER BY m.attendance_timestamp DESC NULLS LAST, m.id
    LIMIT _limit OFFSET greatest(_offset, 0)
  )
  SELECT jsonb_build_object(
    'total', (SELECT count(*) FROM matched),
    'rows', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'id', pg.id, 'attendance_date', pg.attendance_date, 'attendance_time', pg.attendance_time,
        'record_type', pg.record_type, 'status', pg.status, 'notification_sent', pg.notification_sent,
        'notification_email', pg.notification_email, 'momento', pg.momento, 'subject_id', pg.subject_id,
        'entity_id', pg.entity_id,
        'form_data', (
          SELECT jsonb_object_agg(k, pg.form_data -> k)
          FROM unnest((SELECT fk.k FROM form_keys fk)) k
          WHERE pg.form_data ? k
        ), 'document_id', pg.document_id,
        'email', pg.email, 'phone', pg.phone, 'subject_name', sub.name
      ) ORDER BY pg.attendance_timestamp DESC NULLS LAST, pg.id)
      FROM page pg LEFT JOIN public.school_subjects sub ON sub.id = pg.subject_id
    ), '[]'::jsonb)
  );
$$;

REVOKE ALL ON FUNCTION public.get_attendance_records_page(uuid, text, date, text, integer, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_attendance_records_page(uuid, text, date, text, integer, integer) TO authenticated;
