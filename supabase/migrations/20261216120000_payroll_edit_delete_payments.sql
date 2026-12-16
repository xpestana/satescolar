-- Edit and delete payroll payments (salaries and supplier invoices with their IVA/ISLR withholdings).
-- Schools make mistakes after paying, so whoever can approve payroll (payroll.approve) can now:
--   * edit a payment, even a paid one: its lines, invoices, percentages, voucher numbers, reference and
--     date are replaced in one transaction; a paid payment stays paid with the numbers it is given.
--   * delete a payment for good, typing ELIMINAR: its withholdings and vouchers go with it, and their
--     numbers are free again (the consecutive steps back when the deleted number was the last one).
-- Neither is allowed once a withholding of the payment is declared or remitted to the SENIAT.
-- Every edit and deletion leaves a full copy of the payment in payroll_audit_log, enough to restore it.

-- ── 1. Guard: issued withholdings can only be deleted by these two functions ───────────────────────

CREATE OR REPLACE FUNCTION public.guard_payroll_withholding()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $function$
BEGIN
  IF TG_OP = 'DELETE' THEN
    -- Set (transaction-local) only by edit_payroll_payment / delete_payroll_payment, after their checks.
    IF OLD.status <> 'calculated' AND coalesce(current_setting('payroll.unlock_withholdings', true), '') <> 'on' THEN
      RAISE EXCEPTION 'WITHHOLDING_LOCKED: una retención emitida no se puede borrar';
    END IF;
    RETURN OLD;
  END IF;

  IF OLD.status <> 'calculated' AND (
    NEW.base_ves, NEW.base_pct, NEW.rate_pct, NEW.tax_amount_ves, NEW.subtrahend_ves, NEW.minimum_ves,
    NEW.tax_unit_value, NEW.exchange_rate, NEW.withheld_ves, NEW.withheld_amount, NEW.tax_type,
    NEW.beneficiary_snapshot, NEW.agent_snapshot, NEW.voucher_number,
    NEW.fiscal_period_start, NEW.fiscal_period_end, NEW.is_override, NEW.override_reason
  ) IS DISTINCT FROM (
    OLD.base_ves, OLD.base_pct, OLD.rate_pct, OLD.tax_amount_ves, OLD.subtrahend_ves, OLD.minimum_ves,
    OLD.tax_unit_value, OLD.exchange_rate, OLD.withheld_ves, OLD.withheld_amount, OLD.tax_type,
    OLD.beneficiary_snapshot, OLD.agent_snapshot, OLD.voucher_number,
    OLD.fiscal_period_start, OLD.fiscal_period_end, OLD.is_override, OLD.override_reason
  ) THEN
    RAISE EXCEPTION 'WITHHOLDING_LOCKED: una retención emitida no se puede modificar';
  END IF;

  IF OLD.status IN ('declared','remitted') AND NEW.status = 'voided' THEN
    RAISE EXCEPTION 'WITHHOLDING_DECLARED: una retención declarada no se puede anular';
  END IF;

  IF OLD.status = 'voided' AND NEW.status <> 'voided' THEN
    RAISE EXCEPTION 'WITHHOLDING_LOCKED: una retención anulada no se puede reabrir';
  END IF;

  NEW.updated_at := now();
  RETURN NEW;
END;
$function$;

-- ── 2. Full copy of a payment, for the audit log ───────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.payroll_payment_snapshot(_payment_id uuid)
RETURNS jsonb
LANGUAGE sql
STABLE
SET search_path = ''
AS $fn$
  SELECT jsonb_build_object(
    'payment', (SELECT to_jsonb(p) FROM public.payroll_payments p WHERE p.id = _payment_id),
    'items', (SELECT coalesce(jsonb_agg(to_jsonb(i) ORDER BY i.created_at, i.id), '[]'::jsonb)
                FROM public.payroll_payment_items i WHERE i.payment_id = _payment_id),
    'documents', (SELECT coalesce(jsonb_agg(to_jsonb(d) ORDER BY d.created_at, d.id), '[]'::jsonb)
                    FROM public.payroll_purchase_documents d WHERE d.payment_id = _payment_id),
    'withholdings', (SELECT coalesce(jsonb_agg(to_jsonb(w) ORDER BY w.created_at, w.id), '[]'::jsonb)
                       FROM public.payroll_withholdings w WHERE w.payment_id = _payment_id),
    'contributions', (SELECT coalesce(jsonb_agg(to_jsonb(c) ORDER BY c.created_at, c.id), '[]'::jsonb)
                        FROM public.payroll_contributions c WHERE c.payment_id = _payment_id)
  );
