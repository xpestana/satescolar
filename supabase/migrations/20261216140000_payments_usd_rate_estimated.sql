-- Dollar value of old invoices that never kept their rate.
--
-- The payment screens show every invoice in USD at the rate of its day, read from
-- payments.concept_rates. Invoices registered before that column existed (66, Jul 2025 - Jul 2026)
-- have none. This keeps a CALCULATED rate for them, in its own column: concept_rates drives the
-- math of editing a payment and must not get a value the invoice did not freeze. In order:
--   1. from the invoice itself, when it paid whole USD fees: the bolívares charged (plus any ad-hoc
--      discount) divided by the fees' dollar amounts. That is the rate it was really charged at.
--   2. the USD rate of its own payment method in dollars;
--   3. the official BCV rate published on or up to 4 days before the payment date;
--   4. the rate most used by the other invoices of that same day (stored or from step 1).
-- Invoices with none of those keep NULL: the screens show "sin tasa" and leave them out of the
-- totals in dollars.

ALTER TABLE public.payments
  ADD COLUMN IF NOT EXISTS usd_rate_estimated numeric;

COMMENT ON COLUMN public.payments.usd_rate_estimated IS
  'Calculated USD rate for invoices without concept_rates->USD (old ones), only to show them in dollars. Never used to edit or recalculate a payment.';

WITH fee_rate AS (
  -- Step 1 for every invoice paying only whole USD fees.
  SELECT i.payment_id,
         sum(i.amount_ves + coalesce(i.discount_amount_ves, 0))
           / nullif(sum(CASE ppc.discount_type
                          WHEN 'percentage' THEN ppc.amount * (1 - coalesce(ppc.discount_value, 0) / 100)
                          WHEN 'fixed' THEN greatest(ppc.amount - coalesce(ppc.discount_value, 0), 0)
                          ELSE ppc.amount END), 0) AS rate
  FROM public.payment_items i
  JOIN public.payment_plan_concepts ppc ON ppc.id = i.plan_concept_id
  GROUP BY i.payment_id
  HAVING bool_and(NOT i.is_partial) AND bool_and(coalesce(ppc.currency, 'USD') = 'USD')
),
missing AS (
  SELECT p.id, p.payment_date
  FROM public.payments p
  WHERE NOT coalesce(p.concept_rates ? 'USD', false)
    AND p.usd_rate_estimated IS NULL
),
own_entry AS (
  SELECT DISTINCT ON (e.payment_id) e.payment_id, e.exchange_rate AS rate
  FROM public.payment_method_entries e
  JOIN missing m ON m.id = e.payment_id
  WHERE e.currency = 'USD' AND e.exchange_rate > 1
  ORDER BY e.payment_id, e.created_at
),
day_rates AS (
  SELECT p.payment_date, round(coalesce((p.concept_rates->>'USD')::numeric, f.rate), 2) AS rate
  FROM public.payments p
  LEFT JOIN fee_rate f ON f.payment_id = p.id
  WHERE coalesce((p.concept_rates->>'USD')::numeric, f.rate) > 0
),
same_day AS (
  SELECT DISTINCT ON (payment_date) payment_date, rate
  FROM (SELECT payment_date, rate, count(*) AS n FROM day_rates GROUP BY 1, 2) t
  ORDER BY payment_date, n DESC, rate
),
estimated AS (
  SELECT m.id,
         coalesce(
           f.rate,
           o.rate,
           (SELECT b.rate_to_ves FROM public.bcv_rates b
             WHERE b.currency = 'USD' AND b.published_date BETWEEN m.payment_date - 4 AND m.payment_date
             ORDER BY b.published_date DESC LIMIT 1),
           d.rate
         ) AS rate
  FROM missing m
  LEFT JOIN fee_rate f ON f.payment_id = m.id
  LEFT JOIN own_entry o ON o.payment_id = m.id
  LEFT JOIN same_day d ON d.payment_date = m.payment_date
)
UPDATE public.payments p
SET usd_rate_estimated = round(e.rate, 6)
FROM estimated e
WHERE p.id = e.id AND e.rate > 0;

NOTIFY pgrst, 'reload schema';
