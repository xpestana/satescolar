-- Centro de Consultas e Inscripciones: al elegir un grado aparece al lado el filtro de sección.
-- Los videos siguen valiendo (el campo nuevo solo aparece después de elegir el grado); cambia el texto.
UPDATE public.tutorials t
SET steps = (
  SELECT jsonb_agg(
    CASE WHEN e->>'title' = '¿Cómo encuentro cualquier dato de un estudiante?'
      THEN jsonb_set(e, '{description}', to_jsonb(
        'Escribe lo que buscas (un nombre, una cédula, un municipio…) y salen los que lo tienen. También filtras por año escolar y por grado; al elegir un grado aparece al lado su sección.'::text))
      ELSE e END
    ORDER BY ord)
  FROM jsonb_array_elements(t.steps) WITH ORDINALITY AS s(e, ord)
)
WHERE t.key = 'school.comunidad-consultas';

UPDATE public.tutorials t
SET steps = (
  SELECT jsonb_agg(
    CASE WHEN e->>'title' = '¿Cómo saco la lista de inscritos de un grado?'
      THEN jsonb_set(e, '{description}', to_jsonb(
        'Elige el grado y, si quieres, la sección que aparece al lado; marca en «Columnas» los datos que quieres y descárgala con «Exportar» en PDF o Excel.'::text))
      ELSE e END
    ORDER BY ord)
  FROM jsonb_array_elements(t.steps) WITH ORDINALITY AS s(e, ord)
)
WHERE t.key = 'school.comunidad-inscripciones';
