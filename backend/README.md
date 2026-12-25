# ARCM · API de academias

NestJS sobre Postgres (Supabase). Cada academia tiene su propio esquema y rol, y los datos personales se cifran con AES-256-GCM.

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

## Estado

Etapa 1: sesión, perfiles, academias, cuentas y arqueros en la API. Las pantallas de arqueros, asistencia, pagos y evaluaciones todavía guardan en el navegador.

`npm test` usa un Postgres en memoria.

## Datos de prueba

`npm run demo` crea tres academias ficticias (nombres que empiezan con "PRUEBA · ").
`npm run demo:borrar` las elimina por completo, con su esquema y su rol.
