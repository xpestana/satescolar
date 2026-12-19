-- Registrar pago and Pago por familia: one page of 20 from the database (docs/RENDIMIENTO.md, H3,
-- "Paso 2").
--
-- Before, each screen downloaded the whole school (students, enrollments, plans, families,
-- representatives, fees) and paged in the browser: ~15 requests in 4 rounds, plus the
-- get-user-emails Edge Function for the family emails. Now each screen asks for its page.
--
-- Both page functions are SECURITY INVOKER: rows are read with the caller's RLS, so each user sees
-- what they already saw. Pending amounts use private.fee_amounts, the same per-fee math as
-- displayCurrency.ts (20261219120000). The only DEFINER piece is private.family_user_emails, which
-- reads auth.users with the rule of get-user-emails and is not exposed by the API.

CREATE INDEX IF NOT EXISTS idx_student_schools_school
  ON public.student_schools (school_id, student_id);

-- Emails of the family accounts in _user_ids that the caller may see: the platform admin sees
-- them all; school staff only those of families linked to _school_id (family_schools), as in
-- supabase/functions/_shared/userEmailScope.ts.
CREATE OR REPLACE FUNCTION private.family_user_emails(_school_id uuid, _user_ids uuid[])
RETURNS TABLE (user_id uuid, email text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT u.id, u.email::text
  FROM auth.users u
  WHERE u.id = ANY (_user_ids)
    AND (
      public.is_admin()
      OR (
        public.is_school_staff(_school_id)
        AND EXISTS (
          SELECT 1
          FROM public.families f
          JOIN public.family_schools fs ON fs.family_id = f.id AND fs.school_id = _school_id
          WHERE f.user_id = u.id
        )
      )
    );
$$;

REVOKE ALL ON FUNCTION private.family_user_emails(uuid, uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.family_user_emails(uuid, uuid[]) TO authenticated;

-- What each student of the school year owes, in Bs and in USD (rounded per student, like
-- pendingByStudent in displayCurrency.ts). Only students with fees appear.
CREATE OR REPLACE FUNCTION private.student_pending(
  _school_id uuid,
  _school_year_id uuid,
  _usd_rate numeric,
  _eur_rate numeric
)
RETURNS TABLE (student_id uuid, pending_ves numeric, pending_usd numeric)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT b.student_id,
    round(sum(coalesce(a.pending_ves, greatest(0, coalesce(b.balance, 0)))), 2),
    round(sum(coalesce(a.pending_usd, 0)), 2)
  FROM public.student_concept_balances b
  CROSS JOIN LATERAL private.fee_amounts(
    b.currency, b.balance, b.paid_amount, b.total_amount, b.original_amount,
    b.exchange_rate_snapshot, _usd_rate, _eur_rate
  ) a
  WHERE b.school_id = _school_id AND b.school_year_id = _school_year_id AND b.student_id IS NOT NULL
  GROUP BY b.student_id;
$$;

REVOKE ALL ON FUNCTION private.student_pending(uuid, uuid, numeric, numeric) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.student_pending(uuid, uuid, numeric, numeric) TO authenticated;

-- Registrar pago (charging per student): enrolled students of the year first, in enrollment
-- order, then the school's active or suspended students without an enrollment, by name. _search
-- matches the full name or the document, without accents; grade and section keep only enrolled
-- students. Returns {total, rows} with the student, section, plan and pending amounts.
CREATE OR REPLACE FUNCTION public.get_payment_registration_page(
  _school_id uuid,
  _school_year_id uuid,
  _usd_rate numeric,
  _eur_rate numeric,
  _search text DEFAULT NULL,
  _grade_level text DEFAULT NULL,
  _section_id uuid DEFAULT NULL,
  _limit integer DEFAULT 20,
  _offset integer DEFAULT 0
)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  WITH q AS (
    SELECT nullif(translate(lower(coalesce(_search, '')),
      'ÁÀÄÂÃÉÈËÊÍÌÏÎÓÒÖÔÕÚÙÜÛÑÇáàäâãéèëêíìïîóòöôõúùüûñç',
      'aaaaaeeeeiiiiooooouuuuncaaaaaeeeeiiiiooooouuuunc'), '') AS q
  ),
  enrolled AS (
    SELECT e.id AS enrollment_id, e.student_id, e.section_id, 0 AS grp, e.created_at AS sort_at
    FROM public.enrollments e
    WHERE e.school_id = _school_id AND e.school_year_id = _school_year_id
  ),
  unenrolled AS (
    SELECT NULL::uuid AS enrollment_id, s.id AS student_id, NULL::uuid AS section_id, 1 AS grp,
      NULL::timestamptz AS sort_at
    FROM public.students s
    WHERE s.id IN (SELECT ss.student_id FROM public.student_schools ss WHERE ss.school_id = _school_id)
      AND s.status::text IN ('active', 'suspended')
      AND NOT EXISTS (SELECT 1 FROM enrolled en WHERE en.student_id = s.id)
  ),
  base AS (
    SELECT r.*, s.document_id, s.form_data, s.family_id,
      sec.name AS section_name, sec.grade_level::text AS grade_level, sec.is_technical,
      concat_ws(' ', nullif(s.form_data ->> 'primer_nombre', ''), nullif(s.form_data ->> 'segundo_nombre', ''),
        nullif(s.form_data ->> 'primer_apellido', ''), nullif(s.form_data ->> 'segundo_apellido', '')) AS full_name
    FROM (SELECT * FROM enrolled UNION ALL SELECT * FROM unenrolled) r
    LEFT JOIN public.students s ON s.id = r.student_id
    LEFT JOIN public.sections sec ON sec.id = r.section_id
  ),
  matched AS (
    SELECT b.*
    FROM base b, q
    WHERE (_grade_level IS NULL OR b.grade_level = _grade_level)
      AND (_section_id IS NULL OR b.section_id = _section_id)
      AND (q.q IS NULL
        OR strpos(translate(lower(b.full_name),
          'ÁÀÄÂÃÉÈËÊÍÌÏÎÓÒÖÔÕÚÙÜÛÑÇáàäâãéèëêíìïîóòöôõúùüûñç',
          'aaaaaeeeeiiiiooooouuuuncaaaaaeeeeiiiiooooouuuunc'), q.q) > 0
        OR strpos(translate(lower(coalesce(b.document_id, '')),
          'ÁÀÄÂÃÉÈËÊÍÌÏÎÓÒÖÔÕÚÙÜÛÑÇáàäâãéèëêíìïîóòöôõúùüûñç',
          'aaaaaeeeeiiiiooooouuuuncaaaaaeeeeiiiiooooouuuunc'), q.q) > 0)
  ),
  page AS (
    SELECT m.* FROM matched m
    ORDER BY m.grp, m.sort_at, lower(m.full_name), m.student_id
    LIMIT _limit OFFSET greatest(_offset, 0)
  )
  SELECT jsonb_build_object(
    'total', (SELECT count(*) FROM matched),
    'rows', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'enrollment_id', pg.enrollment_id,
        'student', jsonb_build_object(
          'id', pg.student_id, 'document_id', pg.document_id, 'family_id', pg.family_id,
          'form_data', jsonb_strip_nulls(jsonb_build_object(
            'primer_nombre', pg.form_data -> 'primer_nombre', 'segundo_nombre', pg.form_data -> 'segundo_nombre',
            'primer_apellido', pg.form_data -> 'primer_apellido', 'segundo_apellido', pg.form_data -> 'segundo_apellido'))),
        'section', CASE WHEN pg.section_id IS NOT NULL THEN jsonb_build_object(
          'id', pg.section_id, 'name', pg.section_name, 'grade_level', pg.grade_level,
          'is_technical', pg.is_technical) END,
        'plan', (
          SELECT to_jsonb(sp) || jsonb_build_object('payment_plans', jsonb_build_object('name', pp.name))
          FROM public.student_payment_plans sp
          LEFT JOIN public.payment_plans pp ON pp.id = sp.plan_id
          WHERE sp.student_id = pg.student_id AND sp.school_id = _school_id
            AND sp.school_year_id = _school_year_id
          ORDER BY sp.assigned_at DESC NULLS LAST, sp.created_at DESC NULLS LAST
          LIMIT 1
        ),
        'pending_ves', coalesce(pd.pending_ves, 0),
        'pending_usd', coalesce(pd.pending_usd, 0)
      ) ORDER BY pg.grp, pg.sort_at, lower(pg.full_name), pg.student_id)
      FROM page pg
      LEFT JOIN private.student_pending(_school_id, _school_year_id, _usd_rate, _eur_rate) pd
        ON pd.student_id = pg.student_id
    ), '[]'::jsonb)
  );
