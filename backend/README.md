# ARCM · API de academias

API sobre Postgres (Supabase). En tu computadora corre con Node; en internet, como función de Supabase. Cada academia tiene su propio esquema y rol, y los datos personales se cifran con AES-256-GCM.

Los comandos se ejecutan dentro de `backend`.

## Probar sin base de datos

```sh
npm ci
npm run memory
```

En otra terminal, `cd frontend` y `npm run dev`. Las cuentas de práctica están en `test/memory.ts`. Todo se borra al detener el servidor.

## Conectar con Supabase

1. Copia `.env.example` como `.env`.
2. En Supabase, abre el proyecto ARCM, botón **Connect**, **Session pooler**, y copia la cadena en `ADMIN_DATABASE_URL` con la contraseña de la base.
3. En **Database > Settings > SSL Configuration** descarga el certificado y guárdalo en esta carpeta.
4. `npm run setup` crea las tablas, la cuenta del servidor y las llaves.
5. `npm run superadmin` crea tu cuenta.
6. `npm start`

**Respalda `ARCM_MASTER_KEY`.** Sin ella los datos cifrados no se pueden recuperar.

## Publicar (sin servidor propio)

La página va en Vercel (**Root Directory** `frontend`) y la API en Supabase. `frontend/vercel.json` reenvía `/api` a la función.

1. `npx supabase login`
2. `npm run secretos -- https://tu-pagina.vercel.app gaonlsnofecimghyiqjm` (lee `.env`; no sube la cuenta de administrador)
3. `npm run publicar`

Después de cambiar el código de la API, repite el paso 3. Si cambias `sql/central.sql`, ejecuta antes `npm run setup`.

## Estado

Las becas se configuran por academia desde **Configuración de academia > Becas**. Solo el dueño y el superadministrador pueden agregarlas, activar o desactivar su disponibilidad y cambiar la exención de mensualidad. Los administradores pueden consultarlas. Los nombres se conservan para mantener las asignaciones existentes; las becas inactivas no se ofrecen para nuevas asignaciones. Cambiar una exención no recalcula pagos anteriores.

Al actualizar una instalación existente, ejecuta `npm run setup` antes de publicar la API para agregar las columnas de becas y su versión. Después publica la API y el frontend.

Etapa 1: sesión, perfiles, academias, cuentas y arqueros en la API. Las pantallas de arqueros, asistencia, pagos y evaluaciones todavía guardan en el navegador.

`npm test` usa un Postgres en memoria.

## Datos de prueba

`npm run demo` crea tres academias ficticias (nombres que empiezan con "PRUEBA · ").
`npm run demo:borrar` las elimina por completo, con su esquema y su rol.

## Latido

`GET /api/latido` escribe un registro en `central.heartbeat` y borra el anterior. El workflow `.github/workflows/latido.yml` lo llama una vez al día para que el proyecto gratuito de Supabase no se pause por falta de uso. Requiere `npm run setup` (crea la tabla) y publicar la función. GitHub apaga los horarios tras 60 días sin cambios en el repositorio; se reactivan en la pestaña Actions.
