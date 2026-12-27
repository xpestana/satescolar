-- Correos › "Todas las Familias": name and email of each family of the school, in one query.
--
-- Before, the screen downloaded every family and representative and asked the get-user-emails Edge
-- Function for the accounts, which looks them up one by one: 12.7 s with 575 families
-- (docs/RENDIMIENTO.md, H7).
--
-- Rules, as they were in the browser:
--   email  the family's account; without a valid one, the primary representative's email column,
--          then the email of its form. In lowercase; families without any are left out.
--   name   first name and surname of the primary representative (else the first registered); without
--          them, "Familia <surnames>"; without surnames, the email.
--   Families that share an email appear once. Sorted by name.
--
-- SECURITY INVOKER: families and representatives are read with the caller's RLS. The account emails
-- come from private.family_user_emails (20261219150000), which only answers the platform admin or the
-- staff of the school, and only for families linked to it.
CREATE OR REPLACE FUNCTION public.get_family_email_recipients(_school_id uuid)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  WITH fam AS MATERIALIZED (
    SELECT f.id, f.user_id,
      nullif(btrim(concat_ws(' ', nullif(f.father_last_name, ''), nullif(f.mother_last_name, ''))), '') AS surname
    FROM public.family_schools fs
    JOIN public.families f ON f.id = fs.family_id
    WHERE fs.school_id = _school_id
      AND (SELECT public.is_school_staff(_school_id) OR public.is_admin())
  ),
  account AS MATERIALIZED (
    SELECT e.user_id, e.email
    FROM private.family_user_emails(_school_id, ARRAY(SELECT fam.user_id FROM fam WHERE fam.user_id IS NOT NULL)) e
  ),
  -- The primary representative of each family; without one, the first registered
  rep AS MATERIALIZED (
    SELECT DISTINCT ON (r.family_id) r.family_id, r.email, r.form_data ->> 'correo_electronico' AS form_email,
      nullif(btrim(concat_ws(' ', nullif(r.form_data ->> 'primer_nombre', ''), nullif(r.form_data ->> 'primer_apellido', ''))), '') AS name,
      nullif(btrim(concat_ws(' ',
        coalesce(nullif(r.form_data ->> 'primer_apellido', ''), nullif(r.form_data ->> 'last_name', ''), nullif(r.form_data ->> 'apellido', '')),
        nullif(r.form_data ->> 'segundo_apellido', ''))), '') AS surname
    FROM fam
    JOIN public.representatives r ON r.family_id = fam.id
    ORDER BY r.family_id, coalesce(r.is_primary, false) DESC, r.created_at, r.id
  ),
  -- The first valid address in order of preference; one family per address
  recipient AS (
    SELECT DISTINCT ON (mail.email) fam.id, mail.email,
      coalesce(rep.name, 'Familia ' || coalesce(fam.surname, rep.surname), mail.email) AS name
    FROM fam
    LEFT JOIN account ON account.user_id = fam.user_id
    LEFT JOIN rep ON rep.family_id = fam.id
    CROSS JOIN LATERAL (
      SELECT c.email
      FROM (VALUES
        (1, lower(btrim(account.email, E' \t\r\n'))),
        (2, lower(btrim(rep.email, E' \t\r\n'))),
        (3, lower(btrim(rep.form_email, E' \t\r\n')))) c(pos, email)
      WHERE c.email ~ '^[^\s@]+@[^\s@]+\.[^\s@]+$'
      ORDER BY c.pos
      LIMIT 1
    ) mail
    ORDER BY mail.email, fam.id
  )
  SELECT coalesce(jsonb_agg(
    jsonb_build_object('familyId', r.id, 'email', r.email, 'name', r.name)
    ORDER BY r.name COLLATE "es-x-icu", r.id), '[]'::jsonb)
  FROM recipient r;
$$;

REVOKE ALL ON FUNCTION public.get_family_email_recipients(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_family_email_recipients(uuid) TO authenticated;
