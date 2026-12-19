-- Reads that PostgREST cut at 1,000 rows (docs/RENDIMIENTO.md, H3 "Plan de arreglo").
--
-- The screens downloaded every fee or every attendance record and added them up in the browser,
-- and lost everything past row 1,000 without a warning. These functions do the sum or the page
-- in the database and answer in one request.
--
-- All of them are SECURITY INVOKER: they run with the caller's RLS, so a representative or a
-- teacher who calls them only adds up rows they could already read. Their names start with get_,
-- which the app's cache treats as reads (src/lib/queryClient.ts).

-- ─── Indexes for the filters these reads use ────────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_student_concept_balances_school_year
  ON public.student_concept_balances (school_id, school_year_id);
CREATE INDEX IF NOT EXISTS idx_attendance_records_school_type_date
  ON public.attendance_records (school_id, entity_type, attendance_date);

-- ─── One fee in both currencies ─────────────────────────────────────────────────────────────
-- Same math as balanceAmounts() in src/lib/displayCurrency.ts; change both together.
-- Fees in USD/EUR owe balance / exchange_rate_snapshot in their own currency, converted with
-- today's rates. Returns pending and paid in Bs and USD; a value is null without the rate it needs.
CREATE OR REPLACE FUNCTION private.fee_amounts(
  _currency text,
  _balance numeric,
  _paid_amount numeric,
  _total_amount numeric,
  _original_amount numeric,
  _snapshot numeric,
  _usd_rate numeric,
  _eur_rate numeric,
  OUT pending_ves numeric,
  OUT pending_usd numeric,
  OUT paid_ves numeric,
  OUT paid_usd numeric
)
LANGUAGE plpgsql
IMMUTABLE
SET search_path = ''
AS $$
DECLARE
  cur text := upper(coalesce(nullif(_currency, ''), 'VES'));
  bal numeric := greatest(0, coalesce(_balance, 0));
  paid numeric := coalesce(_paid_amount, 0);
  snap numeric := CASE WHEN _snapshot > 0 THEN _snapshot END;
  usd numeric := CASE WHEN _usd_rate > 0 THEN _usd_rate END;
  own_rate numeric := CASE WHEN cur = 'USD' THEN usd WHEN cur = 'EUR' AND _eur_rate > 0 THEN _eur_rate END;
  remaining numeric;
  total_original numeric;
  paid_original numeric;
BEGIN
  paid_ves := round(paid, 2);
  IF cur = 'VES' THEN
    pending_ves := round(bal, 2);
    pending_usd := round(bal / usd, 2);
    paid_usd := round(paid / usd, 2);
    RETURN;
  END IF;

  remaining := CASE WHEN snap IS NULL THEN 0 ELSE bal / snap END;
  total_original := coalesce(
    CASE WHEN _original_amount > 0 THEN _original_amount END,
    CASE WHEN snap IS NULL THEN 0 ELSE coalesce(_total_amount, 0) / snap END
  );
  paid_original := greatest(0, total_original - remaining);

  -- toVesToday / toUsdToday: the fee's own currency at today's rate
  pending_ves := CASE WHEN bal = 0 THEN 0 ELSE round(remaining * own_rate, 2) END;
  pending_usd := CASE
    WHEN bal = 0 THEN 0
    WHEN cur = 'USD' THEN round(remaining, 2)
    ELSE round(remaining * own_rate / usd, 2)
  END;
  paid_usd := CASE
    WHEN cur = 'USD' THEN round(paid_original, 2)
    ELSE round(paid_original * own_rate / usd, 2)
  END;
END;
$$;

REVOKE ALL ON FUNCTION private.fee_amounts(text, numeric, numeric, numeric, numeric, numeric, numeric, numeric) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.fee_amounts(text, numeric, numeric, numeric, numeric, numeric, numeric, numeric) TO authenticated;

