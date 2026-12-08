-- Voucher numbers chosen by the school. When registering an invoice the form suggests the next
-- IVA and ISLR voucher numbers and the school can change them; the number is kept on the withholding
-- (requested_voucher_number) and becomes its voucher_number when the payment is marked paid. A number
-- can't repeat in the school for the same tax: not among issued vouchers (voided ones included, as a
-- voided number is never reused) nor among those set aside on other unpaid payments. The automatic
-- consecutive continues after a chosen number and skips any already taken.

ALTER TABLE public.payroll_withholdings
  ADD COLUMN IF NOT EXISTS requested_voucher_number text;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'payroll_withholdings_requested_voucher_format') THEN
    ALTER TABLE public.payroll_withholdings
      ADD CONSTRAINT payroll_withholdings_requested_voucher_format
      CHECK (requested_voucher_number IS NULL OR requested_voucher_number ~ '^[0-9]{14}$');
  END IF;
END $$;

-- Backstop for two unpaid payments setting aside the same number.
CREATE UNIQUE INDEX IF NOT EXISTS payroll_withholdings_requested_voucher_uq
  ON public.payroll_withholdings(school_id, tax_type, requested_voucher_number)
  WHERE requested_voucher_number IS NOT NULL AND status = 'calculated';

-- Whether a voucher number is already used (issued or voided) or set aside on another unpaid payment.
CREATE OR REPLACE FUNCTION public.payroll_voucher_number_taken(
  _school_id uuid, _tax_type text, _number text, _except_id uuid DEFAULT NULL
)
RETURNS boolean
LANGUAGE sql
STABLE
SET search_path = ''
AS $fn$
  SELECT EXISTS (
    SELECT 1 FROM public.payroll_withholdings w
     WHERE w.school_id = _school_id AND w.tax_type = _tax_type
       AND (_except_id IS NULL OR w.id <> _except_id)
       AND (w.voucher_number = _number
            OR (w.status = 'calculated' AND w.requested_voucher_number = _number))
  );
