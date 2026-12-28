# Etapa 1: sin localStorage — plan

**Spec:** `docs/superpowers/specs/2026-12-28-sin-localstorage-sin-internet-design.md`
Sin commits hasta que el usuario los pida. La etapa 2 tiene su propio plan.

## Tareas

1. **Almacén en memoria.** `frontend/src/memory.ts` exporta `store: Storage`. Todas las lecturas de documentos (`Billing`, `Categories`, `Coaches`, `academy`, `attendance`, `sports/model`, `records`, `Actions`, `Overview`, `demoData.seed`) usan `store`. Prueba: `tests/memory.test.mjs`.
2. **Limpieza.** `frontend/src/cleanup.ts`:
   - `clean(db)`: en cada academia borra copias listadas en `synced.v1` y todo lo de academias con `demo.v1`. Se ejecuta al abrir, antes de entrar.
   - `setAside(db, base)`: aparta en `local.<clave>` lo nunca subido; `cloud.connect` lo sube y lo borra solo con confirmación.
   - Prueba: `tests/cleanup.test.mjs` (lo no subido nunca se borra).
3. **Carga por pantalla.** `frontend/src/screens.ts`: `needs(page)` y `freshness(ms)`. `cloud.load(grupos)` pide `GET docs?keys=…`; `session` carga lo de la pantalla abierta, reutiliza 60 s y ofrece "Actualizar". `backend/src/http.ts` filtra por `keys`. Pruebas: `tests/screens.test.mjs`, caso en `backend/test/api.test.ts`.
4. **Comprobación.** `npm test` y `npm run build`; en navegador con datos de práctica: cada perfil, cada pantalla, `localStorage` sin documentos.
