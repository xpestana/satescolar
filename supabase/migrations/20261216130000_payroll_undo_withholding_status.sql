-- Undo "declared" or "remitted" on withholdings marked by mistake. Each selected withholding steps
-- back one state: remitted → declared (its remittance date and reference are cleared) and
-- declared → issued (its declaration date and reference are cleared). Once back to issued, its payment
-- can be edited or deleted again. Same permission as marking them (payroll.withholdings); a reason is
-- required and the audit log keeps what each withholding had.

CREATE OR REPLACE FUNCTION public.undo_payroll_withholdings_status(
  _school_id uuid,
  _withholding_ids uuid[],
  _reason text
)
RETURNS integer
LANGUAGE plpgsql
SET search_path TO 'public'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_before jsonb;
  v_count integer;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'NOT_ALLOWED: sesión no válida';
  END IF;
  IF NOT public.payroll_can(_school_id, 'payroll.withholdings') THEN
    RAISE EXCEPTION 'NOT_ALLOWED: no tiene permiso para gestionar retenciones';
  END IF;
  IF coalesce(btrim(_reason), '') = '' THEN
    RAISE EXCEPTION 'INVALID_PAYMENT: indique por qué se deshace';
  END IF;

  SELECT coalesce(jsonb_agg(jsonb_build_object(
           'id', w.id, 'voucher_number', w.voucher_number, 'status', w.status,
           'declared_at', w.declared_at, 'declaration_ref', w.declaration_ref,
           'remitted_at', w.remitted_at, 'remittance_ref', w.remittance_ref) ORDER BY w.voucher_number), '[]'::jsonb)
    INTO v_before
    FROM public.payroll_withholdings w
   WHERE w.school_id = _school_id AND w.id = ANY(_withholding_ids) AND w.status IN ('declared','remitted');

  UPDATE public.payroll_withholdings SET
    status = CASE status WHEN 'remitted' THEN 'declared' ELSE 'issued' END,
    remitted_at = NULL,
    remittance_ref = NULL,
    declared_at = CASE WHEN status = 'remitted' THEN declared_at END,
    declaration_ref = CASE WHEN status = 'remitted' THEN declaration_ref END
  WHERE school_id = _school_id AND id = ANY(_withholding_ids) AND status IN ('declared','remitted');
  GET DIAGNOSTICS v_count = ROW_COUNT;

  IF v_count = 0 THEN
    RAISE EXCEPTION 'INVALID_PAYMENT: ninguna de las retenciones elegidas está declarada o enterada';
  END IF;

  INSERT INTO public.payroll_audit_log (school_id, action, actor_id, detail)
  VALUES (_school_id, 'withholdings_status_undone', v_uid, jsonb_build_object(
    'count', v_count, 'reason', btrim(_reason), 'before', v_before));

  RETURN v_count;
END;
$function$;
REVOKE EXECUTE ON FUNCTION public.undo_payroll_withholdings_status(uuid, uuid[], text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.undo_payroll_withholdings_status(uuid, uuid[], text) TO authenticated, service_role;

NOTIFY pgrst, 'reload schema';