-- ─── 1. Payment dashboard: debt, covered and delinquents of a school year ───────────────────
-- debt_*: pendingIn() summed; paid_*: ledgerRow().paid summed (before discounts/exonerations,
-- which the screen subtracts as before). Without today's rate, debt in Bs falls back to the
-- ledger's bolívares and amounts in USD count as 0, like the screen did.
CREATE OR REPLACE FUNCTION public.get_payment_dashboard_totals(
  _school_id uuid,
  _school_year_id uuid,
  _usd_rate numeric,
  _eur_rate numeric
)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT jsonb_build_object(
    'debt_ves', coalesce(sum(coalesce(a.pending_ves, greatest(0, coalesce(b.balance, 0)))), 0),
    'debt_usd', coalesce(sum(coalesce(a.pending_usd, 0)), 0),
    'paid_ves', coalesce(sum(a.paid_ves), 0),
    'paid_usd', coalesce(sum(coalesce(a.paid_usd, 0)), 0),
    'delinquent_students', count(DISTINCT b.student_id) FILTER (WHERE b.balance > 0),
    'delinquent_families', count(DISTINCT coalesce(s.family_id::text, b.student_id::text)) FILTER (WHERE b.balance > 0)
  )
  FROM public.student_concept_balances b
  LEFT JOIN public.students s ON s.id = b.student_id
  CROSS JOIN LATERAL private.fee_amounts(
    b.currency, b.balance, b.paid_amount, b.total_amount, b.original_amount,
    b.exchange_rate_snapshot, _usd_rate, _eur_rate
  ) a
  WHERE b.school_id = _school_id AND b.school_year_id = _school_year_id;
$$;

REVOKE ALL ON FUNCTION public.get_payment_dashboard_totals(uuid, uuid, numeric, numeric) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_payment_dashboard_totals(uuid, uuid, numeric, numeric) TO authenticated;

-- ─── 2. Payment registration: what each student still owes ──────────────────────────────────
-- pendingByStudent() in both currencies: [{student_id, pending_ves, pending_usd}].
CREATE OR REPLACE FUNCTION public.get_student_pending_totals(
  _school_id uuid,
  _school_year_id uuid,
  _usd_rate numeric,
  _eur_rate numeric
)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'student_id', t.student_id,
    'pending_ves', t.pending_ves,
    'pending_usd', t.pending_usd
  )), '[]'::jsonb)
  FROM (
    SELECT b.student_id,
      sum(coalesce(a.pending_ves, greatest(0, coalesce(b.balance, 0)))) AS pending_ves,
      sum(coalesce(a.pending_usd, 0)) AS pending_usd
    FROM public.student_concept_balances b
    CROSS JOIN LATERAL private.fee_amounts(
      b.currency, b.balance, b.paid_amount, b.total_amount, b.original_amount,
      b.exchange_rate_snapshot, _usd_rate, _eur_rate
    ) a
    WHERE b.school_id = _school_id AND b.school_year_id = _school_year_id AND b.student_id IS NOT NULL
    GROUP BY b.student_id
  ) t;
$$;

REVOKE ALL ON FUNCTION public.get_student_pending_totals(uuid, uuid, numeric, numeric) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_student_pending_totals(uuid, uuid, numeric, numeric) TO authenticated;

