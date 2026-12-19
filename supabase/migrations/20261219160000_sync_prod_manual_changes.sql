-- Lleva una base reconstruida desde supabase/migrations/ al mismo estado que producción.
--
-- Al montar el entorno dev (docs/ENTORNO-DEV.md) se compararon dev y prod con
-- scripts/supabase-api/compare-security.mjs. Estos cambios se habían hecho a mano en producción y no
-- estaban en ninguna migración:
--   1. 19 políticas de storage.objects que producción ya no tiene (quedan solo las 3 de comprobantes),
--      y la política vieja de school_user_profiles que en prod se renombró a
--      users_settings_read_assignments (esa la recrea 20261213120000).
--   2. states.acronym es NOT NULL en producción.
--   3. La extensión pgjwt está instalada en el esquema public en producción.
--   4. public.user_has_permission tiene en producción el mismo cuerpo en una sola línea (misma lógica);
--      se copia tal cual para que la comparación de cuerpos dé igual.
--   5. 11 restricciones CHECK de las migraciones no existen en producción (los datos de prod ya no
--      las cumplen, p. ej. pagos con otros estados). Se quitan para que dev acepte los mismos datos.
--   6. Claves primarias, foráneas y UNIQUE que difieren de producción (ver sección 6).
--
-- En producción todo esto ya está así: aplicada allí, no cambia nada (solo quedaría registrada).
-- Idempotente.

-- 1. Políticas que producción no tiene
DROP POLICY IF EXISTS "Users with settings.users can read school assignments" ON public.school_user_profiles;
DROP POLICY IF EXISTS "Admins can delete school logos" ON storage.objects;
DROP POLICY IF EXISTS "Admins can update school logos" ON storage.objects;
DROP POLICY IF EXISTS "Admins can upload school logos" ON storage.objects;
DROP POLICY IF EXISTS "Admins view all payment receipts" ON storage.objects;
DROP POLICY IF EXISTS "Anyone can view classroom files" ON storage.objects;
DROP POLICY IF EXISTS "Anyone can view family photos" ON storage.objects;
DROP POLICY IF EXISTS "Anyone can view school assets" ON storage.objects;
DROP POLICY IF EXISTS "Anyone can view school logos" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can delete family photos" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can delete their classroom files" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can update family photos" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can update their classroom files" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can upload classroom files" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can upload family photos" ON storage.objects;
DROP POLICY IF EXISTS "Families upload their payment receipts" ON storage.objects;
DROP POLICY IF EXISTS "Families view their payment receipts" ON storage.objects;
DROP POLICY IF EXISTS "School users can update assets" ON storage.objects;
DROP POLICY IF EXISTS "School users can upload assets" ON storage.objects;
DROP POLICY IF EXISTS "School users view payment receipts of their school" ON storage.objects;

-- 2. states.acronym obligatorio, como en producción
ALTER TABLE public.states ALTER COLUMN acronym SET NOT NULL;

-- 3. pgjwt en public, como en producción
CREATE EXTENSION IF NOT EXISTS pgjwt WITH SCHEMA public;

