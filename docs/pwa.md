# ARCM como aplicación instalable

La PWA instala el frontend de ARCM en una ventana propia, con icono y acceso desde el dispositivo. Cada cuenta sigue viendo su academia, sus permisos y su diseño. No se distribuye en tiendas de aplicaciones.

El logo de ARCM es la A plateada con arco dorado del panel general. Se comparte en el acceso y la navegación y se incluye como favicon e icono de instalación (también para iOS y recorte maskable). Si ya estaba instalada con el icono provisional, el navegador puede tardar en renovarlo; reinstalar la app puede ser necesario para verlo inmediatamente. No borres los datos del sitio para cambiar el icono, especialmente si hay capturas pendientes.

## Instalación

Abre la página publicada mediante HTTPS y pulsa **Instalar app**. Si el navegador ofrece instalación directa, confirma el diálogo. Si no la ofrece, el botón muestra instrucciones:

- Android: menú de Chrome → Instalar aplicación o Agregar a la pantalla principal.
- iPhone/iPad: Safari → Compartir → Agregar a inicio; activa Abrir como app web si aparece.
- Computadora: Chrome o Edge → icono de instalación en la barra de direcciones o menú → Instalar ARCM.

Las opciones exactas dependen del navegador y del sistema. Referencias: [instalación de PWA](https://web.dev/learn/pwa/installation) e [instrucciones de Apple](https://support.apple.com/guide/iphone/iphea86e5236/ios).

## Conexión, datos y actualizaciones

Se guardan únicamente HTML, JavaScript, estilos, fuentes e iconos de la aplicación. La PWA no guarda respuestas de `/api`, fichas, información médica ni pagos en Cache Storage. Mantiene el sistema existente de captura pendiente cifrada y sincronización. Instalar no amplía las operaciones disponibles sin conexión ni permite consultar toda la academia sin internet. Entrar y cargar información siguen necesitando conexión; las opciones de captura dependen del rol y de lo preparado previamente en ese dispositivo.

La descarga inicial debe completarse antes de abrir sin conexión. Al publicar otra versión aparece un aviso para guardar antes de actualizar. **Actualizar app** activa la versión y recarga solo la pestaña donde se pulsa; **Más tarde** conserva lo abierto. Se conserva una caché de archivos de la versión anterior para otras pestañas abiertas. No se borran cookies, IndexedDB ni capturas pendientes.

La instalación y su caché no son un respaldo de la base de datos. Borrar los datos del sitio puede eliminar capturas todavía pendientes, igual que antes de la PWA.

## Prueba local

Arranca el backend temporal con `npm.cmd run memory` dentro de `backend`. En `frontend` ejecuta:

```powershell
npm.cmd run build
npm.cmd run preview -- --host 127.0.0.1 --port 5173 --strictPort
```

Abre `http://localhost:5173`. Detén primero cualquier servidor de desarrollo que esté usando ese puerto. El modo de producción local permite probar el service worker; `npm run dev` no lo registra. Las cuentas ficticias se describen en `backend/test/memory.ts` y su base temporal se reinicia al detener el servidor.

Comprueba instalación, apertura desde el icono y acceso con cada rol. En las herramientas del navegador revisa Application → Manifest y Service Workers. Después de la primera carga, prueba sin red: la página debe abrir, la API debe fallar con el aviso habitual y solo deben estar disponibles las capturas ya admitidas. Vuelve a conectar y verifica su sincronización.

Para probar una actualización mantén abierta una versión de producción local, modifica un texto, recompila y vuelve a enfocar la ventana después de un minuto. Debe aparecer el aviso; no debe recargar hasta pulsar Actualizar app. Repite en dos pestañas para confirmar que la otra conserva su formulario. Prueba también en un Android y un iPhone reales antes de anunciar compatibilidad comprobada en esos dispositivos.

## Publicación

Se publica el frontend mediante el proceso habitual de pull request. No necesita migraciones, cambios en Supabase ni volver a desplegar la API. `sw.js` y el manifest se sirven con revalidación en Vercel y Cloudflare. El compilador genera una versión de caché a partir del contenido de la entrega y precarga sus archivos exactos; si falla una descarga no sustituye la versión que ya estaba instalada.
