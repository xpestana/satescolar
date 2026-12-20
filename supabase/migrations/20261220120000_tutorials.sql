-- Tutoriales dentro de la app (docs/desc/22-tutoriales.md, etapa 1 de docs/desc/21-modulo-ia.md).
--
-- * public.tutorials: catálogo global, un tutorial por pantalla y rol.
-- * public.user_tutorial_status: lo que cada usuario hizo con cada tutorial.
--   Sin fila = no visto, así que no hace falta crear filas al dar de alta un colegio, un usuario o
--   un tutorial nuevo (decisión del 2026-12-20: estado por usuario, no por colegio).
-- * Bucket público "tutorials" para videos e imágenes: se leen por URL, solo se suben con la
--   service role (sin políticas en storage.objects para este bucket).

-- ── Catálogo ────────────────────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.tutorials (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key         text NOT NULL UNIQUE CHECK (key ~ '^[a-z0-9]+(\.[a-z0-9-]+)+$'),
  role        text NOT NULL CHECK (role IN ('school', 'teacher', 'representative')),
  route       text NOT NULL CHECK (route LIKE '/%'),
  title       text NOT NULL CHECK (length(title) BETWEEN 1 AND 120),
  message     text NOT NULL DEFAULT '' CHECK (length(message) <= 2000),
  -- [{ "title": text, "description": text, "video_path": text|null }]
  steps       jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(steps) = 'array'),
  module_key  text,
  sort_order  integer NOT NULL DEFAULT 0,
  is_active   boolean NOT NULL DEFAULT true,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (role, route)
);

COMMENT ON TABLE public.tutorials IS
  'Catálogo de tutoriales por pantalla (docs/desc/22-tutoriales.md). video_path es relativo al bucket "tutorials" o una URL https.';

DROP TRIGGER IF EXISTS update_tutorials_updated_at ON public.tutorials;
CREATE TRIGGER update_tutorials_updated_at
  BEFORE UPDATE ON public.tutorials
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

ALTER TABLE public.tutorials ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "tutorials_select_active" ON public.tutorials;
CREATE POLICY "tutorials_select_active" ON public.tutorials
  FOR SELECT TO authenticated
  USING (is_active OR (SELECT public.is_admin()));

DROP POLICY IF EXISTS "tutorials_admin_all" ON public.tutorials;
CREATE POLICY "tutorials_admin_all" ON public.tutorials
  FOR ALL TO authenticated
  USING ((SELECT public.is_admin()))
  WITH CHECK ((SELECT public.is_admin()));

REVOKE ALL ON public.tutorials FROM anon;
GRANT SELECT ON public.tutorials TO authenticated;
GRANT INSERT, UPDATE, DELETE ON public.tutorials TO authenticated; -- solo pasa el admin (RLS)
REVOKE TRUNCATE, REFERENCES, TRIGGER ON public.tutorials FROM authenticated;

-- ── Estado por usuario ─────────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.user_tutorial_status (
  user_id     uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users (id) ON DELETE CASCADE,
  tutorial_id uuid NOT NULL REFERENCES public.tutorials (id) ON DELETE CASCADE,
  -- Colegio desde el que lo vio, para el resumen por colegio del admin. Puede ser null.
  school_id   uuid REFERENCES public.schools (id) ON DELETE SET NULL,
  status      text NOT NULL CHECK (status IN ('completed', 'skipped')),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, tutorial_id)
);

COMMENT ON TABLE public.user_tutorial_status IS
  'Qué hizo cada usuario con cada tutorial. Sin fila = no visto (se muestra al entrar a la pantalla).';

CREATE INDEX IF NOT EXISTS user_tutorial_status_school_idx
  ON public.user_tutorial_status (school_id, tutorial_id);

DROP TRIGGER IF EXISTS update_user_tutorial_status_updated_at ON public.user_tutorial_status;
CREATE TRIGGER update_user_tutorial_status_updated_at
  BEFORE UPDATE ON public.user_tutorial_status
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

ALTER TABLE public.user_tutorial_status ENABLE ROW LEVEL SECURITY;

-- Cada quien lee lo suyo; el admin lee todo (resumen por colegio).
DROP POLICY IF EXISTS "user_tutorial_status_select" ON public.user_tutorial_status;
CREATE POLICY "user_tutorial_status_select" ON public.user_tutorial_status
  FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()) OR (SELECT public.is_admin()));