$fn$;
-- Runs with the caller's rights: RLS limits it to the caller's school.
REVOKE ALL ON FUNCTION public.payroll_payment_snapshot(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.payroll_payment_snapshot(uuid) TO authenticated, service_role;

-- ── 3. Delete ──────────────────────────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.delete_payroll_payment(_payment_id uuid, _confirmation text)
RETURNS void
LANGUAGE plpgsql
SET search_path TO 'public'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_payment public.payroll_payments;
  v_settings public.payroll_tax_settings;
  v_seq bigint;
  v_vat_seq bigint;
  v_islr_seq bigint;
  v_wh record;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'NOT_ALLOWED: sesión no válida';
  END IF;
  SELECT * INTO v_payment FROM public.payroll_payments WHERE id = _payment_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'INVALID_PAYMENT: pago no encontrado';
  END IF;
  IF NOT public.payroll_can(v_payment.school_id, 'payroll.approve') THEN
    RAISE EXCEPTION 'NOT_ALLOWED: no tiene permiso para eliminar pagos de nómina';
  END IF;
  -- The second check of the screen, repeated here so no other client skips it.
  IF upper(btrim(coalesce(_confirmation, ''))) <> 'ELIMINAR' THEN
    RAISE EXCEPTION 'INVALID_PAYMENT: escriba ELIMINAR para confirmar';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.payroll_withholdings
     WHERE payment_id = _payment_id AND status IN ('declared','remitted')
  ) THEN
    RAISE EXCEPTION 'WITHHOLDING_DECLARED: este pago tiene retenciones ya declaradas o enteradas y no se puede eliminar';
  END IF;

  INSERT INTO public.payroll_audit_log (school_id, payment_id, action, actor_id, detail)
  VALUES (v_payment.school_id, NULL, 'deleted', v_uid, jsonb_build_object(
    'payment_id', _payment_id, 'snapshot', public.payroll_payment_snapshot(_payment_id)));

  -- A freed number at the top of the consecutive is handed out again.
  SELECT * INTO v_settings FROM public.payroll_tax_settings WHERE school_id = v_payment.school_id FOR UPDATE;
  IF v_settings.school_id IS NOT NULL THEN
    v_vat_seq := coalesce(v_settings.next_vat_voucher_seq, 1);
    v_islr_seq := coalesce(v_settings.next_islr_voucher_seq, 1);
    FOR v_wh IN
      SELECT tax_type, right(voucher_number, 8)::bigint AS seq
        FROM public.payroll_withholdings
       WHERE payment_id = _payment_id AND voucher_number ~ '^[0-9]{14}$'
       ORDER BY 2 DESC
    LOOP
      IF v_wh.tax_type = 'vat' AND v_wh.seq = v_vat_seq - 1 THEN
        v_vat_seq := v_wh.seq;
      ELSIF v_wh.tax_type = 'islr' AND v_wh.seq = v_islr_seq - 1 THEN
        v_islr_seq := v_wh.seq;
      END IF;
    END LOOP;
  END IF;

  PERFORM set_config('payroll.unlock_withholdings', 'on', true);
  DELETE FROM public.payroll_payment_items WHERE payment_id = _payment_id;
  DELETE FROM public.payroll_withholdings WHERE payment_id = _payment_id;
  DELETE FROM public.payroll_contributions WHERE payment_id = _payment_id;
  DELETE FROM public.payroll_purchase_documents WHERE payment_id = _payment_id;
  DELETE FROM public.payroll_payments WHERE id = _payment_id;
  PERFORM set_config('payroll.unlock_withholdings', 'off', true);

  -- Only step back when no other voucher took that number meanwhile.
  IF v_settings.school_id IS NOT NULL THEN
    LOOP
      v_seq := v_vat_seq;
      EXIT WHEN v_seq >= coalesce(v_settings.next_vat_voucher_seq, 1) OR NOT EXISTS (
        SELECT 1 FROM public.payroll_withholdings
         WHERE school_id = v_payment.school_id AND tax_type = 'vat' AND right(voucher_number, 8) = lpad(v_seq::text, 8, '0'));
      v_vat_seq := v_seq + 1;
    END LOOP;
    LOOP
      v_seq := v_islr_seq;
      EXIT WHEN v_seq >= coalesce(v_settings.next_islr_voucher_seq, 1) OR NOT EXISTS (
        SELECT 1 FROM public.payroll_withholdings
         WHERE school_id = v_payment.school_id AND tax_type = 'islr' AND right(voucher_number, 8) = lpad(v_seq::text, 8, '0'));
      v_islr_seq := v_seq + 1;
    END LOOP;
    UPDATE public.payroll_tax_settings
       SET next_vat_voucher_seq = v_vat_seq, next_islr_voucher_seq = v_islr_seq, updated_at = now()
     WHERE school_id = v_payment.school_id
       AND (next_vat_voucher_seq, next_islr_voucher_seq) IS DISTINCT FROM (v_vat_seq, v_islr_seq);
  END IF;
