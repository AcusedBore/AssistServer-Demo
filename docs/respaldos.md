# Respaldos y restauración

## Cómo funciona

- Una vez al día, `.github/workflows/respaldo.yml` llama a `GET /api/respaldo` y la función de Supabase copia la base a **Firestore** (Firebase).
- Se copian academias, cuentas, bitácora, arqueros y registros. No se copian sesiones, intentos de entrada ni el latido.
- La copia va comprimida y cifrada (AES-256-GCM) con una llave derivada de `ARCM_MASTER_KEY`: Firebase no puede leerla.
- Solo se guarda una copia si los datos cambiaron desde la última. Que alguien inicie sesión, que el superadministrador entre o salga de una academia o que se vuelva a guardar lo mismo no cuenta como cambio.
- Se conservan las últimas 7 copias (7 versiones distintas, no necesariamente 7 días). Como mucho se crea una por día.
- Una ejecución en verde sin copia nueva es normal: la respuesta dice `"made":false`.
- Si falla, la ejecución de «Respaldo diario» queda en rojo en GitHub Actions.

**Sin `ARCM_MASTER_KEY` el respaldo no sirve.** Supabase no deja volver a ver un secreto guardado: conserva una copia en un gestor de contraseñas, además de `backend/.env`. Nunca en Git.

## Puesta en marcha (una vez)

1. En <https://console.firebase.google.com> crea un proyecto (sin Google Analytics).
2. **Firestore Database → Crear base de datos**, en **modo de producción** (nadie entra desde un navegador).
3. **Configuración del proyecto → Cuentas de servicio → Generar nueva clave privada.** Se descarga un archivo `.json`: es una contraseña. Guárdalo fuera del repositorio y no lo compartas.
4. En Supabase, **Edge Functions → Secrets**, crea `FIREBASE_SERVICE_ACCOUNT` y pega el contenido completo del archivo.
5. Publica la función (ver [la guía del backend](../backend/README.md)).
6. En GitHub, **Actions → Respaldo diario → Run workflow** y comprueba que quede en verde.

## Restaurar

Siempre en un proyecto **nuevo** de Supabase. En `backend/.env`, además de `ARCM_MASTER_KEY` y `DATABASE_CA`:

```
FIREBASE_SERVICE_ACCOUNT_FILE=C:/ruta/fuera/del/repositorio/cuenta.json
RESTORE_DATABASE_URL=conexión administrativa del proyecto nuevo
```

Desde `backend`:

```sh
npm run restaurar                  # muestra los días guardados
npm run restaurar -- 2026-12-30    # restaura ese día
```

El comando se niega si el destino tiene datos o es el proyecto que ya usas. Después, para que la página use el proyecto nuevo, sigue la guía del backend (`setup`, secretos y publicación) con ese proyecto y la misma `ARCM_MASTER_KEY`.

## Ver una copia en tu computadora

Sirve para revisar qué había un día sin tocar producción ni crear otro proyecto. Necesita en `backend/.env` la `ARCM_MASTER_KEY` y la ruta de la clave de Firebase (`FIREBASE_SERVICE_ACCOUNT_FILE`).

1. En `backend`: `npm run ver` abre la copia más reciente; `npm run ver -- AAAA-MM-DD`, la de ese día.
2. En otra terminal, en `frontend`: `npm run dev`.
3. Entra en http://localhost:5173 con el correo y la contraseña que tenías ese día.

La copia vive en memoria: lo que cambies no se guarda y desaparece al cerrar con Ctrl+C.

## Estado

- El código y sus pruebas están listos. La restauración se probó el 2026-12-30 con la copia real de Firestore sobre un proyecto de prueba de Supabase; no se probó iniciar sesión en la página contra ese proyecto.

## Al probar la restauración

- Restaurar en un proyecto o base aparte, nunca sobre producción.
- Comprobar que se leen fichas, asistencias, pagos y resultados, y que una academia no ve los datos de otra.
- Anotar cuánto tardó, cuántas horas de datos podrían perderse, quién es responsable y cómo se avisa si un respaldo falla.
