# ARCM · API de academias

API propia en TypeScript sobre Postgres (Supabase). En tu computadora corre con Node; en internet, como función de Supabase. Cada academia tiene su propio esquema y rol, y los datos personales se cifran con AES-256-GCM.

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

Después de cambiar el código de la API, repite el paso 3. Si cambian `sql/central.sql` o los scripts de `sql/academy`, ejecuta antes `npm run setup` con la configuración de la instalación existente. Este comando aplica las migraciones también a las academias existentes.

Para una actualización que requiera nuevas tablas o rutas: prepara primero la base, publica la API, verifica el acceso y después publica el frontend compatible. El inicio de sesión consulta `/api/grants` y `/api/docs`, además de cargar los arqueros; si el frontend se adelanta a la API o a las migraciones, puede impedir entrar a la academia. La migración `sql/academy/002.sql` crea la tabla `docs`; `sql/central.sql` incorpora las columnas de becas y su versión.

## Estado

Las becas se configuran por academia desde **Configuración de academia > Becas**. Solo el dueño y el superadministrador pueden agregarlas, activar o desactivar su disponibilidad y cambiar la exención de mensualidad. Los administradores pueden consultarlas. Los nombres se conservan para mantener las asignaciones existentes; las becas inactivas no se ofrecen para nuevas asignaciones. Cambiar una exención no recalcula pagos anteriores.

El backend gestiona sesiones, perfiles, academias, cuentas y arqueros. Permite varios dueños por academia; solo el superadministrador puede asignar o quitar ese rol.

Los registros que antes vivían únicamente en el navegador ahora se guardan por academia mediante `GET /api/docs` y `PUT /api/docs`: pagos, asistencia, entrenadores, eventos, controles, competencias, evaluaciones, categorías y configuración. Se almacenan cifrados en la tabla `docs` de cada esquema de academia, con una versión para detectar cambios simultáneos.

El frontend mantiene una copia en el navegador, intenta incorporar los datos locales anteriores al iniciar sesión y vuelve a cargar los registros al cambiar de sección o regresar a la pestaña. Los datos locales que no se pudieron subir se conservan para reintentarlo. Las academias de práctica mantienen un modo local para estos registros.

La API filtra los registros según el rol. El administrador puede agregar pagos y abonos, pero no alterar o quitar los movimientos anteriores. Categorías y becas son modificables por dueños y superadministradores. Los permisos están en `src/permissions.ts`, `src/docs.ts` y `src/http.ts`.

`npm test` compila la API y ejecuta las pruebas con Postgres en memoria. Este README describe el código disponible; no confirma el despliegue, la ejecución de migraciones ni la salud de producción. La migración de cuentas y datos desde la beta anterior requiere una verificación independiente.

## Fichas médicas y seguros

Los datos médicos se guardan en la ficha cifrada del arquero o entrenador. Los perfiles administrativos reciben la ficha completa; el listado de entrenadores compartido con el perfil entrenador omite los campos `Médico · ` y `Seguro · `. El listado reducido de arqueros tampoco incluye esos datos.

Publica la API con este filtro antes de habilitar la captura médica en producción. Los perfiles de sesión devuelven la señal opcional `medicalPrivacy: true`. Si el frontend no la recibe, muestra un aviso en la sección médica y permite seguir usando las demás funciones. No agrega rutas ni consultas obligatorias al inicio de sesión. Después de actualizar la API, recarga la página o inicia sesión de nuevo para habilitar el formulario. No requiere migración SQL.


## Datos de prueba

`npm run demo` crea tres academias ficticias (nombres que empiezan con "PRUEBA · ").
`npm run demo:borrar` las elimina por completo, con su esquema y su rol.

## Latido

`GET /api/latido` escribe un registro en `central.heartbeat` y borra el anterior. El workflow `.github/workflows/latido.yml` lo llama una vez al día para que el proyecto gratuito de Supabase no se pause por falta de uso. Requiere `npm run setup` (crea la tabla) y publicar la función. GitHub apaga los horarios tras 60 días sin cambios en el repositorio; se reactivan en la pestaña Actions.
