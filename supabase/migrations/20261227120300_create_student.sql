-- A student and the link to the school are saved together (docs/desc/04-estudiantes.md).
--
-- Before, the browser inserted the student and then the link in a second request. When that one
-- failed, the student existed but did not show in Inscripciones or in Centro de Consultas, and a
-- retry created a second record.
--
-- SECURITY INVOKER: the RLS of students and student_schools decides, exactly as when the browser
-- wrote them.
CREATE OR REPLACE FUNCTION public.create_student(
  _id uuid,
  _school_id uuid,
  _family_id uuid,
  _document_id text,
  _photo_url text,
  _form_data jsonb
)
RETURNS uuid
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.family_schools fs
    WHERE fs.family_id = _family_id AND fs.school_id = _school_id
  ) THEN
    RAISE EXCEPTION 'La familia no pertenece a este colegio. No se guardó nada.' USING ERRCODE = 'P0001';
  END IF;

  INSERT INTO public.students (id, family_id, document_id, photo_url, form_data)
  VALUES (_id, _family_id, _document_id, _photo_url, coalesce(_form_data, '{}'::jsonb));

  INSERT INTO public.student_schools (student_id, school_id)
  VALUES (_id, _school_id);

  RETURN _id;
END;
$$;

REVOKE ALL ON FUNCTION public.create_student(uuid, uuid, uuid, text, text, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_student(uuid, uuid, uuid, text, text, jsonb) TO authenticated, service_role;

-- The only student left without a link (production, saved on 2026-12-14). No rows anywhere else.
INSERT INTO public.student_schools (student_id, school_id)
SELECT s.id, fs.school_id
FROM public.students s
JOIN public.family_schools fs ON fs.family_id = s.family_id
WHERE s.id = 'ed13465a-b328-4119-914a-22c870534287'
ON CONFLICT (student_id, school_id) DO NOTHING;
