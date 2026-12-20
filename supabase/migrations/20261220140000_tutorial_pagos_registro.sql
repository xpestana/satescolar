-- Tutorial de Registro de Pagos (/pagos/registro): videos cortos, uno por tarea
-- (docs/desc/22-tutoriales.md). Los pasos con billing_mode solo los ve el colegio que cobra de esa
-- forma (por estudiante o por familia); los demás son para todos.
-- Videos en el bucket "tutorials", carpeta school/pagos-registro/.

INSERT INTO public.tutorials (key, role, route, title, message, steps, module_key, sort_order)
VALUES (
  'school.pagos-registro',
  'school',
  '/pagos/registro',
  'Registro de Pagos',
  'Aquí registras lo que pagan las familias. En videos cortos te mostramos cada tarea: registrar un '
  || 'pago, abonos, descuentos y exoneraciones, el historial, los planes y los pagos que reportan los '
  || 'representantes. Elige el que necesites.',
  jsonb_build_array(
    jsonb_build_object(
      'title', '¿Cómo registro un pago?',
      'description', 'Busca la familia, pulsa «Pago», escribe el N° de factura, marca las cuotas y anota cómo pagó. Al guardar, el recibo le llega por correo a la familia.',
      'video_path', 'school/pagos-registro/01-registrar-pago-familia.mp4',
      'billing_mode', 'family'),
    jsonb_build_object(
      'title', '¿Cómo registro un pago?',
      'description', 'Busca al estudiante, pulsa «Pagar», escribe el N° de factura, marca las cuotas y anota cómo pagó. Al guardar, el recibo le llega por correo a la familia.',
      'video_path', 'school/pagos-registro/01-registrar-pago-estudiante.mp4',
      'billing_mode', 'student'),
    jsonb_build_object(
      'title', '¿Cómo hago un abono?',
      'description', 'Marca la cuota y en «Monto a pagar» escribe solo lo que entregó la familia. Lo que falta queda pendiente para el próximo pago.',
      'video_path', 'school/pagos-registro/02-abono-familia.mp4',
      'billing_mode', 'family'),
    jsonb_build_object(
      'title', '¿Cómo hago un abono?',
      'description', 'Marca la cuota y en «Monto a pagar» escribe solo lo que entregó la familia. Lo que falta queda pendiente para el próximo pago.',
      'video_path', 'school/pagos-registro/02-abono-estudiante.mp4',
      'billing_mode', 'student'),
    jsonb_build_object(
      'title', '¿Cómo hago un descuento?',
      'description', 'En la cuota pulsa «Descuento», elige monto fijo o porcentaje y escribe el motivo. El descuento cubre esa parte de la cuota y sale en el recibo.',
      'video_path', 'school/pagos-registro/03-descuento-familia.mp4',
      'billing_mode', 'family'),
    jsonb_build_object(
      'title', '¿Cómo hago un descuento?',
      'description', 'En la cuota pulsa «Descuento», elige monto fijo o porcentaje y escribe el motivo. El descuento cubre esa parte de la cuota y sale en el recibo.',
      'video_path', 'school/pagos-registro/03-descuento-estudiante.mp4',
      'billing_mode', 'student'),
    jsonb_build_object(
      'title', '¿Cómo exonero una cuota?',
      'description', 'Pulsa «Exonerar» en la cuota y escribe el motivo. La familia no la paga y queda registrado por qué.',
      'video_path', 'school/pagos-registro/04-exonerar-familia.mp4',
      'billing_mode', 'family'),
    jsonb_build_object(
      'title', '¿Cómo exonero una cuota?',
      'description', 'Pulsa «Exonerar» en la cuota y escribe el motivo. El estudiante no la paga y queda registrado por qué.',
      'video_path', 'school/pagos-registro/04-exonerar-estudiante.mp4',
      'billing_mode', 'student'),
    jsonb_build_object(
      'title', '¿Cómo veo el historial de pagos?',
      'description', 'El botón del reloj muestra todos los pagos de la familia, con su detalle. Desde ahí también puedes corregir un pago.',
      'video_path', 'school/pagos-registro/05-historial-familia.mp4',
      'billing_mode', 'family'),
    jsonb_build_object(
      'title', '¿Cómo veo el historial de pagos?',
      'description', 'El botón del reloj muestra todos los pagos del estudiante, con su detalle. Desde ahí también puedes corregir un pago.',
      'video_path', 'school/pagos-registro/05-historial-estudiante.mp4',
      'billing_mode', 'student'),
    jsonb_build_object(
      'title', '¿Cómo asigno o cambio el plan?',
      'description', 'Pulsa el plan del estudiante (o «Sin plan») y elige uno del año escolar. Los pagos ya registrados se conservan.',
      'video_path', 'school/pagos-registro/06-plan-familia.mp4',
      'billing_mode', 'family'),
    jsonb_build_object(
      'title', '¿Cómo asigno o cambio el plan?',
      'description', 'Pulsa «Plan» (o «Asignar» si aún no tiene) y elige uno del año escolar. Los pagos ya registrados se conservan.',
      'video_path', 'school/pagos-registro/06-plan-estudiante.mp4',
      'billing_mode', 'student'),
    jsonb_build_object(
      'title', '¿Cómo creo un plan o una cuota?',
      'description', 'Los planes y sus cuotas se arman en Configuración de Pagos: las cuotas son los «Conceptos» y en «Planes» las agrupas con sus montos.',
      'video_path', 'school/pagos-registro/07-crear-plan.mp4',
      'link_to', '/pagos/configuracion',
      'link_label', 'Ir a Configuración de Pagos'),
    jsonb_build_object(
      'title', '¿Qué son los reportes de representantes?',
      'description', 'Son los pagos que las familias reportan desde su portal. Revisa el comprobante y confírmalo, o recházalo con un motivo.',
      'video_path', 'school/pagos-registro/08-reportes-representantes.mp4'),
    jsonb_build_object(
      'title', '¿Cómo ajusto la tasa del día?',
      'description', 'Si la familia pagó otro día, haz clic en la tasa y cámbiala (solo para ti, por 3 horas). «Actualizar hoy» trae otra vez la del BCV.',
      'video_path', 'school/pagos-registro/09-tasa-del-dia.mp4')
  ),
  'payments',
  10
)
ON CONFLICT (key) DO UPDATE
  SET title = EXCLUDED.title,
      message = EXCLUDED.message,
      steps = EXCLUDED.steps,
      route = EXCLUDED.route,
      module_key = EXCLUDED.module_key,
      sort_order = EXCLUDED.sort_order;
