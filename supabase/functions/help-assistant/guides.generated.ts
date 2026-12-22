// GENERADO por scripts/help-guides/build.mjs desde docs/ayuda y AppSidebar.tsx. No editar a mano.
import type { RoleKnowledge } from "./types.ts";

export const STATIC_KNOWLEDGE: Record<string, RoleKnowledge> = {
  "school": {
    "guides": [
      {
        "id": "school/acceso#1",
        "title": "¿Olvidé mi contraseña, cómo entro?",
        "keywords": "contraseña clave olvidé olvide entrar acceso login recuperar correo",
        "route": null,
        "body": "En la pantalla de inicio de sesión pulsa «¿Olvidó su contraseña?», escribe tu correo y te llegará un enlace para crear una contraseña nueva. Revisa también la carpeta de spam. Si eres un usuario creado por el colegio, el dueño del colegio también puede cambiarte la contraseña desde Usuarios y Permisos."
      },
      {
        "id": "school/acceso#2",
        "title": "¿Cómo cambio mi propia contraseña?",
        "keywords": "cambiar contraseña clave mía propia perfil",
        "route": "/school/configuraciones/usuarios",
        "body": "SAT Escolar no tiene una opción para cambiar tu propia contraseña desde adentro. Cierra sesión y usa «¿Olvidó su contraseña?» en la pantalla de inicio. Si otra persona del colegio necesita una contraseña nueva, el dueño la cambia en Usuarios y Permisos."
      },
      {
        "id": "school/acceso#3",
        "title": "¿Cómo cierro sesión?",
        "keywords": "cerrar sesión salir logout",
        "route": null,
        "body": "Pulsa el logo del colegio arriba a la izquierda y elige «Cerrar Sesión»."
      },
      {
        "id": "school/menu-y-modulos#1",
        "title": "¿Dónde está el menú?",
        "keywords": "menú menu barra lateral opciones dónde donde encontrar ocultar",
        "route": null,
        "body": "El menú está a la derecha de la pantalla, agrupado por secciones (Comunidad Escolar, Académico, Asistencias, Pagos, Nómina, Comunicación y Ajustes del Colegio). Con el botón de las tres rayas lo ocultas o lo vuelves a mostrar. En el celular se abre con ese mismo botón."
      },
      {
        "id": "school/menu-y-modulos#2",
        "title": "¿Por qué una opción del menú tiene un candado?",
        "keywords": "candado bloqueado módulo modulo contratar activar comprar no puedo entrar",
        "route": null,
        "body": "El candado 🔒 significa que esa parte pertenece a un módulo que el colegio no tiene activo (por ejemplo Pagos, Notas, Asistencias, Aula Virtual o Correos). Al entrar verás el botón para escribirnos por WhatsApp y activarlo. Si el módulo venció, el mismo botón sirve para renovarlo."
      },
      {
        "id": "school/menu-y-modulos#3",
        "title": "¿Por qué no veo una opción del menú?",
        "keywords": "no veo no aparece falta opción permiso permisos oculto acceso",
        "route": "/school/configuraciones/usuarios",
        "body": "Si no ves una opción, tu usuario no tiene el permiso para esa parte. Solo el dueño del colegio (el usuario principal) ve todo. Pídele que te dé el permiso en Ajustes del Colegio → Usuarios y Permisos: ahí se arman perfiles de permisos y se asignan a cada usuario."
      },
      {
        "id": "school/menu-y-modulos#4",
        "title": "¿Cómo vuelvo a ver un tutorial?",
        "keywords": "tutorial video ayuda ver otra vez repetir",
        "route": null,
        "body": "En cada pantalla que tiene tutorial aparece arriba el botón «Ver tutorial». Ahí están los videos cortos de cada tarea de esa pantalla."
      },
      {
        "id": "school/soporte#1",
        "title": "¿Cómo contacto a soporte de SAT Escolar?",
        "keywords": "soporte ayuda contacto whatsapp error falla problema humano persona hablar",
        "route": null,
        "body": "Escríbenos por WhatsApp al +58 412-0743558. Si es un error, manda una captura de la pantalla y cuéntanos qué estabas haciendo, así lo resolvemos más rápido."
      },
      {
        "id": "school/soporte#2",
        "title": "¿Qué es SAT Escolar?",
        "keywords": "qué es sat escolar sistema plataforma para qué sirve",
        "route": null,
        "body": "SAT Escolar es el sistema de gestión del colegio: familias e inscripciones, docentes, notas y boletas, pagos y nómina, asistencias con carnet QR, correos a la comunidad y aula virtual. Cada colegio activa los módulos que necesita."
      }
    ],
    "menu": [
      {
        "section": "",
        "label": "Inicio",
        "route": "/school/dashboard",
        "permission": null,
        "modules": []
      },
      {
        "section": "Comunidad Escolar",
        "label": "Familias",
        "route": "/registros/familias",
        "permission": "families.view",
        "modules": []
      },
      {
        "section": "Comunidad Escolar",
        "label": "Inscripciones",
        "route": "/inscripciones",
        "permission": "enrollments.view",
        "modules": []
      },
      {
        "section": "Comunidad Escolar",
        "label": "Docentes",
        "route": "/registros/docentes",
        "permission": "teachers.view",
        "modules": [
          "grades",
          "virtual_classroom",
          "attendance"
        ]
      },
      {
        "section": "Comunidad Escolar",
        "label": "Centro de Consultas",
        "route": "/registros/centro-consultas",
        "permission": null,
        "modules": []
      },
      {
        "section": "Académico",
        "label": "Áreas",
        "route": "/registros/areas",
        "permission": "subjects.view",
        "modules": [
          "grades",
          "virtual_classroom",
          "attendance"
        ]
      },
      {
        "section": "Académico",
        "label": "Asignación de Áreas",
        "route": "/registros/asignacion-areas",
        "permission": "subjects.manage",
        "modules": [
          "grades",
          "virtual_classroom",
          "attendance"
        ]
      },
      {
        "section": "Académico",
        "label": "Notas y Boletas",
        "route": "/notas/consulta",
        "permission": "grades.view",
        "modules": [
          "grades"
        ]
      },
      {
        "section": "Académico",
        "label": "Planillas",
        "route": "/planillas",
        "permission": "planillas.config",
        "modules": []
      },
      {
        "section": "Académico",
        "label": "Supervisión Aulas",
        "route": "/school/aula-virtual/supervision",
        "permission": "classroom.supervise",
        "modules": [
          "virtual_classroom"
        ]
      },
      {
        "section": "Asistencias",
        "label": "Escáner QR",
        "route": "/utilidades/escaner-qr",
        "permission": "attendance.scan",
        "modules": [
          "attendance"
        ]
      },
      {
        "section": "Asistencias",
        "label": "Registro de Asistencias",
        "route": "/utilidades/asistencias",
        "permission": "attendance.view",
        "modules": [
          "attendance"
        ]
      },
      {
        "section": "Asistencias",
        "label": "Dashboard Asistencia",
        "route": "/utilidades/asistencias-dashboard",
        "permission": "attendance.view",
        "modules": [
          "attendance"
        ]
      },
      {
        "section": "Pagos",
        "label": "Dashboard Pagos",
        "route": "/pagos",
        "permission": "payments.view",
        "modules": [
          "payments"
        ]
      },
      {
        "section": "Pagos",
        "label": "Registro de Pagos",
        "route": "/pagos/registro",
        "permission": "payments.register",
        "modules": [
          "payments"
        ]
      },
      {
        "section": "Pagos",
        "label": "Estado de Cuenta",
        "route": "/pagos/estado-cuenta",
        "permission": "payments.view",
        "modules": [
          "payments"
        ]
      },
      {
        "section": "Pagos",
        "label": "Morosos",
        "route": "/pagos/morosos",
        "permission": "payments.delinquency",
        "modules": [
          "payments"
        ]
      },
      {
        "section": "Pagos",
        "label": "Ingresos",
        "route": "/pagos/ingresos",
        "permission": "payments.view",
        "modules": [
          "payments"
        ]
      },
      {
        "section": "Pagos",
        "label": "Reporte de Pagos",
        "route": "/pagos/reporte",
        "permission": "payments.view",
        "modules": [
          "payments"
        ]
      },
      {
        "section": "Nómina",
        "label": "Nómina",
        "route": "/pagos/nomina",
        "permission": "payroll.view",
        "modules": [
          "payments"
        ]
      },
      {
        "section": "Nómina",
        "label": "Registro de Nómina",
        "route": "/pagos/nomina/registro",
        "permission": "payroll.register",
        "modules": [
          "payments"
        ]
      },
      {
        "section": "Nómina",
        "label": "Beneficiarios",
        "route": "/pagos/nomina/beneficiarios",
        "permission": "payroll.view",
        "modules": [
          "payments"
        ]
      },
      {
        "section": "Nómina",
        "label": "Retenciones",
        "route": "/pagos/nomina/retenciones",
        "permission": "payroll.withholdings",
        "modules": [
          "payments"
        ]
      },
      {
        "section": "Nómina",
        "label": "Correos enviados",
        "route": "/pagos/nomina/correos",
        "permission": "payroll.view",
        "modules": [
          "payments"
        ]
      },
      {
        "section": "Comunicación",
        "label": "Gestión de Correos",
        "route": "/utilidades/correo",
        "permission": "emails.send",
        "modules": [
          "messaging"
        ]
      },
      {
        "section": "Ajustes del Colegio",
        "label": "Años y Secciones",
        "route": "/school/configuraciones/anos-secciones",
        "permission": "settings.school",
        "modules": []
      },
      {
        "section": "Ajustes del Colegio",
        "label": "Formularios",
        "route": "/school/configuraciones/formularios",
        "permission": "forms.config",
        "modules": []
      },
      {
        "section": "Ajustes del Colegio",
        "label": "Planilla de Inscripción",
        "route": "/school/configuraciones/inscripcion-campos",
        "permission": "planillas.config",
        "modules": []
      },
      {
        "section": "Ajustes del Colegio",
        "label": "Carnet",
        "route": "/school/configuraciones/utilidades",
        "permission": "settings.school",
        "modules": []
      },
      {
        "section": "Ajustes del Colegio",
        "label": "Usuarios y Permisos",
        "route": "/school/configuraciones/usuarios",
        "permission": "settings.users",
        "modules": []
      },
      {
        "section": "Ajustes del Colegio",
        "label": "Templates de Correo",
        "route": "/school/configuraciones/correos",
        "permission": "settings.school",
        "modules": []
      },
      {
        "section": "Ajustes del Colegio",
        "label": "Notas",
        "route": "/school/configuraciones/ajustes-notas",
        "permission": "settings.school",
        "modules": [
          "grades"
        ]
      },
      {
        "section": "Ajustes del Colegio",
        "label": "Formatos",
        "route": "/formatos",
        "permission": "payments.config",
        "modules": []
      },
      {
        "section": "Ajustes del Colegio",
        "label": "Config. Pagos",
        "route": "/pagos/configuracion",
        "permission": "payments.config",
        "modules": [
          "payments"
        ]
      },
      {
        "section": "Ajustes del Colegio",
        "label": "Config. Morosidad",
        "route": "/pagos/morosidad",
        "permission": "payments.delinquency",
        "modules": [
          "payments"
        ]
      },
      {
        "section": "Ajustes del Colegio",
        "label": "Config. Nómina",
        "route": "/pagos/nomina/configuracion",
        "permission": "payroll.config",
        "modules": [
          "payments"
        ]
      }
    ]
  },
  "teacher": {
    "guides": [
      {
        "id": "teacher/acceso#1",
        "title": "¿Olvidé mi contraseña, cómo entro?",
        "keywords": "contraseña clave olvidé olvide entrar acceso login recuperar correo",
        "route": null,
        "body": "En la pantalla de inicio de sesión pulsa «¿Olvidó su contraseña?», escribe tu correo y te llegará un enlace para crear una contraseña nueva. Revisa también la carpeta de spam. Si no te llega, el colegio puede cambiarte la contraseña: pídeselo a la coordinación o a la secretaría."
      },
      {
        "id": "teacher/acceso#2",
        "title": "¿Cómo cambio mi contraseña?",
        "keywords": "cambiar contraseña clave mía propia perfil",
        "route": null,
        "body": "SAT Escolar no tiene una opción para cambiar tu contraseña desde adentro. Cierra sesión y usa «¿Olvidó su contraseña?» en la pantalla de inicio, o pídele al colegio que te la cambie."
      },
      {
        "id": "teacher/acceso#3",
        "title": "¿Cómo cierro sesión?",
        "keywords": "cerrar sesión salir logout",
        "route": null,
        "body": "Pulsa el logo del colegio arriba a la izquierda y elige «Cerrar Sesión». También está el botón de salida abajo del menú, al lado del nombre del colegio."
      },
      {
        "id": "teacher/soporte#1",
        "title": "Algo no funciona o veo un error, ¿a quién aviso?",
        "keywords": "soporte ayuda contacto error falla problema no funciona no carga humano persona hablar",
        "route": null,
        "body": "Avísale a la coordinación del colegio y mándales una captura de la pantalla con lo que estabas haciendo. El colegio está en contacto directo con el equipo de SAT Escolar."
      },
      {
        "id": "teacher/soporte#2",
        "title": "No veo un área o una sección que doy, ¿qué hago?",
        "keywords": "no veo área materia sección grado falta asignación asignada mis áreas",
        "route": "/teacher/materias",
        "body": "En «Áreas» solo salen las áreas y secciones que el colegio te asignó. Si falta una, pídele a la coordinación que te la asigne en SAT Escolar; al hacerlo te aparece sola."
      },
      {
        "id": "teacher/soporte#3",
        "title": "No veo Aula Virtual o Asistencias en mi menú",
        "keywords": "no veo aula virtual asistencias menú falta opción módulo",
        "route": null,
        "body": "Esas opciones aparecen solo si el colegio las tiene activas en SAT Escolar. Si tu colegio no las usa, no salen en tu menú. Consúltalo con la coordinación o la dirección."
      },
      {
        "id": "teacher/soporte#4",
        "title": "¿Qué es SAT Escolar y qué puedo hacer como docente?",
        "keywords": "qué es sat escolar sistema plataforma para qué sirve docente qué puedo hacer",
        "route": null,
        "body": "SAT Escolar es el sistema de gestión del colegio. Como docente ves tus áreas y secciones, cargas las notas y el diagnóstico, pasas asistencia de clase, usas el aula virtual y tienes tu carnet. Lo que aparece depende de lo que el colegio tenga activo."
      }
    ],
    "menu": [
      {
        "section": "",
        "label": "Inicio",
        "route": "/teacher/dashboard",
        "permission": null,
        "modules": []
      },
      {
        "section": "Académica",
        "label": "Áreas",
        "route": "/teacher/materias",
        "permission": null,
        "modules": []
      },
      {
        "section": "Académica",
        "label": "Aula Virtual",
        "route": "/teacher/aula-virtual",
        "permission": null,
        "modules": [
          "virtual_classroom"
        ]
      },
      {
        "section": "Académica",
        "label": "Carnet",
        "route": "/teacher/carnet",
        "permission": null,
        "modules": []
      },
      {
        "section": "Académica",
        "label": "Asistencias",
        "route": "/teacher/asistencias",
        "permission": null,
        "modules": [
          "attendance"
        ]
      }
    ]
  },
  "representative": {
    "guides": [
      {
        "id": "representative/acceso#1",
        "title": "¿Olvidé mi contraseña, cómo entro?",
        "keywords": "contraseña clave olvidé olvide entrar acceso login recuperar correo",
        "route": null,
        "body": "En la pantalla de inicio de sesión pulsa «¿Olvidó su contraseña?», escribe el correo de tu familia y te llegará un enlace para crear una contraseña nueva. Revisa también la carpeta de spam. Si no te llega, el colegio puede cambiarte la contraseña: pídeselo a la secretaría o a la administración."
      },
      {
        "id": "representative/acceso#2",
        "title": "¿Cómo cambio mi contraseña?",
        "keywords": "cambiar contraseña clave mía propia perfil",
        "route": null,
        "body": "SAT Escolar no tiene una opción para cambiar la contraseña desde adentro. Cierra sesión y usa «¿Olvidó su contraseña?» en la pantalla de inicio, o pídele al colegio que te la cambie."
      },
      {
        "id": "representative/acceso#3",
        "title": "¿La cuenta es mía o de toda la familia? ¿Cómo cambio el correo de acceso?",
        "keywords": "cuenta familia correo acceso cambiar correo otro representante entrar papá mamá",
        "route": null,
        "body": "La cuenta es de la familia: todos los representantes entran con el mismo correo y ven a los mismos estudiantes. El correo de acceso solo lo puede cambiar el colegio: pídeselo a la secretaría."
      },
      {
        "id": "representative/acceso#4",
        "title": "¿Cómo cierro sesión?",
        "keywords": "cerrar sesión salir logout",
        "route": null,
        "body": "Pulsa el logo del colegio arriba a la izquierda y elige «Cerrar Sesión». También está el botón de salida abajo del menú."
      },
      {
        "id": "representative/soporte#1",
        "title": "Algo no funciona o veo un error, ¿a quién aviso?",
        "keywords": "soporte ayuda contacto error falla problema no funciona no carga humano persona hablar",
        "route": null,
        "body": "Avísale al colegio (secretaría o administración) y mándales una captura de la pantalla con lo que estabas haciendo. El colegio está en contacto directo con el equipo de SAT Escolar."
      },
      {
        "id": "representative/soporte#2",
        "title": "Mi saldo o un pago no está bien, ¿qué hago?",
        "keywords": "saldo deuda pago mal error monto incorrecto no aparece mi pago reclamo cobro",
        "route": "/representative/pagos",
        "body": "En «Pagos» ves lo que el colegio tiene registrado. Si un pago tuyo no aparece o un monto no está bien, comunícate con la administración del colegio: ellos son quienes registran y corrigen los pagos."
      },
      {
        "id": "representative/soporte#3",
        "title": "No veo a uno de mis hijos",
        "keywords": "no veo hijo hija estudiante falta otro hermano agregar estudiante",
        "route": "/representative/estudiantes",
        "body": "En «Estudiantes» salen los estudiantes ligados a tu familia. Si es un hijo nuevo, agrégalo con «Agregar Estudiante» y el colegio luego lo inscribe. Si ya estudia en el colegio y no te aparece, pídele a la secretaría que lo ligue a tu familia."
      },
      {
        "id": "representative/soporte#4",
        "title": "No veo las notas o la boleta de mi hijo",
        "keywords": "no veo notas boleta calificaciones no aparecen no salen publicadas",
        "route": "/representative/estudiantes",
        "body": "El colegio decide cuándo publica las notas y las boletas para los representantes. Si todavía no salen, es porque el colegio no las ha publicado; consúltalo con el colegio."
      },
      {
        "id": "representative/soporte#5",
        "title": "No veo la opción de Pagos en mi menú",
        "keywords": "no veo pagos menú falta opción",
        "route": null,
        "body": "«Pagos» aparece solo si tu colegio lleva los pagos en SAT Escolar. Si no sale, consulta tus pagos directamente con el colegio."
      },
      {
        "id": "representative/soporte#6",
        "title": "¿Qué es SAT Escolar y qué puedo hacer como representante?",
        "keywords": "qué es sat escolar sistema plataforma para qué sirve representante qué puedo hacer",
        "route": null,
        "body": "SAT Escolar es el sistema del colegio. Como representante ves los datos de tu familia y de tus estudiantes, sus notas y boletas, el aula virtual y tus pagos. Lo que aparece depende de lo que el colegio tenga activo y haya publicado."
      }
    ],
    "menu": [
      {
        "section": "",
        "label": "Inicio",
        "route": "/representative/dashboard",
        "permission": null,
        "modules": []
      },
      {
        "section": "Mi Familia",
        "label": "Representantes",
        "route": "/representative/representantes",
        "permission": null,
        "modules": []
      },
      {
        "section": "Mi Familia",
        "label": "Estudiantes",
        "route": "/representative/estudiantes",
        "permission": null,
        "modules": []
      },
      {
        "section": "Mi Familia",
        "label": "Datos",
        "route": "/representative/datos-familia",
        "permission": null,
        "modules": []
      },
      {
        "section": "Mi Familia",
        "label": "Pagos",
        "route": "/representative/pagos",
        "permission": null,
        "modules": [
          "payments"
        ]
      }
    ]
  }
};
