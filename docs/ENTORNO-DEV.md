# Entorno de desarrollo (dev)

Un entorno aparte de producción para probar cambios (y más adelante, pruebas de carga) sin tocar
a los colegios. Tiene su propia base de datos, sus propias Edge Functions y su propia web.

| | Producción | Dev |
|---|---|---|
| Rama de git | `main` | `dev` |
| Web | https://app.satescolar.com | https://dev.satescolar.pages.dev |
| Despliegue | `.github/workflows/deploy.yml` | `.github/workflows/deploy-dev.yml` |
| Proyecto Supabase | `SatEscolar` · `hqiqvegpyxsshxkdyigs` | `satescolar-dev` · `rfjrfxxitqeezzzfixgq` |
| Cuenta de Supabase | la de siempre | **otra cuenta** (plan Free, us-east-2) |
| Claves locales | `.env` | `.env.dev` |
| Datos | reales | **inventados** (más geografía y tasas BCV copiadas de prod) |
| Correo (SMTP) y archivos (S3) | configurados | **no configurados** |

Dev está en otra cuenta de Supabase porque el plan Free permite 2 proyectos por usuario, y la cuenta
principal ya tiene los 2: producción de SAT Escolar y la base de las webs de los colegios
(`zduryshislfvmbyetrbo`). **Esos dos no se tocan.**

## 1. Conectarse

1. Copia `.env.dev.example` a `.env.dev` en la carpeta principal del repo (junto a `.env`).
   Git lo ignora (`.gitignore`: `.env.*`), así que nunca se sube. **No pegues claves en el chat ni en
   archivos del repo.**
2. Si ya existe el proyecto, pide los valores a quien lo administra. Si no, pon solo
   `SUPABASE_DEV_ACCESS_TOKEN` (token de la cuenta de dev) y sigue la sección 6.
3. Panel: https://supabase.com/dashboard/project/rfjrfxxitqeezzzfixgq (con la cuenta de dev).

**Usuarios de prueba** (contraseñas en `.env.dev`, `DEV_SEED_PASSWORD_<ROL>`):

| Correo | Rol |
|---|---|
| `admin@sat-dev.test` | administrador del sistema |
| `colegio@sat-dev.test` | dueño del colegio demo |
| `docente@sat-dev.test` | docente (Matemática y Castellano, 1.er año A) |
| `representante@sat-dev.test` | representante de 2 alumnos |
| `representante2@sat-dev.test` | representante de 3 alumnos |

El colegio es "U. E. Colegio Demo SAT (dev)", año escolar 2026-2027, con las secciones 1.er grado A y
1.er año A. El dominio `.test` es reservado: ningún correo llega a nadie.

**Trabajar en local contra dev:** crea `.env.local` (también ignorado) con
`VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` y `VITE_SUPABASE_PROJECT_ID` tomados de
`.env.dev` (`VITE_SUPABASE_URL_DEV`, `VITE_SUPABASE_PUBLISHABLE_KEY_DEV`, `SUPABASE_DEV_PROJECT_ID`) y
corre `npm run dev`. Vite da prioridad a `.env.local` sobre `.env`.

## 2. Herramientas (`scripts/supabase-api/`)

Todo va por la Management API de Supabase, sin CLI (funciona en Windows). Por defecto todo apunta a
**dev**. Con `--target=prod` los scripts que escriben se niegan a correr sin `--confirm-prod`, y
`compare-security.mjs` y `query.mjs` solo leen producción, dentro de una transacción `READ ONLY`.

| Script | Qué hace |
|---|---|
| `query.mjs "<sql>"` | Corre SQL en dev (`--target=prod`: solo lectura) |
| `apply-migrations.mjs` | Aplica en orden las migraciones que dev aún no tiene |
| `deploy-functions.mjs [slug…]` | Publica Edge Functions (todas, o las nombradas) |
| `compare-security.mjs` | Compara la seguridad de dev con la de prod; sale con error si difieren |
| `seed-dev.mjs` | Carga o repone los datos inventados |
| `copy-reference-data.mjs` | Copia de prod solo estados, municipios, parroquias, ciudades y tasas BCV |
| `sync-auth-config.mjs` | Copia la configuración de Auth de prod (sin SMTP ni secretos) y fija las URL de dev |
| `set-dev-vault.mjs` | Crea en el Vault de dev `project_url` y `service_role_key` (para los cron) |
| `create-dev-project.mjs` | Crea el proyecto dev (una sola vez) |

## 3. Flujo de un cambio: primero dev, luego producción

1. **Rama.** Trabaja en una rama desde `dev`, o directo en `dev` si es pequeño.
2. **Migración nueva** en `supabase/migrations/AAAAMMDDHHMMSS_nombre.sql`:
   ```bash
   node scripts/supabase-api/apply-migrations.mjs --dry-run   # qué falta en dev
   node scripts/supabase-api/apply-migrations.mjs             # aplica en dev
   node scripts/supabase-api/compare-security.mjs             # ¿sigue todo protegido?
   ```
   Después de la migración, `compare-security.mjs` mostrará justo lo que cambia frente a prod. Revisa
   que sea solo lo que querías: ninguna función `SECURITY DEFINER` ejecutable por `anon`
   (`anon_executable_definer` = 0), ninguna política nueva abierta, RLS activo. Ver la regla en
   `docs/desc/CONVENTIONS.md`.
