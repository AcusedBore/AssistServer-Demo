# Respaldos y restauración

## Cómo funciona

- Una vez al día, `.github/workflows/respaldo.yml` llama a `GET /api/respaldo` y la función de Supabase copia la base a **Firestore** (Firebase).
- Se copian academias, cuentas, bitácora, arqueros y registros. No se copian sesiones, intentos de entrada ni el latido.
- La copia va comprimida y cifrada (AES-256-GCM) con una llave derivada de `ARCM_MASTER_KEY`: Firebase no puede leerla.
- Se conservan las últimas 7 copias. Llamar a la ruta varias veces el mismo día no crea más.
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

## Estado

- El código y sus pruebas están listos. La restauración se probó con una base en memoria, **no todavía con Supabase y Firestore reales**.

## Al probar la restauración

- Restaurar en un proyecto o base aparte, nunca sobre producción.
- Comprobar que se leen fichas, asistencias, pagos y resultados, y que una academia no ve los datos de otra.
- Anotar cuánto tardó, cuántas horas de datos podrían perderse, quién es responsable y cómo se avisa si un respaldo falla.
