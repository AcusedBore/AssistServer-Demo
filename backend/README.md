# ARCM · API de academias

Node.js 24, NestJS y Microsoft SQL Server. La aplicación React sigue independiente.
Esta primera versión incluye sesiones, listado y alta de usuarios y consulta de lugares activos.

## Preparación

1. En backend ejecuta `npm ci` y `npm test`. La prueba usa HTTP local y un almacén simulado.
2. En una instancia de pruebas ejecuta `create.sql` desde master con privilegios de creación de bases. También puedes proveer las dos bases vacías por separado.
3. Define SQL_HOST, SQL_USER, SQL_PASSWORD y opcionalmente SQL_PORT (1433) mediante el entorno del proceso. Se verifica el certificado TLS. Para inicializar usa una identidad con permisos de creación de tablas en ambas bases.
4. Para el primer acceso define ROOT_NAME, ROOT_EMAIL y ROOT_PASSWORD (mínimo 15 caracteres) mediante el gestor de secretos del servidor. Ejecuta `npm run init-db`. El alta inicial solo ocurre si Accounts está vacía. Retira las variables ROOT después. No se envían correos.
5. Cambia a una cuenta de ejecución sin privilegios de creación. Requiere SELECT sobre Academies, SELECT e INSERT sobre Accounts, SELECT, INSERT y DELETE sobre Sessions en ARCM_Master y SELECT sobre Places en ARCM_ARCUM.
6. Ejecuta `node dist/check.js` para verificar ambas conexiones sin escribir y luego `npm start`. Escucha en 127.0.0.1 y PORT (3000). Para conectar React se requiere un proxy HTTPS hacia /api y sustituir el selector simulado de rol.

## Contrato

- POST /api/login recibe email y password. Usa el accessToken como Bearer en Authorization durante un máximo de ocho horas.
- GET /api/me devuelve el usuario y sus academias. POST /api/logout revoca la sesión.
- GET /api/academies/:id/places devuelve los lugares activos de la academia autorizada.
- GET y POST /api/academies/:id/users requieren owner o root. El alta recibe name, email, password y role (coach o admin, también owner solo para root).

El identificador es el UUID devuelto por /api/me. El servidor resuelve la conexión mediante el código central de la academia. Por ahora solo se registra ARCUM. Los usuarios ordinarios pertenecen a una academia y el correo es único en la plataforma. Cada academia admite un dueño activo. El superadministrador es global.

Antes de producción faltan pruebas en SQL Server, gestión del ciclo de vida de cuentas, los demás módulos, migración y conexión del frontend.

## Desarrollo local en Windows

Con SQL Express local ya inicializado, Node 24 y ODBC Driver 18, ejecuta npm ci y npm test en backend. Abre iniciar.cmd para comprobar ambas bases y servir la API en http://127.0.0.1:3000/api/health. Usa Ctrl+C para detenerla.

El modo ARCM_LOCAL=1 usa la identidad de Windows y memoria compartida en .\SQLEXPRESS. Solo en este modo se acepta el certificado local. La API hereda los permisos SQL del usuario que la inicia. Mantener en desarrollo local. La interfaz React publicada sigue independiente.