$$;

REVOKE ALL ON FUNCTION public.get_payment_registration_page(uuid, uuid, numeric, numeric, text, text, uuid, integer, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_payment_registration_page(uuid, uuid, numeric, numeric, text, text, uuid, integer, integer) TO authenticated;

-- Pago por familia (charging per family): families with active or suspended students in the
-- school, by surname (own surnames → primary representative's → "Sin apellidos", as
-- familySurname in familyDisplayName.ts). _search matches the surname, or a child's name or
-- document, without accents. Each family comes with its children (enrollment of the year, plan,
-- pending), the family totals and the account email.
CREATE OR REPLACE FUNCTION public.get_family_payment_page(
  _school_id uuid,
  _school_year_id uuid,
  _usd_rate numeric,
  _eur_rate numeric,
  _search text DEFAULT NULL,
  _limit integer DEFAULT 20,
  _offset integer DEFAULT 0
)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  WITH q AS (
    SELECT nullif(translate(lower(coalesce(_search, '')),
      'ÁÀÄÂÃÉÈËÊÍÌÏÎÓÒÖÔÕÚÙÜÛÑÇáàäâãéèëêíìïîóòöôõúùüûñç',
      'aaaaaeeeeiiiiooooouuuuncaaaaaeeeeiiiiooooouuuunc'), '') AS q
  ),
  kids AS (
    SELECT s.id, s.document_id, s.form_data, s.family_id, s.status::text AS status,
      concat_ws(' ', nullif(s.form_data ->> 'primer_nombre', ''), nullif(s.form_data ->> 'segundo_nombre', ''),
        nullif(s.form_data ->> 'primer_apellido', ''), nullif(s.form_data ->> 'segundo_apellido', '')) AS full_name
    FROM public.students s
    WHERE s.id IN (SELECT ss.student_id FROM public.student_schools ss WHERE ss.school_id = _school_id)
      AND s.status::text IN ('active', 'suspended')
      AND s.family_id IS NOT NULL
  ),
  fams AS (
    SELECT f.id, f.user_id, f.father_last_name, f.mother_last_name, f.contact_phone, f.is_suspended,
      coalesce(
        nullif(btrim(concat_ws(' ', nullif(f.father_last_name, ''), nullif(f.mother_last_name, ''))), ''),
        nullif(btrim(concat_ws(' ',
          coalesce(nullif(rep.form_data ->> 'primer_apellido', ''), nullif(rep.form_data ->> 'last_name', ''),
            nullif(rep.form_data ->> 'apellido', '')),
          nullif(rep.form_data ->> 'segundo_apellido', ''))), ''),
        'Sin apellidos'
      ) AS display_name
    FROM public.families f
    LEFT JOIN LATERAL (
      -- The primary representative, or the first one when none is primary.
      SELECT r.form_data FROM public.representatives r
      WHERE r.family_id = f.id
      ORDER BY r.is_primary DESC NULLS LAST, r.created_at, r.id
      LIMIT 1
    ) rep ON true
    WHERE f.id IN (SELECT k.family_id FROM kids k)
  ),
  matched AS (
    SELECT fa.*
    FROM fams fa, q
    WHERE q.q IS NULL
      OR strpos(translate(lower(fa.display_name),
        'ÁÀÄÂÃÉÈËÊÍÌÏÎÓÒÖÔÕÚÙÜÛÑÇáàäâãéèëêíìïîóòöôõúùüûñç',
        'aaaaaeeeeiiiiooooouuuuncaaaaaeeeeiiiiooooouuuunc'), q.q) > 0
      OR EXISTS (
        SELECT 1 FROM kids k
        WHERE k.family_id = fa.id AND (
          strpos(translate(lower(k.full_name),
            'ÁÀÄÂÃÉÈËÊÍÌÏÎÓÒÖÔÕÚÙÜÛÑÇáàäâãéèëêíìïîóòöôõúùüûñç',
            'aaaaaeeeeiiiiooooouuuuncaaaaaeeeeiiiiooooouuuunc'), q.q) > 0
          OR strpos(translate(lower(coalesce(k.document_id, '')),
            'ÁÀÄÂÃÉÈËÊÍÌÏÎÓÒÖÔÕÚÙÜÛÑÇáàäâãéèëêíìïîóòöôõúùüûñç',
            'aaaaaeeeeiiiiooooouuuuncaaaaaeeeeiiiiooooouuuunc'), q.q) > 0))
  ),
  page AS (
    SELECT m.* FROM matched m
    ORDER BY translate(lower(m.display_name),
      'ÁÀÄÂÃÉÈËÊÍÌÏÎÓÒÖÔÕÚÙÜÛÑÇáàäâãéèëêíìïîóòöôõúùüûñç',
      'aaaaaeeeeiiiiooooouuuuncaaaaaeeeeiiiiooooouuuunc'), m.display_name, m.id
    LIMIT _limit OFFSET greatest(_offset, 0)
  ),
  pending AS (
    SELECT * FROM private.student_pending(_school_id, _school_year_id, _usd_rate, _eur_rate)
  ),
  children AS (
    SELECT k.family_id,
      jsonb_agg(jsonb_build_object(
        'student', jsonb_build_object(
          'id', k.id, 'document_id', k.document_id, 'family_id', k.family_id, 'status', k.status,
          'form_data', jsonb_strip_nulls(jsonb_build_object(
            'primer_nombre', k.form_data -> 'primer_nombre', 'segundo_nombre', k.form_data -> 'segundo_nombre',
            'primer_apellido', k.form_data -> 'primer_apellido', 'segundo_apellido', k.form_data -> 'segundo_apellido'))),
        'enrollment', (
          SELECT jsonb_build_object('id', e.id, 'section_id', e.section_id,
            'sections', CASE WHEN sec.id IS NOT NULL THEN jsonb_build_object('id', sec.id, 'name', sec.name,
              'grade_level', sec.grade_level, 'is_technical', sec.is_technical) END)
          FROM public.enrollments e
          LEFT JOIN public.sections sec ON sec.id = e.section_id
          WHERE e.student_id = k.id AND e.school_id = _school_id AND e.school_year_id = _school_year_id
          ORDER BY e.created_at DESC
          LIMIT 1
        ),
        'plan', (
          SELECT to_jsonb(sp) || jsonb_build_object('payment_plans', jsonb_build_object('name', pp.name))
          FROM public.student_payment_plans sp
          LEFT JOIN public.payment_plans pp ON pp.id = sp.plan_id
          WHERE sp.student_id = k.id AND sp.school_id = _school_id AND sp.school_year_id = _school_year_id
          ORDER BY sp.assigned_at DESC NULLS LAST, sp.created_at DESC NULLS LAST
          LIMIT 1
        ),
        'pending_ves', coalesce(pd.pending_ves, 0),
        'pending_usd', coalesce(pd.pending_usd, 0)
      ) ORDER BY lower(k.full_name), k.id) AS kids,
      coalesce(sum(pd.pending_ves), 0) AS pending_ves,
      coalesce(sum(pd.pending_usd), 0) AS pending_usd
    FROM kids k
    LEFT JOIN pending pd ON pd.student_id = k.id
    WHERE k.family_id IN (SELECT pg.id FROM page pg)
    GROUP BY k.family_id
  ),
  emails AS (
    SELECT * FROM private.family_user_emails(_school_id, ARRAY(SELECT pg.user_id FROM page pg WHERE pg.user_id IS NOT NULL))
  )
  SELECT jsonb_build_object(
    'total', (SELECT count(*) FROM matched),
    'rows', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'family', jsonb_build_object('id', pg.id, 'user_id', pg.user_id,
          'father_last_name', pg.father_last_name, 'mother_last_name', pg.mother_last_name,
          'contact_phone', pg.contact_phone, 'is_suspended', pg.is_suspended),
        'display_name', pg.display_name,
        'email', em.email,
        'children', coalesce(ch.kids, '[]'::jsonb),
        'pending_ves', round(coalesce(ch.pending_ves, 0), 2),
        'pending_usd', round(coalesce(ch.pending_usd, 0), 2)
      ) ORDER BY translate(lower(pg.display_name),
        'ÁÀÄÂÃÉÈËÊÍÌÏÎÓÒÖÔÕÚÙÜÛÑÇáàäâãéèëêíìïîóòöôõúùüûñç',
        'aaaaaeeeeiiiiooooouuuuncaaaaaeeeeiiiiooooouuuunc'), pg.display_name, pg.id)
      FROM page pg
      LEFT JOIN children ch ON ch.family_id = pg.id
      LEFT JOIN emails em ON em.user_id = pg.user_id
    ), '[]'::jsonb)
  );
$$;

REVOKE ALL ON FUNCTION public.get_family_payment_page(uuid, uuid, numeric, numeric, text, integer, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_family_payment_page(uuid, uuid, numeric, numeric, text, integer, integer) TO authenticated;
