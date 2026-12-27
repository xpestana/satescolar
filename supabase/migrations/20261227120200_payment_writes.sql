-- Payments are written in one transaction (docs/RENDIMIENTO.md, H5).
--
-- Before, the browser wrote the payment, its lines and then the balances one by one, ignoring the
-- errors of the last ones: a cut in the middle left an invoice whose fees still showed as owed, and
-- two people charging the same fee at once overwrote each other. Now each action is one call that
-- saves everything or nothing.
--
-- The amounts are still computed by the app (src/lib/paymentBalances.ts, with tests). Each balance
-- travels with the values it was computed from; if it changed in the meantime, nothing is saved.
--
-- All SECURITY INVOKER: the RLS of every table decides, exactly as when the browser wrote them.
-- Who did it is always auth.uid(), never a parameter.

-- Writes already computed balances. _balances: [{id, expected_paid, expected_balance, paid_amount,
-- balance, status, total_amount?, exchange_rate_snapshot?, last_payment_date?}]; the optional ones
-- keep their value when missing.
CREATE OR REPLACE FUNCTION private.write_concept_balances(_school_id uuid, _balances jsonb)
RETURNS void
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_sent integer := jsonb_array_length(coalesce(_balances, '[]'::jsonb));
  v_found integer;
  v_written integer;
BEGIN
  IF v_sent = 0 THEN
    RETURN;
  END IF;

  -- Locked in the same order by everybody, so two payments of the same family cannot deadlock
  PERFORM 1 FROM public.student_concept_balances b
  WHERE b.school_id = _school_id
    AND b.id IN (SELECT (x ->> 'id')::uuid FROM jsonb_array_elements(_balances) x)
  ORDER BY b.id
  FOR UPDATE;

  SELECT count(*) INTO v_found
  FROM jsonb_to_recordset(_balances) x(id uuid, expected_paid numeric, expected_balance numeric)
  JOIN public.student_concept_balances b ON b.id = x.id AND b.school_id = _school_id
  WHERE abs(coalesce(b.balance, 0) - coalesce(x.expected_balance, 0)) < 0.005
    AND abs(coalesce(b.paid_amount, 0) - coalesce(x.expected_paid, 0)) < 0.005;
  IF v_found <> v_sent THEN
    RAISE EXCEPTION 'Los saldos cambiaron mientras tenía abierta esta ventana. No se guardó nada: ciérrela y vuelva a abrirla.'
      USING ERRCODE = 'P0001';
  END IF;

  UPDATE public.student_concept_balances b
  SET paid_amount = x.paid_amount,
      balance = x.balance,
      status = x.status,
      total_amount = coalesce(x.total_amount, b.total_amount),
      exchange_rate_snapshot = coalesce(x.exchange_rate_snapshot, b.exchange_rate_snapshot),
      last_payment_date = coalesce(x.last_payment_date, b.last_payment_date)
  FROM jsonb_to_recordset(_balances) x(
    id uuid, paid_amount numeric, balance numeric, status text, total_amount numeric,
    exchange_rate_snapshot numeric, last_payment_date timestamptz)
  WHERE b.id = x.id AND b.school_id = _school_id;
  GET DIAGNOSTICS v_written = ROW_COUNT;
  -- Fewer rows than sent: a repeated id, or a row RLS does not let this user change
  IF v_written <> v_sent THEN
    RAISE EXCEPTION 'No se pudieron actualizar los saldos. No se guardó nada.' USING ERRCODE = 'P0001';
  END IF;
END;
$$;

-- Records waived fees; their balances travel in _balances like any other.
CREATE OR REPLACE FUNCTION private.insert_concept_exonerations(_school_id uuid, _payment_id uuid, _exonerations jsonb)
RETURNS void
LANGUAGE sql
SET search_path = ''
AS $$
  INSERT INTO public.concept_exonerations (
    school_id, school_year_id, student_id, balance_id, plan_concept_id, payment_id,
    amount_ves, original_amount, currency, exchange_rate, reason, created_by)
  SELECT _school_id, b.school_year_id, b.student_id, b.id, b.plan_concept_id, _payment_id,
    x.amount_ves, x.original_amount, x.currency, x.exchange_rate, x.reason, (SELECT auth.uid())
  FROM jsonb_to_recordset(coalesce(_exonerations, '[]'::jsonb)) x(
    balance_id uuid, amount_ves numeric, original_amount numeric, currency text, exchange_rate numeric, reason text)
  JOIN public.student_concept_balances b ON b.id = x.balance_id AND b.school_id = _school_id;
$$;

