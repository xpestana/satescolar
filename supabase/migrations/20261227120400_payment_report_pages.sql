-- Pagos › Ingresos and Pagos › Reporte de Pagos: one page from the database (docs/RENDIMIENTO.md, H3).
--
-- Before, both screens downloaded every invoice of the school year with its lines (2.4–3.2 s with
-- 649 invoices) to filter, sort and add up in the browser. Now the database does that and returns
-- the page, the totals of everything that matches and the options of the filters.
--
-- Both are SECURITY INVOKER: rows are read with the caller's RLS, and they answer only school staff
-- or the platform admin.

-- USD rate of an invoice: the one it froze, else the calculated one of old invoices; NULL when
-- unknown. Same rule as invoiceUsdRate (src/lib/displayCurrency.ts).
CREATE OR REPLACE FUNCTION private.invoice_usd_rate(_concept_rates jsonb, _estimated numeric)
RETURNS numeric
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $$
  SELECT coalesce(
    CASE WHEN jsonb_typeof(_concept_rates -> 'USD') = 'number' AND (_concept_rates ->> 'USD')::numeric > 0
      THEN (_concept_rates ->> 'USD')::numeric END,
    CASE WHEN _estimated > 0 THEN _estimated END);
$$;

REVOKE ALL ON FUNCTION private.invoice_usd_rate(jsonb, numeric) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.invoice_usd_rate(jsonb, numeric) TO authenticated;

-- Non-empty values, trimmed, without repeating and in order of appearance, joined by _separator.
-- Same as joinUnique (src/lib/paymentsReportRows.ts).
CREATE OR REPLACE FUNCTION private.join_unique(_values text[], _separator text)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $$
  SELECT string_agg(u.v, _separator ORDER BY u.pos)
  FROM (
    SELECT btrim(t.v) AS v, min(t.o) AS pos
    FROM unnest(_values) WITH ORDINALITY t(v, o)
    WHERE btrim(t.v) <> ''
    GROUP BY 1
  ) u;
$$;

