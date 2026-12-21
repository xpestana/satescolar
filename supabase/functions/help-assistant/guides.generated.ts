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
    "guides": [],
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
    "guides": [],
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