3. **Funciones** que cambiaron:
   ```bash
   node scripts/supabase-api/deploy-functions.mjs send-email create-family
   ```
   Una función nueva necesita su `[functions.<slug>] verify_jwt = …` en `supabase/config.toml`:
   el script se niega sin eso.
4. **Web de dev.** Haz push a `dev`: `deploy-dev.yml` publica https://dev.satescolar.pages.dev
   contra la base de dev. Prueba ahí con los usuarios de prueba.
5. **Pasar a producción** (cada paso con el OK del responsable):
   ```bash
   # migraciones: UNA a la vez, nombrando la versión
   node scripts/supabase-api/apply-migrations.mjs --target=prod --only=AAAAMMDDHHMMSS --confirm-prod
   # funciones: nombrándolas
   node scripts/supabase-api/deploy-functions.mjs --target=prod --confirm-prod send-email
   ```
   Luego une `dev` en `main` (sección 4). Orden recomendado: migración en prod → funciones →
   web (`main`). Así la web nueva nunca llega antes que la base que necesita. Después corre
   `compare-security.mjs` otra vez: dev y prod deben volver a coincidir.

> **Por qué en producción va una a la vez:** unas 60 migraciones antiguas se aplicaron en prod a mano
> sin quedar registradas en `supabase_migrations.schema_migrations`. Para prod, "pendiente" no
> significa "no aplicada". Por eso el script exige `--only` allí.

## 4. De `dev` a `main`

```bash
git checkout main && git pull
git merge --no-ff dev        # o abre un PR de dev → main en GitHub
git push                     # publica producción (deploy.yml)
```

Antes de unir, confirma que las migraciones y funciones de esos commits ya están en prod (paso 3.5).
Para traer a `dev` lo que se hizo directo en `main`: `git checkout dev && git merge main && git push`.

## 5. Qué es distinto en dev (a propósito)

- **Correo:** sin SMTP propio. Auth usa el correo integrado de Supabase, que solo envía a los
  miembros de la organización de dev y con límite bajo. Las funciones que mandan correo
  (`send-email`, recibos, bienvenida) fallan al enviar. Así nunca sale un correo real desde dev.
- **Archivos (S3):** sin claves de AWS en dev. Subir fotos o adjuntos no funciona. Para probarlo
  hace falta un bucket aparte, nunca el de producción.
- **Cron:** los 3 trabajos (`delinquency-reminders`, `payroll-monthly-report`,
  `client-billing-reminders`) existen y llaman a las funciones **de dev** (Vault de dev).
- **El proyecto Free se pausa** tras 7 días sin uso. Se reactiva desde el panel de la cuenta de dev.
- No tiene `pg_graphql` (los proyectos nuevos de Supabase vienen sin él). La app no lo usa.
- Producción tiene la tabla `public._docker_migrations`, que sobra del runner de Docker. Dev no
  la tiene, y `compare-security.mjs` la ignora.

## 6. Reconstruir dev desde cero

Con solo `SUPABASE_DEV_ACCESS_TOKEN` en `.env.dev` (y el proyecto viejo borrado o pausado desde el panel):

```bash
node scripts/supabase-api/create-dev-project.mjs     # proyecto, claves y contraseña → .env.dev
node scripts/supabase-api/apply-migrations.mjs       # bootstrap + 202 migraciones (~4 min)
node scripts/supabase-api/copy-reference-data.mjs
node scripts/supabase-api/sync-auth-config.mjs
node scripts/supabase-api/set-dev-vault.mjs
node scripts/supabase-api/deploy-functions.mjs
node scripts/supabase-api/seed-dev.mjs
node scripts/supabase-api/compare-security.mjs       # debe terminar en "✓ Dev y prod coinciden."
```

Luego actualiza el ref en `deploy-dev.yml` y en este archivo, y el secret de GitHub
`VITE_SUPABASE_PUBLISHABLE_KEY_DEV` (valor de `.env.dev`).

Al reconstruir se aplica primero `scripts/supabase-api/bootstrap/00_rls_auto_enable.sql`. Es el
trigger que activa RLS en cada tabla nueva: prod lo tiene porque Supabase lo creó con el proyecto,
no por una migración. Al montar dev se encontraron cambios hechos a mano en prod que no estaban en el
repo. Quedaron recogidos en `20261219160000_sync_prod_manual_changes.sql`, que en prod no cambia
nada. `20260528000001` usaba `CREATE POLICY IF NOT EXISTS`, que Postgres no admite, y se corrigió.

## 7. Pruebas de carga

Dev tiene el mismo tamaño de instancia que producción (Free). Es el sitio para las pruebas de
`docs/RENDIMIENTO.md` §4, **nunca producción**. Para medir con volumen hay que sembrar más datos
inventados (ampliar `seed-dev.mjs`). No copies datos reales de alumnos o familias sin permiso: son
datos personales.