-- Solo filas propias, y solo con un colegio al que el usuario pertenece (o sin colegio).
DROP POLICY IF EXISTS "user_tutorial_status_insert_own" ON public.user_tutorial_status;
CREATE POLICY "user_tutorial_status_insert_own" ON public.user_tutorial_status
  FOR INSERT TO authenticated
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND (
      school_id IS NULL
      OR school_id IN (SELECT private.my_staff_school_ids())
      OR school_id IN (SELECT private.my_teacher_school_ids())
      OR school_id IN (SELECT private.my_family_school_ids())
    )
  );

DROP POLICY IF EXISTS "user_tutorial_status_update_own" ON public.user_tutorial_status;
CREATE POLICY "user_tutorial_status_update_own" ON public.user_tutorial_status
  FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND (
      school_id IS NULL
      OR school_id IN (SELECT private.my_staff_school_ids())
      OR school_id IN (SELECT private.my_teacher_school_ids())
      OR school_id IN (SELECT private.my_family_school_ids())
    )
  );

-- Borrar lo propio = volver a "no visto".
DROP POLICY IF EXISTS "user_tutorial_status_delete_own" ON public.user_tutorial_status;
CREATE POLICY "user_tutorial_status_delete_own" ON public.user_tutorial_status
  FOR DELETE TO authenticated
  USING (user_id = (SELECT auth.uid()));

REVOKE ALL ON public.user_tutorial_status FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_tutorial_status TO authenticated;
REVOKE TRUNCATE, REFERENCES, TRIGGER ON public.user_tutorial_status FROM authenticated;

-- ── Bucket de videos e imágenes ────────────────────────────────────────────────────────────────
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('tutorials', 'tutorials', true, 52428800,
        ARRAY['video/mp4', 'video/webm', 'image/webp', 'image/png', 'image/jpeg'])
ON CONFLICT (id) DO UPDATE
  SET public = EXCLUDED.public,
      file_size_limit = EXCLUDED.file_size_limit,
      allowed_mime_types = EXCLUDED.allowed_mime_types;

-- ── Bienvenida del colegio ─────────────────────────────────────────────────────────────────────
INSERT INTO public.tutorials (key, role, route, title, message, steps, sort_order)
VALUES (
  'school.welcome',
  'school',
  '/school/dashboard',
  '¡Bienvenidos a SAT Escolar!',
  'Nos alegra tenerlos aquí. En cuatro videos cortos les mostramos cómo dejar listo el colegio: '
  || 'años escolares y secciones, formularios e inscripción, carnet, usuarios y correos, y cómo '
  || 'registrar familias e inscripciones. Pueden verlos ahora o más tarde desde el botón de ayuda.',
  jsonb_build_array(
    jsonb_build_object(
      'title', 'Años escolares y secciones',
      'description', 'Crea el año escolar, sus grados y secciones: es la base de inscripciones, notas y pagos.',
      'video_path', 'school/welcome/01-anos-escolares-y-secciones.mp4'),
    jsonb_build_object(
      'title', 'Formularios y planilla de inscripción',
      'description', 'Elige qué datos se piden a cada familia y arma la planilla de inscripción del colegio.',
      'video_path', 'school/welcome/02-formularios-y-planilla.mp4'),
    jsonb_build_object(
      'title', 'Carnet, usuarios y permisos, y correos',
      'description', 'Diseña el carnet, crea usuarios para tu equipo con sus permisos y ajusta los correos que reciben las familias.',
      'video_path', 'school/welcome/03-carnet-usuarios-correos.mp4'),
    jsonb_build_object(
      'title', 'Familias, inscripciones y búsqueda avanzada',
      'description', 'Registra familias, inscribe estudiantes y encuentra cualquier dato con la búsqueda avanzada.',
      'video_path', 'school/welcome/04-familias-inscripciones-busqueda.mp4')
  ),
  0
)
ON CONFLICT (key) DO UPDATE
  SET title = EXCLUDED.title,
      message = EXCLUDED.message,
      steps = EXCLUDED.steps,
      route = EXCLUDED.route,
      sort_order = EXCLUDED.sort_order;