REVOKE ALL ON FUNCTION private.write_concept_balances(uuid, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.write_concept_balances(uuid, jsonb) TO authenticated;
REVOKE ALL ON FUNCTION private.insert_concept_exonerations(uuid, uuid, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.insert_concept_exonerations(uuid, uuid, jsonb) TO authenticated;

-- Saves a payment: a new one, or with _payment_id the changes to an existing one. _payload:
--   payment        header of the invoice (student_id, family_id and school_year_id only when new)
--   items          lines: plan_concept_id, student_id, amounts, discount
--   methods        payment methods
--   balances       see private.write_concept_balances
--   exonerations   fees waived with this payment
--   others         surplus kept as other income: [{amount_ves, invoice_number}]
--   credits        family credit generated or used: [{family_id, entry_type, amount_ves, note}]
--   edit           {reason, before, after, expected_updated_at}: only when changing a payment, for
--                  payment_edit_log; it must be the version of the payment the user opened
-- Returns the payment id.
CREATE OR REPLACE FUNCTION public.save_payment(_school_id uuid, _payment_id uuid, _payload jsonb)
RETURNS uuid
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_id uuid := _payment_id;
  v_user uuid := auth.uid();
  h jsonb := _payload -> 'payment';
  v_after jsonb;
BEGIN
  IF v_user IS NULL OR NOT (public.is_school_staff(_school_id) OR public.is_admin()) THEN
    RAISE EXCEPTION 'No tiene permiso para registrar pagos en este colegio.' USING ERRCODE = '42501';
  END IF;
  IF jsonb_array_length(coalesce(_payload -> 'items', '[]'::jsonb)) = 0 THEN
    RAISE EXCEPTION 'El pago no tiene conceptos.' USING ERRCODE = 'P0001';
  END IF;

  IF _payment_id IS NULL THEN
    INSERT INTO public.payments (
      school_id, student_id, family_id, school_year_id, created_by, payment_date, total_amount_ves, status,
      observations, invoice_number, control_number, invoice_name, invoice_rif, invoice_phone, invoice_address,
      concept_rates)
    VALUES (
      _school_id, (h ->> 'student_id')::uuid, (h ->> 'family_id')::uuid, (h ->> 'school_year_id')::uuid, v_user,
      (h ->> 'payment_date')::date, (h ->> 'total_amount_ves')::numeric, 'completed',
      h ->> 'observations', h ->> 'invoice_number', coalesce(h ->> 'control_number', ''), h ->> 'invoice_name',
      h ->> 'invoice_rif', h ->> 'invoice_phone', h ->> 'invoice_address', nullif(h -> 'concept_rates', 'null'::jsonb))
    RETURNING id INTO v_id;
  ELSE
    UPDATE public.payments p
    SET payment_date = (h ->> 'payment_date')::date,
        total_amount_ves = (h ->> 'total_amount_ves')::numeric,
        observations = h ->> 'observations',
        invoice_number = h ->> 'invoice_number',
        control_number = coalesce(h ->> 'control_number', ''),
        invoice_name = h ->> 'invoice_name',
        invoice_rif = h ->> 'invoice_rif',
        invoice_phone = h ->> 'invoice_phone',
        invoice_address = h ->> 'invoice_address',
        concept_rates = nullif(h -> 'concept_rates', 'null'::jsonb),
        updated_at = now()
    WHERE p.id = _payment_id AND p.school_id = _school_id AND p.status <> 'voided'
      AND p.updated_at = (_payload #>> '{edit,expected_updated_at}')::timestamptz;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Este pago cambió, fue anulado o ya no existe. No se guardó nada: ciérrelo y vuelva a abrirlo.' USING ERRCODE = 'P0001';
    END IF;
    DELETE FROM public.payment_items i WHERE i.payment_id = _payment_id;
    DELETE FROM public.payment_method_entries m WHERE m.payment_id = _payment_id;
    DELETE FROM public.payment_others o WHERE o.payment_id = _payment_id;
    DELETE FROM public.family_credits c
    WHERE c.source_payment_id = _payment_id OR c.applied_payment_id = _payment_id;
  END IF;

  INSERT INTO public.payment_items (
    payment_id, plan_concept_id, student_id, amount_ves, original_amount, is_partial,
    discount_amount_ves, discount_original_amount, discount_type, discount_value, discount_reason)
  SELECT v_id, x.plan_concept_id, x.student_id, x.amount_ves, x.original_amount, coalesce(x.is_partial, false),
    coalesce(x.discount_amount_ves, 0), x.discount_original_amount, coalesce(x.discount_type, 'none'),
    coalesce(x.discount_value, 0), x.discount_reason
  FROM jsonb_to_recordset(_payload -> 'items') x(
    plan_concept_id uuid, student_id uuid, amount_ves numeric, original_amount numeric, is_partial boolean,
    discount_amount_ves numeric, discount_original_amount numeric, discount_type text, discount_value numeric,
    discount_reason text);

  INSERT INTO public.payment_method_entries (
    payment_id, method, currency, amount_original, exchange_rate, amount_ves, reference_code, bank_name,
    payment_date, details)
  SELECT v_id, x.method, x.currency, x.amount_original, x.exchange_rate, x.amount_ves, x.reference_code,
    x.bank_name, x.payment_date, x.details
  FROM jsonb_to_recordset(coalesce(_payload -> 'methods', '[]'::jsonb)) x(
    method text, currency text, amount_original numeric, exchange_rate numeric, amount_ves numeric,
    reference_code text, bank_name text, payment_date date, details text);

  INSERT INTO public.payment_others (payment_id, school_id, amount_ves, invoice_number, created_by)
  SELECT v_id, _school_id, x.amount_ves, x.invoice_number, v_user
  FROM jsonb_to_recordset(coalesce(_payload -> 'others', '[]'::jsonb)) x(amount_ves numeric, invoice_number text);

  INSERT INTO public.family_credits (
    school_id, family_id, entry_type, amount_ves, source_payment_id, applied_payment_id, note, created_by)
  SELECT _school_id, x.family_id, x.entry_type, x.amount_ves,
    CASE WHEN x.entry_type = 'credit' THEN v_id END, CASE WHEN x.entry_type = 'debit' THEN v_id END,
    coalesce(x.note, ''), v_user
  FROM jsonb_to_recordset(coalesce(_payload -> 'credits', '[]'::jsonb)) x(
    family_id uuid, entry_type text, amount_ves numeric, note text);

  -- Balances first: if somebody else charged one of these fees, that is the message to give
  PERFORM private.write_concept_balances(_school_id, _payload -> 'balances');
  PERFORM private.insert_concept_exonerations(_school_id, v_id, _payload -> 'exonerations');

  IF _payment_id IS NOT NULL THEN
    SELECT to_jsonb(p) INTO v_after FROM public.payments p WHERE p.id = v_id;
    INSERT INTO public.payment_edit_log (payment_id, school_id, edited_by, reason, before_snapshot, after_snapshot)
    VALUES (v_id, _school_id, v_user, _payload #>> '{edit,reason}', coalesce(_payload #> '{edit,before}', '{}'::jsonb),
      coalesce(_payload #> '{edit,after}', '{}'::jsonb) || jsonb_build_object('payment', v_after));
  END IF;

  RETURN v_id;
END;
$$;

REVOKE ALL ON FUNCTION public.save_payment(uuid, uuid, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_payment(uuid, uuid, jsonb) TO authenticated;

-- Voids a payment (it stays on record) or, with _delete, removes it, and gives its fees back.
-- _balances: the fees it covered, already recomputed. A voided payment gave them back already, so
-- deleting it later leaves the balances alone.
CREATE OR REPLACE FUNCTION public.reverse_payment(
  _payment_id uuid,
  _balances jsonb,
  _reason text DEFAULT NULL,
  _delete boolean DEFAULT false
)
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_school uuid;
  v_status text;
BEGIN
  SELECT p.school_id, p.status INTO v_school, v_status
  FROM public.payments p WHERE p.id = _payment_id
  FOR UPDATE;
  IF v_school IS NULL OR NOT (public.is_school_staff(v_school) OR public.is_admin()) THEN
    RAISE EXCEPTION 'El pago no existe o no tiene permiso para modificarlo.' USING ERRCODE = '42501';
  END IF;

  IF NOT _delete THEN
    IF v_status = 'voided' THEN
      RAISE EXCEPTION 'Este pago ya estaba anulado.' USING ERRCODE = 'P0001';
    END IF;
    IF nullif(btrim(_reason), '') IS NULL THEN
      RAISE EXCEPTION 'El motivo es obligatorio.' USING ERRCODE = 'P0001';
    END IF;
  END IF;

  IF v_status <> 'voided' THEN
    PERFORM private.write_concept_balances(v_school, _balances);
  END IF;

  IF _delete THEN
    DELETE FROM public.payments p WHERE p.id = _payment_id;
  ELSE
    UPDATE public.payments p
    SET status = 'voided', void_reason = btrim(_reason), voided_at = now(), voided_by = auth.uid()
    WHERE p.id = _payment_id;
  END IF;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'No tiene permiso para modificar este pago.' USING ERRCODE = '42501';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.reverse_payment(uuid, jsonb, text, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.reverse_payment(uuid, jsonb, text, boolean) TO authenticated;

-- Waives fees without charging anything (no invoice).
CREATE OR REPLACE FUNCTION public.exonerate_concepts(_school_id uuid, _exonerations jsonb, _balances jsonb)
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
  IF NOT (public.is_school_staff(_school_id) OR public.is_admin()) THEN
    RAISE EXCEPTION 'No tiene permiso para exonerar cuotas en este colegio.' USING ERRCODE = '42501';
  END IF;
  PERFORM private.write_concept_balances(_school_id, _balances);
  PERFORM private.insert_concept_exonerations(_school_id, NULL, _exonerations);
END;
$$;

REVOKE ALL ON FUNCTION public.exonerate_concepts(uuid, jsonb, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.exonerate_concepts(uuid, jsonb, jsonb) TO authenticated;
