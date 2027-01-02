# AssistServer Demo

Gestión de academias de tiro con arco y reportes digitales. ARCUM es la primera academia piloto.

## Estado del proyecto

El código actual incluye gestión de varias academias, sesiones y permisos por rol. El panel ofrece arqueros, entrenadores, asistencia, controles, competencias, evaluaciones, cobranza, configuración de academia, becas, eventos y cumpleaños. Incluye además cosas de la academia, inventario y tienda con carrito, ventas, cuentas por cobrar y abonos, costos con reporte mensual en PDF, y un menú del Superadministrador para activar o desactivar funciones por academia. También permite importar arqueros desde Excel o CSV y generar reportes de asistencia en PDF.

El frontend usa React y TypeScript con Vite y Tailwind. La API propia está escrita en TypeScript: corre con Node.js en desarrollo y como función de Supabase en el despliegue descrito en este repositorio. No utiliza NestJS.

Postgres en Supabase guarda cuentas, sesiones, academias, arqueros y becas. La sincronización incorporada también guarda pagos, asistencia, entrenadores, eventos, registros deportivos, categorías y configuración de academia. Las pantallas leen una copia que vive solo en memoria; en el equipo queda, cifrado, únicamente lo capturado sin internet que falta por subir.

Al iniciar sesión se intenta subir lo que se había capturado solo en ese equipo y cargar lo que existe en la base. Esto no confirma una migración de cuentas o datos desde la beta anterior: esa migración debe verificarse por separado.

Este resumen describe lo implementado en el repositorio. No certifica qué versión está publicada, que las migraciones se hayan ejecutado ni el estado del servicio de producción.

## Roles y permisos

- **Superadministrador:** gestiona academias y cuentas, puede entrar al contexto de una academia y modificar sus becas.
- **Soporte deportivo:** al entrar a una academia, el Superadministrador también puede cerrar y reabrir controles y competencias. Debe reabrir antes de modificar un evento cerrado, igual que el Dueño y el Administrador. Este cambio requiere publicar tanto la API como el frontend.
- **Dueño:** gestiona cuentas de su academia y puede modificar becas y categorías. Una academia puede tener varios dueños; el superadministrador asigna ese rol.
- **Administrador:** gestiona arqueros y registra pagos y abonos; no puede alterar o quitar pagos anteriores ni modificar becas.
- **Entrenador:** consulta las fichas personales, deportivas y médicas de los arqueros, incluidos contactos y seguro, y puede ver eventos y cumpleaños. No puede crear, editar, importar, desactivar ni borrar fichas de arqueros. La API excluye becas, cuotas, pagos y otros campos económicos de su respuesta. Conserva el acceso existente a asistencia y funciones deportivas. Los datos médicos de otros entrenadores permanecen restringidos.
- **Tienda:** solo vende en la tienda y ve las ventas del día. No entra a fichas, asistencia ni cobranza.
- **Permisos especiales:** el Dueño y el Superadministrador pueden sumar a una persona permisos sueltos (vender, cuentas por cobrar, inventario, mensualidades, arqueros, eventos; y dinero y reportes para un Administrador) sin cambiarle el perfil.
- **Consulta:** solo lectura. Ve todos los datos de su academia en la Vista general (incluidos contactos, datos médicos y dinero) y el servidor le rechaza cualquier cambio. La crea el Dueño o el Superadministrador.
- **Sin internet:** Dueño, Administrador, Entrenador y el Superadministrador dentro de una academia pueden capturar (cada captura se sube solo a su academia); se guarda cifrado en el equipo y se sube al volver la conexión.

Las comprobaciones de permisos también se realizan en la API. Los detalles están en `backend/src/permissions.ts`, `backend/src/docs.ts` y las rutas de `backend/src/http.ts`.

La consulta de fichas por entrenadores usa la ruta existente `GET /api/archers`, filtrada por rol. Para publicar esta función debe actualizarse la API antes que el frontend; no requiere tablas, migraciones ni rutas nuevas. El listado reducido `GET /api/roster` conserva su formato para clientes anteriores.

## Desarrollo local

La aplicación también tiene una versión instalable. Consulta [la guía de PWA](docs/pwa.md) para instalarla, probarla en local y revisar el comportamiento sin conexión.

Se requiere Node.js 24 y npm. Para usar una base de datos temporal, desde la raíz del repositorio:

```sh
cd backend
npm ci
npm run memory
```

En otra terminal, desde la raíz:

```sh
cd frontend
npm ci
npm test
npm run dev
```

Las cuentas de práctica están en `backend/test/memory.ts`. La base en memoria se borra al detener el servidor.

Para ejecutar las pruebas del backend, usa `npm test` dentro de `backend`. Para compilar el frontend, ejecuta `npm run build` dentro de `frontend`; la salida es `frontend/dist` y se revisa con `npm run preview`.

Cada persona cuenta una vez al día y una vez por campo visitado. La suma de ambos campos puede superar el total diario.

## Despliegue y compatibilidad

La configuración del repositorio contempla el frontend en Vercel y la API y Postgres en Supabase. `frontend/vercel.json` reenvía `/api` a la función de Supabase. Las credenciales de base de datos permanecen en el servidor.

El inicio de sesión de una academia carga arqueros, becas y registros sincronizados. Requiere una API compatible, incluidas las rutas `/api/grants` y `/api/docs`, y las migraciones correspondientes. Publicar solo el frontend cuando faltan esas rutas o tablas puede impedir el acceso.

Consulta [la guía del backend](backend/README.md) para preparar la base y publicar. Los documentos de diseño y planes anteriores están en `docs/superpowers/`; describen etapas del trabajo y pueden no reflejar todas las funciones actuales.

## Respaldos

La situación de los respaldos y lo que hace falta para restaurar está en [docs/respaldos.md](docs/respaldos.md).

## Versiones y entregas

La versión conjunta está en `VERSION` y se comprueba contra los paquetes de frontend y backend en CI. Consulta [el historial](CHANGELOG.md) y [la guía de entregas](docs/entregas.md) para preparar una versión, etiquetar el código aprobado y registrar por separado lo publicado en Vercel y Supabase. Una versión preparada no certifica una publicación de producción.

## Comprobaciones automáticas

El workflow [CI](.github/workflows/ci.yml) ejecuta dos comprobaciones en cada pull request dirigido a `main` y en cada actualización de `main`:

- **Backend:** instala dependencias y ejecuta `npm test`, que compila y prueba con Postgres en memoria.
- **Frontend:** instala dependencias, ejecuta las pruebas y compila la aplicación.

Ambas usan Node.js 24 en entornos temporales de GitHub Actions. Este workflow no ejecuta comandos de despliegue ni de preparación de Supabase, y no usa credenciales de producción.

Para impedir que se integre un PR con comprobaciones fallidas, un administrador debe configurar una regla para `main` en **Settings > Rules > Rulesets** (o protección de ramas), exigir pull requests y marcar **Backend** y **Frontend** como comprobaciones obligatorias después de que aparezcan en una primera ejecución. El archivo de workflow por sí solo no activa esa protección.
