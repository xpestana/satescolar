-- Registro de los correos de nómina (recibo de pago, comprobante de retención, reporte mensual).
-- Lo escriben solo las Edge Functions con la service role; el colegio solo puede leerlo.

CREATE TABLE IF NOT EXISTS public.payroll_email_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  kind text NOT NULL CHECK (kind IN ('payment_receipt', 'withholding_voucher', 'monthly_report')),
  status text NOT NULL CHECK (status IN ('sent', 'failed', 'skipped')),
  error text,
  recipients text[] NOT NULL DEFAULT '{}',
  bcc text[] NOT NULL DEFAULT '{}',
  sender text,
  subject text NOT NULL DEFAULT '',
  html_body text,
  attachments jsonb NOT NULL DEFAULT '[]'::jsonb,
  beneficiary_id uuid REFERENCES public.payroll_beneficiaries(id) ON DELETE SET NULL,
  beneficiary_name text,
  beneficiary_category text,
  payment_id uuid REFERENCES public.payroll_payments(id) ON DELETE SET NULL,
  withholding_id uuid REFERENCES public.payroll_withholdings(id) ON DELETE SET NULL,
  reference text,
  sent_by uuid,
  sent_by_name text,
  trigger text NOT NULL DEFAULT 'manual' CHECK (trigger IN ('manual', 'on_payment', 'cron')),
  duration_ms integer,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  -- Texto en minúsculas para la búsqueda por nombre, correo, asunto o referencia.
  search_text text NOT NULL DEFAULT ''
);

-- The page always filters by school and date range (and orders by date): this index serves it.
-- Type, status, category, origin and the text search are applied over those rows; there are few
-- per school and month, so they need no index of their own.
CREATE INDEX IF NOT EXISTS payroll_email_log_school_created_idx
  ON public.payroll_email_log (school_id, created_at DESC);
-- The FKs with ON DELETE SET NULL look up these columns when a beneficiary, payment or
-- withholding is deleted.
CREATE INDEX IF NOT EXISTS payroll_email_log_beneficiary_idx
  ON public.payroll_email_log (beneficiary_id) WHERE beneficiary_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS payroll_email_log_payment_idx
  ON public.payroll_email_log (payment_id) WHERE payment_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS payroll_email_log_withholding_idx
  ON public.payroll_email_log (withholding_id) WHERE withholding_id IS NOT NULL;

CREATE OR REPLACE FUNCTION public.payroll_email_log_search_text()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
BEGIN
  NEW.search_text := lower(concat_ws(' ',
    NEW.beneficiary_name, NEW.subject, NEW.reference, NEW.sent_by_name,
    array_to_string(NEW.recipients, ' '), array_to_string(NEW.bcc, ' ')));
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.payroll_email_log_search_text() FROM PUBLIC, anon;

DROP TRIGGER IF EXISTS trg_payroll_email_log_search_text ON public.payroll_email_log;
CREATE TRIGGER trg_payroll_email_log_search_text
  BEFORE INSERT OR UPDATE ON public.payroll_email_log
  FOR EACH ROW EXECUTE FUNCTION public.payroll_email_log_search_text();

ALTER TABLE public.payroll_email_log ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Payroll viewers read their email log" ON public.payroll_email_log;
CREATE POLICY "Payroll viewers read their email log" ON public.payroll_email_log
  FOR SELECT TO authenticated
  USING (public.payroll_can(school_id, 'payroll.view'));

REVOKE ALL ON public.payroll_email_log FROM anon;
REVOKE INSERT, UPDATE, DELETE ON public.payroll_email_log FROM authenticated;
GRANT SELECT ON public.payroll_email_log TO authenticated;
GRANT ALL ON public.payroll_email_log TO service_role;