-- 4. Mismo texto que producción (misma lógica que 20260529105937; solo cambian los espacios).
--    Los permisos (solo service_role) no cambian con CREATE OR REPLACE.
CREATE OR REPLACE FUNCTION public.user_has_permission(p_user_id uuid, p_school_id uuid, p_key text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
AS $function$ SELECT EXISTS (SELECT 1 FROM school_user_profiles sup JOIN permission_profile_items ppi ON ppi.profile_id = sup.profile_id WHERE sup.user_id = p_user_id AND sup.school_id = p_school_id AND ppi.permission_key = p_key) $function$;

-- 5. Restricciones CHECK que producción no tiene
ALTER TABLE public.exchange_rates DROP CONSTRAINT IF EXISTS exchange_rates_currency_check;
ALTER TABLE public.payment_concepts DROP CONSTRAINT IF EXISTS payment_concepts_default_amount_check;
ALTER TABLE public.payment_plan_concepts DROP CONSTRAINT IF EXISTS payment_plan_concepts_amount_check;
ALTER TABLE public.student_concept_balances DROP CONSTRAINT IF EXISTS student_concept_balances_amounts_check;
ALTER TABLE public.payments DROP CONSTRAINT IF EXISTS payments_status_check;
ALTER TABLE public.payments DROP CONSTRAINT IF EXISTS payments_total_amount_check;
ALTER TABLE public.payment_items DROP CONSTRAINT IF EXISTS payment_items_amount_check;
ALTER TABLE public.payment_method_entries DROP CONSTRAINT IF EXISTS payment_method_entries_amounts_check;
ALTER TABLE public.payment_method_entries DROP CONSTRAINT IF EXISTS payment_method_entries_currency_check;
ALTER TABLE public.delinquency_config DROP CONSTRAINT IF EXISTS delinquency_config_reminder_mode_check;
ALTER TABLE public.delinquency_notifications DROP CONSTRAINT IF EXISTS delinquency_notifications_status_check;

-- 6. Claves y restricciones como en producción. Producción NO tiene estas claves primarias, foráneas
--    ni UNIQUE que crean las migraciones (y tiene UNIQUE (id) extra en 4 tablas). Pendiente aparte:
--    restituirlas en producción (integridad de datos). Aquí solo se iguala dev a prod.
ALTER TABLE public.delinquency_notifications DROP CONSTRAINT IF EXISTS delinquency_notifications_family_id_fkey;
ALTER TABLE public.delinquency_notifications DROP CONSTRAINT IF EXISTS delinquency_notifications_school_id_fkey;
ALTER TABLE public.delinquency_notifications DROP CONSTRAINT IF EXISTS delinquency_notifications_student_id_fkey;
ALTER TABLE public.exchange_rates DROP CONSTRAINT IF EXISTS exchange_rates_school_id_fkey;
ALTER TABLE public.exchange_rates DROP CONSTRAINT IF EXISTS exchange_rates_updated_by_fkey;
ALTER TABLE public.payment_concepts DROP CONSTRAINT IF EXISTS payment_concepts_school_id_fkey;
ALTER TABLE public.payment_plans DROP CONSTRAINT IF EXISTS payment_plans_school_id_fkey;
ALTER TABLE public.payments DROP CONSTRAINT IF EXISTS payments_created_by_fkey;
ALTER TABLE public.payments DROP CONSTRAINT IF EXISTS payments_voided_by_fkey;
ALTER TABLE public.delinquency_config DROP CONSTRAINT IF EXISTS delinquency_config_school_id_key;
ALTER TABLE public.exchange_rates DROP CONSTRAINT IF EXISTS exchange_rates_school_currency_key;
ALTER TABLE public.payment_plan_concepts DROP CONSTRAINT IF EXISTS payment_plan_concepts_unique_plan_concept;
ALTER TABLE public.delinquency_config DROP CONSTRAINT IF EXISTS delinquency_config_pkey;
ALTER TABLE public.delinquency_notifications DROP CONSTRAINT IF EXISTS delinquency_notifications_pkey;
ALTER TABLE public.exchange_rates DROP CONSTRAINT IF EXISTS exchange_rates_pkey;
ALTER TABLE public.student_payment_plans DROP CONSTRAINT IF EXISTS student_payment_plans_pkey;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'payment_concepts_id_key' AND conrelid = 'public.payment_concepts'::regclass) THEN
    ALTER TABLE public.payment_concepts ADD CONSTRAINT payment_concepts_id_key UNIQUE (id);
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'payment_plan_concepts_id_key' AND conrelid = 'public.payment_plan_concepts'::regclass) THEN
    ALTER TABLE public.payment_plan_concepts ADD CONSTRAINT payment_plan_concepts_id_key UNIQUE (id);
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'payment_plans_id_key' AND conrelid = 'public.payment_plans'::regclass) THEN
    ALTER TABLE public.payment_plans ADD CONSTRAINT payment_plans_id_key UNIQUE (id);
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'payments_id_key' AND conrelid = 'public.payments'::regclass) THEN
    ALTER TABLE public.payments ADD CONSTRAINT payments_id_key UNIQUE (id);
  END IF;
END $$;
