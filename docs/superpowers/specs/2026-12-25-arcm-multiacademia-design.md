# ARCM multiacademia con Supabase: diseño

Fecha: 25 de diciembre de 2026. Estado: aprobado con mejoras técnicas.

## Para qué

Que varias academias de tiro con arco lleven su control en un solo sistema en lugar de su Excel, cada una con sus datos separados, y que el superadministrador pueda darlas de alta y supervisarlas.

## Objetivos

1. Inicio de sesión con los cuatro perfiles actuales.
2. Alta de una academia desde el panel, con su espacio de datos creado automáticamente.
3. Panel del superadministrador con todas las academias.
4. Modo demostración con datos de ejemplo que no tocan la base.
5. Importación de Excel o CSV con propuesta automática de columnas.
6. Datos en Supabase, cifrados con AES-256-GCM.

Fuera de alcance: publicar en internet, cobro en línea, envío de correos y migrar lo guardado hoy en el navegador (son datos de prueba).

Sería un fracaso que una academia pudiera ver datos de otra, que un entrenador pudiera obtener pagos, o que la demostración escribiera en la base.

## Enfoques considerados

| Decisión | Opciones | Elegida y por qué |
|---|---|---|
| Separación | A: un proyecto Supabase por academia. B: un esquema por academia en un solo proyecto | **B**. El plan gratis admite dos proyectos activos; A costaría unos 25 USD más 10 por academia al mes |
| Contraseñas | SHA-256 con sal, o Argon2 | **Argon2id**, con sal única por usuario. Es mucho más lento de adivinar si se filtra la base |

## Arquitectura

- **Frontend:** el React actual. Deja de usar `localStorage` para datos reales y sesiones. En desarrollo, Vite redirige `/api` al servidor para que ambos compartan origen.
- **Servidor:** NestJS, partiendo de la rama `backend/arcm-sql`, cambiando SQL Server por Postgres. Es lo único que se conecta a la base.
- **Base:** un proyecto Supabase, `ARCM`. No se usa Supabase Auth ni se expone la Data API a los navegadores. La conexión usa el *pooler* de Supabase con TLS verificado.

### Datos y aislamiento en Postgres

- Esquema `central`: academias, cuentas, sesiones, llaves cifradas (`key_version`) y bitácora de altas, cambios de acceso y sesiones de impersonación del superadministrador.
- Esquema `academy_<id>`: arqueros, familias, padres, entrenadores, equipo, asistencias, lugares, categorías, eventos, resultados, cuotas, pagos y `schema_migrations`.
- Cada academia tiene un rol de Postgres sin inicio de sesión que solo alcanza su esquema y no tiene permisos sobre `central`.
- **El servidor no se conecta como `postgres`.** Usa una cuenta propia con lo mínimo sobre `central`. Puede asumir los roles de academia, pero **no hereda sus permisos** (`GRANT ... WITH INHERIT FALSE, SET TRUE`). Sin esto, la cuenta del servidor podría leer todas las academias sin cambiar de rol.
- **Uso estricto del pool:** dentro de una transacción explícita (`BEGIN ... COMMIT`) se ejecuta `SET LOCAL ROLE academy_rol_x` y `SET LOCAL search_path TO academy_x`, siempre con `LOCAL`; Postgres los revierte al terminar. El identificador sale de la sesión, nunca del navegador, y se valida (`^academy_[a-z0-9_]+$`) antes de interpolarlo.
- **RLS:** activado en todas las tablas, sin permisos para `anon` ni `authenticated`. Cada tabla lleva una política que permite el acceso al rol que le corresponde; sin ella, RLS dejaría al propio servidor sin ver filas. El aislamiento entre academias lo dan los esquemas y roles.
- **Alta:** una función controlada de la base crea esquema, rol, tablas, políticas y permisos en una sola transacción: queda completa o no queda nada. La cuenta del servidor no tiene permiso general para crear roles.
- **Migraciones multi-esquema:** un script lee todas las academias (activas e inactivas) de `central` y aplica cada migración numerada en una transacción por esquema, registrando la versión en `schema_migrations`. Si una falla, se detiene e informa cuál. Se ejecuta con la cuenta administrativa, no con la del servidor.

## Perfiles

Son los cuatro que la app ya tiene, con las mismas vistas y reglas. La diferencia es que el perfil sale de la cuenta con la que se inicia sesión (ya no de un menú) y el servidor hace cumplir cada regla.

| Vista o acción | Superadministrador | Dueño | Administrador | Entrenador |
|---|---|---|---|---|
| Panel de academias, altas y bajas | Sí | No | No | No |
| Inicio, arqueros, entrenadores, eventos, cumpleaños | Todas las academias | Su academia | Su academia | **No** |
| Pasar lista y asistencia semanal | Sí | Sí | Sí | Sí |
| Ver controles, competencias y evaluaciones; capturar resultados | Sí | Sí | Sí | Sí |
| Crear y editar controles y competencias | Sí | Sí | Sí | No |
| Mensualidades y familias | Sí | Sí | Sí | No |
| Configuración de academia y lugares | Sí | Sí | Sí | No |
| Categorías por edad | Sí | Sí | No | No |
| Desactivar y reactivar | Sí | Sí | Sí | No |
| Eliminar definitivamente (incluye eventos) | Sí | Sí | No | No |
| Usuarios | Sí | Sí | No | No |

Los permisos se definen en un solo lugar del servidor, por módulo y acción, para cambiarlos sin tocar cada pantalla. El superadministrador crea cada academia y su Dueño (uno activo por academia, como en la rama del backend). El Dueño crea administradores y entrenadores. El menú "Vista" desaparece de las cuentas reales y solo queda en la demostración.

