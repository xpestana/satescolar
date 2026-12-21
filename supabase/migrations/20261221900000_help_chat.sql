-- Chat de ayuda (etapa 2 de docs/desc/21-modulo-ia.md).
-- Cada pregunta y su respuesta quedan en help_messages: sirven para los límites de uso, para el
-- 👍/👎 y para encontrar lo que las guías no cubren. Solo la Edge Function `help-assistant`
-- escribe (service_role); solo el admin SAT lee. Las preguntas pueden traer nombres de estudiantes.

CREATE TABLE IF NOT EXISTS public.help_messages (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id  uuid NOT NULL,
  user_id          uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  school_id        uuid REFERENCES public.schools (id) ON DELETE CASCADE,
  role             text NOT NULL CHECK (role IN ('school', 'teacher', 'representative')),
  route            text NOT NULL DEFAULT '' CHECK (length(route) <= 300),
  question         text NOT NULL CHECK (length(question) BETWEEN 1 AND 1000),
  answer           text NOT NULL DEFAULT '' CHECK (length(answer) <= 6000),
  -- answered | partial | guide_missing | feature_request | bug | out_of_scope | no_access | error | limited
  category         text NOT NULL CHECK (category IN (
                     'answered', 'partial', 'guide_missing', 'feature_request', 'bug',
                     'out_of_scope', 'no_access', 'error', 'limited')),
  -- Guías que se le dieron al modelo (tutorial:paso o guía general), para revisar respuestas.
  sources          text[] NOT NULL DEFAULT '{}',
  model            text NOT NULL DEFAULT '',
  neurons          numeric(10, 3) NOT NULL DEFAULT 0,
  latency_ms       integer NOT NULL DEFAULT 0,
  -- 1 = 👍, -1 = 👎, null = sin opinión
  feedback         smallint CHECK (feedback IN (-1, 1)),
  -- Revisión del admin de lo que falta: new | reviewed | documented | discarded
  review_status    text NOT NULL DEFAULT 'new'
                     CHECK (review_status IN ('new', 'reviewed', 'documented', 'discarded')),
  created_at       timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.help_messages IS
  'Chat de ayuda: una fila por pregunta con su respuesta. Escribe solo la Edge Function help-assistant; lee solo el admin SAT.';

CREATE INDEX IF NOT EXISTS help_messages_user_day_idx ON public.help_messages (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS help_messages_gaps_idx ON public.help_messages (created_at DESC)
  WHERE category <> 'answered' OR feedback = -1;

ALTER TABLE public.help_messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "help_messages_admin_select" ON public.help_messages;
CREATE POLICY "help_messages_admin_select" ON public.help_messages
  FOR SELECT TO authenticated
  USING ((SELECT public.is_admin()));

DROP POLICY IF EXISTS "help_messages_admin_update" ON public.help_messages;
CREATE POLICY "help_messages_admin_update" ON public.help_messages
  FOR UPDATE TO authenticated
  USING ((SELECT public.is_admin()))
  WITH CHECK ((SELECT public.is_admin()));

REVOKE ALL ON public.help_messages FROM anon;

-- Consumo diario de la IA (neurons de Cloudflare). El plan gratis da 10.000 por día (se reinicia a
-- las 00:00 UTC); la Edge Function deja de preguntar a la IA al llegar al tope configurado.
CREATE TABLE IF NOT EXISTS public.help_usage_daily (
  day       date PRIMARY KEY,
  neurons   numeric(12, 3) NOT NULL DEFAULT 0,
  requests  integer NOT NULL DEFAULT 0
);

COMMENT ON TABLE public.help_usage_daily IS
  'Neurons de Workers AI usados por día (UTC) por el chat de ayuda, para no pasar del plan gratis.';

ALTER TABLE public.help_usage_daily ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "help_usage_daily_admin_select" ON public.help_usage_daily;
CREATE POLICY "help_usage_daily_admin_select" ON public.help_usage_daily
  FOR SELECT TO authenticated
  USING ((SELECT public.is_admin()));

REVOKE ALL ON public.help_usage_daily FROM anon;

-- Suma el consumo de una llamada (atómico). Solo service_role.
CREATE OR REPLACE FUNCTION public.help_add_usage(_neurons numeric)
RETURNS numeric
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  INSERT INTO public.help_usage_daily AS u (day, neurons, requests)
  VALUES ((now() AT TIME ZONE 'utc')::date, GREATEST(_neurons, 0), 1)
  ON CONFLICT (day) DO UPDATE
    SET neurons = u.neurons + EXCLUDED.neurons, requests = u.requests + 1
  RETURNING neurons;
$$;

REVOKE ALL ON FUNCTION public.help_add_usage(numeric) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.help_add_usage(numeric) TO service_role;