REVOKE ALL ON FUNCTION private.join_unique(text[], text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.join_unique(text[], text) TO authenticated;

-- Ingresos: money collected in a school year, one row per invoice that is not voided, in the order
-- it was registered. `operacion` numbers the invoices of each month before filtering, so it never
-- changes with the filters.
--   _month     'YYYY-MM'; NULL for the whole year.
--   _currency  'VES' or 'USD': the currency the amount filters are written in.
--   _filters   fecha, rif, nombre, factura, control: text contained, without accents (the date also
--              matches as it is shown, 1/7/2026); total, mensualidad, inscripcion, seguro, otros:
--              minimum amount.
-- _limit NULL returns every match (Excel).
-- Returns {total, months, totals: {ves, usd, without_rate}, rows}.
CREATE OR REPLACE FUNCTION public.get_income_report_page(
  _school_id uuid,
  _school_year_id uuid,
  _month text DEFAULT NULL,
  _filters jsonb DEFAULT '{}'::jsonb,
  _currency text DEFAULT 'VES',
  _limit integer DEFAULT 20,
  _offset integer DEFAULT 0
)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  WITH f AS MATERIALIZED (
    SELECT
      nullif(public.search_normalize(btrim(_filters ->> 'fecha')), '') AS fecha,
      nullif(public.search_normalize(btrim(_filters ->> 'rif')), '') AS rif,
      nullif(public.search_normalize(btrim(_filters ->> 'nombre')), '') AS nombre,
      nullif(public.search_normalize(btrim(_filters ->> 'factura')), '') AS factura,
      nullif(public.search_normalize(btrim(_filters ->> 'control')), '') AS control,
      (_filters ->> 'total')::numeric AS total,
      (_filters ->> 'mensualidad')::numeric AS mensualidad,
      (_filters ->> 'inscripcion')::numeric AS inscripcion,
      (_filters ->> 'seguro')::numeric AS seguro,
      (_filters ->> 'otros')::numeric AS otros
  ),
  pay AS MATERIALIZED (
    SELECT p.id, p.payment_date, p.created_at, p.invoice_rif, p.invoice_name, p.invoice_number,
      p.control_number, coalesce(p.total_amount_ves, 0) AS total,
      to_char(p.payment_date, 'YYYY-MM') AS month,
      private.invoice_usd_rate(p.concept_rates, p.usd_rate_estimated) AS rate,
      private.invoice_usd_rate(p.concept_rates, NULL) IS NULL AS estimated,
      row_number() OVER (PARTITION BY to_char(p.payment_date, 'YYYY-MM') ORDER BY p.created_at, p.id) AS operacion
    FROM public.payments p
    WHERE p.school_id = _school_id
      AND p.school_year_id = _school_year_id
      AND p.status <> 'voided'
      AND (SELECT public.is_school_staff(_school_id) OR public.is_admin())
  ),
  -- Every line lands in exactly one column: special fees and any other concept type go to otros
  lines AS (
    SELECT i.payment_id, coalesce(i.amount_ves, 0) AS amount,
      CASE WHEN c.concept_type IN ('mensualidad', 'inscripcion', 'seguro_escolar') THEN c.concept_type ELSE 'otros' END AS col
    FROM pay
    JOIN public.payment_items i ON i.payment_id = pay.id
    LEFT JOIN public.payment_plan_concepts pc ON pc.id = i.plan_concept_id
    LEFT JOIN public.payment_concepts c ON c.id = pc.concept_id
    UNION ALL
    SELECT o.payment_id, coalesce(o.amount_ves, 0), 'otros'
    FROM pay
    JOIN public.payment_others o ON o.payment_id = pay.id
  ),
  split AS (
    SELECT l.payment_id,
      coalesce(sum(l.amount) FILTER (WHERE l.col = 'mensualidad'), 0) AS mensualidad,
      coalesce(sum(l.amount) FILTER (WHERE l.col = 'inscripcion'), 0) AS inscripcion,
      coalesce(sum(l.amount) FILTER (WHERE l.col = 'seguro_escolar'), 0) AS seguro,
      coalesce(sum(l.amount) FILTER (WHERE l.col = 'otros'), 0) AS otros
    FROM lines l
    GROUP BY l.payment_id
  ),
  amounts AS (
    SELECT pay.*,
      coalesce(s.mensualidad, 0) AS mensualidad, coalesce(s.inscripcion, 0) AS inscripcion,
      coalesce(s.seguro, 0) AS seguro, coalesce(s.otros, 0) AS otros,
      -- What an amount is divided by to compare it with the filters; NULL (no match) without a rate
      CASE WHEN _currency = 'USD' THEN pay.rate ELSE 1 END AS divisor
    FROM pay
    LEFT JOIN split s ON s.payment_id = pay.id
  ),
  matched AS MATERIALIZED (
    SELECT a.*
    FROM amounts a
    CROSS JOIN f
    WHERE (_month IS NULL OR a.month = _month)
      AND (f.fecha IS NULL
        OR strpos(a.payment_date::text, f.fecha) > 0
        OR strpos(to_char(a.payment_date, 'FMDD/FMMM/YYYY'), f.fecha) > 0
        OR strpos(to_char(a.payment_date, 'DD/MM/YYYY'), f.fecha) > 0)
      AND (f.rif IS NULL OR strpos(public.search_normalize(a.invoice_rif), f.rif) > 0)
      AND (f.nombre IS NULL OR strpos(public.search_normalize(a.invoice_name), f.nombre) > 0)
      AND (f.factura IS NULL OR strpos(public.search_normalize(a.invoice_number), f.factura) > 0)
      AND (f.control IS NULL OR strpos(public.search_normalize(a.control_number), f.control) > 0)
      AND (f.total IS NULL OR round(a.total / a.divisor, 2) >= f.total)
      AND (f.mensualidad IS NULL OR round(a.mensualidad / a.divisor, 2) >= f.mensualidad)
      AND (f.inscripcion IS NULL OR round(a.inscripcion / a.divisor, 2) >= f.inscripcion)
      AND (f.seguro IS NULL OR round(a.seguro / a.divisor, 2) >= f.seguro)
      AND (f.otros IS NULL OR round(a.otros / a.divisor, 2) >= f.otros)
  ),
  page AS (
    SELECT m.* FROM matched m
    ORDER BY m.created_at, m.id
    LIMIT _limit OFFSET greatest(coalesce(_offset, 0), 0)
  )
  SELECT jsonb_build_object(
    'total', (SELECT count(*) FROM matched),
    'months', (SELECT coalesce(jsonb_agg(DISTINCT pay.month ORDER BY pay.month), '[]'::jsonb) FROM pay WHERE pay.month IS NOT NULL),
    'totals', (
      SELECT jsonb_build_object(
        'ves', jsonb_build_object(
          'total', coalesce(sum(m.total), 0), 'mensualidad', coalesce(sum(m.mensualidad), 0),
          'inscripcion', coalesce(sum(m.inscripcion), 0), 'seguro', coalesce(sum(m.seguro), 0),
          'otros', coalesce(sum(m.otros), 0)),
        -- Each invoice at the rate of its day; the ones without a rate are counted apart
        'usd', jsonb_build_object(
          'total', coalesce(sum(round(m.total / m.rate, 2)), 0),
          'mensualidad', coalesce(sum(round(m.mensualidad / m.rate, 2)), 0),
          'inscripcion', coalesce(sum(round(m.inscripcion / m.rate, 2)), 0),
          'seguro', coalesce(sum(round(m.seguro / m.rate, 2)), 0),
          'otros', coalesce(sum(round(m.otros / m.rate, 2)), 0)),
        'without_rate', count(*) FILTER (WHERE m.rate IS NULL))
      FROM matched m
    ),
    'rows', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'id', p.id, 'operacion', p.operacion, 'fecha', p.payment_date, 'rif', p.invoice_rif,
        'nombre', p.invoice_name, 'factura', p.invoice_number, 'control', p.control_number,
        'total', p.total, 'mensualidad', p.mensualidad, 'inscripcion', p.inscripcion,
        'seguro', p.seguro, 'otros', p.otros,
        'tasa', p.rate, 'tasa_estimada', p.rate IS NOT NULL AND p.estimated
      ) ORDER BY p.created_at, p.id)
      FROM page p
    ), '[]'::jsonb)
  );