El entrenador no entra a la sección de arqueros, pero necesita sus nombres para pasar lista y capturar resultados. El servidor le entrega solo nombre, categoría y estado: sin contactos, domicilios, cuotas ni becas.

## Seguridad

- **Contraseñas:** Argon2id, mínimo 8 caracteres (decisión del usuario). Límite de intentos de inicio de sesión.
- **Sesiones:** máximo 8 horas y cierre tras 30 minutos sin actividad; se revocan de inmediato al desactivar un usuario o academia. En la base solo se guarda el hash del token. En el navegador va en una cookie `HttpOnly`, `SameSite=Lax` y `Secure`, nunca en `localStorage`. Toda petición que modifica datos verifica además el encabezado `Origin`.
- **Cifrado:** AES-256-GCM en el servidor (*envelope encryption*). Cada academia tiene su llave, guardada cifrada en `central` con su `key_version`. La llave maestra vive en el servidor, fuera de la base y de Git.
- **Formato de cada campo cifrado:** versión de llave, IV aleatorio único de 12 bytes, texto cifrado y *auth tag* de 16 bytes. Se autentica además academia, tabla, columna e id del registro (AAD), para que un valor copiado a otro lugar no se pueda descifrar.
- **Se cifra:** nombres, fecha de nacimiento, contactos, domicilios, notas, equipo, importes y método de pago, resultados y campos importados extra.
- **Queda sin cifrar:** identificadores y relaciones, roles, estado activo, y las fechas de asistencia, eventos y periodo de pago, porque la base necesita filtrar por ellas.
- **Índices ciegos (HMAC-SHA256),** con llaves distintas de las de cifrado:
  - El correo de acceso se guarda cifrado más su huella, para poder buscarlo.
  - Para hallar duplicados sin descifrar toda la tabla, cada arquero lleva la huella de nombre, apellidos y fecha de nacimiento normalizados (sin mayúsculas, acentos ni espacios de más), con una llave derivada por academia. Una coincidencia se avisa, no se bloquea.
- Buscar y ordenar por nombre se hace después de descifrar.
- **La llave maestra debe respaldarse.** Si se pierde, los datos no se pueden recuperar.

## Panel del superadministrador

Lista de academias con estado, fecha de alta, número de arqueros y usuarios, y último acceso. Desde ahí: dar de alta, desactivar, reactivar y entrar a una academia. Desactivar conserva los datos y bloquea el acceso.

Entrar a una academia abre un contexto explícito, registrado en la bitácora (quién, a cuál y cuándo). Se muestra un aviso permanente, distinto al de demostración: *"Viendo Academia X como Superadministrador"*.

## Modo demostración

Botón visible solo para el superadministrador. Abre una academia ficticia con datos escritos en el código, modificables y guardados solo en memoria. Permite cambiar entre las vistas de Dueño, Administrador y Entrenador.

Para que no haya llamadas accidentales, el modo demostración sustituye el cliente de la API por un proveedor en memoria. Al salir o recargar vuelve al estado inicial. Se muestra un aviso permanente de "Demostración".

## Importar Excel

1. Subir `.xlsx` o `.csv`, con límite de 10 MB y 20 000 filas; se procesa en memoria en el servidor y el archivo no se guarda. Elegir la hoja.
2. El programa propone el destino de cada columna por su encabezado (con sinónimos) y su contenido (fechas, correos, teléfonos, importes).
3. Vista previa: el usuario corrige columnas; se marcan filas con errores y posibles duplicados.
4. Al confirmar se importa todo en una transacción, con resumen de lo creado y lo omitido.

Lo que no se reconozca se puede guardar como campo extra cifrado o ignorar. No se ejecutan fórmulas y no se envía nada a servicios externos de IA. El entrenador no puede importar. Si más adelante se exporta a Excel o CSV, se neutralizarán los textos que empiecen con `=`, `+`, `-` o `@`.

"Cualquier tipo de datos" significa que ningún archivo se rechaza por sus columnas, no que todas se reconozcan solas.

## Pruebas

- Un administrador de la academia A no puede leer ni escribir en la B.
- La cuenta del servidor, sin asumir un rol, no puede leer ninguna academia.
- Después de una transacción, la conexión reutilizada no conserva rol ni `search_path`.
- Un entrenador recibe rechazo en cualquier ruta de pagos y no recibe datos de contacto ni cuotas.
- Cada perfil ve las mismas secciones que hoy.
- En la base, los campos sensibles no se leen en texto; un valor cifrado movido a otro registro no descifra.
- Un alta fallida no deja restos.
- La demostración no genera peticiones de red.
- La importación detecta columnas y duplicados en archivos de ejemplo desordenados.

## Orden de entrega

Cada etapa se prueba antes de seguir.

1. Base en Supabase, cifrado, sesión, perfiles, función de alta, migraciones multi-esquema y tabla de arqueros, probada con dos academias de ejemplo.
2. Panel del superadministrador (alta e impersonación registrada) y modo demostración.
3. Importador de Excel y CSV con detección de duplicados.
4. Resto de módulos: asistencia, pagos, evaluaciones, eventos, configuración.

## Lo que hace el usuario

- El proyecto `ARCM` de Supabase ya está creado.
- Poner en el archivo `.env` del servidor la cadena de conexión y las llaves.
- Elegir la contraseña del primer superadministrador.

## Límites conocidos

Plan gratis de Supabase: 500 MB en total y el proyecto se pausa tras un periodo sin uso. Cuando haya academias reales conviene pasar a un plan de pago con respaldos.