-- ─── 3. Attendance dashboard: every chart of a date range in one answer ─────────────────────
-- Students only. "present" is status = 'present'; any other status counts as absent, except in
-- the top absentees, which count status = 'absent' (as the screen did).
CREATE OR REPLACE FUNCTION public.get_school_attendance_stats(
  _school_id uuid,
  _date_from date,
  _date_to date,
  _top integer DEFAULT 10
)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  WITH r AS (
    SELECT ar.attendance_date, ar.status = 'present' AS present, ar.status, ar.section_id,
      ar.subject_id, ar.entity_id
    FROM public.attendance_records ar
    WHERE ar.school_id = _school_id AND ar.entity_type = 'student'
      AND ar.attendance_date BETWEEN _date_from AND _date_to
  )
  SELECT jsonb_build_object(
    'total', (SELECT count(*) FROM r),
    'present', (SELECT count(*) FILTER (WHERE present) FROM r),
    'trend', (
      SELECT coalesce(jsonb_agg(jsonb_build_object('date', d, 'present', p, 'absent', a) ORDER BY d), '[]'::jsonb)
      FROM (SELECT attendance_date d, count(*) FILTER (WHERE present) p, count(*) FILTER (WHERE NOT present) a
            FROM r GROUP BY 1) t
    ),
    'by_section', (
      SELECT coalesce(jsonb_agg(jsonb_build_object(
        'section_id', t.section_id, 'subject_id', t.subject_id, 'present', t.p, 'absent', t.a,
        'section_name', sec.name, 'grade_level', sec.grade_level, 'is_technical', sec.is_technical,
        'subject_name', sub.name, 'subject_abbreviation', sub.abbreviation)), '[]'::jsonb)
      FROM (SELECT section_id, subject_id, count(*) FILTER (WHERE present) p, count(*) FILTER (WHERE NOT present) a
            FROM r WHERE section_id IS NOT NULL GROUP BY 1, 2) t
      LEFT JOIN public.sections sec ON sec.id = t.section_id
      LEFT JOIN public.school_subjects sub ON sub.id = t.subject_id
    ),
    'by_subject', (
      SELECT coalesce(jsonb_agg(jsonb_build_object(
        'subject_id', t.subject_id, 'present', t.p, 'absent', t.a,
        'subject_name', sub.name, 'subject_abbreviation', sub.abbreviation)), '[]'::jsonb)
      FROM (SELECT subject_id, count(*) FILTER (WHERE present) p, count(*) FILTER (WHERE NOT present) a
            FROM r WHERE subject_id IS NOT NULL GROUP BY 1) t
      LEFT JOIN public.school_subjects sub ON sub.id = t.subject_id
    ),
    'top_absentees', (
      SELECT coalesce(jsonb_agg(jsonb_build_object(
        'student_id', t.entity_id, 'absences', t.absences, 'total', t.total,
        -- null when the student cannot be read: the screen shows "Estudiante" then
        'name', CASE WHEN st.id IS NOT NULL THEN jsonb_strip_nulls(jsonb_build_object(
          'primer_nombre', st.form_data -> 'primer_nombre',
          'segundo_nombre', st.form_data -> 'segundo_nombre',
          'primer_apellido', st.form_data -> 'primer_apellido',
          'segundo_apellido', st.form_data -> 'segundo_apellido')) END
      ) ORDER BY t.absences DESC, t.total, t.entity_id), '[]'::jsonb)
      FROM (SELECT entity_id, count(*) FILTER (WHERE status = 'absent') absences, count(*) total
            FROM r GROUP BY 1 HAVING count(*) FILTER (WHERE status = 'absent') > 0
            ORDER BY 2 DESC, 3, 1 LIMIT greatest(_top, 0)) t
      LEFT JOIN public.students st ON st.id = t.entity_id
    )
  );
$$;

