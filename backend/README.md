# ARCM · API de academias

API propia en TypeScript sobre Postgres (Supabase). Corre con Node.js 24 en desarrollo y como función `api` en Supabase. Cada academia tiene su esquema y rol de base de datos; los datos personales se almacenan cifrados. No utiliza NestJS.

Los comandos se ejecutan dentro de `backend`, salvo indicación contraria. En PowerShell, si la política de scripts impide usar `npm` o `npx`, usar `npm.cmd` y `npx.cmd` sin cambiar la política del sistema.

## Desarrollo local sin producción

```sh
npm ci
npm run memory
```

En otra terminal, desde la raíz:

```sh
cd frontend
npm ci
npm run dev
```

Las cuentas de práctica están en `backend/test/memory.ts`. La base temporal se borra al detener el servidor. Estas pruebas no comprueban datos ni configuración de producción.

## Base de datos y configuración

Para una instalación nueva:

1. Copiar `.env.example` como `.env`, conservando este último fuera de Git.
2. Obtener la conexión **Session pooler** desde **Connect** en el proyecto correcto de Supabase y configurar `ADMIN_DATABASE_URL` con la contraseña de la base.
3. Descargar el certificado SSL de la base y configurar su ruta según `.env.example`.
4. Ejecutar `npm run setup` para preparar tablas y configuración de la cuenta del servidor.
5. Ejecutar `npm run superadmin` para crear una cuenta de superadministración.
6. Ejecutar `npm start`.

**En una instalación existente, conservar la configuración y la llave actuales.** No repetir una preparación como si fuera una base nueva ni regenerar secretos para actualizar código. Revisar los scripts SQL del cambio y un respaldo antes de ejecutar `npm run setup`: aplica las migraciones también a academias existentes.

Respaldar `ARCM_MASTER_KEY` en un gestor privado además de la base. La política y la prueba de recuperación están en [respaldos](../docs/respaldos.md). Nunca incluir `.env`, llaves, datos personales ni exportaciones de la base en Git o artefactos públicos.

## Datos y sincronización

El backend gestiona cuentas, sesiones, academias, arqueros y becas. Los documentos de cada academia guardan pagos, asistencias, entrenadores, eventos, controles, competencias, evaluaciones, categorías, configuración, inventario, productos, ventas, cuentas por cobrar, costos y configuración de tienda. Se accede mediante `GET /api/docs` y `PUT /api/docs`; las versiones permiten detectar modificaciones simultáneas. Las funciones habilitadas por academia también se controlan en el servidor.

Las pantallas usan copias en memoria y cargan los grupos que necesitan. Ya no mantienen una copia general persistente en `localStorage`. Existe compatibilidad para recuperar datos locales anteriores y pendientes de subir; no debe borrarse el almacenamiento del navegador como paso de actualización.

Dueño, Administrador y Entrenador pueden capturar sin conexión dentro de sus funciones admitidas. Los cambios pendientes se conservan cifrados en el equipo y se intenta sincronizarlos al recuperar conexión. Si hay sesión vencida, conflicto o error, revisar los avisos antes de cerrar o limpiar el navegador. La venta sin conexión no está habilitada. El service worker conserva recursos de la página, no respuestas de `/api`.

## Perfiles y permisos

Estos son permisos base; los permisos especiales autorizados pueden ampliarlos:

| Perfil | Alcance |
|---|---|
| Superadministrador | Gestiona academias, cuentas y funciones por academia; puede entrar al contexto de una academia. |
| Dueño | Gestiona su academia y sus cuentas, becas y categorías. Puede haber varios dueños; solo el superadministrador asigna o retira ese rol. |
| Administrador | Gestiona arqueros y registra pagos/abonos. No puede alterar o quitar movimientos previos ni modificar becas. |
| Entrenador | Consulta fichas personales, deportivas y médicas de arqueros, incluidos seguro y contactos; ve eventos y cumpleaños y usa funciones deportivas y asistencia. No modifica arqueros ni recibe sus campos económicos. |
| Tienda | Vende y consulta ventas del día. Sin acceso base a fichas, asistencia ni mensualidades. |
| Consulta | Lectura de todos los datos de su academia, incluidos médicos y económicos; no puede modificar registros. |

Dueño y Superadministrador pueden conceder los permisos especiales admitidos por perfil: vender, cuentas, inventario, mensualidades, arqueros y eventos; el permiso de finanzas corresponde al Administrador. Estos permisos no convierten a la persona en Dueño. Las restricciones se comprueban en la API, no solo ocultando botones.

Administrador y Tienda consultan ventas del día según `America/Mexico_City`; los permisos especiales pueden ampliar el alcance. Las reglas están en `src/permissions.ts`, `src/docs.ts`, `src/features.ts` y las rutas de `src/http.ts`.