$fn$;
-- Runs with the caller's rights (RLS limits it to the caller's school); the payroll functions that use it
-- run as the user, so authenticated needs EXECUTE.
REVOKE ALL ON FUNCTION public.payroll_voucher_number_taken(uuid, text, text, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.payroll_voucher_number_taken(uuid, text, text, uuid) TO authenticated, service_role;

-- A clear message when the chosen number is taken, instead of the unique index's.
CREATE OR REPLACE FUNCTION public.check_payroll_requested_voucher()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $fn$
BEGIN
  IF NEW.requested_voucher_number IS NOT NULL AND NEW.status = 'calculated'
     AND public.payroll_voucher_number_taken(NEW.school_id, NEW.tax_type, NEW.requested_voucher_number, NEW.id) THEN
    RAISE EXCEPTION 'VOUCHER_NUMBER_TAKEN: el comprobante N° % de % ya existe en este colegio',
      NEW.requested_voucher_number, CASE WHEN NEW.tax_type = 'vat' THEN 'IVA' ELSE 'ISLR' END;
  END IF;
  RETURN NEW;
END;
$fn$;
REVOKE ALL ON FUNCTION public.check_payroll_requested_voucher() FROM PUBLIC, anon;

DROP TRIGGER IF EXISTS trg_check_payroll_requested_voucher ON public.payroll_withholdings;
CREATE TRIGGER trg_check_payroll_requested_voucher
  BEFORE INSERT OR UPDATE OF requested_voucher_number ON public.payroll_withholdings
  FOR EACH ROW EXECUTE FUNCTION public.check_payroll_requested_voucher();

-- Same as live, plus the chosen voucher number of each withholding.
CREATE OR REPLACE FUNCTION public.write_payroll_payment_lines(_payment payroll_payments, _items jsonb, _withholdings jsonb, _contributions jsonb, _documents_by_key jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_settings public.payroll_tax_settings;
  v_contribution_settings public.payroll_contribution_settings;
  v_period public.payroll_periods;
  v_school public.schools;
  v_beneficiary public.payroll_beneficiaries;
  v_wh jsonb;
  v_ct jsonb;
  v_item jsonb;
  v_ids jsonb := '{}'::jsonb;
  v_ct_ids jsonb := '{}'::jsonb;
  v_new_id uuid;
  v_key text;
  v_ct_key text;
  v_rate numeric := CASE WHEN _payment.currency = 'VES' THEN 1 ELSE coalesce(_payment.exchange_rate, 0) END;
  v_gross numeric := 0;
  v_deductions numeric := 0;
  v_gross_ves numeric := 0;
  v_deductions_ves numeric := 0;
  v_amount numeric;
  v_amount_ves numeric;
  -- Every line carries amount_ves: compare withholdings and contributions in bolívares.
  v_exact boolean := NOT EXISTS (
    SELECT 1 FROM jsonb_array_elements(coalesce(_items, '[]'::jsonb)) i WHERE NOT (i ? 'amount_ves'));
  v_wh_total numeric := 0;
  v_item_wh_total numeric := 0;
  v_ct_total numeric := 0;
  v_item_ct_total numeric := 0;
BEGIN
  SELECT * INTO v_settings FROM public.payroll_tax_settings WHERE school_id = _payment.school_id;
  SELECT * INTO v_contribution_settings FROM public.payroll_contribution_settings WHERE school_id = _payment.school_id;
  SELECT * INTO v_period FROM public.payroll_periods WHERE id = _payment.period_id;
  SELECT * INTO v_school FROM public.schools WHERE id = _payment.school_id;
  SELECT * INTO v_beneficiary FROM public.payroll_beneficiaries WHERE id = _payment.beneficiary_id;

  IF _payment.currency <> 'VES' AND v_rate <= 0 THEN
    RAISE EXCEPTION 'INVALID_PAYMENT: indique la tasa del dólar';
  END IF;

  -- The period decides for salaries. Supplier withholdings are always due when paying.
  IF _payment.payment_kind = 'payroll' THEN
    IF NOT coalesce(v_period.apply_deductions, true) THEN
      IF jsonb_array_length(coalesce(_withholdings, '[]'::jsonb)) > 0
         OR jsonb_array_length(coalesce(_contributions, '[]'::jsonb)) > 0 THEN
        RAISE EXCEPTION 'INVALID_PAYMENT: este período no descuenta retenciones ni parafiscales';
      END IF;
    -- NULL = an app version that doesn't sum the month yet; it calculates each payment alone.
    ELSIF _payment.month_base_payment_ids IS NOT NULL
          AND public.payroll_sorted_ids(_payment.month_base_payment_ids)
          IS DISTINCT FROM public.payroll_month_prior_payment_ids(_payment.id) THEN
      RAISE EXCEPTION 'MONTH_BASE_CHANGED: cambiaron los pagos de este mes del trabajador; cierre y vuelva a abrir el pago';
    END IF;
  ELSIF jsonb_array_length(coalesce(_contributions, '[]'::jsonb)) > 0 THEN
    RAISE EXCEPTION 'INVALID_PAYMENT: los parafiscales solo aplican a sueldos';
  END IF;

  FOR v_wh IN SELECT * FROM jsonb_array_elements(coalesce(_withholdings, '[]'::jsonb)) LOOP
    IF v_wh->>'tax_type' = 'vat' AND NOT coalesce(v_settings.vat_agent_enabled, false) THEN
      RAISE EXCEPTION 'WITHHOLDING_DISABLED: la retención de IVA no está activa en este colegio';
    END IF;
    IF v_wh->>'tax_type' = 'islr' AND NOT coalesce(v_settings.islr_agent_enabled, false) THEN
      RAISE EXCEPTION 'WITHHOLDING_DISABLED: la retención de ISLR no está activa en este colegio';
    END IF;

    INSERT INTO public.payroll_withholdings (
      school_id, payment_id, document_id, beneficiary_id, tax_type, source,
      base_ves, base_pct, rate_pct, tax_amount_ves, subtrahend_ves, minimum_ves, tax_unit_value,
      exchange_rate, withheld_ves, withheld_amount, no_withholding_reason,
      islr_concept_id, islr_concept_name, islr_seniat_code, person_type,
      parameters_version_id, islr_rate_version_id, ari_rate_id, is_override, override_reason,
      beneficiary_snapshot, agent_snapshot, created_by, requested_voucher_number
    ) VALUES (
      _payment.school_id, _payment.id,
      CASE WHEN v_wh->>'document_key' IS NULL THEN NULL
           ELSE (_documents_by_key->>(v_wh->>'document_key'))::uuid END,
      _payment.beneficiary_id, v_wh->>'tax_type', v_wh->>'source',
      coalesce((v_wh->>'base_ves')::numeric, 0), coalesce((v_wh->>'base_pct')::numeric, 100),
      coalesce((v_wh->>'rate_pct')::numeric, 0), coalesce((v_wh->>'tax_amount_ves')::numeric, 0),
      coalesce((v_wh->>'subtrahend_ves')::numeric, 0), coalesce((v_wh->>'minimum_ves')::numeric, 0),
      (v_wh->>'tax_unit_value')::numeric, _payment.exchange_rate,
      coalesce((v_wh->>'withheld_ves')::numeric, 0), coalesce((v_wh->>'withheld_amount')::numeric, 0),
      v_wh->>'no_withholding_reason',
      (v_wh->>'islr_concept_id')::uuid, v_wh->>'islr_concept_name', v_wh->>'islr_seniat_code',
      v_wh->>'person_type', (v_wh->>'parameters_version_id')::uuid,
      (v_wh->>'islr_rate_version_id')::uuid, (v_wh->>'ari_rate_id')::uuid,
      coalesce((v_wh->>'is_override')::boolean, false), v_wh->>'override_reason',
      jsonb_build_object(
        'name', v_beneficiary.full_name, 'tax_id', v_beneficiary.tax_id,
        'document_id', v_beneficiary.document_id, 'fiscal_address', v_beneficiary.fiscal_address,
        'email', v_beneficiary.email),
      jsonb_build_object('name', v_school.name, 'tax_id', v_school.rif, 'fiscal_address', v_school.address),
      v_uid,
      -- The voucher number the school chose; only invoices with something withheld get one.
      CASE WHEN v_wh->>'source' = 'invoice' AND coalesce((v_wh->>'withheld_ves')::numeric, 0) > 0
           THEN nullif(btrim(v_wh->>'requested_voucher_number'), '') END
    ) RETURNING id INTO v_new_id;

    v_wh_total := v_wh_total + CASE WHEN v_exact
      THEN coalesce((v_wh->>'withheld_ves')::numeric, 0)
      ELSE coalesce((v_wh->>'withheld_amount')::numeric, 0) END;
    v_ids := v_ids || jsonb_build_object(v_wh->>'key', v_new_id);
  END LOOP;

  FOR v_ct IN SELECT * FROM jsonb_array_elements(coalesce(_contributions, '[]'::jsonb)) LOOP
    IF NOT coalesce(v_contribution_settings.enabled, false) THEN
      RAISE EXCEPTION 'WITHHOLDING_DISABLED: los parafiscales no están activos en este colegio';
    END IF;

    INSERT INTO public.payroll_contributions (
      school_id, payment_id, beneficiary_id, kind, method, month_start, month_base_ves, capped_base_ves,
      cap_wages, minimum_wage_ves, rate_pct, mondays, month_total_ves, previously_deducted_ves,
      amount_ves, amount, parameters_version_id, created_by
    ) VALUES (
      _payment.school_id, _payment.id, _payment.beneficiary_id, v_ct->>'kind', v_ct->>'method',
      date_trunc('month', v_period.end_date)::date,
      coalesce((v_ct->>'month_base_ves')::numeric, 0), coalesce((v_ct->>'capped_base_ves')::numeric, 0),
      coalesce((v_ct->>'cap_wages')::numeric, 0), coalesce((v_ct->>'minimum_wage_ves')::numeric, 0),
      coalesce((v_ct->>'rate_pct')::numeric, 0), (v_ct->>'mondays')::integer,
      coalesce((v_ct->>'month_total_ves')::numeric, 0), coalesce((v_ct->>'previously_deducted_ves')::numeric, 0),
      coalesce((v_ct->>'amount_ves')::numeric, 0), coalesce((v_ct->>'amount')::numeric, 0),
      (v_ct->>'parameters_version_id')::uuid, v_uid
    ) RETURNING id INTO v_new_id;

    v_ct_total := v_ct_total + CASE WHEN v_exact
      THEN coalesce((v_ct->>'amount_ves')::numeric, 0)
      ELSE coalesce((v_ct->>'amount')::numeric, 0) END;
    v_ct_ids := v_ct_ids || jsonb_build_object(v_ct->>'key', v_new_id);
  END LOOP;

  FOR v_item IN SELECT * FROM jsonb_array_elements(coalesce(_items, '[]'::jsonb)) LOOP
    v_amount := coalesce((v_item->>'amount')::numeric, 0);
    -- In bolívares a line is its own amount; in dollars, what the app calculated, or the conversion.
    v_amount_ves := CASE
      WHEN _payment.currency = 'VES' THEN round(v_amount, 2)
      WHEN v_item ? 'amount_ves' THEN round((v_item->>'amount_ves')::numeric, 2)
      ELSE round(v_amount * v_rate, 2) END;
    v_key := v_item->>'withholding_key';
    v_ct_key := v_item->>'contribution_key';
    IF v_key IS NOT NULL AND NOT (v_ids ? v_key) THEN
      RAISE EXCEPTION 'INVALID_PAYMENT: línea con una retención desconocida';
    END IF;
    IF v_ct_key IS NOT NULL AND NOT (v_ct_ids ? v_ct_key) THEN
      RAISE EXCEPTION 'INVALID_PAYMENT: línea con un parafiscal desconocido';
    END IF;
    IF (v_item->>'unpaid_hours') IS NOT NULL AND v_item->>'concept_kind' <> 'deduction' THEN
      RAISE EXCEPTION 'INVALID_PAYMENT: las horas no trabajadas solo pueden ser un descuento';
    END IF;
    IF v_amount < 0 OR v_amount_ves < 0 THEN
      RAISE EXCEPTION 'INVALID_PAYMENT: los montos no pueden ser negativos';
    END IF;

    INSERT INTO public.payroll_payment_items
      (payment_id, concept_id, concept_kind, description, amount, amount_ves, withholding_id, contribution_id, unpaid_hours, receipt_text)
    VALUES (
      _payment.id, (v_item->>'concept_id')::uuid, v_item->>'concept_kind', v_item->>'description',
      v_amount, v_amount_ves,
      CASE WHEN v_key IS NULL THEN NULL ELSE (v_ids->>v_key)::uuid END,
      CASE WHEN v_ct_key IS NULL THEN NULL ELSE (v_ct_ids->>v_ct_key)::uuid END,
      (v_item->>'unpaid_hours')::numeric,
      nullif(btrim(v_item->>'receipt_text'), '')
    );

    IF v_item->>'concept_kind' = 'deduction' THEN
      v_deductions := v_deductions + v_amount;
      v_deductions_ves := v_deductions_ves + v_amount_ves;
      IF v_key IS NOT NULL THEN
        v_item_wh_total := v_item_wh_total + CASE WHEN v_exact THEN v_amount_ves ELSE v_amount END;
      END IF;
      IF v_ct_key IS NOT NULL THEN
        v_item_ct_total := v_item_ct_total + CASE WHEN v_exact THEN v_amount_ves ELSE v_amount END;
      END IF;
    ELSE
      v_gross := v_gross + v_amount;
      v_gross_ves := v_gross_ves + v_amount_ves;
    END IF;
  END LOOP;

  IF round(v_wh_total, 2) <> round(v_item_wh_total, 2) THEN
    RAISE EXCEPTION 'INVALID_PAYMENT: las retenciones no cuadran con las líneas del pago';
  END IF;
  IF round(v_ct_total, 2) <> round(v_item_ct_total, 2) THEN
    RAISE EXCEPTION 'INVALID_PAYMENT: los parafiscales no cuadran con las líneas del pago';
  END IF;
  IF round(v_deductions_ves, 2) > round(v_gross_ves, 2) THEN
    RAISE EXCEPTION 'INVALID_PAYMENT: las deducciones superan a las asignaciones';
  END IF;

  UPDATE public.payroll_payments SET
    gross_amount = round(v_gross, 2),
    deductions_amount = round(v_deductions, 2),
    net_amount = greatest(round(v_gross - v_deductions, 2), 0),
    -- What is actually transferred: the lines in bolívares, each already rounded.
    net_amount_ves = round(v_gross_ves - v_deductions_ves, 2),
    updated_at = now()
  WHERE id = _payment.id;
END;
$function$;
REVOKE EXECUTE ON FUNCTION public.write_payroll_payment_lines(public.payroll_payments, jsonb, jsonb, jsonb, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.write_payroll_payment_lines(public.payroll_payments, jsonb, jsonb, jsonb, jsonb) TO authenticated, service_role;

-- Same as live, keeping the chosen numbers when the payment is recalculated.
CREATE OR REPLACE FUNCTION public.recalculate_payroll_payment_withholdings(_payment_id uuid, _payload jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_payment public.payroll_payments;
  v_docs jsonb;
  v_requested jsonb;
BEGIN
  SELECT * INTO v_payment FROM public.payroll_payments WHERE id = _payment_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'INVALID_PAYMENT: pago no encontrado';
  END IF;
  IF NOT public.payroll_can(v_payment.school_id, 'payroll.register') THEN
    RAISE EXCEPTION 'NOT_ALLOWED: no tiene permiso para recalcular este pago';
  END IF;
  IF v_payment.status NOT IN ('draft','approved') THEN
    RAISE EXCEPTION 'INVALID_PAYMENT: solo se recalculan pagos sin pagar';
  END IF;

  SELECT coalesce(jsonb_object_agg(d.id::text, d.id), '{}'::jsonb) INTO v_docs
  FROM public.payroll_purchase_documents d WHERE d.payment_id = _payment_id;

  DELETE FROM public.payroll_payment_items WHERE payment_id = _payment_id;
  -- Keep the voucher numbers the school chose, per document and tax, across the recalculation.
  SELECT coalesce(jsonb_object_agg(w.document_id::text || ':' || w.tax_type, w.requested_voucher_number), '{}'::jsonb)
    INTO v_requested
  FROM public.payroll_withholdings w
  WHERE w.payment_id = _payment_id AND w.document_id IS NOT NULL AND w.requested_voucher_number IS NOT NULL;

  DELETE FROM public.payroll_withholdings WHERE payment_id = _payment_id;
  DELETE FROM public.payroll_contributions WHERE payment_id = _payment_id;

  UPDATE public.payroll_payments
     SET status = 'draft', approved_by = NULL, approved_at = NULL,
         month_base_payment_ids = public.payroll_jsonb_uuid_array(_payload->'month_base_payment_ids')
   WHERE id = _payment_id
   RETURNING * INTO v_payment;

  PERFORM public.write_payroll_payment_lines(
    v_payment, _payload->'items', _payload->'withholdings', _payload->'contributions', v_docs);

  UPDATE public.payroll_withholdings w
     SET requested_voucher_number = v_requested->>(w.document_id::text || ':' || w.tax_type)
   WHERE w.payment_id = _payment_id AND w.requested_voucher_number IS NULL AND w.withheld_ves > 0
     AND w.document_id IS NOT NULL AND v_requested ? (w.document_id::text || ':' || w.tax_type);

  INSERT INTO public.payroll_audit_log (school_id, payment_id, action, actor_id, detail)
  VALUES (v_payment.school_id, _payment_id, 'withholdings_recalculated', v_uid, jsonb_build_object(
    'month_base_payment_ids', coalesce(_payload->'month_base_payment_ids', 'null'::jsonb)));
END;
$function$;
REVOKE EXECUTE ON FUNCTION public.recalculate_payroll_payment_withholdings(uuid, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.recalculate_payroll_payment_withholdings(uuid, jsonb) TO authenticated, service_role;

-- Same as live, using the chosen number and skipping taken ones in the automatic consecutive.
CREATE OR REPLACE FUNCTION public.mark_payroll_payment_paid(_payment_id uuid, _reference text, _payment_date date DEFAULT NULL::date)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_payment public.payroll_payments;
  v_period public.payroll_periods;
  v_school public.schools;
  v_beneficiary public.payroll_beneficiaries;
  v_settings public.payroll_tax_settings;
  v_date date;
  v_wh public.payroll_withholdings;
  v_ct public.payroll_contributions;
  v_seq bigint;
  v_voucher text;
  v_start date;
  v_end date;
  v_current uuid;
  v_vat_seq bigint;
  v_islr_seq bigint;
  v_reference text := btrim(coalesce(_reference, ''));
  v_today date := (now() AT TIME ZONE 'America/Caracas')::date;
BEGIN
  SELECT * INTO v_payment FROM public.payroll_payments WHERE id = _payment_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'INVALID_PAYMENT: pago no encontrado';
  END IF;
  IF NOT public.payroll_can(v_payment.school_id, 'payroll.approve') THEN
    RAISE EXCEPTION 'NOT_ALLOWED: no tiene permiso para pagar nómina';
  END IF;
  IF v_payment.status <> 'approved' THEN
    RAISE EXCEPTION 'INVALID_PAYMENT: solo se paga un pago aprobado';
  END IF;

  -- The reference proves the transfer was made; a payment can't be marked paid without it.
  IF v_reference = '' THEN
    RAISE EXCEPTION 'INVALID_PAYMENT: indique la referencia del pago';
  END IF;
  IF length(v_reference) > 100 THEN
    RAISE EXCEPTION 'INVALID_PAYMENT: la referencia no puede pasar de 100 caracteres';
  END IF;

  v_date := coalesce(_payment_date, v_today);
  IF v_date > v_today THEN
    RAISE EXCEPTION 'INVALID_PAYMENT: la fecha del pago no puede ser futura';
  END IF;

  -- A payment of the month registered or voided after this one was calculated changes its base.
  -- Payments registered before this check existed (NULL list) aren't held back.
  SELECT * INTO v_period FROM public.payroll_periods WHERE id = v_payment.period_id;
  IF v_payment.payment_kind = 'payroll' AND coalesce(v_period.apply_deductions, true)
     AND v_payment.month_base_payment_ids IS NOT NULL
     AND public.payroll_sorted_ids(v_payment.month_base_payment_ids)
         IS DISTINCT FROM public.payroll_month_prior_payment_ids(v_payment.id) THEN
    RAISE EXCEPTION 'WITHHOLDING_RATE_CHANGED: cambiaron los pagos de este mes del trabajador; recalcule el pago';
  END IF;

  FOR v_ct IN SELECT * FROM public.payroll_contributions WHERE payment_id = _payment_id LOOP
    SELECT id INTO v_current FROM public.payroll_contribution_parameters
     WHERE school_id = v_payment.school_id AND valid_from <= v_date
     ORDER BY valid_from DESC LIMIT 1;
    IF v_current IS DISTINCT FROM v_ct.parameters_version_id THEN
      RAISE EXCEPTION 'WITHHOLDING_RATE_CHANGED: los porcentajes de parafiscales cambiaron; recalcule el pago';
    END IF;
  END LOOP;

  SELECT * INTO v_school FROM public.schools WHERE id = v_payment.school_id;
  SELECT * INTO v_beneficiary FROM public.payroll_beneficiaries WHERE id = v_payment.beneficiary_id;
  -- Serializes concurrent payments of a school so voucher numbers never repeat or skip.
  SELECT * INTO v_settings FROM public.payroll_tax_settings WHERE school_id = v_payment.school_id FOR UPDATE;
  v_vat_seq := coalesce(v_settings.next_vat_voucher_seq, 1);
  v_islr_seq := coalesce(v_settings.next_islr_voucher_seq, 1);

  FOR v_wh IN
    SELECT * FROM public.payroll_withholdings
     WHERE payment_id = _payment_id AND status = 'calculated'
     ORDER BY tax_type, created_at, id
  LOOP
    -- Rates in force on the payment date must still be the ones used.
    IF NOT v_wh.is_override THEN
      IF v_wh.parameters_version_id IS NOT NULL THEN
        SELECT id INTO v_current FROM public.payroll_tax_parameters
         WHERE school_id = v_payment.school_id AND valid_from <= v_date
         ORDER BY valid_from DESC LIMIT 1;
        IF v_current IS DISTINCT FROM v_wh.parameters_version_id THEN
          RAISE EXCEPTION 'WITHHOLDING_RATE_CHANGED: los parámetros de retención cambiaron; recalcule el pago';
        END IF;
      END IF;
      IF v_wh.islr_rate_version_id IS NOT NULL THEN
        SELECT id INTO v_current FROM public.payroll_islr_rate_versions
         WHERE concept_id = v_wh.islr_concept_id AND person_type = v_wh.person_type AND valid_from <= v_date
         ORDER BY valid_from DESC LIMIT 1;
        IF v_current IS DISTINCT FROM v_wh.islr_rate_version_id THEN
          RAISE EXCEPTION 'WITHHOLDING_RATE_CHANGED: el porcentaje de ISLR cambió; recalcule el pago';
        END IF;
      END IF;
      IF v_wh.ari_rate_id IS NOT NULL THEN
        SELECT id INTO v_current FROM public.payroll_beneficiary_ari_rates
         WHERE beneficiary_id = v_wh.beneficiary_id AND valid_from <= v_date
         ORDER BY valid_from DESC LIMIT 1;
        IF v_current IS DISTINCT FROM v_wh.ari_rate_id THEN
          RAISE EXCEPTION 'WITHHOLDING_RATE_CHANGED: el porcentaje de AR-I cambió; recalcule el pago';
        END IF;
      END IF;
    END IF;

    v_voucher := NULL;
    IF v_wh.source = 'invoice' AND v_wh.withheld_ves > 0 AND v_wh.requested_voucher_number IS NOT NULL THEN
      -- The number the school chose when registering. The consecutive continues after it.
      v_voucher := v_wh.requested_voucher_number;
      IF public.payroll_voucher_number_taken(v_payment.school_id, v_wh.tax_type, v_voucher, v_wh.id) THEN
        RAISE EXCEPTION 'VOUCHER_NUMBER_TAKEN: el comprobante N° % de % ya existe en este colegio; cámbielo antes de pagar',
          v_voucher, CASE WHEN v_wh.tax_type = 'vat' THEN 'IVA' ELSE 'ISLR' END;
      END IF;
      v_seq := right(v_voucher, 8)::bigint;
      IF v_wh.tax_type = 'vat' AND v_seq >= v_vat_seq THEN
        v_vat_seq := CASE WHEN v_seq >= 99999999 THEN 1 ELSE v_seq + 1 END;
      ELSIF v_wh.tax_type = 'islr' AND v_seq >= v_islr_seq THEN
        v_islr_seq := CASE WHEN v_seq >= 99999999 THEN 1 ELSE v_seq + 1 END;
      END IF;
    ELSIF v_wh.source = 'invoice' AND v_wh.withheld_ves > 0 THEN
      -- Next free number: skips any the school already used or set aside on another payment.
      LOOP
        IF v_wh.tax_type = 'vat' THEN
          v_seq := v_vat_seq;
          v_vat_seq := CASE WHEN v_vat_seq >= 99999999 THEN 1 ELSE v_vat_seq + 1 END;
        ELSE
          v_seq := v_islr_seq;
          v_islr_seq := CASE WHEN v_islr_seq >= 99999999 THEN 1 ELSE v_islr_seq + 1 END;
        END IF;
        v_voucher := to_char(v_date, 'YYYYMM') || lpad(v_seq::text, 8, '0');
        EXIT WHEN NOT public.payroll_voucher_number_taken(v_payment.school_id, v_wh.tax_type, v_voucher, v_wh.id);
      END LOOP;
    END IF;

    IF v_wh.tax_type = 'vat' THEN
      IF extract(day FROM v_date) <= 15 THEN
        v_start := date_trunc('month', v_date)::date;
        v_end := v_start + 14;
      ELSE
        v_start := date_trunc('month', v_date)::date + 15;
        v_end := (date_trunc('month', v_date) + interval '1 month - 1 day')::date;
      END IF;
    ELSE
      v_start := date_trunc('month', v_date)::date;
      v_end := (date_trunc('month', v_date) + interval '1 month - 1 day')::date;
    END IF;

    UPDATE public.payroll_withholdings SET
      status = 'issued',
      voucher_number = v_voucher,
      issued_at = now(),
      fiscal_period_start = v_start,
      fiscal_period_end = v_end,
      beneficiary_snapshot = jsonb_build_object(
        'name', v_beneficiary.full_name, 'tax_id', v_beneficiary.tax_id,
        'document_id', v_beneficiary.document_id, 'fiscal_address', v_beneficiary.fiscal_address,
        'email', v_beneficiary.email),
      agent_snapshot = jsonb_build_object(
        'name', v_school.name, 'tax_id', v_school.rif, 'fiscal_address', v_school.address)
    WHERE id = v_wh.id;
  END LOOP;

  IF v_settings.school_id IS NOT NULL THEN
    UPDATE public.payroll_tax_settings
       SET next_vat_voucher_seq = v_vat_seq, next_islr_voucher_seq = v_islr_seq, updated_at = now()
     WHERE school_id = v_payment.school_id;
  END IF;

  UPDATE public.payroll_payments SET
    status = 'paid', paid_by = v_uid, paid_at = now(), payment_date = v_date,
    payment_reference = v_reference, updated_at = now()
  WHERE id = _payment_id;

  INSERT INTO public.payroll_audit_log (school_id, payment_id, action, actor_id, detail)
  VALUES (v_payment.school_id, _payment_id, 'paid', v_uid,
          jsonb_build_object('reference', v_reference, 'payment_date', v_date));
END;
$function$;
REVOKE EXECUTE ON FUNCTION public.mark_payroll_payment_paid(uuid, text, date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mark_payroll_payment_paid(uuid, text, date) TO authenticated, service_role;

NOTIFY pgrst, 'reload schema';
