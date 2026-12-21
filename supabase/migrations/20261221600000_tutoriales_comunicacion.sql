-- Tutorial de Gestión de Correos (Comunicación): videos cortos, uno por pregunta que suele
-- hacerse el colegio (docs/desc/22-tutoriales.md). Los videos están en S3 (carpeta tutorials/), los
-- mismos para dev y prod.

INSERT INTO public.tutorials (key, role, route, title, message, steps, module_key, sort_order)
VALUES
(
  'school.comunicacion-correos',
  'school',
  '/utilidades/correo',
  'Gestión de Correos',
  'Aquí envías correos a los docentes y a las familias del colegio y ves los que ya enviaste. En videos cortos te mostramos cómo.',
  jsonb_build_array(
    jsonb_build_object(
      'title', '¿Cómo elijo a quién enviar el correo?',
      'description', 'Con «Todos los Docentes» o «Todas las Familias» los agregas a todos. Para uno solo, búscalo en «Docente» o «Familia». También puedes escribir cualquier correo y pulsar Enter. Con la × quitas a alguien.',
      'video_path', 'school/comunicacion-correos/01-destinatarios.mp4'),
    jsonb_build_object(
      'title', '¿Cómo escribo y envío el correo?',
      'description', 'Escribe el asunto y el mensaje; con la barra le das formato (negrita, listas, enlaces). A la derecha ves cómo le llegará, con los colores del colegio. Cuando esté listo, pulsa «Enviar Correo».',
      'video_path', 'school/comunicacion-correos/02-redactar.mp4',
      'link_to', '/school/configuraciones/utilidades',
      'link_label', 'Cambiar los colores del colegio'),
    jsonb_build_object(
      'title', '¿Cómo veo los correos que ya envié?',
      'description', 'Abajo está el historial con el asunto, los destinatarios y la fecha: verde si se envió bien, rojo si hubo un error. Ábrelo para ver a quién le llegó y el correo tal como se envió.',
      'video_path', 'school/comunicacion-correos/03-historial.mp4')
  ),
  NULL,
  340
)
ON CONFLICT (key) DO UPDATE
  SET title = EXCLUDED.title,
      message = EXCLUDED.message,
      steps = EXCLUDED.steps,
      route = EXCLUDED.route,
      module_key = EXCLUDED.module_key,
      sort_order = EXCLUDED.sort_order;