REVOKE ALL ON FUNCTION public.get_school_attendance_stats(uuid, date, date, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_school_attendance_stats(uuid, date, date, integer) TO authenticated;

-- ─── 4. Attendance list: one page, searched in the database ────────────────────────────────
-- {total, rows}. Each row carries the record's columns the list shows plus the person (name
-- name, document, email, phone, and only the form fields in _form_keys) and the subject name.
-- _search matches every word,
-- without accents or case, against name, document and email, like the screen did. _limit null
-- returns every match (export to Excel/PDF).
CREATE OR REPLACE FUNCTION public.get_attendance_records_page(
  _school_id uuid,
  _entity_type text,
  _date_from date,
  _search text DEFAULT NULL,
  _limit integer DEFAULT 50,
  _offset integer DEFAULT 0,
  _form_keys text[] DEFAULT '{}'
)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  WITH terms AS (
    SELECT coalesce(array_agg(t), '{}') AS t
    FROM regexp_split_to_table(
      translate(lower(coalesce(_search, '')), 'ÁÀÄÂÃÉÈËÊÍÌÏÎÓÒÖÔÕÚÙÜÛÑÇáàäâãéèëêíìïîóòöôõúùüûñç', 'aaaaaeeeeiiiiooooouuuuncaaaaaeeeeiiiiooooouuuunc'), '\s+'
    ) t
    WHERE t <> ''
  ),
  base AS (
    SELECT ar.id, ar.attendance_date, ar.attendance_time, ar.attendance_timestamp, ar.record_type,
      ar.status, ar.notification_sent, ar.notification_email, ar.momento, ar.subject_id, ar.entity_id,
      p.form_data, p.document_id, p.email, p.phone
    FROM public.attendance_records ar
    LEFT JOIN LATERAL (
      SELECT s.form_data, s.document_id, NULL::text AS email, NULL::text AS phone
      FROM public.students s WHERE _entity_type = 'student' AND s.id = ar.entity_id
      UNION ALL
      SELECT t.form_data, t.document_id, t.email, t.phone
      FROM public.teachers t WHERE _entity_type = 'teacher' AND t.id = ar.entity_id
      UNION ALL
      SELECT rp.form_data, rp.document_id, rp.email, rp.phone
      FROM public.representatives rp WHERE _entity_type = 'representative' AND rp.id = ar.entity_id
    ) p ON true
    WHERE ar.school_id = _school_id AND ar.entity_type = _entity_type AND ar.attendance_date >= _date_from
  ),
  matched AS (
    SELECT b.*
    FROM base b, terms
    WHERE cardinality(terms.t) = 0 OR (
      SELECT bool_and(strpos(hay.h, term) > 0)
      FROM (SELECT translate(lower(concat_ws(' ',
          b.form_data ->> 'primer_nombre', b.form_data ->> 'segundo_nombre',
          b.form_data ->> 'primer_apellido', b.form_data ->> 'segundo_apellido',
          coalesce(nullif(b.document_id, ''), b.form_data ->> 'documento'),
          b.email)), 'ÁÀÄÂÃÉÈËÊÍÌÏÎÓÒÖÔÕÚÙÜÛÑÇáàäâãéèëêíìïîóòöôõúùüûñç', 'aaaaaeeeeiiiiooooouuuuncaaaaaeeeeiiiiooooouuuunc') AS h) hay,
        unnest(terms.t) term
    )
  ),
  page AS (
    SELECT m.* FROM matched m
    ORDER BY m.attendance_timestamp DESC NULLS LAST, m.id
    LIMIT _limit OFFSET greatest(_offset, 0)
  )
  SELECT jsonb_build_object(
    'total', (SELECT count(*) FROM matched),
    'rows', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'id', pg.id, 'attendance_date', pg.attendance_date, 'attendance_time', pg.attendance_time,
        'record_type', pg.record_type, 'status', pg.status, 'notification_sent', pg.notification_sent,
        'notification_email', pg.notification_email, 'momento', pg.momento, 'subject_id', pg.subject_id,
        'entity_id', pg.entity_id,
        'form_data', (
          SELECT jsonb_object_agg(k, pg.form_data -> k)
          FROM unnest(ARRAY['primer_nombre', 'segundo_nombre', 'primer_apellido', 'segundo_apellido',
            'documento', 'telefono'] || coalesce(_form_keys, '{}')) k
          WHERE pg.form_data ? k
        ), 'document_id', pg.document_id,
        'email', pg.email, 'phone', pg.phone, 'subject_name', sub.name
      ) ORDER BY pg.attendance_timestamp DESC NULLS LAST, pg.id)
      FROM page pg LEFT JOIN public.school_subjects sub ON sub.id = pg.subject_id
    ), '[]'::jsonb)
  );
$$;

REVOKE ALL ON FUNCTION public.get_attendance_records_page(uuid, text, date, text, integer, integer, text[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_attendance_records_page(uuid, text, date, text, integer, integer, text[]) TO authenticated;
