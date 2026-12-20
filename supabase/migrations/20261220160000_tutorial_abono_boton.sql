-- Registro de Pagos: el paso del abono explica el botón «Registrar como abono» (video regrabado).
UPDATE public.tutorials t
SET steps = (
  SELECT jsonb_agg(
    CASE WHEN e->>'title' = '¿Cómo hago un abono?'
      THEN jsonb_set(e, '{description}', to_jsonb(
        'Marca la cuota, elige el método y escribe lo que entregó la familia. Como no alcanza, pulsa «Registrar como abono»: la cuota queda con ese abono y lo que falta sigue pendiente para el próximo pago.'::text))
      ELSE e END
    ORDER BY ord)
  FROM jsonb_array_elements(t.steps) WITH ORDINALITY AS s(e, ord)
)
WHERE t.key = 'school.pagos-registro';
