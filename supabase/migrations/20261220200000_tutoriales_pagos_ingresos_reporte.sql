-- Tutoriales de Ingresos y Reporte de Pagos: videos cortos, uno por cosa que muestra la pantalla
-- (docs/desc/22-tutoriales.md). Videos en el bucket "tutorials".

INSERT INTO public.tutorials (key, role, route, title, message, steps, module_key, sort_order)
VALUES
(
  'school.pagos-ingresos',
  'school',
  '/pagos/ingresos',
  'Ingresos',
  'Aquí ves lo cobrado en el año o en un mes, separado por tipo de cuota, con el detalle de cada pago. '
  || 'En videos cortos te mostramos qué hay y cómo descargarlo.',
  jsonb_build_array(
    jsonb_build_object(
      'title', '¿Qué muestra Ingresos?',
      'description', 'Elige un mes o deja «Todos los meses» para ver el año. Las tarjetas suman lo cobrado y cuánto fue a mensualidad, inscripción, seguro escolar y otros.',
      'video_path', 'school/pagos-ingresos/01-resumen.mp4'),
    jsonb_build_object(
      'title', '¿Qué hay en el detalle de pagos?',
      'description', 'Cada fila es un pago: fecha, RIF y nombre de la factura, N° de factura y control, el total, la tasa BCV del día y cuánto fue a cada tipo de cuota.',
      'video_path', 'school/pagos-ingresos/02-detalle.mp4'),
    jsonb_build_object(
      'title', '¿Cómo busco un pago en Ingresos?',
      'description', 'Debajo de cada columna hay un filtro. Las tarjetas de arriba suman solo lo filtrado.',
      'video_path', 'school/pagos-ingresos/03-filtros.mp4'),
    jsonb_build_object(
      'title', '¿Cómo descargo los ingresos en Excel?',
      'description', 'Con «Descargar Excel» bajas lo que ves en pantalla, con el mes y los filtros que elegiste.',
      'video_path', 'school/pagos-ingresos/04-excel.mp4')
  ),
  'payments',
  40
),
(
  'school.pagos-reporte',
  'school',
  '/pagos/reporte',
  'Reporte de Pagos',
  'Aquí están todas las facturas del año escolar, con su detalle. En videos cortos te mostramos cómo '
  || 'buscarlas, ver su detalle, descargar o reenviar el recibo, imprimir la factura y bajar el Excel.',
  jsonb_build_array(
    jsonb_build_object(
      'title', '¿Qué muestra el Reporte de Pagos?',
      'description', 'Arriba, cuántas facturas y conceptos hay y lo cobrado, descontado y exonerado. Abajo, una fila por factura: pulsa el título de una columna para ordenar.',
      'video_path', 'school/pagos-reporte/01-resumen.mp4'),
    jsonb_build_object(
      'title', '¿Cómo busco y filtro pagos?',
      'description', 'El buscador encuentra por factura, control, estudiante, familia, referencia o concepto. «Filtros avanzados» filtra por fechas, estado, plan, método de pago y más; «Limpiar» los quita.',
      'video_path', 'school/pagos-reporte/02-buscar.mp4'),
    jsonb_build_object(
      'title', '¿Cómo veo el detalle de una factura?',
      'description', 'Pulsa la flecha de la factura para ver cada concepto por estudiante, con su descuento o exoneración, y las formas de pago.',
      'video_path', 'school/pagos-reporte/03-detalle.mp4'),
    jsonb_build_object(
      'title', '¿Cómo descargo o reenvío un recibo?',
      'description', 'En «Acciones», la flecha de descarga baja el recibo en PDF y el sobre se lo vuelve a enviar por correo a la familia.',
      'video_path', 'school/pagos-reporte/04-recibo.mp4'),
    jsonb_build_object(
      'title', '¿Cómo imprimo la factura?',
      'description', 'La impresora de «Acciones» imprime la factura en el formato del colegio.',
      'video_path', 'school/pagos-reporte/05-imprimir.mp4'),
    jsonb_build_object(
      'title', '¿Cómo descargo el reporte en Excel?',
      'description', 'Con «Descargar Excel» bajas lo que ves en pantalla, con los filtros que elegiste.',
      'video_path', 'school/pagos-reporte/06-excel.mp4')
  ),
  'payments',
  50
)
ON CONFLICT (key) DO UPDATE
  SET title = EXCLUDED.title,
      message = EXCLUDED.message,
      steps = EXCLUDED.steps,
      route = EXCLUDED.route,
      module_key = EXCLUDED.module_key,
      sort_order = EXCLUDED.sort_order;