### Fichas médicas y seguros

Se guardan en la ficha del arquero o en el documento de entrenadores de su academia. El Entrenador recibe información personal, deportiva y médica del arquero mediante la ruta existente `GET /api/archers`, filtrada para excluir becas, cuotas y otros datos económicos. El documento compartido de entrenadores omite para ese perfil los campos `Médico · ` y `Seguro · ` de otros entrenadores. El listado reducido `GET /api/roster` conserva su formato de compatibilidad.

La sesión devuelve `medicalPrivacy: true`. Sin esa señal, el frontend muestra un aviso en lugar del formulario médico. Es una comprobación de compatibilidad y no sustituye los permisos del servidor. Actualizar estos filtros no requiere por sí mismo nuevas tablas ni rutas. Después de publicar, recargar o iniciar sesión de nuevo y comprobar los perfiles afectados.

## Comprobaciones antes de publicar

Desde la raíz, `node scripts/version.mjs check` comprueba la versión conjunta. Para probar esa herramienta: `node --test scripts/version.test.mjs`.

Dentro de `backend`:

```sh
npm ci
npm test
npm run funcion
```

`npm test` compila y ejecuta pruebas con Postgres en memoria. `npm run funcion` genera `supabase/functions/api/index.js` a partir del mismo código; **no publica**. Dentro de `frontend`, ejecutar `npm ci`, `npm test` y `npm run build`.

CI comprueba los PR dirigidos a `main` y las actualizaciones de `main`, sin credenciales de producción. Un resultado correcto no acredita que la función de Supabase esté actualizada ni que los recorridos reales estén comprobados.

## Publicación y compatibilidad

La página está prevista para Vercel (**Root Directory:** `frontend`). `frontend/vercel.json` reenvía `/api` a la función de Supabase. API y base se actualizan por separado. Consultar [versiones y entregas](../docs/entregas.md) para registrar el commit aprobado y el publicado en cada servicio.

Antes de integrar un cambio, revisar si afecta SQL, contratos, permisos o secretos. Cuando la página necesite una API nueva, preparar una API compatible con la página vigente, comprobarla y coordinar el frontend; Vercel puede publicar automáticamente al integrar en `main`. Si hay migraciones, planearlas antes y con respaldo. No ejecutar `setup` para una actualización que no cambia SQL.

Para publicar una API aprobada, desde un checkout limpio del commit acordado, preparar dependencias y generar la función con los comandos anteriores. Después, desde la raíz:

```sh
npx.cmd supabase@3.8.0 login
npx.cmd supabase@3.8.0 functions deploy api --remote=gaonlsnofecimghyiqjm --use-api
```

Este es el comando de CLI usado por el equipo para ARCM. Verificar el proyecto mostrado antes de confirmar. Solo iniciar sesión si no hay una sesión válida; la cuenta necesita permiso de despliegue. La autenticación con GitHub no concede permisos de Supabase. En otros sistemas usar `npx` en lugar de `npx.cmd`.

`npm run publicar`, desde `backend`, es un atajo que genera y publica con la configuración de CLI disponible. La secuencia explícita anterior identifica el destino para evitar confundir proyectos. Para una instalación nueva o un cambio autorizado de secretos, `npm run secretos -- https://tu-pagina.vercel.app gaonlsnofecimghyiqjm` prepara los secretos desde `.env`; no es un paso rutinario de actualización.

Tras publicar, revisar la actualización de `api` en Supabase, probar inicio de sesión y funciones afectadas con los perfiles correspondientes y registrar SHA y hora UTC. No registrar contraseñas, tokens ni información personal. Si falla, usar el plan de recuperación: revertir la página no revierte API ni datos.

La sincronización requiere las rutas existentes `/api/grants` y `/api/docs` y las tablas correspondientes. La migración `sql/academy/002.sql` creó `docs`; `sql/central.sql` incluye columnas de becas y su versión. Esta guía no confirma que se hayan aplicado en una instalación concreta ni que la migración desde la beta esté verificada.

## Herramientas de prueba y latido

`npm run demo` crea academias ficticias con nombres que empiezan por `PRUEBA · `. `npm run demo:borrar` elimina esas academias con esquema y rol. Son herramientas de desarrollo, no pasos de una actualización; no ejecutarlas en producción para probar una entrega. El botón de demostración del panel fue retirado; los scripts siguen en el repositorio.

`GET /api/latido` escribe y retira un registro de `central.heartbeat`. `.github/workflows/latido.yml` lo llama diariamente. Requiere tabla y función preparadas; comprobar sus ejecuciones en Actions. No es un respaldo ni una prueba completa de salud. El horario puede desactivarse por inactividad del repositorio; revisar el aviso de GitHub si deja de ejecutarse.