END;
$function$;
REVOKE EXECUTE ON FUNCTION public.delete_payroll_payment(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.delete_payroll_payment(uuid, text) TO authenticated, service_role;

-- ── 4. Edit ────────────────────────────────────────────────────────────────────────────────────────
-- _payload has the same shape as register_payroll_payment_with_withholdings (currency, exchange_rate,
-- payment_method_id, notes, items, documents, withholdings, contributions, month_base_payment_ids),
-- plus payment_reference and payment_date for a paid payment.

CREATE OR REPLACE FUNCTION public.edit_payroll_payment(_payment_id uuid, _payload jsonb)
RETURNS void
LANGUAGE plpgsql
SET search_path TO 'public'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_old public.payroll_payments;
  v_payment public.payroll_payments;
  v_before jsonb;
  v_doc jsonb;
  v_doc_id uuid;
  v_docs jsonb := '{}'::jsonb;
  v_reference text;
  v_date date;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'NOT_ALLOWED: sesión no válida';
  END IF;
  SELECT * INTO v_old FROM public.payroll_payments WHERE id = _payment_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'INVALID_PAYMENT: pago no encontrado';
  END IF;
  IF NOT public.payroll_can(v_old.school_id, 'payroll.approve') THEN
    RAISE EXCEPTION 'NOT_ALLOWED: no tiene permiso para editar pagos de nómina';
  END IF;
  IF v_old.status = 'voided' THEN
    RAISE EXCEPTION 'INVALID_PAYMENT: un pago anulado no se puede editar';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.payroll_withholdings
     WHERE payment_id = _payment_id AND status IN ('declared','remitted')
  ) THEN
    RAISE EXCEPTION 'WITHHOLDING_DECLARED: este pago tiene retenciones ya declaradas o enteradas y no se puede editar';
  END IF;
  IF v_old.payment_kind = 'invoice' AND jsonb_array_length(coalesce(_payload->'documents', '[]'::jsonb)) = 0 THEN
    RAISE EXCEPTION 'INVALID_PAYMENT: debe indicar al menos una factura';
  END IF;
  IF v_old.status = 'paid' THEN
    v_reference := btrim(coalesce(_payload->>'payment_reference', v_old.payment_reference, ''));
    v_date := coalesce((_payload->>'payment_date')::date, v_old.payment_date);
  END IF;

  v_before := public.payroll_payment_snapshot(_payment_id);

  PERFORM set_config('payroll.unlock_withholdings', 'on', true);
  DELETE FROM public.payroll_payment_items WHERE payment_id = _payment_id;
  DELETE FROM public.payroll_withholdings WHERE payment_id = _payment_id;
  DELETE FROM public.payroll_contributions WHERE payment_id = _payment_id;
  DELETE FROM public.payroll_purchase_documents WHERE payment_id = _payment_id;
  PERFORM set_config('payroll.unlock_withholdings', 'off', true);

  -- A paid payment goes through approved for a moment, so it's paid again by the usual function
  -- (same checks and voucher numbering); its original approval and payment stamps are put back after.
  UPDATE public.payroll_payments SET
    currency = coalesce(_payload->>'currency', v_old.currency),
    exchange_rate = coalesce((_payload->>'exchange_rate')::numeric, v_old.exchange_rate),
    payment_method_id = (_payload->>'payment_method_id')::uuid,
    notes = _payload->>'notes',
    month_base_payment_ids = public.payroll_jsonb_uuid_array(_payload->'month_base_payment_ids'),
    status = CASE WHEN v_old.status = 'paid' THEN 'approved' ELSE v_old.status END,
    updated_at = now()
  WHERE id = _payment_id
  RETURNING * INTO v_payment;

  FOR v_doc IN SELECT * FROM jsonb_array_elements(coalesce(_payload->'documents', '[]'::jsonb)) LOOP
    INSERT INTO public.payroll_purchase_documents (
      school_id, payment_id, beneficiary_id, document_type, document_number, control_number,
      issue_date, taxable_base, exempt_amount, vat_rate_pct, vat_amount, total_amount,
      islr_concept_id, is_petty_cash, is_vat_not_itemized, is_non_compliant
    ) VALUES (
      v_payment.school_id, v_payment.id, v_payment.beneficiary_id, coalesce(v_doc->>'document_type', 'invoice'),
      btrim(v_doc->>'document_number'), btrim(v_doc->>'control_number'), (v_doc->>'issue_date')::date,
      coalesce((v_doc->>'taxable_base')::numeric, 0), coalesce((v_doc->>'exempt_amount')::numeric, 0),
      coalesce((v_doc->>'vat_rate_pct')::numeric, 0), coalesce((v_doc->>'vat_amount')::numeric, 0),
      coalesce((v_doc->>'total_amount')::numeric, 0), (v_doc->>'islr_concept_id')::uuid,
      coalesce((v_doc->>'is_petty_cash')::boolean, false),
      coalesce((v_doc->>'is_vat_not_itemized')::boolean, false),
      coalesce((v_doc->>'is_non_compliant')::boolean, false)
    ) RETURNING id INTO v_doc_id;
    v_docs := v_docs || jsonb_build_object(v_doc->>'key', v_doc_id);
  END LOOP;

  PERFORM public.write_payroll_payment_lines(
    v_payment, _payload->'items', _payload->'withholdings', _payload->'contributions', v_docs);

  IF v_old.status = 'paid' THEN
    PERFORM public.mark_payroll_payment_paid(_payment_id, v_reference, v_date);
    UPDATE public.payroll_payments
       SET approved_by = v_old.approved_by, approved_at = v_old.approved_at,
           paid_by = v_old.paid_by, paid_at = v_old.paid_at
     WHERE id = _payment_id;
    -- mark_payroll_payment_paid logs a payment; this is an edit, logged below.
    DELETE FROM public.payroll_audit_log
     WHERE payment_id = _payment_id AND action = 'paid' AND created_at = now();
  END IF;

  INSERT INTO public.payroll_audit_log (school_id, payment_id, action, actor_id, detail)
  VALUES (v_old.school_id, _payment_id, 'edited', v_uid, jsonb_build_object('before', v_before));
END;
$function$;
REVOKE EXECUTE ON FUNCTION public.edit_payroll_payment(uuid, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.edit_payroll_payment(uuid, jsonb) TO authenticated, service_role;

NOTIFY pgrst, 'reload schema';
