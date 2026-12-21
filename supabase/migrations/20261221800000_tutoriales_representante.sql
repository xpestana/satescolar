-- Tutoriales del representante: uno por pantalla del menú, con videos cortos, uno por pregunta que
-- suele hacerse la familia (docs/desc/22-tutoriales.md). Los videos están en S3 (tutorials/representative/),
-- los mismos para dev y prod. Se grabaron con una familia sintética del demo; los métodos de pago y los
-- reportes de pago que se ven son ficticios y no se guardó nada en la base.

INSERT INTO public.tutorials (key, role, route, title, message, steps, module_key, sort_order)
VALUES
(
  'representative.inicio',
  'representative',
  '/representative/dashboard',
  'Bienvenido a SAT Escolar',
  'Este es el portal de tu familia. En un video corto te mostramos qué puedes hacer en cada sección del menú.',
  jsonb_build_array(
    jsonb_build_object(
      'title', '¿Qué puedo hacer en SAT Escolar?',
      'description', 'Arriba ves a los representantes y estudiantes de tu familia, y un aviso si tienes cuotas vencidas. En el menú: «Estudiantes» para notas, boletas y aula virtual; «Representante» y «Datos» para mantener al día los datos de la familia; y «Pagos» para ver lo que debes y reportar tus pagos.',
      'video_path', 'representative/inicio/01-recorrido.mp4',
      'link_to', '/representative/estudiantes',
      'link_label', 'Ir a mis estudiantes')
  ),
  NULL,
  10
),
(
  'representative.representantes',
  'representative',
  '/representative/representantes',
  'Mis Representantes',
  'Aquí están los representantes de tu familia. Puedes actualizar sus datos, agregar otro y descargar su carnet.',
  jsonb_build_array(
    jsonb_build_object(
      'title', '¿Dónde veo a los representantes?',
      'description', 'Cada tarjeta es un representante. «Principal» marca al que el colegio contacta primero. Con «Carnet» descargas su carnet y con «Eliminar» lo quitas de la familia.',
      'video_path', 'representative/representantes/01-lista.mp4'),
    jsonb_build_object(
      'title', '¿Cómo actualizo los datos de un representante?',
      'description', 'Pulsa «Editar» en el representante, revisa su foto, sus datos básicos y los demás campos, y al final pulsa «Guardar».',
      'video_path', 'representative/representantes/02-editar.mp4'),
    jsonb_build_object(
      'title', '¿Cómo agrego otro representante?',
      'description', 'Pulsa «Agregar Representante», llena el formulario con sus datos y su foto (los campos con * son obligatorios) y pulsa «Guardar».',
      'video_path', 'representative/representantes/03-agregar.mp4')
  ),
  NULL,
  20
),
(
  'representative.estudiantes',
  'representative',
  '/representative/estudiantes',
  'Mis Estudiantes',
  'Aquí están tus representados. Desde la tarjeta de cada uno ves sus notas, entras a su aula virtual y descargas sus documentos.',
  jsonb_build_array(
    jsonb_build_object(
      'title', '¿Qué hay en la tarjeta de cada estudiante?',
      'description', '«Notas y Boletas» te lleva a sus notas de cada momento. En «Descargas» bajas su carnet y su planilla de inscripción. Con «Editar» actualizas sus datos.',
      'video_path', 'representative/estudiantes/01-tarjeta.mp4'),
    jsonb_build_object(
      'title', '¿Cómo entro al aula virtual de mi hijo?',
      'description', 'En su tarjeta está el «Código Aula». Cópialo con el ícono de al lado, pulsa «Aula Virtual» y pégalo para entrar.',
      'video_path', 'representative/estudiantes/02-codigo-aula.mp4'),
    jsonb_build_object(
      'title', '¿Cómo agrego a otro hijo?',
      'description', 'Pulsa «Agregar Estudiante», llena sus datos (los campos con * son obligatorios) y pulsa «Guardar». Luego el colegio lo inscribe en su grado.',
      'video_path', 'representative/estudiantes/03-agregar.mp4')
  ),
  NULL,
  30
),
(
  'representative.datos',
  'representative',
  '/representative/datos-familia',
  'Datos de Familia',
  'Aquí actualizas los datos de tu familia para que el colegio pueda comunicarse contigo.',
  jsonb_build_array(
    jsonb_build_object(
      'title', '¿Cómo actualizo los datos de la familia?',
      'description', 'Revisa los apellidos y el teléfono de contacto, la ubicación y la dirección, y la información adicional como el contacto de emergencia. Cambia lo que haga falta y pulsa «Guardar Cambios».',
      'video_path', 'representative/datos/01-actualizar.mp4')
  ),
  NULL,
  40
),
(
  'representative.notas',
  'representative',
  '/representative/estudiante/:studentId/notas',
  'Notas y Boletas',
  'Aquí ves las notas de tu representado en cada momento del año y descargas su boleta.',
  jsonb_build_array(
    jsonb_build_object(
      'title', '¿Cómo veo las notas de mi hijo?',
      'description', 'Arriba eliges el año escolar y el momento. Ves la nota de cada área, sus inasistencias y la condición. Si un momento dice «Notas aún no publicadas», el colegio todavía no las publica.',
      'video_path', 'representative/notas/01-momento.mp4'),
    jsonb_build_object(
      'title', '¿Y en primaria o preescolar?',
      'description', 'No hay nota del 1 al 20: el docente escribe un informe y da una calificación con letra. Debajo ves las asistencias e inasistencias del momento.',
      'video_path', 'representative/notas/02-primaria.mp4'),
    jsonb_build_object(
      'title', '¿Cómo descargo la boleta?',
      'description', 'Abajo pulsa «Generar boleta» del momento que elegiste. Se abre una vista previa con el formato oficial del colegio; pulsa «Descargar PDF» para guardarla o imprimirla.',
      'video_path', 'representative/notas/03-boleta.mp4'),
    jsonb_build_object(
      'title', '¿Cómo leo las notas?',
      'description', 'Abre «¿Cómo leer las notas de mi representado?» y te explica los momentos y las notas. «Definitiva Final» es el resultado del año completo, cuando el colegio la publica.',
      'video_path', 'representative/notas/04-ayuda.mp4')
  ),
  'grades',
  50
),
(
  'representative.aula',
  'representative',
  '/representative/aula-virtual/:studentId',
  'Aula Virtual',
  'Aquí ves el aula virtual de tu representado: los anuncios de sus profesores, sus actividades y sus calificaciones.',
  jsonb_build_array(
    jsonb_build_object(
      'title', '¿Cómo entro al aula virtual?',
      'description', 'Escribe el «Código Aula» de tu representado (está en su tarjeta, en «Estudiantes») y pulsa «Verificar Acceso». Verás todas sus áreas con el nombre de cada profesor.',
      'video_path', 'representative/aula/01-codigo.mp4',
      'link_to', '/representative/estudiantes',
      'link_label', 'Ver el Código Aula'),
    jsonb_build_object(
      'title', '¿Qué veo dentro del aula?',
      'description', 'Haz clic en un área. En el muro están los anuncios del profesor; en «Actividades» y «Calificaciones», las tareas, sus fechas de entrega y las notas. Con «Volver a materias» regresas a la lista.',
      'video_path', 'representative/aula/02-area.mp4')
  ),
  'virtual_classroom',
  60
),
(
  'representative.pagos',
  'representative',
  '/representative/pagos',
  'Mis Pagos',
  'Aquí ves las cuotas de tus representados, a dónde pagar y el estado de los pagos que reportaste.',
  jsonb_build_array(
    jsonb_build_object(
      'title', '¿Cómo sé cuánto debo?',
      'description', 'En «Mis cuotas» ves cada cuota por estudiante con su saldo, cuánto es en bolívares con la tasa del día y si está pendiente o vencida.',
      'video_path', 'representative/pagos/01-cuotas.mp4'),
    jsonb_build_object(
      'title', '¿A dónde pago?',
      'description', 'En «Métodos de pago del colegio» están las cuentas de banco, pago móvil o Zelle que publica el colegio.',
      'video_path', 'representative/pagos/02-metodos.mp4'),
    jsonb_build_object(
      'title', '¿Cómo reporto un pago?',
      'description', 'Después de pagar, pulsa «Reportar pago» en la cuota. Llena la moneda, el monto, la fecha, a qué cuenta del colegio enviaste el dinero, la referencia y el capture del comprobante, y pulsa «Reportar pago». El colegio lo revisa y lo confirma.',
      'video_path', 'representative/pagos/03-reportar.mp4'),
    jsonb_build_object(
      'title', '¿Cómo sé si confirmaron mi pago?',
      'description', 'En «Mis reportes» ves los pagos que reportaste: «Pendiente» mientras el colegio lo revisa, «Confirmado» cuando ya lo aprobó y «Rechazado» si hay que revisar los datos.',
      'video_path', 'representative/pagos/04-reportes.mp4')
  ),
  'payments',
  70
)
ON CONFLICT (key) DO UPDATE
  SET title = EXCLUDED.title,
      message = EXCLUDED.message,
      steps = EXCLUDED.steps,
      route = EXCLUDED.route,
      module_key = EXCLUDED.module_key,
      sort_order = EXCLUDED.sort_order;
