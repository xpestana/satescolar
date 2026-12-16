-- Dry run of 20261216140000_payments_usd_rate_estimated.sql: build = "begin;" + migration + this
-- file. Always raises, so nothing stays; read the counts from the error message.
DO $$
DECLARE msg text;
BEGIN
  SELECT format(E'DRY RUN (rolled back)\nsin_tasa=%s\nestimadas=%s\nquedan_sin_tasa=%s\nmin=%s max=%s\nusd_estimado_total=%s',
           count(*) FILTER (WHERE NOT coalesce(concept_rates ? 'USD', false)),
           count(usd_rate_estimated),
           count(*) FILTER (WHERE NOT coalesce(concept_rates ? 'USD', false) AND usd_rate_estimated IS NULL),
           min(usd_rate_estimated), max(usd_rate_estimated),
           round(sum(total_amount_ves / usd_rate_estimated) FILTER (WHERE usd_rate_estimated > 0), 2))
    INTO msg
  FROM public.payments WHERE status <> 'voided';
  RAISE EXCEPTION '%', msg;
END $$;