$$;

REVOKE ALL ON FUNCTION public.get_income_report_page(uuid, uuid, text, jsonb, text, integer, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_income_report_page(uuid, uuid, text, jsonb, text, integer, integer) TO authenticated;

-- Reporte de Pagos: one row per invoice of the school year (voided ones too), plus one per waived fee
-- without invoice. Filters and order follow the screen:
--   _filters  search (invoice, control, students, documents, family, holder, concepts, plans,
--             references, banks, methods, notes and reasons, without accents), dateFrom, dateTo,
--             status, kind (cuota, otros, exoneracion), conceptType, planId, methodId,
--             conceptCurrency, minAmount, maxAmount, onlyDiscounts, onlyExonerations, onlyPartial.
--             A line filter matches when ANY line of the invoice matches. Missing keys do not filter.
--   _sort     invoiceNumber (as a number, empty ones last), paymentDate, studentsLabel, familyName,
--             plansLabel, conceptsLabel, amountVes, paymentTotalVes, status. Ties, by invoice.
-- _limit NULL returns every match (Excel).
-- Returns {total, totals, concept_types, currencies, row_ids, payments, items, methods, others,
-- exonerations, credits, students, plan_concepts}: the page travels as raw records and
-- buildPaymentReportRows (src/lib/paymentsReportRows.ts) puts each invoice together.
CREATE OR REPLACE FUNCTION public.get_payments_report_page(
  _school_id uuid,
  _school_year_id uuid,
  _filters jsonb DEFAULT '{}'::jsonb,
  _sort text DEFAULT 'invoiceNumber',
  _descending boolean DEFAULT false,
  _limit integer DEFAULT 20,
  _offset integer DEFAULT 0
)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  WITH f AS MATERIALIZED (
    SELECT
      nullif(public.search_normalize(btrim(_filters ->> 'search')), '') AS q,
      nullif(_filters ->> 'dateFrom', '')::date AS date_from,
      nullif(_filters ->> 'dateTo', '')::date AS date_to,
      nullif(_filters ->> 'status', '') AS status,
      nullif(_filters ->> 'kind', '') AS kind,
      nullif(_filters ->> 'conceptType', '') AS concept_type,
      nullif(_filters ->> 'planId', '')::uuid AS plan_id,
      nullif(_filters ->> 'methodId', '') AS method_id,
      nullif(_filters ->> 'conceptCurrency', '') AS currency,
      (_filters ->> 'minAmount')::numeric AS min_amount,
      (_filters ->> 'maxAmount')::numeric AS max_amount,
      coalesce((_filters ->> 'onlyDiscounts')::boolean, false) AS only_discounts,
      coalesce((_filters ->> 'onlyExonerations')::boolean, false) AS only_exonerations,
      coalesce((_filters ->> 'onlyPartial')::boolean, false) AS only_partial
  ),
  pay AS MATERIALIZED (
    SELECT p.id, p.payment_date, p.created_at, p.status, p.invoice_number, p.control_number,
      p.invoice_name, p.invoice_rif, p.observations, p.total_amount_ves, p.student_id,
      p.concept_rates, p.usd_rate_estimated
    FROM public.payments p
    WHERE p.school_id = _school_id
      AND p.school_year_id = _school_year_id
      AND (SELECT public.is_school_staff(_school_id) OR public.is_admin())
  ),
  catalog AS MATERIALIZED (
    SELECT pc.id, pc.plan_id, pp.name AS plan_name, pc.currency, pc.concept_id,
      c.name AS concept_name, c.concept_type, c.lineage_id
    FROM public.payment_plan_concepts pc
    JOIN public.payment_plans pp ON pp.id = pc.plan_id
    LEFT JOIN public.payment_concepts c ON c.id = pc.concept_id
    WHERE pp.school_id = _school_id
  ),
  exo AS MATERIALIZED (
    SELECT e.id, e.payment_id, e.student_id, e.plan_concept_id, e.amount_ves, e.original_amount,
      e.currency, e.exchange_rate, e.reason, e.created_at
    FROM public.concept_exonerations e
    WHERE e.school_id = _school_id
      AND e.school_year_id = _school_year_id
      AND e.reverted_at IS NULL
      AND (SELECT public.is_school_staff(_school_id) OR public.is_admin())
  ),
  -- The detail of each row, in the order the screen lists it: fees, others, waived fees
  lines AS MATERIALIZED (
    SELECT l.*, row_number() OVER (PARTITION BY l.row_id ORDER BY l.kind_order, l.created_at, l.id) AS pos
    FROM (
      SELECT pay.id::text AS row_id, 1 AS kind_order, i.created_at, i.id, 'cuota' AS kind,
        coalesce(i.student_id, pay.student_id) AS student_id, k.plan_id, k.plan_name, k.concept_name,
        k.concept_type, coalesce(nullif(k.currency, ''), 'VES') AS currency,
        coalesce(i.amount_ves, 0) AS amount, coalesce(i.discount_amount_ves, 0) AS discount,
        i.discount_reason, 0::numeric AS exonerated, NULL::text AS exoneration_reason,
        coalesce(i.is_partial, false) AS is_partial
      FROM pay
      JOIN public.payment_items i ON i.payment_id = pay.id
      LEFT JOIN catalog k ON k.id = i.plan_concept_id
      UNION ALL
      SELECT pay.id::text, 2, o.created_at, o.id, 'otros', pay.student_id, NULL, NULL,
        coalesce(nullif(o.notes, ''), 'Otros ingresos'), 'otros', 'VES', coalesce(o.amount_ves, 0), 0, NULL, 0, NULL, false
      FROM pay
      JOIN public.payment_others o ON o.payment_id = pay.id
      UNION ALL
      -- NULL date: waived fees are listed by id
      SELECT coalesce(pay.id::text, 'exoneration:' || e.id), 3, NULL, e.id, 'exoneracion', e.student_id,
        k.plan_id, k.plan_name, k.concept_name, k.concept_type, coalesce(nullif(e.currency, ''), 'VES'),
        0, 0, NULL, coalesce(e.amount_ves, 0), e.reason, false
      FROM exo e
      LEFT JOIN pay ON pay.id = e.payment_id
      LEFT JOIN catalog k ON k.id = e.plan_concept_id
      WHERE e.payment_id IS NULL OR pay.id IS NOT NULL
    ) l
  ),
  people AS MATERIALIZED (
    SELECT s.id, s.document_id,
      coalesce(nullif(concat_ws(' ', nullif(s.form_data ->> 'primer_nombre', ''), nullif(s.form_data ->> 'segundo_nombre', ''),
        nullif(s.form_data ->> 'primer_apellido', ''), nullif(s.form_data ->> 'segundo_apellido', '')), ''), 'Sin nombre') AS name,
      CASE WHEN fam.id IS NOT NULL THEN coalesce(
        nullif(btrim(concat_ws(' ', nullif(fam.father_last_name, ''), nullif(fam.mother_last_name, ''))), ''),
        nullif(rep.surname, ''),
        'Sin apellidos') END AS family
    FROM (SELECT DISTINCT x.student_id FROM (SELECT student_id FROM lines UNION ALL SELECT student_id FROM pay) x) ids
    JOIN public.students s ON s.id = ids.student_id
    JOIN public.student_schools ss ON ss.student_id = s.id AND ss.school_id = _school_id
    LEFT JOIN public.families fam ON fam.id = s.family_id
    -- The primary representative names a family without surnames; without one, the first registered
    LEFT JOIN LATERAL (
      SELECT btrim(concat_ws(' ',
        coalesce(nullif(r.form_data ->> 'primer_apellido', ''), nullif(r.form_data ->> 'last_name', ''), nullif(r.form_data ->> 'apellido', '')),
        nullif(r.form_data ->> 'segundo_apellido', ''))) AS surname
      FROM public.representatives r
      WHERE r.family_id = fam.id
        AND coalesce(btrim(concat_ws(' ', nullif(fam.father_last_name, ''), nullif(fam.mother_last_name, ''))), '') = ''
      ORDER BY coalesce(r.is_primary, false) DESC, r.created_at, r.id
      LIMIT 1
    ) rep ON true
  ),
  detail AS MATERIALIZED (
    SELECT l.row_id, count(*) AS lines,
      round(sum(l.amount), 2) AS amount, round(sum(l.discount), 2) AS discount,
      round(sum(l.exonerated), 2) AS exonerated, bool_or(l.is_partial) AS has_partial,
      array_agg(DISTINCT l.kind) AS kinds, array_agg(DISTINCT l.concept_type) AS concept_types,
      array_agg(DISTINCT l.currency) AS currencies, array_agg(DISTINCT l.plan_id) AS plan_ids,
      (array_agg(l.student_id ORDER BY l.pos) FILTER (WHERE l.student_id IS NOT NULL))[1] AS first_student,
      array_agg(pe.name ORDER BY l.pos) AS students,
      array_agg(pe.document_id ORDER BY l.pos) AS documents,
      array_agg(l.concept_name ORDER BY l.pos) AS concepts,
      array_agg(l.plan_name ORDER BY l.pos) AS plans,
      string_agg(concat(l.concept_name, ' ', l.discount_reason, ' ', l.exoneration_reason), ' ' ORDER BY l.pos) AS line_text
    FROM lines l
    LEFT JOIN people pe ON pe.id = l.student_id
    GROUP BY l.row_id
  ),
  methods AS MATERIALIZED (
    SELECT e.payment_id, array_agg(e.method ORDER BY e.created_at, e.id) AS ids,
      array_agg(coalesce(nullif(sm.label, ''), e.method) ORDER BY e.created_at, e.id) AS labels,
      array_agg(e.bank_name ORDER BY e.created_at, e.id) AS banks,
      array_agg(e.reference_code ORDER BY e.created_at, e.id) AS refs
    FROM pay
    JOIN public.payment_method_entries e ON e.payment_id = pay.id
    LEFT JOIN public.school_payment_methods sm ON sm.id::text = e.method AND sm.school_id = _school_id
    GROUP BY e.payment_id
  ),
  base AS (
    SELECT pay.id::text AS row_id, pay.id AS payment_id, coalesce(pay.invoice_number, '') AS invoice_number,
      pay.control_number, pay.payment_date, coalesce(pay.status, '') AS status, pay.invoice_name,
      pay.invoice_rif, pay.observations, coalesce(pay.total_amount_ves, 0) AS payment_total,
      private.invoice_usd_rate(pay.concept_rates, pay.usd_rate_estimated) AS rate
    FROM pay
    UNION ALL
    SELECT 'exoneration:' || e.id, NULL, '', NULL, (e.created_at AT TIME ZONE 'UTC')::date, 'completed', NULL,
      NULL, NULL, 0, CASE WHEN e.currency = 'USD' AND e.exchange_rate > 0 THEN e.exchange_rate END
    FROM exo e
    WHERE e.payment_id IS NULL
  ),
  matched AS MATERIALIZED (
    SELECT b.row_id, b.payment_id, b.payment_date, b.status, b.payment_total, b.rate,
      btrim(b.invoice_number) AS invoice, regexp_replace(b.invoice_number, '\D', '', 'g') AS digits,
      coalesce(d.lines, 0) AS lines, coalesce(d.amount, 0) AS amount,
      coalesce(d.discount, 0) AS discount, coalesce(d.exonerated, 0) AS exonerated,
      fam.name AS family, d.students, d.concepts, d.plans
    FROM base b
    CROSS JOIN f
    LEFT JOIN detail d ON d.row_id = b.row_id
    LEFT JOIN methods m ON m.payment_id = b.payment_id
    LEFT JOIN people first ON first.id = d.first_student
    CROSS JOIN LATERAL (SELECT coalesce(first.family, b.invoice_name, '') AS name) fam
    WHERE (f.date_from IS NULL OR b.payment_date >= f.date_from)
      AND (f.date_to IS NULL OR b.payment_date <= f.date_to)
      AND (f.status IS NULL OR b.status = f.status)
      AND (f.kind IS NULL OR f.kind = ANY (d.kinds))
      AND (f.concept_type IS NULL OR f.concept_type = ANY (d.concept_types))
      AND (f.plan_id IS NULL OR f.plan_id = ANY (d.plan_ids))
      AND (f.method_id IS NULL OR f.method_id = ANY (m.ids))
      AND (f.currency IS NULL OR f.currency = ANY (d.currencies))
      AND (f.min_amount IS NULL OR coalesce(d.amount, 0) >= f.min_amount)
      AND (f.max_amount IS NULL OR coalesce(d.amount, 0) <= f.max_amount)
      AND (NOT f.only_discounts OR d.discount > 0)
      AND (NOT f.only_exonerations OR d.exonerated > 0)
      AND (NOT f.only_partial OR d.has_partial)
      AND (f.q IS NULL OR strpos(public.search_normalize(concat_ws(' ',
        nullif(b.invoice_number, ''), nullif(b.control_number, ''), private.join_unique(d.students, ' / '),
        private.join_unique(d.documents, ' · '), nullif(fam.name, ''), nullif(b.invoice_name, ''),
        nullif(b.invoice_rif, ''), private.join_unique(d.concepts, ', '), private.join_unique(d.plans, ' · '),
        private.join_unique(m.refs, ' · '), private.join_unique(m.banks, ' · '),
        private.join_unique(m.labels, ' · '), nullif(b.observations, ''), d.line_text)), f.q) > 0)
  ),
  -- Invoice numbers sort as numbers ("016836" after "9836"), then the ones without digits, then the empty
  keyed AS (
    SELECT m.row_id, m.payment_id, m.invoice,
      CASE WHEN m.invoice = '' THEN 2 WHEN m.digits = '' THEN 1 ELSE 0 END AS invoice_group,
      nullif(m.digits, '')::numeric AS invoice_value,
      CASE _sort WHEN 'amountVes' THEN m.amount WHEN 'paymentTotalVes' THEN m.payment_total END AS sort_number,
      CASE _sort
        WHEN 'paymentDate' THEN coalesce(m.payment_date::text, '')
        WHEN 'studentsLabel' THEN public.search_normalize(private.join_unique(m.students, ' / '))
        WHEN 'familyName' THEN public.search_normalize(m.family)
        WHEN 'conceptsLabel' THEN public.search_normalize(private.join_unique(m.concepts, ', '))
        WHEN 'plansLabel' THEN public.search_normalize(private.join_unique(m.plans, ' · '))
        WHEN 'status' THEN m.status
      END COLLATE "es-x-icu" AS sort_text
    FROM matched m
  ),
  page AS MATERIALIZED (
    SELECT k.row_id, k.payment_id, row_number() OVER () AS pos
    FROM (
      SELECT k.* FROM keyed k
      ORDER BY
        CASE WHEN NOT _descending THEN k.sort_number END, CASE WHEN _descending THEN k.sort_number END DESC,
        CASE WHEN NOT _descending THEN k.sort_text END, CASE WHEN _descending THEN k.sort_text END DESC,
        CASE WHEN _sort = 'invoiceNumber' AND _descending THEN k.invoice_group END DESC,
        CASE WHEN _sort = 'invoiceNumber' AND _descending THEN k.invoice_value END DESC,
        CASE WHEN _sort = 'invoiceNumber' AND _descending THEN k.invoice COLLATE "es-x-icu" END DESC,
        k.invoice_group, k.invoice_value, k.invoice COLLATE "es-x-icu", k.row_id COLLATE "es-x-icu"
      LIMIT _limit OFFSET greatest(coalesce(_offset, 0), 0)
    ) k
  ),
  page_lines AS MATERIALIZED (
    SELECT l.id, l.kind, l.student_id FROM lines l JOIN page ON page.row_id = l.row_id
  ),
  page_people AS (
    SELECT student_id FROM page_lines
    UNION SELECT pay.student_id FROM pay JOIN page ON page.payment_id = pay.id
  ),
  page_items AS MATERIALIZED (
    SELECT i.* FROM page JOIN public.payment_items i ON i.payment_id = page.payment_id
  ),
  page_exo AS MATERIALIZED (
    SELECT e.* FROM exo e WHERE e.id IN (SELECT pl.id FROM page_lines pl WHERE pl.kind = 'exoneracion')
  )
  SELECT jsonb_build_object(
    'total', (SELECT count(*) FROM matched),
    'totals', (
      SELECT jsonb_build_object(
        'lines', coalesce(sum(m.lines), 0),
        'amount_ves', coalesce(sum(m.amount), 0),
        'discount_ves', coalesce(sum(m.discount), 0),
        'exonerated_ves', coalesce(sum(m.exonerated), 0),
        -- Each invoice at the rate of its day; the ones without a rate are counted apart
        'amount_usd', coalesce(round(sum(m.amount / m.rate), 2), 0),
        'discount_usd', coalesce(round(sum(m.discount / m.rate), 2), 0),
        'exonerated_usd', coalesce(round(sum(m.exonerated / m.rate), 2), 0),
        'without_rate', count(*) FILTER (WHERE m.rate IS NULL AND (m.amount <> 0 OR m.discount <> 0 OR m.exonerated <> 0)))
      FROM matched m
    ),
    'concept_types', (SELECT coalesce(jsonb_agg(DISTINCT l.concept_type), '[]'::jsonb) FROM lines l WHERE l.concept_type <> ''),
    'currencies', (SELECT coalesce(jsonb_agg(DISTINCT l.currency), '[]'::jsonb) FROM lines l),
    'row_ids', (SELECT coalesce(jsonb_agg(page.row_id ORDER BY page.pos), '[]'::jsonb) FROM page),
    'payments', (SELECT coalesce(jsonb_agg(to_jsonb(pay)), '[]'::jsonb) FROM pay JOIN page ON page.payment_id = pay.id),
    'items', (
      SELECT coalesce(jsonb_agg(jsonb_build_object(
        'id', i.id, 'payment_id', i.payment_id, 'student_id', i.student_id, 'plan_concept_id', i.plan_concept_id,
        'amount_ves', i.amount_ves, 'original_amount', i.original_amount, 'is_partial', i.is_partial,
        'discount_amount_ves', i.discount_amount_ves, 'discount_reason', i.discount_reason
      ) ORDER BY i.created_at, i.id), '[]'::jsonb)
      FROM page_items i),
    'methods', (
      SELECT coalesce(jsonb_agg(jsonb_build_object(
        'payment_id', e.payment_id, 'method', e.method, 'currency', e.currency,
        'reference_code', e.reference_code, 'bank_name', e.bank_name
      ) ORDER BY e.created_at, e.id), '[]'::jsonb)
      FROM page JOIN public.payment_method_entries e ON e.payment_id = page.payment_id),
    'others', (
      SELECT coalesce(jsonb_agg(jsonb_build_object(
        'id', o.id, 'payment_id', o.payment_id, 'amount_ves', o.amount_ves, 'notes', o.notes
      ) ORDER BY o.created_at, o.id), '[]'::jsonb)
      FROM page JOIN public.payment_others o ON o.payment_id = page.payment_id),
    'exonerations', (SELECT coalesce(jsonb_agg(to_jsonb(e) ORDER BY e.id), '[]'::jsonb) FROM page_exo e),
    'credits', (
      SELECT coalesce(jsonb_agg(jsonb_build_object(
        'entry_type', c.entry_type, 'amount_ves', c.amount_ves,
        'source_payment_id', c.source_payment_id, 'applied_payment_id', c.applied_payment_id)), '[]'::jsonb)
      FROM public.family_credits c
      WHERE c.school_id = _school_id
        AND (c.source_payment_id IN (SELECT page.payment_id FROM page) OR c.applied_payment_id IN (SELECT page.payment_id FROM page))),
    'students', (
      SELECT coalesce(jsonb_agg(jsonb_build_object(
        'id', pe.id, 'name', pe.name, 'document_id', pe.document_id, 'family', pe.family,
        'enrolled', en.id IS NOT NULL, 'grade_level', sec.grade_level, 'section_name', sec.name,
        'is_technical', sec.is_technical)), '[]'::jsonb)
      FROM page_people pp
      JOIN people pe ON pe.id = pp.student_id
      LEFT JOIN public.enrollments en ON en.student_id = pe.id AND en.school_id = _school_id AND en.school_year_id = _school_year_id
      LEFT JOIN public.sections sec ON sec.id = en.section_id),
    'plan_concepts', (
      SELECT coalesce(jsonb_agg(to_jsonb(k)), '[]'::jsonb) FROM catalog k
      WHERE k.id IN (SELECT i.plan_concept_id FROM page_items i UNION SELECT e.plan_concept_id FROM page_exo e))
  );
$$;

REVOKE ALL ON FUNCTION public.get_payments_report_page(uuid, uuid, jsonb, text, boolean, integer, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_payments_report_page(uuid, uuid, jsonb, text, boolean, integer, integer) TO authenticated;
