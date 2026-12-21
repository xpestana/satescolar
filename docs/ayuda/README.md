# Guías del chat de ayuda

El chat de ayuda ([desc/21-modulo-ia](../desc/21-modulo-ia.md)) responde con dos fuentes:

1. **Los tutoriales** (tabla `tutorials`): cada pregunta de un tutorial es una guía, con su pantalla
   y su video. Se leen de la base de datos en cada consulta, así que al actualizar un tutorial
   ([Convenciones §7](../desc/CONVENTIONS.md)) el chat ya lo sabe.
2. **Estas guías generales**, para lo que no es de una pantalla: entrar al sistema, módulos
   bloqueados, permisos, cómo pedir ayuda. Un archivo por tema en `docs/ayuda/<rol>/`.

## Formato
```markdown
---
titulo: ¿Olvidé mi contraseña, cómo entro?
claves: contraseña clave olvidé entrar acceso correo
ruta: /forgot-password        # opcional: pantalla a la que lleva el botón «Ir a…»
---
Texto corto, en lenguaje sencillo, como se lo explicarías a la secretaria del colegio.
```
- Una pregunta por bloque. Un archivo puede tener varios bloques separados por `---` con su cabecera.
- Nada técnico (tablas, permisos internos): solo lo que la persona ve en pantalla.

## Publicar un cambio
Las guías van dentro de la Edge Function `help-assistant`:
```
node scripts/help-guides/build.mjs        # regenera supabase/functions/help-assistant/guides.generated.ts
node scripts/supabase-api/deploy-functions.mjs help-assistant
```
