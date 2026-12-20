-- Tutoriales del Dashboard de Pagos, Estado de Cuenta y Morosos: videos cortos, uno por cosa que
-- muestra la pantalla (docs/desc/22-tutoriales.md). Videos en el bucket "tutorials".

INSERT INTO public.tutorials (key, role, route, title, message, steps, module_key, sort_order)
VALUES
(
  'school.pagos-dashboard',
  'school',
  '/pagos',
  'Dashboard de Pagos',
  'Aquí ves de un vistazo cómo van los cobros del colegio. En videos cortos te mostramos qué significa '
  || 'cada tarjeta y cada lista.',
  jsonb_build_array(
    jsonb_build_object(
      'title', '¿Qué muestran las tarjetas de ingresos?',
      'description', '«Hoy» suma los pagos con fecha de hoy y «Registrados hoy» lo que se cargó hoy en el sistema, aunque sea de otra fecha. «Este mes» y «Total recaudado» suman el mes y el año escolar.',
      'video_path', 'school/pagos-dashboard/01-ingresos.mp4'),
    jsonb_build_object(
      'title', '¿Qué muestran las tarjetas de deuda?',
      'description', 'La deuda total de las familias, cuántas están morosas, el saldo a favor que tienen, los descuentos otorgados y las cuotas exoneradas.',
      'video_path', 'school/pagos-dashboard/02-deudas.mp4'),
    jsonb_build_object(
      'title', '¿Qué es el resumen del día y los últimos pagos?',
      'description', 'El resumen muestra lo cobrado hoy en cada banco o método. «Últimos Pagos» lista los más recientes con su fecha, familia y monto.',
      'video_path', 'school/pagos-dashboard/03-ultimos-pagos.mp4'),
    jsonb_build_object(
      'title', '¿Cómo veo los montos en dólares?',
      'description', 'Con el botón USD / Bs de arriba cambias la moneda. En dólares, cada pago se convierte con la tasa del día en que se hizo.',
      'video_path', 'school/pagos-dashboard/04-moneda.mp4')
  ),
  'payments',
  5
),
(
  'school.pagos-estado-cuenta',
  'school',
  '/pagos/estado-cuenta',
  'Estado de Cuenta',
  'Aquí ves todo lo que una familia debe y ha pagado en el año escolar. En videos cortos te mostramos '
  || 'cómo buscarla, qué muestra cada parte, cómo descargar un recibo y cómo anular un pago.',
  jsonb_build_array(
    jsonb_build_object(
      'title', '¿Cómo busco un estado de cuenta?',
      'description', 'Elige el año escolar (también los anteriores), busca por apellido de la familia o nombre del estudiante y pulsa el ojo. Con «Volver» regresas a la lista.',
      'video_path', 'school/pagos-estado-cuenta/01-buscar.mp4'),
    jsonb_build_object(
      'title', '¿Qué muestra el estado de cuenta?',
      'description', 'Arriba ves el total de cargos del año, lo pagado, lo pendiente y el saldo a favor de la familia.',
      'video_path', 'school/pagos-estado-cuenta/02-resumen.mp4'),
    jsonb_build_object(
      'title', '¿Cómo veo lo que debe cada estudiante?',
      'description', 'En «Saldos por Concepto» cada hijo tiene sus cuotas con el total, lo pagado, lo pendiente y su estado.',
      'video_path', 'school/pagos-estado-cuenta/03-conceptos.mp4'),
    jsonb_build_object(
      'title', '¿Cómo descargo un recibo?',
      'description', 'En el «Historial de Pagos», cada fila es un pago. Con el botón de descarga obtienes su recibo en PDF.',
      'video_path', 'school/pagos-estado-cuenta/04-recibo.mp4'),
    jsonb_build_object(
      'title', '¿Cómo anulo un pago?',
      'description', 'Si un pago se registró por error, pulsa el botón rojo de su fila, escribe el motivo y confirma. Sus cuotas vuelven a quedar pendientes.',
      'video_path', 'school/pagos-estado-cuenta/05-anular.mp4')
  ),
  'payments',
  20
),
(
  'school.pagos-morosos',
  'school',
  '/pagos/morosos',
  'Morosos',
  'Aquí salen las familias con cuotas vencidas sin pagar. En videos cortos te mostramos qué ves en la '
  || 'lista y dónde se configura cuándo una cuota pasa a estar vencida.',
  jsonb_build_array(
    jsonb_build_object(
      'title', '¿Qué veo en Morosos?',
      'description', 'Cada familia con los hijos que deben y su deuda total. Arriba, cuántas familias son y cuánto deben entre todas. Puedes buscar por apellido o cambiar de año escolar.',
      'video_path', 'school/pagos-morosos/01-lista.mp4'),
    jsonb_build_object(
      'title', '¿Cómo veo qué cuotas debe?',
      'description', 'Pulsa la flecha de la familia: verás cada hijo con su grado, lo que debe y las cuotas pendientes.',
      'video_path', 'school/pagos-morosos/02-detalle.mp4'),
    jsonb_build_object(
      'title', '¿Cuándo vence cada cuota?',
      'description', 'Cada cuota del plan tiene su mes y día de vencimiento, en Configuración de Pagos → Planes → cuotas del plan.',
      'video_path', 'school/pagos-morosos/03-vencimiento.mp4',
      'link_to', '/pagos/configuracion',
      'link_label', 'Ir a Configuración de Pagos'),
    jsonb_build_object(
      'title', '¿Qué es el día de corte y los recordatorios?',
      'description', 'En Config. Morosidad eliges el día de corte (pasado ese día la cuota vencida sin pagar vuelve morosa a la familia) y si se envían recordatorios y cada cuánto.',
      'video_path', 'school/pagos-morosos/04-dia-corte.mp4',
      'link_to', '/pagos/morosidad',
      'link_label', 'Ir a Config. Morosidad')
  ),
  'payments',
  30
)
ON CONFLICT (key) DO UPDATE
  SET title = EXCLUDED.title,
      message = EXCLUDED.message,
      steps = EXCLUDED.steps,
      route = EXCLUDED.route,
      module_key = EXCLUDED.module_key,
      sort_order = EXCLUDED.sort_order;
