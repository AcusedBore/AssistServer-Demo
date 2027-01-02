# Sin localStorage y con captura sin internet

Fecha: 2026-12-28 · Estado: por aprobar

## Para qué

Hoy pagos, asistencias, entrenadores, eventos, controles y configuración se copian sin cifrar en `localStorage` y siguen ahí al cerrar sesión. Además, cada cambio de sección vuelve a descargar todo. Se quiere:

1. Que el equipo no conserve datos que no hacen falta.
2. Que cada pantalla cargue solo lo suyo, sin llamar a la API de más.
3. Que se pueda seguir capturando sin internet y subirlo al volver, sin perder ni duplicar.

No es objetivo ver toda la información sin internet, ni borrar o editar fichas sin conexión.

## Opciones consideradas

| Opción | Aguanta | Queda en el equipo |
|---|---|---|
| A. Solo memoria | Cortes con la página abierta | Nada |
| **B. Cola cifrada (elegida)** | También cerrar y abrir sin internet | Lo pendiente y lo mínimo para capturar, cifrado |
| C. Copia completa | Ver todo sin internet | Casi todos los datos |

Para la memoria se usa un almacén propio pequeño (como el que ya tienen los arqueros). TanStack Query obligaría a reescribir las pantallas.

## Etapa 1: quitar localStorage

- **Memoria:** los documentos viven en un almacén en memoria del que leen las pantallas. Se vacía al cerrar la pestaña o la sesión.
- **Carga por pantalla:** al abrirse, cada una pide solo sus documentos (`GET /api/docs` acepta un filtro) y los reutiliza 60 segundos. Hay botón "Actualizar". Al guardar, se actualiza la memoria con lo confirmado. El servidor sigue decidiendo qué puede ver cada perfil.
- **Limpieza de lo que ya está guardado**, en este orden:
  1. Subir lo que solo exista en ese equipo.
  2. Borrar cada dato únicamente cuando el servidor confirme que lo guardó, o si ya era copia de la base.
  3. Lo que no se pueda subir (otra academia, perfil sin permiso, o el usuario dice que no) se conserva hasta que entre una cuenta que pueda.
  4. Los datos ficticios de academias "PRUEBA" se borran sin subir; pasan a generarse en memoria.
- La limpieza queda **permanente**, no solo una semana: un equipo que no entre esa semana no se limpiaría. Si no queda nada, no hace nada.

Esta etapa se puede publicar sola.

## Etapa 2: captura sin internet

**Quién:** Dueño y Administrador capturan asistencia, resultados y pagos; Entrenador, asistencia y resultados. El Superadministrador captura dentro de la academia a la que entró; cada captura queda ligada a esa academia y solo se sube ahí. Consulta no guarda nada en el equipo.

**Qué se guarda** (IndexedDB, cifrado con una llave que no se puede exportar):

- La cola de capturas pendientes.
- Nombre, id y categoría de los arqueros activos, y los nombres de los lugares.
- Para resultados: título, fecha, sede y convocados (modalidad, distancia, máximo) de los controles y competencias de 7 días antes a 7 días después. **Sin puntos.**
- El nombre, perfil y academia de quien entró, para abrir sin internet.

No se guardan cuotas, deudas, contactos ni historial.

**Cómo se captura:**

- Un aviso "Sin internet · 3 por subir". Borrar y editar quedan deshabilitados.
- Los pagos sin internet se anotan con arquero, mes, cantidad y forma de pago. **No se muestra cuánto debe**; la cuenta se hace al subir.
- La aplicación abre sin internet gracias a un service worker que guarda solo la página, nunca respuestas de `/api`.

**Al volver la conexión:**

- Se sube sola, captura por captura, sobre los datos actuales de la base. Lo nuevo se agrega.
- Cada captura lleva un identificador para que un reintento no la duplique.
- Se pregunta cuál se queda cuando: hay otro puntaje distinto para el mismo tiro, otro lugar para la misma asistencia, o el pago pasa de lo que se debe.
- Nada se quita de la cola sin confirmación del servidor o decisión de la persona.

**Sesión:**

- Sin internet se puede abrir hasta 24 horas después del último acceso con conexión. Después se borran los nombres y se conserva lo pendiente.
- Si la sesión caducó al reconectar, se pide entrar otra vez y luego se sube.
- Al cerrar sesión con pendientes, avisa; se borran los nombres y lo pendiente espera a esa misma cuenta.
- La primera entrada siempre necesita internet.

## Límite del cifrado

Evita que alguien lea los datos a simple vista. No protege contra quien tenga el equipo desbloqueado y sepa usar las herramientas del navegador.

## Cambios en el servidor

Filtro en `GET /api/docs`, identificador de la cuenta en el perfil y campo opcional de identificador en los pagos. No cambia la base de datos. Requiere publicar la función `api`.

## Se deja a quien lo programe

Nombres de archivos, cómo se arma el service worker, cómo evitar que dos pestañas suban a la vez.

## Comprobación

Pruebas automáticas para: la limpieza (no borra nada sin confirmación), la cola (reintento sin duplicar, conflictos) y el filtro por perfil. En navegador: cortar la conexión, capturar, cerrar, abrir, reconectar.
